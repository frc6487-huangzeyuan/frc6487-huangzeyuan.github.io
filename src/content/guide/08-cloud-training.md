---
title: 仪电智算云离线训练 CLI
description: 在仪电智算云开发机上完成 SSH 连接、数据上传、镜像核对、ACT/π0.5 离线训练与结果下载，并掌握常见报错的应急预案。
order: 8
part: 云端
tags: [仪电智算云, 云端训练, SSH, GPFS, π0.5]
duration: 55 分钟
updated: 2026-12-28
---

本地 12 GB 显卡适合把 ACT 流程跑通，但遇到 π0.5 或更长训练时，需要把数据和任务交给云端开发机。仪电智算云为每队提供统一账号与 L40S 开发机，环境已经预装，真正容易出错的是 SSH 密钥、上传路径、数据集根目录和输出目录命名。这一章按 CLI 文档顺序整理，账号密码由老师下发，绝不写进笔记或仓库。

## 平台、账号与开发机

平台控制台为 `console.yicloud.com`。按 CLI 文档说明：每支队伍分配 1 个账号，支持多台电脑同时登录；高中组预置 2 台 1 卡 L40S 开发机，需提前分配两台机器的使用场景，避免多人同时写同一输出目录造成覆盖。账号、租户名、密码与具体机器地址由老师现场下发，本文一律用 `<平台机器地址>` 等尖括号标记代替具体值，不抄录任何真实信息。若登录时提示重置密码或每日密码更新，按当届通知处理。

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
ssh -p 2202 <平台机器地址>
```

端口 `2202` 以按钮复制出的命令为准；首次连接提示确认主机指纹时输入 `yes` 回车。成功进入 root 提示符后，再执行 `nvidia-smi`、`conda env list` 等检查。

常见连接问题：

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| `Permission denied (publickey)` | 公钥未配置、配错或未生效 | 核对密钥管理中的公钥；确认在生成密钥的同一 WSL/系统里连接；等待同步后重试 |
| `Connection timed out` | 网络不通或开发机未运行 | 检查本机网络、VPN、开发机状态 |
| 找不到私钥 | 在错误的系统里找密钥 | WSL 用 `~/.ssh/`，Windows 原生在 `C:\Users\<用户>\.ssh\`，两者不要混用 |

## 上传数据的四种方式

上传的是完整 LeRobot 数据集目录，必须包含 `meta`、`data`、`videos`，不能只传其中一个子目录。

**方式一：rsync（推荐，WSL Ubuntu）**。Windows 原生 PowerShell 通常没有 rsync，请在 WSL 中执行，本地路径写 `/mnt/c/...`：

```bash
rsync -avzh --progress -e "ssh -p 2202" \
  "/mnt/c/work/<本地数据集名>/" \
  <平台机器地址>:/mnt/shared-storage-user/<你的存储名>/alohamini/datasets/<数据集名>/
```

`-a` 保留权限与时间戳，`-v` 显示过程，`-z` 压缩传输，`-h` 人类可读大小，`--progress` 显示进度；`-e "ssh -p 2202"` 指定 SSH 通道与端口。目标目录需提前存在，可用 `ssh -p 2202 <平台机器地址> "mkdir -p ..."` 创建。注意 `-e` 引号里只写 `ssh -p 2202`，不要照搬文档里可能出现的 `-CAXY`，`-A/-X/-Y` 对文件传输无作用，`-C` 与 `-z` 双重压缩反而更慢。

**方式二：scp（注意端口是大写 `-P`）**：

```bash
scp -P 2202 \
  "/mnt/c/work/<本地数据集名>/" \
  <平台机器地址>:/mnt/shared-storage-user/<你的存储名>/alohamini/datasets/<数据集名>/
```

上传整个目录需加 `-r`；不要使用 `-X/-Y/-A`（仅适用于 ssh）；远程路径含空格或中文时用引号包住整段“地址:路径”。

**方式三：VS Code Web**。在控制台进入运行中的开发机 → VS Code 网页入口，左侧文件树进入目标目录，拖拽或右键 `Upload…` 上传文件；Web 上传没有 scp 式进度条，以“传输完成 + 文件大小正确 + 页面无报错”为成功标准。上传后在终端用 `ls -lh` 或 `stat -c%s` 核对。

**方式四：GPFS 共享存储**。先确认挂载：

```bash
df -h | grep -i gpfs
ls -lh /mnt/shared-storage-user/
```

常见路径为 `/mnt/shared-storage-user/<存储名>/`，教师公共存储为只读，学生个人存储可写。把数据从公共存储拷到个人存储时，用 `cp -av` 并核对：

```bash
mkdir -p /mnt/shared-storage-user/<你的存储名>/alohamini/datasets
cp -av /mnt/shared-storage-user/<公共存储名>/<数据集名>/. \
  /mnt/shared-storage-user/<你的存储名>/alohamini/datasets/<数据集名>/
du -sh /mnt/shared-storage-user/<公共存储名>/<数据集名> \
  /mnt/shared-storage-user/<你的存储名>/alohamini/datasets/<数据集名>/
```

CLI 文档特别提醒：大文件迁移/复制先联系技术支持，不要自行大规模拷贝；公共存储只读，训练结果写到自己的 GPFS。

## 镜像预装项与环境核对

创建开发机时选择平台/租户最新镜像，GPU 训练优先选含 LeRobot 的租户镜像。镜像预装项及核对方式：

| 项目 | 位置或核对命令 |
| --- | --- |
| 系统 | Ubuntu 22.04 等，`cat /etc/os-release` |
| CUDA 驱动 | 推荐 13.0，最低 12.8；`nvidia-smi` |
| Miniconda | 常见 `/opt/miniconda`；`conda -V`、`conda env list` |
| LeRobot 源码 | `/workspace/lerobot_alohamini` |
| Conda 环境 | `/opt/miniconda/envs/lerobot_alohamini` |
| 训练入口 | `export PATH="/opt/miniconda/envs/lerobot_alohamini/bin:/usr/local/bin:$PATH"` 后 `which lerobot-train` |
| ResNet18 权重 | `~/.cache/torch/hub/checkpoints/resnet18-f37072fd.pth`（root 为 `/root/.cache/...`） |

建议先建个人目录结构（路径用绝对路径，不要写省略号）：

```bash
mkdir -p /mnt/shared-storage-user/<你的存储名>/alohamini/datasets
mkdir -p /mnt/shared-storage-user/<你的存储名>/alohamini/outputs
mkdir -p /mnt/shared-storage-user/<你的存储名>/alohamini/logs
mkdir -p /mnt/shared-storage-user/<你的存储名>/alohamini/cache
```

训练前确认数据集完整：

```bash
test -f /mnt/shared-storage-user/<你的存储名>/alohamini/datasets/<数据集名>/meta/info.json \
  && echo "dataset OK"
```

## 启动训练：脚本与 ACT/π0.5 对照

CLI 文档给出的启动方式是进入 `/workspace/lerobot_alohamini`，先设置环境，再运行预置脚本 `bash .../scripts/train_act.sh`；π0.5 可仿照另写 `train_pi05.sh`。脚本内部通常以 `nohup` 在后台运行并把日志/进程号写到个人目录，便于断开 SSH 后继续训练。若需手动排查，可先在前台执行短步数确认环境，再放到后台。

| 项目 | ACT | π0.5 |
| --- | --- | --- |
| `policy.type` | `act` | `pi05` |
| 额外权重 | ResNet18 → `~/.cache/torch/hub/checkpoints/resnet18-f37072fd.pth` | `pi05_base` → GPFS `models/pi05_base`（约 14 GB，放共享存储） |
| 数据集 root | 含 `meta/info.json` 的完整数据集目录（示例为 `/mnt/shared-storage-user/<公共存储名>/<测试数据集名>`） | 同左 |
| 启动方式 | `bash .../scripts/train_act.sh` | 可仿照另写 `train_pi05.sh` |
| `batch_size` 示例 | 6 | 32（可降） |

`batch_size` 是讲义示例，不是固定值；显存不足时降低。成功信号是日志出现 `Start offline training`，且 step/loss 持续刷新；看到训练启动但 loss 为 `nan`/`inf` 或长时间不刷新，应按错误处理。CLI 文档还给出通用后台命令形式：

```bash
RUN=<任务名>
nohup lerobot-train \
  --dataset.repo_id=<数据集标识> \
  --dataset.root=/mnt/shared-storage-user/<你的存储名>/alohamini/datasets/<数据集名> \
  --dataset.video_backend=pyav \
  --policy.type=act \
  --policy.device=cuda \
  --policy.push_to_hub=false \
  --output_dir="/mnt/shared-storage-user/<你的存储名>/alohamini/outputs/$RUN" \
  --job_name="$RUN" \
  --steps=100000 \
  --batch_size=6 \
  --save_freq=10000 \
  --wandb.enable=false \
  --wandb.mode=offline \
  > "/mnt/shared-storage-user/<你的存储名>/alohamini/logs/$RUN.log" 2>&1 &
echo $! > "/mnt/shared-storage-user/<你的存储名>/alohamini/logs/$RUN.pid"
```

这里每个 `$RUN` 都必须是新名字；`--output_dir` 已存在且未启用 resume 时会报 `FileExistsError`。`--dataset.root` 必须指向包含 `meta/info.json` 的目录，不能指向数据集上级目录。查看日志与检查点：

```bash
tail -f /mnt/shared-storage-user/<你的存储名>/alohamini/logs/<任务名>.log
nvidia-smi
find /mnt/shared-storage-user/<你的存储名>/alohamini/outputs/<任务名>/checkpoints -maxdepth 2 -type d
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
| 自定义多行命令异常 | 改为“一行调用脚本” |
| 终端出现 `bash: 536: No such file or directory` 之类杂音 | 以日志是否出现 `Start offline training` 为准 |

训练产物下载回本地有三种方式：`rsync`、`scp`（端口 `-P 2202`，目录加 `-r`）、VS Code Web（适合少量小文件）。目录下载前先在开发机打包成单个文件再下载：

```bash
tar -czf /home/<用户>/<结果打包>.tar.gz -C /home/<用户> outputs/
stat -c%s /home/<用户>/<结果打包>.tar.gz
```

下载后在本机用 `stat -c%s` 核对字节数应与开发机一致。注意：不要随意删除开发机云盘，以免环境配置与未同步数据丢失；`/workspace` 只放仓库和环境，数据集、输出、日志、缓存放个人 GPFS；Pi0.5 基座约 14 GB，应放 GPFS 而不是塞进镜像；所有路径用绝对路径。相关平台背景可回看 [训练模型](/naict/guide/07-train-models/) 和 [公式速查](/naict/cheatsheet/)。

## 自检清单

- [ ] 能用 ed25519 公钥通过 2202 端口登录开发机，并解释三类连接失败。
- [ ] 能说清 rsync、scp、VS Code Web、GPFS 四种上传方式及适用场景。
- [ ] 上传后核对 `meta/info.json` 存在，`dataset.root` 指向正确。
- [ ] 能区分 ACT 与 π0.5 的 `policy.type`、额外权重和 batch 示例。
- [ ] 能从日志确认 `Start offline training` 与 step/loss 刷新。
- [ ] 能下载并核对文件字节数，知道不要删除开发机云盘。

云端训练完成后，按 [评估与排错](/naict/guide/09-evaluate-and-debug/) 在真实机器人上验证。
