---
title: 用两台 L40S 训练和取回模型
description: 两台 L40S 怎么分工，数据、输出和权重放哪儿？从目录核对、公平对照到取回检查点，走完一次离线训练。
order: 8
part: 云端
duration: 55 分钟
cover: /images/covers/08-cloud-training.svg
coverAlt: 两台独立的单卡开发机
updated: 2026-12-30
tags:
  - 仪电智算云
  - 云端训练
  - SSH
  - GPFS
  - π0.5
draft: false
---
## 本地显存装不下，云端训练就是复制命令吗？

本地 2 的 RTX 3060 只有 12 GB，想把 2 万步训练交给两台 L40S。数据从哪来、存在哪、模型写到哪、跑完怎么取回？只要有一处路径对不上，训练就会在读数据或存检查点时失败。

### 一次训练，三份目录各管什么

把三份目录分开看：

- **数据集目录**：里面有 `meta/info.json`、`data/` 和 `videos/`。传给训练脚本的 `--dataset.root` 必须指向这一层。
- **输出目录**：本次训练的日志、配置和检查点写在这里。两台机器即使共享同一个 GPFS，也要用不同的 `--output_dir` 和 `--job_name`。
- **预训练权重**：ResNet18 或 `pi05_base` 的本地缓存。离线训练前要确认它们已经存在，不然启动时会卡在下载。

### 为什么数据上传完了，训练还是找不到

假设数据包解压后变成了 `pickup_v1_clean/pickup_v1_clean/meta/info.json`。传 `--dataset.root` 时如果只填外层目录，脚本会在里面找 `meta/info.json`，然后报错。上传完先在开发机运行一次 `ls "$DATA/meta/info.json" "$DATA/data" "$DATA/videos"`，三行都列出来才算路径正确。

训练开始后日志里出现 `Start offline training`，只能说明进程启动了。再看步数是否递增、loss 是否有限、`checkpoints/` 里有没有写出 `pretrained_model`。这三件事都成立，才算一次训练真正在跑。

### 两台 L40S，怎样比较才公平

假设第一台用 30 回合训练 2 万步，第二台用补录后的 35 回合训练 2 万步。数据版本变了，如果步数、批大小也跟着变，最后分不清提升来自新数据还是来自更长的训练。

先让两台都沿用同一组 `--steps`、`--batch_size` 和 `--save_freq`，只在数据集和 `RUN` 名称上不同。拿到模型后，在相同起点、相同成功标准下试夹，再决定带哪一版上场。

### 跑完以后，为什么要尽快把模型取回来

开发机可能在下课后回收，训练也可能在最后一轮保存前被终止。按第七步的计时，给打包和下载留出时间。每到一个可用的保存点，先确认 `pretrained_model` 里配置、权重和处理器文件齐全，再打包取回本地。

取回后在本地打开 `config.json`，核对策略类型和相机名。云端文件还在，不代表本地已经可用；本地能加载，才算真正把模型带回来了。

### 显存到底花在了哪里？

假设一个小模型有 1000 万个可训练参数，全部用 32 位浮点数。每个数占 4 字节，权重本身只有 40 MB。反向传播要留梯度，常见的 Adam 优化器还要为每个参数保存一阶矩和二阶矩。用同样精度粗算，四份加起来已经有 160 MB。这里按一百万字节算 1 MB。

还有一笔开销跟图片大小有关。假设某层特征图的形状是 [16, 64, 120, 160]，依次是批大小、通道、高、宽。按每个数 4 字节算，光这一张批量特征图就要 78.64 MB。反向传播往往需要保存多层中间结果，显存峰值还受临时工作区和具体实现影响。输入的高和宽都翻倍，若这一层的高和宽也跟着翻倍，这一项就会变成四倍，参数量却可能完全不变。

### 把 batch 从 16 改成 4，训练还公平吗？

每次更新只看 4 个样本，跑 1000 次更新只看了 4000 个样本。原来一次看 16 个，同样的更新次数会看 16000 个。拿两条曲线对比之前，先确认横轴是样本数、参数更新次数，还是实际耗时。

如果显存只够放 4 个样本，可以尝试梯度累积。每小批先求平均损失，再除以 4 做反向传播，连续四小批把梯度加起来，最后更新一次参数。四批等大时，每个样本的权重都是 1/16。遇到依赖批内统计的层，结果仍可能和一次放进 16 个样本不同。累积能减少同时保留的中间特征，但权重和优化器状态依然要放在显存里。

**自测**　每小批 4 个样本，累计 4 次再更新。日志显示走完 800 个小批，应该有 200 次参数更新，累计读取 3200 个样本。若保存间隔按更新次数计算，设成 800 就还没到第一次定期保存。

## 先核对目录，再启动训练

上传完数据，先在开发机上找到 `meta/info.json`。它所在的 meta 目录往上一层，才是要传给训练脚本的数据集根目录。解压时多套一层同名文件夹，很容易在这里出错。

## 平台、账号与开发机

培训环境用的是仪电智算云（`console.yicloud.com`）。登录后先看实际分到的 GPU 和存储路径。这里的“离线训练”指模型和数据已放在开发机上，启动训练时不用再临时下载权重。

按[赛场训练策略](/naict/guide/07-train-models/#赛场训练策略)分工时，两台 L40S 各开一个终端。第一台的任务名可以用 `right_act_v1_a`，第二台补录后用 `right_act_v2_b`。下面命令里的 `RUN` 要分别改，尤其是两台机器挂了同一个共享目录时。第二台还要把 `--dataset.root` 指向第二版数据。

登录后进入“模型服务中心 → 模型训练 → 开发机”，确认目标开发机状态为“运行中”，再通过 Web 终端或 SSH 使用。公共存储与个人存储挂载路径以控制台实际配置为准。

## 生成 ed25519 密钥并连接开发机

建议在 Ubuntu/WSL 终端操作，密钥统一用 ed25519。先检查已有密钥：

```bash
ls -la ~/.ssh/
```

若已有 `id_ed25519` 和 `id_ed25519.pub` 可直接使用；否则生成（`-C` 后填自己的备注，不要填真实密码）：

```bash
ssh-keygen -t ed25519 -C "<你的备注>"
cat ~/.ssh/id_ed25519.pub
```

公钥是一行以 `ssh-ed25519` 开头的文本。登录控制台，单击头像进入“密钥管理”，创建 SSH 公钥配置，把整行公钥粘贴进去，填一个名称（如 `wsl-ubuntu`）保存，等待约 1–2 分钟同步。然后在开发机列表单击“SSH root”，复制完整连接命令，在终端粘贴执行；格式通常类似：

```bash
read -rp "平台端口: " PORT
read -rp "用户名@主机: " REMOTE
ssh -p "${PORT:?请填写端口}" "${REMOTE:?请填写地址}"
```

`2202` 是示例端口。第一次连接时，用平台或管理员给出的主机指纹核对终端提示，确认一致再接受。登录后运行 `nvidia-smi` 和 `conda env list`，确认你连的是分配给自己的开发机。

常见连接问题：

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| `Permission denied (publickey)` | 公钥未配置、配错或未生效 | 核对密钥管理中的公钥；确认在生成密钥的同一 WSL/系统里连接；等待同步后重试 |
| `Connection timed out` | 网络不通或开发机未运行 | 检查本机网络、VPN、开发机状态 |
| 找不到私钥 | 在错误的系统里找密钥 | WSL 用 `~/.ssh/`，Windows 原生在 `C:\Users\<用户>\.ssh\`，两者不要混用 |

## 上传数据的四种方式

先把第六章的 `pickup_v1_clean` 整个目录准备好，检查 `meta`、`data` 和 `videos`。下面选一种方式传。用共享存储时，两台开发机能看到同一份数据就不用再传一遍。

**在云端准备目录**。在开发机终端输入个人可写的 GPFS 挂载点，形如 `/mnt/shared-storage-user/<你的存储名>`。公共只读目录不能用来写日志和模型。

```bash
read -rp "个人存储挂载点: " STORE
if [ -d "$STORE" ] && [ -w "$STORE" ]; then
  WORK="$STORE/alohamini"
  mkdir -p "$WORK"/{datasets,outputs,logs,cache}
  echo "$WORK"
else
  echo "请核对存储路径和写权限"
fi
```

**在本地准备传输**。用 rsync 或 scp 时，在本地 Ubuntu 终端填下面几项。`REMOTE` 只填平台命令里的“用户名@主机”，`WORK` 填云端刚打印的绝对路径。用 WSL 传 Windows 文件时，把 `LOCAL` 改成实际路径，比如 `/mnt/c/work/pickup_v1_clean`。

```bash
read -rp "用户名@主机: " REMOTE
read -rp "SSH 端口: " PORT
read -rp "云端工作目录: " WORK
LOCAL="${HF_LEROBOT_HOME:-$HOME/.cache/huggingface/lerobot}/team_demo/pickup_v1_clean"
ls "$LOCAL/meta/info.json"
```

**方式一，rsync**。网络中断后，可以再执行同一条命令。注意源目录末尾的斜杠，这样复制过去的是文件夹里的内容。

```bash
rsync -av --partial --progress -e "ssh -p $PORT" \
  "$LOCAL/" "$REMOTE:$WORK/datasets/pickup_v1_clean/"
```

**方式二，scp**。传文件夹需要 `-r`，指定端口用大写的 `-P`。这里把整个文件夹传到 `datasets/` 下面。

```bash
scp -P "$PORT" -r "$LOCAL" "$REMOTE:$WORK/datasets/"
```

**方式三：VS Code Web**。在控制台进入运行中的开发机 → VS Code 网页入口，左侧文件树进入目标目录，拖拽或右键 `Upload…` 上传文件；Web 上传没有 scp 式进度条，以“传输完成 + 文件大小正确 + 页面无报错”为成功标准。上传后在终端用 `ls -lh` 或 `stat -c%s` 核对。

**方式四：GPFS 共享存储**。先确认挂载：

```bash
df -h | grep -i gpfs
ls -lh /mnt/shared-storage-user/
```

如果队友已经把数据放在同一个挂载目录，先用 `ls` 确认能读，再把后面的 `DATA` 指向它。需要复制大文件前，先看平台的共享存储说明。

## 镜像预装项与环境核对

创建开发机时选择平台/租户最新镜像，GPU 训练优先选含 LeRobot 的租户镜像。镜像预装项及核对方式：

| 项目 | 位置或核对命令 |
| --- | --- |
| 系统 | Ubuntu 22.04 等，`cat /etc/os-release` |
| GPU 和 PyTorch | `nvidia-smi` 看实际分卡，进入训练环境后用 `python -c "import torch; print(torch.cuda.is_available())"` 检查 CUDA |
| Miniconda | 常见 `/opt/miniconda`；`conda -V`、`conda env list` |
| LeRobot 源码 | `/workspace/lerobot_alohamini` |
| Conda 环境 | `/opt/miniconda/envs/lerobot_alohamini` |
| 训练入口 | `export PATH="/opt/miniconda/envs/lerobot_alohamini/bin:/usr/local/bin:$PATH"` 后 `which lerobot-train` |
| ResNet18 权重 | `~/.cache/torch/hub/checkpoints/resnet18-f37072fd.pth`（root 为 `/root/.cache/...`） |

回到**开发机的终端**，确认 `WORK` 还是刚才的个人目录。如果换过终端，先重新设置。第一台跑下面这组。第二台等补录数据合并好，把 `NAME` 换成 `pickup_v2`、`RUN` 换成 `right_act_v2_b`，再执行整段。

```bash
NAME=pickup_v1_clean
RUN=right_act_v1_a
DATA="${WORK:?请设置云端工作目录}/datasets/$NAME"
ls "$DATA/meta/info.json" "$DATA/data" "$DATA/videos"
```

## 启动训练：脚本与 ACT/π0.5 对照

有现成的 `train_act.sh` 就先打开脚本，看看里面的路径是不是你刚才检查的目录。有时队友换了终端，脚本还指向上一次的数据。用脚本和下面的手动命令任选一种，同一张卡别开两份训练。

| 项目 | ACT | π0.5 |
| --- | --- | --- |
| `policy.type` | `act` | `pi05` |
| 额外权重 | ResNet18 → `~/.cache/torch/hub/checkpoints/resnet18-f37072fd.pth` | `pi05_base` → GPFS `models/pi05_base`（约 14 GB，放共享存储） |
| 数据集 root | 含 `meta/info.json` 的完整数据集目录（示例为 `/mnt/shared-storage-user/<公共存储名>/<测试数据集名>`） | 同左 |
| 启动方式 | `bash .../scripts/train_act.sh` | 可仿照另写 `train_pi05.sh` |
| `batch_size` 示例 | 6 | 32（可降） |

第一次先按[第七章](/naict/guide/07-train-models/)试跑。以下用 2 万步、每 2000 步保存一次作示例。实际步数按现场计时来定，显存紧张就先降 `batch_size`。每次正式开跑都用新名字，避免覆盖另一个终端的日志。

```bash
if [ -f "$DATA/meta/info.json" ] && [ ! -e "$WORK/outputs/$RUN" ] && [ ! -e "$WORK/logs/$RUN.log" ]; then
  nohup lerobot-train \
    --dataset.repo_id="team_demo/$NAME" \
    --dataset.root="$DATA" \
    --dataset.video_backend=pyav \
    --policy.type=act \
    --policy.device=cuda \
    --policy.push_to_hub=false \
    --output_dir="$WORK/outputs/$RUN" \
    --job_name="$RUN" \
    --steps=20000 --batch_size=6 --save_freq=2000 --log_freq=100 \
    --wandb.enable=false > "$WORK/logs/$RUN.log" 2>&1 &
  echo $! > "$WORK/logs/$RUN.pid"
else
  echo "请检查数据路径、输出目录和任务名"
fi
```

启动后先看末尾的日志。出现 `Start offline training` 后还要确认步数在变、损失是正常数值、检查点确实写出来了。想持续看日志，把 `tail -n 30` 改成 `tail -f`，按 Ctrl+C 退出跟踪不会停止这份后台训练。

```bash
tail -n 30 "$WORK/logs/$RUN.log"
nvidia-smi
ls -l "$WORK/outputs/$RUN/checkpoints"
```

## 应急预案与下载

常见故障按 CLI 文档处理：

| 现象 | 处理方向 |
| --- | --- |
| `lerobot-train: command not found` | `export PATH="/opt/miniconda/envs/lerobot_alohamini/bin:/usr/local/bin:$PATH"`，不要依赖可能卡住的 `conda activate` |
| `FileNotFoundError: .../meta/info.json` | 检查 `--dataset.root` 是否为完整数据集目录，用绝对路径 `ls` 核对 |
| `FileExistsError: Output directory ... already exists` | 换新的 `output_dir` 名称，或确认旧目录无用后再清理 |
| 卡在下载 `resnet18-...pth` | 镜像补权重，或从 GPFS 放置后由脚本拷贝到缓存目录 |
| π0.5 停在 `Creating policy` 或报 HF 401 | 确认预置 `pi05_base` 在 GPFS；设置 `HF_HUB_DISABLE_XET=1`，必要时登录；不要凭空猜测权限 |
| 参数被当成独立命令执行 | 查看上一行末尾的反斜杠后有没有空格。也可以把命令保存到脚本，用 `bash -n` 查语法 |
| `No such file or directory` | 先看报错里具体缺哪个文件。若连日志都没有，先检查 `WORK`、`logs/` 和输出重定向 |

### 只取回这次要试的模型

不用把所有训练历史都传回去。在开发机终端选一个**已保存完成**的步数目录，按 `ls` 输出原样输入，保留前导零。打包整个 `pretrained_model`，让权重、配置和处理器文件一起回来。

```bash
read -rp "检查点目录名: " STEP
CKPT="$WORK/outputs/$RUN/checkpoints/${STEP:?请填写实际步数目录}"
ls "$CKPT/pretrained_model/config.json" &&
  tar -czf "$WORK/$RUN-$STEP.tar.gz" -C "$CKPT" pretrained_model
```

在本地用 VS Code Web 下载这个压缩包，或在前面设置过 `PORT`、`REMOTE` 和 `WORK` 的本地终端执行下面的命令。输入例如 `right_act_v1_a-002000.tar.gz`，数字按刚才实际打包的版本填写。每个版本解压到独立的目录。

```bash
read -rp "要下载的压缩包文件名: " FILE
cd ~/lerobot_alohamini &&
  scp -P "$PORT" "$REMOTE:$WORK/$FILE" . &&
  mkdir -p outputs &&
  mkdir "outputs/${FILE%.tar.gz}" &&
  tar -xzf "$FILE" -C "outputs/${FILE%.tar.gz}" &&
  ls "outputs/${FILE%.tar.gz}/pretrained_model"
```

本地 2 负责下载时，还要把解压好的模型目录完整复制到接机器人的本地 1。在本地 1 打开配置，核对类型和相机名再评估。下载中断先保留云端原件，核对两端文件大小后再试。

## 离开开发机前，把模型带回来

- [ ] 两台 L40S 上的实验各有独立目录，记录了训练数据版本、参数和取回的步数。
- [ ] 本地能打开取回的配置文件，权重文件大小与云端一致。
- [ ] 在负责评估的 RTX 3060 上加载对应模型。若缺文件，保留云端副本，补传整个 pretrained_model 目录。

云端训练完成后，按 [评估与排错](/naict/guide/09-evaluate-and-debug/) 在真实机器人上验证。