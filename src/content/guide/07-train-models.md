---
title: 训练模型
description: 在本地 GPU 上用 LeRobot 训练 ACT 与 am_act，逐项理解训练参数、日志和检查点，并识别讲义中命令与文字不一致的地方。
order: 7
part: 训练
tags: [ACT, am_act, 训练, CUDA, 检查点]
duration: 55 分钟
updated: 2026-12-28
---

数据整理好以后，训练的目标是得到一个能在真实机器人上加载的策略检查点。课程第 7 章给出两种训练方法：方法 1 标为“原生 act”，方法 2 标为“`am_act`（高成功率，推荐）”。两种命令都以 `lerobot_train` 为入口，但模型类型、数据和参数不同。先把三种常见策略的关系理清，再逐项跑命令、看日志、找检查点。

## 三种策略速览

课程 7.1 节对常见策略的定位：

| 策略 | 特点 | 适用场景 |
| --- | --- | --- |
| ACT | 用 Transformer 学习连续动作序列，把多个动作预测成动作块；训练较快、推理快，对示教质量要求高 | 抓取、搬运、放置等重复性任务，初学者优先 |
| Diffusion | 通过逐步去噪生成动作，动作更平滑，表达复杂轨迹能力更强，但训练/推理更慢、对 GPU 和数据要求更高 | 动作精度和平滑性要求高的任务 |
| Pi0（π0/π0.5） | 视觉-语言-动作基础模型，可结合图像和自然语言指令，泛化较强，对数据规模、参数和算力要求高 | 多任务、自然语言控制、复杂场景 |

模型结构、推理策略和论文对照见站内 [模型对比](/naict/#models)、[推理策略](/naict/#rtc) 与 [公式速查](/naict/cheatsheet/)；本章只讲“怎么把训练跑起来”。课程建议先用 ACT 跑通简单任务，再根据复杂度尝试 Diffusion 或 π0 系列。

## 方法 1：原生训练命令与讲义不一致提醒

课程“方法 1：使用原生 act 策略模型进行训练”给出的命令是：

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
export LD_LIBRARY_PATH="$CONDA_PREFIX/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
python -m lerobot.scripts.lerobot_train \
  --dataset.repo_id=<队伍>/<数据集名> \
  --dataset.root=/home/<用户>/.cache/huggingface/lerobot/<队伍>/<数据集名> \
  --policy.type=am_act \
  --policy.device=cuda \
  --output_dir=outputs/<运行名> \
  --steps=100000 \
  --batch_size=2 \
  --wandb.enable=false \
  --policy.push_to_hub=false
```

**重要提醒**：这一节标题写的是“原生 act”，但命令里实际写的是 `--policy.type=am_act`，属于讲义自身的不一致。真正训练原生 ACT 时通常应使用 `--policy.type=act`（教程 7.2 节的原生示例即使用 `act`）；如果直接复制课程命令，则跑的是 `am_act`。不要凭标题判断实际模型类型，运行前先确认 `--policy.type`，训练后查看检查点配置里的 `type` 字段再部署。

`export LD_LIBRARY_PATH=...` 把当前 Conda 环境的 `lib` 放到动态库搜索路径前面，避免训练时加载到系统旧版本库；每次新终端都要执行。关键参数解释：

| 参数 | 含义 | 注意 |
| --- | --- | --- |
| `--dataset.repo_id` | 数据集名称或本地标识，必填 | 与 `meta/info.json` 所在数据集对应 |
| `--dataset.root` | 数据集绝对路径 | 必须指向含 `meta/info.json` 的目录，不能指向上级目录 |
| `--policy.type` | 策略模型类型，如 `act`、`am_act`、`diffusion`、`pi0` | 以实际代码支持为准，注意方法 1 的标题/命令不一致 |
| `--policy.device` | 训练设备，`cuda` 或 `cpu` | NVIDIA GPU 推荐 `cuda` |
| `--output_dir` | 日志、权重、检查点输出目录 | 不同实验必须用不同目录，避免覆盖 |
| `--steps` | 训练总步数 | `100000` 即 10 万步 |
| `--batch_size` | 每次参数更新送入 GPU 的样本数 | 受显存限制；讲义正文有时写作 `--batchsize`，以 `lerobot-train --help` 为准 |
| `--wandb.enable` | 是否启用 W&B 实验记录 | 填 `false` 表示不上传日志 |
| `--policy.push_to_hub` | 训练后是否自动上传模型到 Hugging Face Hub | 默认 `false`，课堂保持 `false` |
| `--job_name` | 任务名，用于区分实验 | 可选，但与 `output_dir` 一起保持唯一 |
| `--save_freq` | 检查点保存间隔 | 方法 2 示例为 `10000` |

查看完整参数可执行：

```bash
lerobot-train --help
```

## 方法 2：am_act 纯视觉训练（讲义推荐）

课程把 `am_act` 标为针对当前赛事机器人特化修改、提高动作复现成功率的方法，需要先按上一章生成纯视觉数据集，再训练：

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.scripts.lerobot_train \
  --dataset.repo_id=<队伍>/<数据集名>_visual_only \
  --dataset.root=~/.cache/huggingface/lerobot/<队伍>/<数据集名>_visual_only \
  --policy.type=am_act \
  --policy.device=cuda \
  --policy.discrete_action_dims='[14,15,16]' \
  --policy.discrete_action_values='[[-0.15,0,0.15],[-0.15,0,0.15],[-45,0,45]]' \
  --policy.discrete_action_class_weights='[[3,1,1.5],[3,1,2],[2,1,2]]' \
  --policy.discrete_action_loss_weight=1.0 \
  --policy.push_to_hub=false \
  --output_dir=outputs/<运行名> \
  --steps=100000 \
  --batch_size=2 \
  --save_freq=10000 \
  --wandb.enable=false
```

纯视觉数据集由 `create_alohamini_visual_only_dataset --drop-state` 生成，因此没有 `observation.state`；`--policy.discrete_action_dims='[14,15,16]'` 指定哪些动作维度走离散分类头；`discrete_action_values` 给出各离散维度的类别取值；`discrete_action_class_weights` 为不同类别设置权重；`discrete_action_loss_weight=1.0` 控制离散分类损失在总损失中的权重。CLI 文档特别说明：这些离散维度、动作取值和类别权重来自 AM-ACT README 示例，必须根据自己的动作维度与数据分布核对修改；不需要离散动作时不要照抄这几行。`--save_freq=10000` 表示每 1 万步保存一次检查点。

## 训练日志与检查点

训练启动后重点看三件事：

1. **step 是否持续递增**：终端/日志中出现 step 与 loss 周期性刷新；如果卡在第一步不动，先查数据路径、显卡和依赖。
2. **loss 是否有限**：出现 `nan`、`inf` 或异常暴涨，先停止并检查数据、学习率、batch size 与预处理，不要盲等。
3. **检查点是否落盘**：通常在 `outputs/<运行名>/checkpoints/<step>/pretrained_model`，例如 `outputs/train/act_test/checkpoints/100000/pretrained_model`。评估时把 `--hf_model_id` 指向该 `pretrained_model` 目录，而不是整个 `outputs`。

训练过程中可在另一终端运行 `nvidia-smi` 观察显存和 GPU 利用率；显存不足时先减小 `batch_size`，不要同时开多个训练进程抢同一张卡。

## 本地 3060 经验与使用边界

教程 7.2 节记录了在 RTX 3060 12 GB 上训练 50 回合数据集的经验：10 万步约需 8 小时；把 batch size 改为 16、步数降到 2 万步，约需 3 小时。讲义随后给出的第二条命令实际把参数写成 `--batchsize 16`（不是 `--batch_size`），且正文说明的 `batchsize` 拼写也不统一。这些时间只是**讲义经验、不是承诺**：实际耗时受数据规模、相机数量、代码版本、显存、CPU 和磁盘影响，需以自己机器实测为准。若要复现该配置，先用 `lerobot-train --help` 确认当前版本接受的批大小参数名，再运行并记录。

## 常见坑

- **把方法 1 当成纯 ACT**：课程命令实际是 `am_act`，部署前核对检查点 `type`。
- **`--dataset.root` 指向用户根目录**：必须指向含 `meta/info.json` 的数据集目录。
- **`output_dir` 复用**：旧检查点混在一起，无法判断是哪次实验；每次换新目录名。
- **纯视觉数据仍保留 `observation.state` 或相机名不一致**：先按上一章检查生成结果再训练。
- **忘记 `LD_LIBRARY_PATH`**：新终端训练报动态库错误时先补这一行。

## 自检清单

- [ ] 能说出 ACT、Diffusion、Pi0 的定位差异，并知道站内 [模型对比](/naict/#models) 的位置。
- [ ] 能指出讲义方法 1 标题与 `--policy.type=am_act` 的不一致。
- [ ] 能逐项解释 `dataset.root`、`policy.type`、`output_dir`、`steps`、`batch_size`、`save_freq`。
- [ ] 知道 `am_act` 的离散动作参数来自 README 示例，必须按自己的动作空间核对。
- [ ] 能从日志确认 step 递增、loss 有限、检查点目录已生成。

本地算力不足或需要训练 π0.5 时，转到 [云端训练](/naict/guide/08-cloud-training/)。
