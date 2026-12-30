---
title: 训练模型
description: 两台单卡 L40S 和两台本地电脑怎么分工？从单臂夹取示范到 ACT 训练、补录和试夹。
order: 7
part: 训练
tags: [ACT, am_act, 训练, CUDA, 检查点, L40S, 赛场训练策略]
duration: 55 分钟
updated: 2026-12-30
---

先看 `meta/info.json` 里 `features.action` 的维度和关节顺序。只用右臂示教时，数据里可能仍有左臂关节。沿用双臂评估脚本时要保留它需要的动作列，不能直接截掉一半。

## 赛场训练策略

先按 **两台单卡 L40S 开发机、两台本地台式机** 来分工。赛前拿到的本地配置是“RTX 3060 Ti 12 GB”，型号和显存还得现场核对。[NVIDIA 的规格表](https://www.nvidia.com/en-us/geforce/graphics-cards/30-series/rtx-3060-3060ti/)里，3060 Ti 标配 8 GB，3060 有 12 GB 版。[L40S](https://www.nvidia.com/en-us/data-center/l40s/) 每张 48 GB，两台机器各跑一份训练，单个任务按一张卡算。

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

**本地显存先按 8 GB 预算。** 云端连不上时，用本地 2 试跑小批量 ACT，从 `--batch_size=1` 起，确认能完成参数更新和保存再往上调。即使查到 12 GB，也先看实际占用。给本地 1 留出推理资源，别在试夹时开训练。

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

讲义把这段命令标成了原生 ACT，但里面写的是 `am_act`。下面按原生 ACT 改成了 `--policy.type=act`。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
export LD_LIBRARY_PATH="$CONDA_PREFIX/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
python -m lerobot.scripts.lerobot_train \
  --dataset.repo_id=<队伍>/<数据集名> \
  --dataset.root=/home/<用户>/.cache/huggingface/lerobot/<队伍>/<数据集名> \
  --policy.type=act \
  --policy.device=cuda \
  --output_dir=outputs/<运行名> \
  --steps=100000 \
  --batch_size=2 \
  --wandb.enable=false \
  --policy.push_to_hub=false
```

训练结束后打开检查点配置，核对 `type` 字段和动作维度。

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

## 方法 2：用纯视觉数据训练 am_act

下面沿用第 6 章生成的纯视觉数据集。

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

讲义第 7.2 节用 RTX 3060 12 GB 和 50 回合数据做过两次训练。10 万步约 8 小时，批大小改为 16、步数减到 2 万步后约 3 小时。估算自己的耗时，可以先计时 100 步。讲义混用了 `--batchsize` 和 `--batch_size`，以本机 `lerobot-train --help` 列出的拼写为准。

## 常见问题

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
