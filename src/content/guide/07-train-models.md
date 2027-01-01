---
title: 训练模型
description: 两台单卡 L40S 和两台本地电脑怎么分工？从单臂夹取示范到 ACT 训练、补录和试夹。
order: 7
part: 训练
duration: 55 分钟
cover: /images/covers/07-train-models.svg
coverAlt: 训练曲线和计算芯片
updated: 2026-12-31
tags:
  - ACT
  - am_act
  - 训练
  - CUDA
  - 检查点
  - L40S
  - 赛场训练策略
draft: false
---
## 100 步的模型，为什么不能直接上场？

训练日志上 loss 一路下降，本地 2 上刚跑完 100 步就生成了检查点。把它拿到机器人上试夹，抓空以后，下一步该加训练步数，还是先查数据？

先把两件事分开：模型在见过的样本上做得怎么样，和它在新的起点、新的摆放上还能不能做对。

### 训练集里的题，模型是不是在背答案

把同一个方块在同一个位置重复录 30 次。随机分训练和测试，同一段录像的相邻帧很可能同时出现在两边。相邻两帧只差了几毫米，模型记住上一帧的画面也能把下一帧答对。

更明显的做法是把起始姿态一起当输入。如果每次都在同一姿态开始，模型甚至可能不看方块，只靠“现在该第几步了”来猜动作。要检验它有没有看画面，可以挑两条轨迹相同、方块位置不同的录像，比较它们被预测出的动作。

### 训练步数越多，为什么不一定越好

假设总共只有 30 条示范，每条 100 帧。拿其中 24 条训练，留 6 条不参与更新。训练步数增加时，训练数据上的误差通常会继续下降；验证数据上的误差先降后升，中间那个低谷才值得保留。

| 训练步数 | 训练集误差 | 验证集误差 | 该做什么 |
| ---: | ---: | ---: | --- |
| 100 | 0.12 | 0.15 | 刚能跑通，继续看 |
| 2000 | 0.04 | 0.06 | 当前表现最好，先取回 |
| 20000 | 0.01 | 0.18 | 可能开始死记，拿新起点复测 |

训练集和验证集不能随便按帧打乱。同一条录像的前后帧高度相似，要把整条回合分开。按第六步的切法，30 回合里留出 6 回合，不要把它们混进训练批次。

### 100 步、2000 步和 10 万步分别说明什么

100 步是冒烟测试，只说明数据能读、参数能更新、检查点能写。2000 步可能已经能夹，也可能还不够。10 万步不一定比 2 万步好，得看验证集和真机试夹。

训练日志里的 loss 是模型预测动作和示范动作之间的平均误差，不是抓取成功率。loss 从 0.2 降到 0.05，不等于成功率从 50% 涨到 80%。成功率要靠固定起点、固定成功标准去测。

### 同一份数据，什么时候该换模型

先确认是模型容量不够，还是数据里根本没有这类样本。拿中间和右后角两个起点试夹：中间 3/3、右后角 0/3，先看训练集有没有右后角的示范。如果没有，补录比加步数更直接。

如果两个起点都夹不准，先看输入里相机画面和关节顺序有没有对齐，再看学习率、批大小和训练步数。一次只改一个条件，保留原检查点在相同起点的结果，才能知道是哪一步起了作用。

## 先看数据，再开训

先看 `meta/info.json` 里 `features.action` 的维度和关节顺序。只用右臂示教时，数据里可能仍有左臂关节。沿用双臂评估脚本时要保留它需要的动作列，不能直接截掉一半。

[第 01 章 · Loss、梯度下降和训练步数](/naict/guide/01-robot-and-stack/#模仿学习)

## 赛场训练策略

赛场按 **两台单卡 L40S 开发机（每台 48 GB 显存）和两台本地台式机（每台 RTX 3060 12 GB）** 来分工。两台开发机各跑一份训练，本地一台接机器人，另一台整理数据。

到场后四台机器分别跑一遍，记下型号、总显存和当前空闲显存：

```bash
nvidia-smi --query-gpu=name,memory.total,memory.free --format=csv
```

| 机器 | 第一批数据录完后 | 第一个模型能用后 |
| --- | --- | --- |
| 本地 1 | 接机器人，录右臂夹取，检查前视和右腕录像 | 加载检查点，按固定的几个起点试夹。切换前先退出采集程序 |
| 本地 2 | 回看录像，挑出抓空、遮挡和没录完的回合，整理好第一版数据再上传 | 取回新模型，核对文件和配置。把试夹失败的位置记下来，安排补录 |
| 云端 1 | 用第一版数据训练 ACT，尽早存一份能加载的检查点 | 继续训练，保留已经在本地试过的版本 |
| 云端 2 | 检查数据路径和预训练权重，等第一轮试夹结果 | 用补录后的数据另开一轮 ACT，保留第一轮的训练参数，方便比较 |

假设方块放在中间能夹起来，放在右后角总抓空。先看右腕录像，再用遥操作确认右臂够得到。如果训练集里几乎没录过这个位置，就补几段右后角的完整示范，和原来的数据合成第二版。第一台继续跑，第二台用新数据开训。两版都试中间和右后角，另外留一个没补录过的起点，看看换位置还夹不夹得住。记下各处夹起次数和总次数，再决定带哪个模型上场。

**云端连不上怎么办？** 用本地 2 的 RTX 3060 12 GB 先跑一小轮 ACT。从 `--batch_size=1` 开始，确认能更新参数、保存检查点，再看剩余显存逐步调大。留出本地 1 做真机试夹，别在同一台电脑上同时跑训练和推理。

**什么时候停训？** 先跑过预热，再计时 100 步。举个算时间的例子，假设 100 步用 30 秒，还剩 25 分钟，取回模型、加载和试夹打算留 10 分钟，剩下 15 分钟理论上能跑 3000 步。保存也要时间，可以把下一次保存安排在 2000 步以内。已经有能夹起来的版本，就先下载到本地，别等最后一次保存。

## 三种策略速览

课程 7.1 节对常见策略的定位：

| 策略 | 特点 | 适用场景 |
| --- | --- | --- |
| ACT | 用 Transformer 学习连续动作序列，把多个动作预测成动作块；训练较快、推理快，对示教质量要求高 | 抓取、搬运、放置等重复性任务，初学者优先 |
| Diffusion | 通过逐步去噪生成动作，动作更平滑，表达复杂轨迹能力更强，但训练/推理更慢、对 GPU 和数据要求更高 | 动作精度和平滑性要求高的任务 |
| Pi0（π0/π0.5） | 视觉-语言-动作基础模型，可结合图像和自然语言指令，泛化较强，对数据规模、参数和算力要求高 | 多任务、自然语言控制、复杂场景 |

模型结构、推理策略和论文对照见站内 [模型对比](/naict/#models)、[推理策略](/naict/#rtc) 与 [公式速查](/naict/cheatsheet/)。课程建议先用 ACT 跑通简单任务，再根据复杂度尝试 Diffusion 或 π0 系列。

## 方法 1：核对 ACT 的模型类型

拿第六章整理好的 `team_demo/pickup_v1_clean` 试一次。下面只跑 100 步，每 10 步打印一次日志，最后保存一个检查点。这个模型只用来检查数据能不能读、参数能不能更新、文件能不能保存。**别拿这 100 步的结果直接上机。**

本地 2 切换到仓库根目录后，先看 `meta/info.json`。录制时如果改过缓存位置，把 `DATA` 换成数据集的实际目录。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
export LD_LIBRARY_PATH="$CONDA_PREFIX/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
DATA="${HF_LEROBOT_HOME:-$HOME/.cache/huggingface/lerobot}/team_demo/pickup_v1_clean"
ls "$DATA/meta/info.json" && python -m lerobot.scripts.lerobot_train \
  --dataset.repo_id=team_demo/pickup_v1_clean \
  --dataset.root="$DATA" \
  --policy.type=act \
  --policy.device=cuda \
  --output_dir=outputs/right_act_check \
  --steps=100 \
  --log_freq=10 \
  --save_freq=100 \
  --batch_size=1 \
  --wandb.enable=false \
  --policy.push_to_hub=false
```

跑完在 `outputs/right_act_check/checkpoints/` 里找 `pretrained_model/config.json`。打开文件看 `type` 是不是 `act`，动作维度能不能和 `meta/info.json` 对上。

正式训练另开一个目录，比如 `outputs/right_act_v1_a`，按前面计时的结果调整 `--steps` 和 `--save_freq`。在两台 L40S 上跑，直接看[第八章的云端命令](/naict/guide/08-cloud-training/)。

`export LD_LIBRARY_PATH=...` 把当前 Conda 环境的 `lib` 放到动态库搜索路径前面，避免训练时加载到系统旧版本库；每次新终端都要执行。关键参数解释：

| 参数 | 含义 | 注意 |
| --- | --- | --- |
| `--dataset.repo_id` | 数据集名称或本地标识，必填 | 与 `meta/info.json` 所在数据集对应 |
| `--dataset.root` | 数据集绝对路径 | 必须指向含 `meta/info.json` 的目录，不能指向上级目录 |
| `--policy.type` | 策略模型类型，如 `act`、`am_act`、`diffusion`、`pi0` | 普通 ACT 用 `act`，想试另一种结构再选 `am_act` |
| `--policy.device` | 训练设备，`cuda` 或 `cpu` | NVIDIA GPU 推荐 `cuda` |
| `--output_dir` | 日志、权重、检查点输出目录 | 不同实验必须用不同目录，避免覆盖 |
| `--steps` | 训练总步数 | `100000` 即 10 万步 |
| `--batch_size` | 每次参数更新送入 GPU 的样本数 | 先用 1 试跑，再看显存余量 |
| `--wandb.enable` | 是否启用 W&B 实验记录 | 填 `false` 表示不上传日志 |
| `--policy.push_to_hub` | 训练后是否自动上传模型到 Hugging Face Hub | 本例显式关闭，别依赖默认值 |
| `--job_name` | 任务名，用于区分实验 | 可选，但与 `output_dir` 一起保持唯一 |
| `--save_freq` | 检查点保存间隔 | 方法 2 示例为 `10000` |

查看完整参数可执行：

```bash
lerobot-train --help
```

## 方法 2：用纯视觉数据训练 am_act

这段只给做对比实验的同学。先完成第六章的纯视觉导出。若只有一台空闲开发机，优先把上面的普通 ACT 跑完。以下配置先保留连续动作。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.scripts.lerobot_train \
  --dataset.repo_id=team_demo/pickup_v1_clean_visual_only \
  --dataset.root="${HF_LEROBOT_HOME:-$HOME/.cache/huggingface/lerobot}/team_demo/pickup_v1_clean_visual_only" \
  --policy.type=am_act \
  --policy.device=cuda \
  --policy.push_to_hub=false \
  --output_dir=outputs/right_am_act_visual \
  --steps=100000 \
  --batch_size=2 \
  --save_freq=10000 \
  --wandb.enable=false
```

### 哪些动作适合按档位预测？

先打开 `meta/info.json` 的 `features.action.names`，逐列对照真实动作。假设一个开关只有关、开两种取值，可以考虑离散分类。若夹爪会按不同开度慢慢收紧，把它硬分成开和关会丢掉中间过程。

在 `am_act` 里，`discrete_action_dims` 选动作列，`discrete_action_values` 列出每列允许的取值，`discrete_action_class_weights` 调整类别权重。别照搬别人的第 14、15、16 列。相机筛选改变的是输入，动作列的含义要单独核对。

## 训练日志与检查点

训练启动后重点看三件事：

1. **step 是否持续递增**：终端/日志中出现 step 与 loss 周期性刷新；如果卡在第一步不动，先查数据路径、显卡和依赖。
2. **loss 是否有限**：出现 `nan`、`inf` 或异常暴涨，先停止并检查数据、学习率、batch size 与预处理，不要盲等。
3. **磁盘上有没有模型**。到 `outputs/<运行名>/checkpoints/<step>/pretrained_model/` 里找配置、权重和处理器文件。记下步数，评估时指向完整的 `pretrained_model` 目录。

训练过程中可在另一终端运行 `nvidia-smi` 观察显存和 GPU 利用率；显存不足时先减小 `batch_size`，不要同时开多个训练进程抢同一张卡。

## 本地 3060 经验与使用边界

讲义第 7.2 节记录了两次 RTX 3060 12 GB 训练。用 50 个回合跑 10 万步，约 8 小时。另一次把批大小调到 16、总步数调到 2 万，约 3 小时。两项参数都变了，不能只凭这两个数字推算加大批次能省多少时间。赛场上按自己的日志计时，先算清哪一次保存来得及取回。

## 常见问题

- **模型类型选错**。看 `pretrained_model/config.json` 的 `type`，别靠输出文件夹的名字判断。
- **`--dataset.root` 指向用户根目录**：必须指向含 `meta/info.json` 的数据集目录。
- **`output_dir` 复用**：旧检查点混在一起，无法判断是哪次实验；每次换新目录名。
- **纯视觉数据仍保留 `observation.state` 或相机名不一致**：先按上一章检查生成结果再训练。
- **忘记 `LD_LIBRARY_PATH`**：新终端训练报动态库错误时先补这一行。

## 100 步跑完，先看这三处

- [ ] 日志走到第 100 步，loss 没有出现 NaN 或 inf。
- [ ] 输出目录里找得到 pretrained_model，配置和权重都在。
- [ ] 配置中的策略类型、相机名、动作维度与这批数据相符。若不符，先查训练读的是哪个目录。

本地算力不足或需要训练 π0.5 时，转到 [云端训练](/naict/guide/08-cloud-training/)。