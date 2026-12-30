---
title: 数据集回放、可视化与整理
description: 按回合查卡帧、遮挡和抓空，另存清理后的数据，再挑出训练要用的相机。
order: 6
part: 数据
tags: [数据可视化, 数据筛选, 数据合并, 纯视觉数据集, lerobot-edit-dataset]
duration: 45 分钟
updated: 2026-12-30
---

先用 `lerobot-dataset-viz` 看录像。比如第 7 回合提起时方块滑落，就把前视和右腕画面停在同一帧。前视看方块有没有离桌，右腕看夹爪夹住了多深。查录像时不用让真机重做动作。

## 真机回放前的准备

回放会让机器人重新执行某一回合记录的动作，因此执行前必须把机器人放到空旷位置，移开易碰倒物品，确认电源和急停可用。课程给出的命令如下：

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
lerobot-replay \
  --robot.type=so100_follower \
  --robot.port=/dev/arm_follower \
  --robot.id=arm_follower \
  --dataset.repo_id=<队伍>/<数据集名> \
  --dataset.episode=0
```

`--dataset.repo_id` 指定数据集，`--dataset.episode` 指定回合编号（默认 0）。`--robot.type`、`--robot.port`、`--robot.id` 在课程示例中是单臂旧配置；双臂设备应按当前仓库支持的机器人类型与 `/dev/am_*` 端口填写，若不确定先用 `lerobot-replay --help` 和仓库示例核对。回放成功时，机器人会按记录轨迹重演该回合；若动作方向、幅度明显不对，先停下检查校准与型号，不要继续。

## 对照腕部录像和关节读数

相比让机器人实际动，`lerobot-dataset-viz` 只显示记录内容，更适合逐回合筛查：

```bash
lerobot-dataset-viz \
  --repo-id <队伍>/<数据集名> \
  --episode-index 0 \
  --display-compressed-images
```

`--repo-id` 是数据集名称；`--episode-index` 是要查看的回合编号，默认 0；`--display-compressed-images` 直接显示压缩视频，加载更快，课程推荐开启。检查时按顺序逐回合看，重点记录：

- 相机画面是否对应正确视角，左右腕有没有互换；
- 物体是否在画面内、是否被机械臂或手遮挡；
- 抓取是否夹稳，搬运路径是否平顺，放置是否到位；
- 是否有无效转动、碰撞、复位动作或明显卡顿；
- 回合开始/结束是否干净，是否混入上一回合的复位过程。

把有问题的回合号记在采集记录里，例如“第 3、7、12 回合抓空，第 9 回合镜头遮挡”。没有记录，后面筛选就只能靠重看。

## 删除问题回合：另存新数据集

课程用 `lerobot-edit-dataset` 删除指定回合并另存，不直接改动原数据集：

```bash
lerobot-edit-dataset \
  --repo_id <队伍>/<数据集名> \
  --new_repo_id <队伍>/<数据集名>_clean \
  --operation.type delete_episodes \
  --operation.episode_indices "[0, 2, 5]"
```

`--repo_id` 是输入数据集，`--new_repo_id` 是处理后输出的新数据集；`--operation.type delete_episodes` 表示删除指定 episode；`--operation.episode_indices` 是要删除的回合索引列表，示例 `[0, 2, 5]` 表示删除第 0、2、5 回合。注意索引从 0 开始，且列表要加引号作为整体传入。删除后建议再用 `lerobot-dataset-viz` 抽查新数据集，并核对 `meta/info.json` 的 `total_episodes` 是否等于原回合数减去删除数。详细参数可用 `lerobot-edit-dataset --help` 查看。

## 哪些数据集可以合并

课程列出三类合并动机：

1. **换光照和背景**。同样的抓放动作，换一块桌垫再录一组。留几次新背景下的示范做验证，看看换背景后还能不能抓准。
2. **丰富技能组合与长时序任务**：把包含不同子技能的数据集合并，学习“拾起—移动—放置”等复合流程的过渡策略。
3. **增量式数据积累**：今天录 50 条成功轨迹，明天优化遥操后再录 50 条更平滑轨迹，把新旧数据合成更大训练池重新训练。

合并命令：

```bash
lerobot-edit-dataset \
  --repo_id <队伍>/<数据集名>_merged \
  --operation.type merge \
  --operation.repo_ids "['<队伍>/<数据集名1>', '<队伍>/<数据集名2>']"
```

`--repo_id` 是合并后生成的新数据集；`--operation.type merge` 指定合并操作；`--operation.repo_ids` 是参与合并的源数据集列表，注意列表字符串用单引号包住每个 repo id、整体再加双引号。合并前要确认各数据集的 `task_description`、相机集合、关节/动作维度和 fps 一致，否则合并后的数据语义可能错位。合并后同样用 `meta/info.json` 与可视化抽查。

## 给 am_act 选前视和右腕画面

保留两路画面只会改变模型能看到什么。动作里如果还包括左臂，删掉左腕视频也不会让模型停止输出左臂指令。

按讲义第 7.2 节的做法，在采集用的 PC 上生成一份纯视觉数据集。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.scripts.create_alohamini_visual_only_dataset \
  --source ~/.cache/huggingface/lerobot/<队伍>/<数据集名> \
  --target ~/.cache/huggingface/lerobot/<队伍>/<数据集名>_visual_only \
  --keep-camera forward \
  --keep-camera wrist_right \
  --drop-state
```

输出目录要用新名字，原数据集会保留。每个 `--keep-camera` 对应一路相机，名称从 `meta/info.json` 里查。示例保留前视和右腕，用左腕时换成 `wrist_left`。加上 `--drop-state` 后检查 `observation.state` 是否已移除。训练和评估都要用同一组视角。

## 常见问题

- **直接改原数据集**：删除/合并都应先输出新 repo id，保留原始数据以便回溯。
- **只看总帧数不看内容**：帧数正常也可能包含抓空、遮挡或复位动作。
- **合并前不核对特征**：相机名、动作维度、fps 或任务描述不同，合并后训练会报错或语义错乱。
- **纯视觉数据集目标已存在**：先换一个目标名，或确认旧目录可删除后再运行。

## 自检清单

- [ ] 回放前已清场，能说明 `lerobot-replay` 各参数。
- [ ] 已逐回合用 `lerobot-dataset-viz` 检查并记录问题回合号。
- [ ] 能用 `delete_episodes` 另存清洗后的数据集，并核对回合数。
- [ ] 能说明合并的三类动机，并检查源数据集特征一致。
- [ ] 能用 `create_alohamini_visual_only_dataset` 生成纯视觉数据集，目标目录不存在。

接下来进入 [训练模型](/naict/guide/07-train-models/)，选择原生训练或 `am_act` 方法 2。
