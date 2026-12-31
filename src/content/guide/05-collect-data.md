---
cover: /images/covers/05-collect-data.svg
coverAlt: 取景框中的夹爪和方块
title: 数据采集
description: 在双臂设备上只用右臂示教，核对每回合的起止点、相机画面和动作记录。
order: 5
part: 数据
tags: [数据采集, record_bi, Episode, meta, 数据集]
duration: 50 分钟
updated: 2026-12-31
---

先录两次，回放后再决定要不要继续。下面用 `team_demo/pickup_v1` 举例，这是虚构的数据集名。换成自己的名字后，第六章看录像、第七章训练也跟着改。任务描述统一用 `pickup`。

从右爪开始接近方块时录起，夹稳提起后结束。等这一回合录完，再把方块放回起点。回看视频，最后几帧应该还能看到方块在夹爪里。

[第 01 章 · 用四帧数据区分观测和动作](/naict/guide/01-robot-and-stack/#从遥操作到数据集)

## 录制前准备

在树莓派已经登录的终端启动 host。上一章的 host 还在运行就不用重开。下面按 `alohamini2pro` 举例，型号以设备为准。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.robots.alohamini.alohamini_host \
  --robot_model alohamini2pro
```

在遥操 PC 上先退出 `teleoperate_bi.py`，让出串口。确认左臂停在工作区外，右腕能同时看到两根手指。按提示输入树莓派地址和第三章用的主臂 ID。新开终端后要重新填这两项。

```bash
read -rp "树莓派 IP: " ROBOT_IP
read -rp "校准时的主臂 ID: " LEADER_ID
```

## 录制命令与参数逐项解释

下面录两回合，每回合最多 20 秒，中间留 10 秒复位。时间是这次练习的示例值。右手完成夹取，双臂接口照常记录两侧。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python examples/alohamini/record_bi.py \
  --dataset team_demo/pickup_v1 \
  --num_episodes 2 \
  --fps 30 \
  --episode_time 20 \
  --reset_time 10 \
  --task_description "pickup" \
  --remote_ip "${ROBOT_IP:?请先填写树莓派地址}" \
  --robot_model alohamini2pro \
  --leader_id "${LEADER_ID:?请先填写主臂ID}" \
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
| `--push_to_hub` | 是否上传 Hugging Face Hub | 本例显式填 `false`，避免录完后自动上传 |

校准时用的 `--leader_id` 要一直沿用。改的是数据集名时，主臂 ID 不用跟着改。

## 快捷操作与异常回合

盯着终端里的阶段提示，第一次录制尤其容易把复位也录进去。

- **夹住了**。提起方块，留几帧能看清方块离桌的画面。按 → 结束录制，等终端进入 `RESET` 再把方块放回去。
- **夹偏了**。在录制时按 ← 放弃这一回合。等重置结束后看终端是否提示丢弃，再重录。不要把这次算进已保存的回合数。
- **录完了**。等保存结束、程序正常退出，再看 `meta/info.json`。倒计时归零时，视频可能还没写完。

### 看过两回合，再决定是否续录

按[第六章的看录像方法](/naict/guide/06-inspect-and-manage-data/#对照腕部录像和关节读数)分别看索引 0 和 1。右腕看不见指尖就先查相机。视角没问题、空闲臂也没有跟着动，再用同一终端追加 28 回合。

```bash
python examples/alohamini/record_bi.py \
  --dataset team_demo/pickup_v1 \
  --num_episodes 28 \
  --fps 30 \
  --episode_time 20 \
  --reset_time 10 \
  --task_description "pickup" \
  --remote_ip "${ROBOT_IP:?请先填写树莓派地址}" \
  --robot_model alohamini2pro \
  --leader_id "${LEADER_ID:?请先填写主臂ID}" \
  --arm_profile am-leader-6dof \
  --push_to_hub false \
  --resume
```

`--resume` 后面的 `--num_episodes` 填还要录多少。已经保存 2 回合，再录 28 回合，最后是 30 回合。若中断过，先查实际保存了多少，再算剩余量。

## 数据集目录与 meta/info.json

下面按默认缓存目录检查。设过 `HF_LEROBOT_HOME` 的同学直接用自己的目录。

```bash
DATA="${HF_LEROBOT_HOME:-$HOME/.cache/huggingface/lerobot}/team_demo/pickup_v1"
ls "$DATA"
cat "$DATA/meta/info.json"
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

## 先回放两条，再录剩下的 28 条

- [ ] 打开第 0、1 回合，前视和右腕画面都能从头放到尾。
- [ ] 拖到闭爪那一帧，腕部画面里的方块在两指之间，前视随后能看到它离桌。
- [ ] 两条都可用时，确认 meta/info.json 中 total_episodes 为 2，再续录 28 条。若有抓空或黑屏，先重录问题回合。
