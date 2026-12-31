---
cover: /images/covers/09-evaluate-and-debug.svg
coverAlt: 夹爪与方块的位置偏差
title: 评估与排错
description: 换几个起点试夹，分开记录抓空、夹偏和提起后滑落。
order: 9
part: 评估
tags: [模型评估, evaluate_bi, 排错, 失败归因, 成功率]
duration: 55 分钟
updated: 2026-12-31
---

夹爪合上了，方块还在桌上。先从前视看方块有没有动过，再看右腕录像。两指落在方块同一侧，和夹住上沿后滑脱，补录时要改的动作不一样。

[第 01 章 · 从推理耗时算动作队列缺口](/naict/guide/01-robot-and-stack/#推理速度和动作频率)

## 评估流程与成功标准

桌上贴两个小标记，一个在中间，一个在右后角。每次只换方块起点，夹爪起始姿态、相机和检查点都保持一致。先说好怎么判，再按顺序试，别等看完录像才定标准。

练习时可以这样记一次成功：指定的手臂独立夹起方块，方块离桌后保持 3 秒没有滑落。3 秒是方便队内对比的约定。正式评测按当届赛题计分。

## 在 AlohaMini 上评估单臂夹取

`evaluate_bi.py` 按设备的完整动作顺序发指令。先在仿真或离线回放中检查两侧输出，尤其留意空闲臂。示教时左臂没动，不保证推理时也不动。发现意外动作时暂停上机，核对检查点和设备的关节顺序。

在树莓派的终端启动 host，已经启动就不用重复执行。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.robots.alohamini.alohamini_host \
  --robot_model alohamini2pro
```

在接机器人的本地 1 上，先退出遥操作和采集程序。下面沿用[第八章](/naict/guide/08-cloud-training/#只取回这次要试的模型)的解压目录。`002000` 是举例，换成实际下载的版本。若是本地训练，直接填完整的 `outputs/<运行名>/checkpoints/<步数>/pretrained_model`。

**模型从哪儿读，结果往哪儿写？** `--hf_model_id` 填本机模型目录。`--hf_dataset_id` 是新建的评估数据集标识，这里用 `team_demo/eval_pickup_a1`。再测一轮就换成 `team_demo/eval_pickup_a2`。不要写训练集的名字。

先在 PC 上核对当前版本的参数和文件，下面这段只做检查。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
MODEL=outputs/right_act_v1_a-002000/pretrained_model
ls "$MODEL/config.json"
python examples/alohamini/evaluate_bi.py --help
```

确认配置、两侧动作顺序、相机对应关系和停机方式后，再按现场要求做真机评估。下面这段会发出动作指令。命令明确关闭了评估数据上传，若现场版本不支持该开关，先确认它怎么处理上传，再运行。

```bash
read -rp "树莓派 IP: " ROBOT_IP
test -f "$MODEL/config.json" && python examples/alohamini/evaluate_bi.py \
  --num_episodes 3 \
  --fps 30 \
  --episode_time 20 \
  --task_description "pickup" \
  --hf_model_id "$MODEL" \
  --hf_dataset_id team_demo/eval_pickup_a1 \
  --dataset.push_to_hub false \
  --remote_ip "${ROBOT_IP:?请填写树莓派地址}" \
  --robot_id my_alohamini \
  --robot_model alohamini2pro
```

逐项解释：

| 参数 | 含义 | 注意 |
| --- | --- | --- |
| `--num_episodes` | 评估回合数，本例 3 次 | 至少多次重复，避免一次偶然成功/失败 |
| `--fps` | 目标节奏，本例按采集时的 30 Hz 设置 | 与设备/模型推理能力匹配，记录实际值 |
| `--episode_time` | 单回合最大执行秒数 | 到时结束，不会自动判断夹取是否成功 |
| `--task_description` | 任务描述 | 必须与训练数据集任务一致，例如 `"pickup"` |
| `--hf_model_id` | 训练完成的 Policy 模型目录，必填 | 指向 `.../checkpoints/<step>/pretrained_model` |
| `--hf_dataset_id` | 评估数据集标识 | 使用新的 `队伍/名称`，查看录像时用同一个标识 |
| `--remote_ip` | 树莓派 IP，默认 `127.0.0.1` | 换成当前机器人地址 |
| `--robot_id` | 机器人 ID | 用于标识本次评估机器人 |
| `--robot_model` | 机器人型号，默认 `alohamini1` | 必须与树莓派端一致，`alohamini2pro` |

这份 `evaluate_bi.py` 把 `--hf_dataset_id` 传给 `LeRobotDataset.create(repo_id=...)`。默认缓存下，结果在 `~/.cache/huggingface/lerobot/team_demo/eval_pickup_a1/`。脚本里的 `--dataset.push_to_hub` 默认开启，第七章设的 `--policy.push_to_hub=false` 只管训练模型，管不到这里。

## 单臂通用示例：lerobot-rollout

下面是对照用的另一套设备（SO-101）。AlohaMini 即使只练右臂，也继续用上面的 `evaluate_bi.py`，可直接跳到下一节。

```bash
conda activate lerobot_alohamini
lerobot-rollout \
  --strategy.type=base \
  --policy.path="${SO101_MODEL:?请先指定单臂设备自己的模型目录}" \
  --robot.type=so101_follower \
  --robot.id=arm_follower \
  --robot.port=/dev/arm_follower \
  --robot.cameras="{ wrist: {type: opencv, index_or_path: 2, width: 640, height: 480, fps: 30, fourcc: \"MJPG\"}, front: {type: opencv, index_or_path: 0, width: 640, height: 480, fps: 30, fourcc: \"MJPG\"}}" \
  --task="<任务描述>" \
  --duration=120
```

`--strategy.type=base` 表示基础自主执行；`--policy.path` 指向 `pretrained_model`；`--task` 必须与训练任务描述一致；`--duration` 是允许运行的总秒数。这里的 `so101_follower` 与 `/dev/arm_follower` 是教程旧版单臂配置，双臂机器人不要直接照抄端口与类型。推理策略差异可回看 [推理策略](/naict/#rtc) 与 [模型对比](/naict/#models)。

## 评估后查看推理数据

评估过程会生成新数据集，记录摄像头观测、机械臂关节运动、底盘状态和策略输出动作。用与数据检查相同的工具查看：

```bash
lerobot-dataset-viz \
  --repo-id team_demo/eval_pickup_a1 \
  --episode-index 0 \
  --display-compressed-images
```

这次录了 3 回合，依次把索引改为 `0`、`1`、`2`。先记有没有离桌，再看保持了多久。如果夹起来又滑落，回到手指刚闭合的那几帧找原因。

## 从失败的那一帧查起

用同一个检查点、同一侧手臂，在原起点和偏一点的起点各试几次。如果原位置能夹住，换位置总抓空，就先对照训练录像，看那一侧有没有录到。

| 现象 | 优先检查 | 可能原因 |
| --- | --- | --- |
| 抓空 | 腕部相机、夹爪开合、物体位置 | 视角遮挡、抓取点偏离、训练集缺少该位置、夹爪未夹稳 |
| 滑落 | 夹取深度、夹爪闭合、搬运速度 | 夹爪只碰到边缘、动作过快、物体表面/重量导致夹不牢 |
| 方块被推开 | 合爪前两指的位置、下降高度 | 两指没对准中心，一侧先碰到方块 |
| 放置偏移 | 目标位置、释放时机、搬运路径 | 示教放置点不一致、释放过早/过晚、相机位移 |
| 超时 | `--episode_time`、动作停滞/抖动 | 模型陷入无效动作、推理卡顿、任务本身超出能力 |

如果中间位置和右后角各试 3 次，分别成功 3 次和 0 次，记录就写“中间 3/3，右后角 0/3”。只报合计 50%，下一轮就不知道该补哪里。这里是记法示例，次数少也别急着给模型下结论。

## 常见问题排查清单

- **端口/连接**：PC 连不上树莓派，检查 IP、同一网络、host 是否运行、`--remote_ip` 是否填错。
- **权限**：`/dev/am_*` 不存在或串口无权限，检查 udev 规则、`dialout` 组和重新登录。
- **校准漂移**：机器人动作方向或范围异常，检查 Leader/从臂校准文件是否匹配当前 ID，必要时重校准。
- **相机映射左右互换**：回放时左腕显示右侧画面，核对 `wrist_left`/`wrist_right` 设备节点与配置，重新采集或修正配置后再评估。
- **掉帧/延迟**：检查 `--fps` 是否超过设备能力、网络是否拥塞、相机数量是否过多；推理慢时观察是否出现动作停顿。
- **换了任务文字却没反应**。`pickup` 便于追溯数据。普通 ACT 没有语言输入时，修改文字不会让夹爪改抓另一种颜色。

## 下一轮该补哪种示范？

- [ ] 每个起点都记了成功次数和总次数，超时也计入总数。
- [ ] 回放失败回合，记下第一次偏离的位置。闭爪前已经偏了就查接近路线，抬起后才掉就看闭爪和抬升时机。
- [ ] 选最常出错的一个起点，只改一个条件，保留原模型在同一起点的结果作对照。

评估稳定后，按 [比赛日流程与检查表](/naict/guide/10-competition-day/) 做赛前准备。
