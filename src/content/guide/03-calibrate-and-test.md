---
title: 设备测试与校准
description: 从像素算出桌面距离，再把相机坐标换到机械臂底座。用三次测量区分零点偏差、比例错误和坐标轴装反。
order: 3
part: 操作
duration: 45 分钟
cover: /images/covers/03-calibrate-and-test.svg
coverAlt: 关节角度表盘与机械臂
updated: 2026-12-31
tags:
  - 设备测试
  - 机械臂校准
  - 舵机
  - 树莓派
  - 排错
draft: false
---
## 屏幕上的右边，究竟是机器人的哪边？

坐在队友对面，伸出右手，让他也伸右手。两个人都没伸错，指的却是桌子的两边。换到腕部相机和机械臂底座上，这个问题就变成了外参标定。

### 第一步，把像素换成毫米

拿张纸画一个小孔。物体到小孔的距离是 Z，偏离光轴的距离是 X。把成像平面画在小孔前面，距离写成 f，像点离画面主点的距离写成 u − c。两边的三角形相似，所以 (u − c) / f = X / Z。这里把成像平面上的长度都用像素表示。

假设水平焦距是 600 像素，主点在第 320 列，方块中心在第 350 列，深度是 400 mm。代进去，X = (350 − 320) × 400 / 600 = **20 mm**。同样的 30 个像素，深度变成 200 mm，就只差 10 mm。只报像素差，没法唯一确定空间距离。

焦距和主点属于**内参**。上面用的是去过畸变的针孔模型，深度沿光轴量。实际画面裁切或缩放后，主点和以像素为单位的焦距也要跟着换算。把 640 像素宽的整幅图等比缩到 320，偏差和焦距都减半，算出来仍然是 20 mm。

### 第二步，先转方向，再加上原点的位置

只看俯视图。纸上向右是底座 x 轴，向上是底座 y 轴。相机自己的 x 轴朝纸的上方，y 轴朝纸的左方。相机原点在底座坐标 (100, 50) mm。一个点在相机坐标里是 (20, 5) mm。

1. 从相机原点往相机 x 方向走 20 mm，在纸上是向上 20 mm。
2. 再往相机 y 方向走 5 mm，在纸上是向左 5 mm。
3. 加到原点上，得到 (100 − 5, 50 + 20) = **(95, 70) mm**。

写成式子就是 p底座 = R × p相机 + t。R 负责转方向，t 是相机原点在底座里的位置。这里 R 把 (x, y) 变成 (−y, x)。三维时再多一根轴，道理相同。

**自测**　方块在相机坐标里沿 x 轴又走了 3 mm。换到底座系，位移是多少？

答案是 (0, 3) mm。如果算出了 (100, 53)，你把原点的位置也算进了位移。两点相减，平移项正好抵消。

### 相机只歪了一度，为什么桌边更容易抓偏？

沿用刚才的俯视图。假设原点测得很准，坐标轴的方向却多转了 1°。把一支尺子的一端按在原点，绕它转动，离手越远的刻度扫过的距离越大。距原点 r 的点，垂直于原方向的误差是 r × sin 1°。

| 离原点的距离 | 方向偏 1° 带来的横向误差 |
| ---: | ---: |
| 50 mm | 0.87 mm |
| 200 mm | 3.49 mm |
| 400 mm | 6.98 mm |

如果夹爪内侧间距 36 mm，方块宽 30 mm，正对着夹时，中心向一侧最多只剩 3 mm 余量。桌子中间看不出的角度偏差，到了 200 mm 外就可能让一根指尖先撞上方块。这还没算方块自身的转角。

**怎样区分平移误差和角度误差？** 在原点左右等距离各画一个十字，记录预测点相对十字的偏移箭头。两个箭头大致同向等长，像是整体平移。箭头相反而且沿圆周切线方向，像是转角有偏差。要是都沿半径朝外，先核对尺度。最后用另一个距离的点复查，避免刚好在某一点把两种误差抵消。

### 第三步，腕部相机为什么更麻烦？

固定相机的支架没动，外参通常可以沿用。腕部相机跟着手走，固定的是相机相对于手腕的安装关系。要把图里的点换到底座下，先从相机换到手腕，再用**拍照那一刻**的关节角算出手腕相对于底座的位姿。用推理结束时的关节角去配旧照片，静止时很准，一动起来就偏。

AprilTag 能提供已知形状的角点。知道标签实际边长和相机内参后，可以估计标签相对相机的位姿。想知道相机在地图上的位置，还得知道标签在地图上的位姿。看到编号 7，只能说明认出了 7 号标签。

### 零点错了，还是比例错了？

把下面三列当作纸上标尺的读数，单位都是毫米。

| 真实位置 | 甲 | 乙 | 丙 |
| ---: | ---: | ---: | ---: |
| −50 | −42 | −40 | 50 |
| 0 | 8 | 0 | 0 |
| 50 | 58 | 40 | −50 |

甲总多 8，先查原点。乙离中心越远偏得越多，读数是真值的 0.8 倍，先查尺度。丙大小对了，符号反了，先看坐标轴方向。只量正中间那个点，乙和丙都能拿满分。校准完至少再找一个没参与校准的点复核。

## 接下来核对设备读数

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
