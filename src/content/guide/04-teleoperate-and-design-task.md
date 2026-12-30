---
title: 遥操作与任务设计
description: 选一侧机械臂，录下对准、合爪和提起的过程，回看方块有没有滑动。
order: 4
part: 操作
tags: [遥操作, 任务设计, 示教, 单臂夹取, 参数说明]
duration: 45 分钟
updated: 2026-12-30
---

如果左右臂都够得着，就选腕部画面更清楚的一侧。下面用右臂。把方块摆在右爪容易够到的位置，左臂停在工作区外。整批示范都用右臂，别录到一半换手。

## 遥操作原理：位置跟随与关节映射

Leader 与 Follower 采用相同关节布局。系统持续读取 Leader 各关节位置，经过关节映射、运动约束和通信传输后，把目标关节位置发给 Follower；Follower 根据目标实时调整姿态，这就是位置跟随控制。整个链路是：

```text
操作者 → Leader 关节角 → PC 读取/映射 → WiFi/Ethernet → 树莓派 → Follower 关节目标
                                                   ↘ 相机与从臂状态回传 PC
```

因此，遥操作是否顺滑取决于：Leader 校准是否正确、PC 与树莓派网络是否稳定、`--fps` 是否与设备能力匹配、型号和 `--arm_profile` 是否一致。若 Leader 动而 Follower 不动，先查 host 是否启动、型号是否一致，再查从臂供电与端口。

## 用双臂设备练右臂夹取

这里用的是 AlohaMini 的双臂接口。两侧仍按设备要求接好、校准。试录时看一下左臂有没有跟着动，尤其要注意它会不会挡住右腕镜头。

先在树莓派端启动 host（保持终端运行）：

```bash
ssh pi5@<树莓派IP>
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.robots.alohamini.alohamini_host \
  --robot_model alohamini2pro
```

这里按讲义中的 `alohamini2pro` 举例。PC 和树莓派要填同一型号。只测底盘和升降时可加 `--no_follower`，跳过从臂连接。

再在 PC 新开终端启动遥操作：

```bash
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python examples/alohamini/teleoperate_bi.py \
  --remote_ip <树莓派IP> \
  --leader_id <队伍>_leader_bi \
  --arm_profile am-leader-6dof \
  --robot_model alohamini2pro
```

关键参数含义如下：

| 参数 | 作用 | 注意 |
| --- | --- | --- |
| `--remote_ip` | 树莓派 IP，默认 `127.0.0.1` | 必须换成当前机器人 IP，PC 与树莓派同网 |
| `--leader_id` | 主臂设备 ID，默认 `so101_leader_bi` | 与校准文件、后续采集命令保持一致 |
| `--arm_profile` | 主臂关节配置，默认 `so-arm-5dof` | 双臂 6 自由度用 `am-leader-6dof` |
| `--robot_model` | 机器人型号，默认 `alohamini1` | 两端按机身型号填写 |
| `--fps` | 主循环频率，默认 30 | 相机/控制跟不上时不要盲目调高 |
| `--no_leader` | 不连接主臂 | 单独测试底盘和升降时用 |
| `--no_robot` | 不连接机器人本体 | 只做 Leader 校准或本地检查时用 |

连接成功后，可用按键控制底盘和升降；具体键位以现场屏幕提示和随队说明为准，不要凭猜测操作。遥操作前先清空桌面障碍，确认急停/断电方式，再小幅度试动。

## 单臂带相机的通用示例

教程 4.1.2.2 节给出了单臂 `lerobot-teleoperate` 带相机的通用示例，适合理解相机参数写法：

```bash
lerobot-teleoperate \
  --robot.type=so101_follower \
  --robot.port=/dev/arm_follower \
  --robot.id=arm_follower \
  --robot.cameras="{ wrist: {type: opencv, index_or_path: 2, width: 640, height: 480, fps: 30, fourcc: \"MJPG\"}, front: {type: opencv, index_or_path: 0, width: 640, height: 480, fps: 30, fourcc: \"MJPG\"}}" \
  --teleop.type=so101_leader \
  --teleop.port=/dev/arm_leader \
  --teleop.id=arm_leader \
  --display_data=true
```

这里的 `--robot.cameras` 是 JSON 字符串，每个键是相机逻辑名，`index_or_path` 是设备号或路径，`width/height/fps/fourcc` 定义采集格式。教程中的端口是旧版单臂别名，双臂设备请使用 `/dev/am_*` 和对应配置；相机逻辑名必须与后续数据集、策略配置一致。`--display_data=true` 会打开可视化窗口，便于确认画面。

## 怎样算夹住了

把前视和右腕画面并排放。先从前视里找出方块离桌的那一帧，再倒回去看右腕。

| 时刻 | 看哪里 | 出错时怎么查 |
| --- | --- | --- |
| 对准 | 方块在两指之间 | 总偏向同一边，先检查腕部相机有没有转动 |
| 合爪 | 两指接触方块的两侧 | 方块被推走，看看是不是一根手指先碰到了它 |
| 提起 | 方块跟着夹爪离开桌面 | 刚离桌就滑落，回看夹爪是不是只夹住了上沿 |

练夹取时，录到方块被稳稳提起就可以结束。需要放进盒子时，再用同一条臂完成搬运和松爪。只有题目确实需要双臂配合，才另外录交接，和单臂数据分开存。

## 自检清单

- [ ] 能解释 Leader 如何映射到 Follower，以及网络、型号、校准各自影响什么。
- [ ] 能在树莓派启动 host，在 PC 启动 `teleoperate_bi.py`，并知道 `--fps`、`--remote_ip`、`--leader_id`、`--arm_profile` 的含义。
- [ ] 知道 `--no_leader` 与 `--no_robot` 分别用在什么测试。
- [ ] 已从前视确认方块离桌，从腕部确认两指夹住方块。
- [ ] 同批示范使用同一侧，空闲臂没有碰到方块或遮住镜头。
