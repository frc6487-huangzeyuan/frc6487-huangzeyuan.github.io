---
cover: /images/covers/03-calibrate-and-test.svg
coverAlt: 关节角度表盘与机械臂
title: 设备测试与校准
description: 看舵机 ID 和位置读数，查缺失的设备，再核对左右臂各自的校准文件。
order: 3
part: 操作
tags: [设备测试, 机械臂校准, 舵机, 树莓派, 排错]
duration: 45 分钟
updated: 2026-12-31
---

左臂少报一个舵机 ID，和整条左臂都没读数，查法不同。前者先核对缺的是哪一节，后者先查供电、串口和权限。等左右两边的 ID 都齐了，再做校准。

[第 01 章 · 关节零位、运动学和相机坐标](/naict/guide/01-robot-and-stack/#机械臂和相机)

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
hostname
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
read -rp "主臂校准 ID: " LEADER_ID
python examples/alohamini/teleoperate_bi.py \
  --leader_id "${LEADER_ID:?请填写主臂ID}" \
  --arm_profile am-leader-6dof \
  --no_robot
```

先看终端提示的是左侧还是右侧。`--no_robot` 只检查主臂，`--leader_id` 用来找到这套主臂的校准文件。`am-leader-6dof` 对应这里示范的主臂型号。

先按设备说明摆好中位，再按提示分别记录两侧关节和夹爪的行程。左右两边安装方向可能相反，别靠“往上拉”判断夹爪开合。看实际开口、终端读数和设备限位，遇到阻力先停。完成后确认两边的文件都写出来了。

## 从臂校准与校准文件

机器人端从臂通常出厂已校准，正常情况下在 host 启动提示按 Enter 使用即可。若确实需要重新校准，有两种方式：启动 `alohamini_host` 时在检测提示处按 `c`，方法与主臂一致；或在树莓派上单独运行：

```bash
python -m lerobot.robots.alohamini.alohamini_calibrate --robot_model alohamini2pro
```

校准结果以 JSON 保存在 `~/.cache/huggingface/lerobot/calibration/`。PC 端主臂位于 `teleoperators/so_leader/<leader_id>_left.json` 和 `..._right.json`；树莓派端从臂位于 `robots/so_follower/` 下对应 ID 的 JSON。重校准前先备份。主臂换了 ID，第四、五章里的 `--leader_id` 一起改。评估用的是机器人端的 `--robot_id`，两者用途不同。

## 常见问题

- **只查了 PC 没查树莓派**：Leader 在线不代表从臂、底盘、升降在线，两边都要查。
- **左右别名接反**：校准时看起来能动，但腕部相机左右与动作不对应；用 `udevadm` 序列号核对。
- **夹爪开合和预期相反**。先核对当前提示的左右侧、主臂型号和校准文件。关节范围以当前设备的校准提示为准，别强行扳动关节。
- **重校准后仍用旧 ID**：文件不匹配会报校准缺失或沿用旧参数。

## 遥操作前，先核对设备

- [ ] 左右 Leader 各有 7 个在线 ID。少了哪个，先查对应的线和供电。
- [ ] 树莓派上能找到两条从臂和五路相机，左右编号与实物相符。
- [ ] 升降归零后出现 `Lift axis homed to 0mm.`，两侧 Leader 的校准文件都已保存。

校准完成后进入 [遥操作与任务设计](/naict/guide/04-teleoperate-and-design-task/)；设备背景可回看 [认识设备与软件栈](/naict/guide/01-robot-and-stack/)。
