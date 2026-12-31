---
cover: /images/covers/06-inspect-and-manage-data.svg
coverAlt: 连续三帧夹取画面与回放进度
title: 数据集回放、可视化与整理
description: 按回合查卡帧、遮挡和抓空，另存清理后的数据，再挑出训练要用的相机。
order: 6
part: 数据
tags: [数据可视化, 数据筛选, 数据合并, 纯视觉数据集, lerobot-edit-dataset]
duration: 45 分钟
updated: 2026-12-31
---

第五章试录的两回合，在查看器里分别是 `0` 和 `1`。一边看前视，一边看右腕。前视能看出方块有没有离桌，右腕能看出夹爪夹到哪儿。只看录像时不用开机器人。

[第 01 章 · 从像素偏差算到实际距离](/naict/guide/01-robot-and-stack/#机械臂和相机)

## 对照腕部录像和关节读数

在采集用的电脑上运行下面的命令。看完第一回合，把 `--episode-index 0` 改成 `--episode-index 1` 再看第二回合。

```bash
lerobot-dataset-viz \
  --repo-id team_demo/pickup_v1 \
  --episode-index 0 \
  --display-compressed-images
```

这里的 `--episode-index` 要显式填写。`--display-compressed-images` 让查看器用压缩图像显示，原始视频不会改变。先看一遍正常速度，再停在夹爪闭合前后检查这几件事。

- 相机画面是否对应正确视角，左右腕有没有互换；
- 物体是否在画面内、是否被机械臂或手遮挡；
- 抓取是否夹稳，搬运路径是否平顺，放置是否到位；
- 是否有无效转动、碰撞、复位动作或明显卡顿；
- 回合开始/结束是否干净，是否混入上一回合的复位过程。

假设最终录了 30 回合，第 3、7、12 次夹空，第 9 次手挡住镜头。先在原数据集里逐个确认。第 7 次对应索引 **6**，四次合起来是 `[2, 6, 8, 11]`。如果你抄的是查看器里的索引，直接用，别再减一次。

## 真机回放前的准备

`lerobot-dataset-viz` 只看记录。`examples/alohamini/replay_bi.py` 会把记录的动作发给真机。平时筛数据用前者就够了。真要重放时，先按现场要求检查场地、设备型号、校准和起始姿态，确认两侧活动范围内无人、急停可用。老教程里的 `so100_follower` 和 `/dev/arm_follower` 属于另一套设备，不能拿来代替这套 AlohaMini 配置。

## 删除问题回合：另存新数据集

下面用虚构的四个索引演示。只在你的录像确实对应这些问题时才用这组数字。命令会另存为 `pickup_v1_clean`，原始的 `pickup_v1` 留着对照。

```bash
lerobot-edit-dataset \
  --repo_id team_demo/pickup_v1 \
  --new_repo_id team_demo/pickup_v1_clean \
  --operation.type delete_episodes \
  --operation.episode_indices "[2, 6, 8, 11]"
```

另存后查新目录下 `meta/info.json` 的 `total_episodes`，这个例子应该剩 26 个。回合会重新编号。再开一次查看器，把 `--repo-id` 改成 `team_demo/pickup_v1_clean`，抽查开头、结尾和删掉的位置附近。

## 哪些数据集可以合并

课程列出三类合并动机：

1. **换光照和背景**。同样的抓放动作，换一块桌垫再录一组。留几次新背景下的示范做验证，看看换背景后还能不能抓准。
2. **丰富技能组合与长时序任务**：把包含不同子技能的数据集合并，学习“拾起—移动—放置”等复合流程的过渡策略。
3. **增量式数据积累**：今天录 50 条成功轨迹，明天优化遥操后再录 50 条更平滑轨迹，把新旧数据合成更大训练池重新训练。

假设又录了一组右后角的示范，另存为 `team_demo/pickup_extra`。把它和刚整理的 26 回合合并到 `team_demo/pickup_v2`。

```bash
lerobot-edit-dataset \
  --new_repo_id team_demo/pickup_v2 \
  --operation.type merge \
  --operation.repo_ids "['team_demo/pickup_v1_clean', 'team_demo/pickup_extra']"
```

`--operation.repo_ids` 列出输入，`--new_repo_id` 指定输出。合并前先比两份 `meta/info.json` 的帧率、相机名、动作维度和关节顺序。还要看一眼录像，确认同一侧夹爪、同一任务、镜头没有挪过。合并后在两批交界处各看一回合。

## 给 am_act 选前视和右腕画面

保留两路画面只会改变模型能看到什么。动作里如果还包括左臂，删掉左腕视频也不会让模型停止输出左臂指令。

只练普通 ACT 可以跳过这步，直接用 `pickup_v1_clean`。想试纯视觉的 `am_act`，再从整理好的数据另存一份。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.scripts.create_alohamini_visual_only_dataset \
  --source "${HF_LEROBOT_HOME:-$HOME/.cache/huggingface/lerobot}/team_demo/pickup_v1_clean" \
  --target "${HF_LEROBOT_HOME:-$HOME/.cache/huggingface/lerobot}/team_demo/pickup_v1_clean_visual_only" \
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

## 训练该用哪个目录？

- [ ] 原始目录保留 30 回合，删除列表里的 2、6、8、11 用的都是原始编号。
- [ ] 新目录里有 26 回合，能打开首尾两条。数量对不上就回查删除列表。
- [ ] 训练命令里的 dataset.root 指向清洗后的目录，摄像头名称与录制时一致。

接下来进入 [训练模型](/naict/guide/07-train-models/)，选择原生训练或 `am_act` 方法 2。
