---
title: 评估与排错
description: 换几个起点试夹，分开记录抓空、夹偏和提起后滑落。
order: 9
part: 评估
tags: [模型评估, evaluate_bi, 排错, 失败归因, 成功率]
duration: 55 分钟
updated: 2026-12-30
---

夹爪合上了，方块还在桌上。先从前视看方块有没有动过，再看右腕录像。两指落在方块同一侧，和夹住上沿后滑脱，补录时要改的动作不一样。

## 评估流程与成功标准

课程 8.1 节把评估分为三步：

1. **启动机器人控制端**：在树莓派启动 `alohamini_host`，建立硬件通信。
2. **加载训练模型**：在推理 PC 加载检查点，配置与训练一致的任务描述和推理环境。
3. **执行并保存评估数据**：策略根据实时观测生成动作，机器人自主执行，同时把过程数据保存成新数据集，供后续可视化分析。

练习时可以这样记一次成功：指定的手臂独立夹起方块，方块离桌后保持 3 秒没有滑落。3 秒是方便队内对比的约定。正式评测按当届赛题计分。

## 在 AlohaMini 上评估单臂夹取

`evaluate_bi.py` 按设备的完整动作顺序发指令。先在仿真或离线回放中检查两侧输出，尤其留意空闲臂。示教时左臂没动，不保证推理时也不动。发现意外动作时暂停上机，核对检查点和设备的关节顺序。

树莓派端启动 host：

```bash
ssh pi5@<树莓派IP>
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.robots.alohamini.alohamini_host \
  --robot_model alohamini2pro
```

PC 端沿用双臂设备的评估入口，任务名与第 5 章一致。

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python examples/alohamini/evaluate_bi.py \
  --num_episodes 3 \
  --fps 20 \
  --episode_time 45 \
  --task_description "pickup" \
  --hf_model_id outputs/train/act_test/checkpoints/100000/pretrained_model \
  --hf_dataset_id /home/<用户>/.cache/huggingface/lerobot/<队伍>/eval_test \
  --remote_ip <树莓派IP> \
  --robot_id my_alohamini \
  --robot_model alohamini2pro
```

逐项解释：

| 参数 | 含义 | 注意 |
| --- | --- | --- |
| `--num_episodes` | 评估回合数，默认 1 | 至少多次重复，避免一次偶然成功/失败 |
| `--fps` | 策略推理与机器人控制频率（Hz），默认 20 | 与设备/模型推理能力匹配，记录实际值 |
| `--episode_time` | 单回合最大执行秒数 | 超时自动结束并记为超时，按任务时长设置 |
| `--task_description` | 任务描述 | 必须与训练数据集任务一致，例如 `"pickup"` |
| `--hf_model_id` | 训练完成的 Policy 模型目录，必填 | 指向 `.../checkpoints/<step>/pretrained_model` |
| `--hf_dataset_id` | 评估数据保存路径，必填 | 单独新目录/新数据集，避免覆盖训练数据 |
| `--remote_ip` | 树莓派 IP，默认 `127.0.0.1` | 换成当前机器人地址 |
| `--robot_id` | 机器人 ID | 用于标识本次评估机器人 |
| `--robot_model` | 机器人型号，默认 `alohamini1` | 必须与树莓派端一致，`alohamini2pro` |

课程参数表还提到 `--policy.push_to_hub` 默认 `false`，一般无需上传评估数据。

## 单臂通用示例：lerobot-rollout

教程 8.2 节给出单臂 `lerobot-rollout` 示例，适合理解通用评估入口：

```bash
conda activate lerobot_alohamini
lerobot-rollout \
  --strategy.type=base \
  --policy.path=/home/<用户>/lerobot_alohamini/outputs/train/act_test/checkpoints/last/pretrained_model \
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
  --repo-id <队伍>/eval_test \
  --display-compressed-images
```

注意 `--repo-id` 应与 `--hf_dataset_id` 对应的数据集标识一致；若命令行提示找不到，先用 `ls` 确认实际保存路径与 `meta/info.json`。逐回合对照成功标准，记录成功/失败、执行时长、失败阶段和异常动作，不要只看最终物体位置。

## 从失败的那一帧查起

用同一个检查点、同一侧手臂，在原起点和偏一点的起点各试几次。如果原位置能夹住，换位置总抓空，就先对照训练录像，看那一侧有没有录到。

| 现象 | 优先检查 | 可能原因 |
| --- | --- | --- |
| 抓空 | 腕部相机、夹爪开合、物体位置 | 视角遮挡、抓取点偏离、训练集缺少该位置、夹爪未夹稳 |
| 滑落 | 夹取深度、夹爪闭合、搬运速度 | 夹爪只碰到边缘、动作过快、物体表面/重量导致夹不牢 |
| 方块被推开 | 合爪前两指的位置、下降高度 | 两指没对准中心，一侧先碰到方块 |
| 放置偏移 | 目标位置、释放时机、搬运路径 | 示教放置点不一致、释放过早/过晚、相机位移 |
| 超时 | `--episode_time`、动作停滞/抖动 | 模型陷入无效动作、推理卡顿、任务本身超出能力 |

排查时遵循“每次只改一个变量”：先固定场景、物体起点、相机和检查点，只调整数据或训练参数中的一项，再在相同评估条件下复测；否则无法判断改进来自哪里。评估数据与训练数据不要混用同一目录，避免污染训练集。

## 常见问题排查清单

- **端口/连接**：PC 连不上树莓派，检查 IP、同一网络、host 是否运行、`--remote_ip` 是否填错。
- **权限**：`/dev/am_*` 不存在或串口无权限，检查 udev 规则、`dialout` 组和重新登录。
- **校准漂移**：机器人动作方向或范围异常，检查 Leader/从臂校准文件是否匹配当前 ID，必要时重校准。
- **相机映射左右互换**：回放时左腕显示右侧画面，核对 `wrist_left`/`wrist_right` 设备节点与配置，重新采集或修正配置后再评估。
- **掉帧/延迟**：检查 `--fps` 是否超过设备能力、网络是否拥塞、相机数量是否过多；推理慢时观察是否出现动作停顿。
- **任务描述不一致**：`--task_description` 与训练数据集任务不同，策略可能无法正确理解指令。

## 自检清单

- [ ] 评估前已写清可观察的成功标准，并固定场景与物体起点。
- [ ] 能解释 `evaluate_bi.py` 每个参数，`--hf_model_id` 指向 `pretrained_model`。
- [ ] 评估数据保存到新目录，未覆盖训练数据。
- [ ] 能用 `lerobot-dataset-viz` 查看评估过程并逐回合记录。
- [ ] 分开记录抓空、夹偏、滑落和超时，写明各起点的成功次数与总次数。

评估稳定后，按 [比赛日流程与检查表](/naict/guide/10-competition-day/) 做赛前准备。
