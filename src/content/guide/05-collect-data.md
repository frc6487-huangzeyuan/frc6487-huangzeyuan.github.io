---
title: 数据采集
description: 在双臂设备上只用右臂示教，核对每回合的起止点、相机画面和动作记录。
order: 5
part: 数据
tags: [数据采集, record_bi, Episode, meta, 数据集]
duration: 50 分钟
updated: 2026-12-30
---

从右爪开始接近方块时录起，夹稳提起后结束。等这一回合录完，再把方块放回起点。回看视频，最后几帧应该还能看到方块在夹爪里。

## 录制前准备

先确认树莓派端 host 已启动且终端保持运行（具体型号与相机配置见 [遥操作与任务设计](/naict/guide/04-teleoperate-and-design-task/)）：

```bash
ssh pi5@<树莓派IP>
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.robots.alohamini.alohamini_host \
  --robot_model alohamini2pro
```

PC 端激活同一环境，确认 Leader 已校准、相机画面正确、桌面物体位置固定，再开始录制。建议先用 1–2 个回合试录，检查视频和关节数据是否正常，再录完整批次。

## 录制命令与参数逐项解释

`record_bi.py` 会按双臂设备的配置录制。只练右臂时，先检查左臂记录，确认没有混入另一套抓取动作。这里把任务命名为 `pickup`，第 9 章评估也用这个名字。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python examples/alohamini/record_bi.py \
  --dataset <队伍>/<数据集名> \
  --num_episodes 30 \
  --fps 30 \
  --episode_time 20 \
  --reset_time 10 \
  --task_description "pickup" \
  --remote_ip <树莓派IP> \
  --robot_model alohamini2pro \
  --leader_id <队伍>_leader_bi \
  --arm_profile am-leader-6dof \
  --push_to_hub false
```

| 参数 | 含义 | 实践要点 |
| --- | --- | --- |
| `--dataset` | 数据集名称，格式 `<队伍>/<数据集名>` | 不同任务/批次用不同名字，避免覆盖 |
| `--num_episodes` | 本次录制回合数 | 建议先小批量试录；完整数据集经验值 30–50 回合 |
| `--fps` | 采集帧率，默认建议 30 | 尽量与相机帧率一致，避免掉帧/时间戳错位 |
| `--episode_time` | 单回合最长录制秒数 | 按任务时长留余量，超时会自动结束本回合 |
| `--reset_time` | 回合间重置等待秒数 | 留足时间把物体和机械臂复位 |
| `--task_description` | 任务文字描述 | 训练与评估时保持一致，简短明确，如 `"pickup"` |
| `--remote_ip` | 树莓派 IP | 必须替换成当前机器人 IP |
| `--robot_model` | 机器人型号 | 与树莓派端一致，`alohamini2pro` |
| `--leader_id` | 主臂 ID | 与校准文件和遥操作一致 |
| `--arm_profile` | 主臂配置 | 双臂 6 自由度用 `am-leader-6dof` |
| `--push_to_hub` | 是否上传 Hugging Face Hub | 课堂一般填 `false`，本地保存 |

讲义在续录示例里还出现过 `--leader_id am_leader_bi`，与首次录制示例中的 `<队伍>_leader_bi_0428` 形式不一致；这属于讲义自身示例命名不统一。实际以你校准文件对应的 ID 为准，全程保持一致。

## 快捷操作与异常回合

录制过程中可用键盘控制回合：

- **右方向键**：提前结束当前回合的录制，进入下一个采集回合的环境重置步骤。适合任务提前完成、不想等到 `--episode_time` 的情况。
- **左方向键**：终止当前回合的录制，并回到当前采集回合的环境重置步骤。发现失误时用它，不要把废回合当成有效示范。

课程还给出 `--resume` 用于中断后继续录制。例如原计划录 30 个回合但中途断电，可用同一数据集名追加：

```bash
python examples/alohamini/record_bi.py \
  --dataset <队伍>/<数据集名> \
  --num_episodes 10 \
  --fps 30 \
  --episode_time 45 \
  --reset_time 8 \
  --task_description "pickup" \
  --remote_ip <树莓派IP> \
  --robot_model alohamini2pro \
  --leader_id <队伍>_leader_bi \
  --arm_profile am-leader-6dof \
  --push_to_hub false \
  --resume
```

已有 20 回合时，续录 `--num_episodes 10` 会再录 10 回合，合计 30 回合。核对 `--dataset` 的完整名称，包括时间戳，以免另建数据集。

## 数据集目录与 meta/info.json

数据集默认保存在 `~/.cache/huggingface/lerobot/<队伍>/<数据集名>/`。先看目录结构，再读元信息：

```bash
ls ~/.cache/huggingface/lerobot/<队伍>/<数据集名>/
cat ~/.cache/huggingface/lerobot/<队伍>/<数据集名>/meta/info.json
```

`meta/info.json` 描述数据集的组成结构、特征、视频编码配置和存储路径，是加载和训练时定位数据的依据。关键字段：

| 字段 | 含义 |
| --- | --- |
| `total_episodes` | 数据集包含的回合数 |
| `total_frames` | 所有回合的总帧数 |
| `total_tasks` | 任务数量；一个数据集可包含多个任务，建议保持单一任务 |
| `chunks_size` | 每个 chunk 最多保存的帧数，超过后生成新 chunk 文件 |
| `data_path` | Parquet 数据文件路径模板，如 `data/chunk-{chunk_index:03d}/file-{file_index:03d}.parquet` |
| `video_path` | 视频路径模板，按 `video_key` 区分相机，如 `videos/{video_key}/chunk-.../file-....mp4` |
| `robot_type` | 采集数据集所用机器人类型，例如 `alohamini_client` |
| `splits` | 数据划分，如 `"train": "0:49"` 表示训练集为 episode 0–48（左闭右开） |

`total_episodes` 与 `total_frames` 能帮你快速核对录制是否完整：计划 30 回合，如果只看到 12 回合，先查是否提前中断或写到了另一数据集。`total_frames / total_episodes / fps` 可粗略估算平均回合时长，明显偏短或偏长都值得回放检查。

## 采集数量与质量底线

讲义第 8.3 节提到的 30–50 回合是参考量。先抽查两回合，右腕能不能看到指尖，前视能不能看到方块离桌？如果画面一直被挡住，先调相机再补录。

采集阶段还要记录批次信息：日期、任务描述、物体与初始位置、相机视角、设备型号、校准 ID、异常回合号。后面筛选和复盘都依赖这些记录；不要只在脑子里记。数据管理见 [数据集回放、可视化与整理](/naict/guide/06-inspect-and-manage-data/)，训练前先检查再使用。

## 常见问题

- **忘记先启动 host**：PC 端会一直连不上 `<树莓派IP>`。
- **`--episode_time` 太短**：回合被自动截断，模型学到半截动作；应按任务时长留余量。
- **重置时间不够**：下一回合开始时物体/机械臂还没复位，数据中混入过渡帧。
- **中途改动相机或桌面**：同一数据集内场景不一致，后续必须筛选或重录。
- **续录用错数据集名或 ID**：新建了空数据集或找不到校准文件。

## 自检清单

- [ ] 能逐项解释 `record_bi.py` 的 11 个参数。
- [ ] 知道右方向键与左方向键的区别。
- [ ] 能用 `--resume` 在原数据集上追加回合，并说明 `--num_episodes` 的含义。
- [ ] 能读懂 `meta/info.json` 中的回合数、帧数、任务数、路径模板和 splits。
- [ ] 已记录采集批次、异常回合与设备/校准信息。
