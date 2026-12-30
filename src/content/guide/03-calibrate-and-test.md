---
title: 设备测试与校准
description: 用电机状态命令、树莓派端口列表和 host 启动日志确认设备在线，再完成 Leader 主臂校准并理解校准文件的作用。
order: 3
part: 操作
tags: [设备测试, 机械臂校准, 舵机, 树莓派, 排错]
duration: 45 分钟
updated: 2026-12-28
---

设备能通电不代表可以采集。机械臂的舵机、树莓派上的从臂与相机、底盘和升降台，都要逐项确认在线；Leader 主臂还必须经过校准，系统才能把舵机编码器读数正确映射成关节角度。这一章按“先查在线状态，再做校准，最后核对文件”的顺序推进，并解释每类输出的含义。

## 检查 Leader 主臂状态

在遥操 PC 上激活环境、进入仓库，分别查询左右 Leader：

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python examples/debug/motors.py get_motors_states --port /dev/am_arm_leader_left
python examples/debug/motors.py get_motors_states --port /dev/am_arm_leader_right
```

`--port` 指定 udev 别名；成功时先看到 `Connected on port ...` 和 `Online IDs: [1, 2, 3, 4, 5, 6, 7]`，再输出表格。每个舵机占一行，主要字段含义如下：

| 字段 | 含义 | 怎么用 |
| --- | --- | --- |
| `POS` | 当前舵机编码器位置 | 与校准记录比较，判断是否在合理范围 |
| `OFF` | 相对零位的偏移 | 校准后用于把编码器值转成关节角 |
| `ANG` | 换算后的角度（度） | 直接看各关节姿态是否合理 |
| `TEMP` | 舵机温度 | 异常偏高时先停机散热，不要继续反复动作 |
| `VOLT` | 供电电压 | 明显偏低先查电池与供电线 |
| `PHASE` | 状态相位/错误标志 | 非正常值时结合舵机手册排查 |
| `ACC`、`CURR(MA)` | 加速度与电流 | 电流异常大可能堵转或机械卡住 |

输出里没有某个 ID、或 `POS` 全为 0/不动，先查接线、供电和串口权限。教程 3.1.1 节还给出单臂旧端口 `/dev/arm_leader`、`/dev/arm_follower` 的示例；高中组双臂流程以 `/dev/am_arm_leader_*` 与 `/dev/am_arm_follower_*` 为准，不要混用两套别名。

## 检查树莓派端口、从臂、底盘与升降

SSH 到树莓派后，先看设备节点：

```bash
ssh pi5@<树莓派IP>
ls /dev/am_*
```

正常应看到 2 个从臂（`am_arm_follower_left`、`am_arm_follower_right`）和 5 个相机（`am_camera_forward`、`am_camera_chest`、`am_camera_backward`、`am_camera_wrist_left`、`am_camera_wrist_right`）。少一个就检查 USB 线、供电和相机开关配置。然后查看从臂状态：

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python examples/debug/motors.py get_motors_states --port /dev/am_arm_follower_left
python examples/debug/motors.py get_motors_states --port /dev/am_arm_follower_right
```

课程指出，`/dev/am_arm_follower_left` 会同时输出左从臂、底盘舵机和升降平台舵机的状态（示例中 `Online IDs` 为 1–11），右从臂单独检查。看到 11 个 ID 都在线，说明从臂、底盘与升降的通信链基本正常。

接着单独测试底盘和升降，不让从臂参与。树莓派端启动 host：

```bash
python -m lerobot.robots.alohamini.alohamini_host \
  --robot_model alohamini2pro \
  --no_follower
```

`--no_follower` 表示不连接从臂，用于单独测试底盘和升降。启动时会检查校准文件并提示按 Enter 使用出厂校准；若按 `c` 则进入校准。升降归零日志里可看到 `lift_axis.home` 的电流、位置、`Stalled ... moved=True/False`，最终出现 `Lift axis homed to 0mm.` 才表示升降归零完成。若一直 `moved=False`，先查升降机构是否卡住、限位或供电是否正常。

## 校准原理与主臂步骤

舵机反馈的是编码器位置，而控制需要统一关节角度。校准就是建立“舵机编码器值 ↔ 关节零位”的对应关系，并记录每个关节的零位偏移与运动范围。首次使用、更换舵机或拆装机械结构后应重新校准；未校准会导致遥操作方向不对、动作范围异常或策略执行偏移。

主臂在 PC 端校准。用 `teleoperate_bi.py` 加 `--no_robot` 启动，只连 Leader：

```bash
python examples/alohamini/teleoperate_bi.py \
  --remote_ip <树莓派IP> \
  --leader_id <队伍>_leader_bi \
  --arm_profile am-leader-6dof \
  --no_robot
```

`--no_robot` 表示不连接机器人本体；`--leader_id` 是主臂设备 ID，`--arm_profile` 指定主臂配置（双臂 6 自由度用 `am-leader-6dof`）。首次启动会提示将左臂摆到运动范围中位并按 Enter；随后除 `wrist_roll` 外，每个关节以中位为标准各左右转 90°，末端夹爪往上拉到最大位置，再按 Enter 记录。右臂同理，按提示把右臂摆到中位，末端夹爪往下压尽，再完成各关节范围记录。提示中的 `so101_leader_bi_...` 只是讲义示例 ID，实际应使用自己设置的 ID，避免与别的队伍冲突。

## 从臂校准与校准文件

机器人端从臂通常出厂已校准，正常情况下在 host 启动提示按 Enter 使用即可。若确实需要重新校准，有两种方式：启动 `alohamini_host` 时在检测提示处按 `c`，方法与主臂一致；或在树莓派上单独运行：

```bash
python -m lerobot.robots.alohamini.alohamini_calibrate --robot_model alohamini2pro
```

校准结果以 JSON 保存在 `~/.cache/huggingface/lerobot/calibration/`。PC 端主臂位于 `teleoperators/so_leader/<leader_id>_left.json` 和 `..._right.json`；树莓派端从臂位于 `robots/so_follower/` 下对应 ID 的 JSON。重校准前可删除对应文件，或换一个新的 `--leader_id`；换 ID 后记得后续所有遥操、采集、评估命令同步更新，否则会找不到校准文件。

## 常见坑

- **只查了 PC 没查树莓派**：Leader 在线不代表从臂、底盘、升降在线，两边都要查。
- **左右别名接反**：校准时看起来能动，但腕部相机左右与动作不对应；用 `udevadm` 序列号核对。
- **校准中跳过 `wrist_roll`**：提示明确要求除 `wrist_roll` 外的关节都走完范围，夹爪要拉到最大/压尽。
- **重校准后仍用旧 ID**：文件不匹配会报校准缺失或沿用旧参数。

## 自检清单

- [ ] 左右 Leader 均显示 7 个在线 ID，字段无异常。
- [ ] 树莓派 `/dev/am_*` 有 2 从臂 + 5 相机。
- [ ] `--no_follower` 启动后升降能归零并显示 `Lift axis homed to 0mm.`。
- [ ] Leader 中位、关节范围、夹爪最大位置都按提示完成。
- [ ] 知道校准文件路径和重校准的两种方法。

校准完成后进入 [遥操作与任务设计](/naict/guide/04-teleoperate-and-design-task/)；设备背景可回看 [认识设备与软件栈](/naict/guide/01-robot-and-stack/)。
