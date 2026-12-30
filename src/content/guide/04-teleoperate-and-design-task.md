---
title: 遥操作与任务设计
description: 从主从位置跟随的原理出发，启动双臂遥操作，理解关键参数，并把一个可采集、可训练的任务按难度和四个示教时刻设计清楚。
order: 4
part: 操作
tags: [遥操作, 任务设计, 示教, 双臂, 参数说明]
duration: 45 分钟
updated: 2026-12-28
---

遥操作是整套备赛流程里最像“教机器人”的环节：你动主臂，从臂跟随，同时相机记录画面和关节状态。很多人一上来就录数据，结果任务目标含糊、场景总在变化、动作忽快忽慢，训练后很难复现。这一章先让遥操作跑通，再把任务设计的原则和“示教四时刻”落到操作上。

## 遥操作原理：位置跟随与关节映射

Leader 与 Follower 采用相同关节布局。系统持续读取 Leader 各关节位置，经过关节映射、运动约束和通信传输后，把目标关节位置发给 Follower；Follower 根据目标实时调整姿态，这就是位置跟随控制。整个链路是：

```text
操作者 → Leader 关节角 → PC 读取/映射 → WiFi/Ethernet → 树莓派 → Follower 关节目标
                                                   ↘ 相机与从臂状态回传 PC
```

因此，遥操作是否顺滑取决于：Leader 校准是否正确、PC 与树莓派网络是否稳定、`--fps` 是否与设备能力匹配、型号和 `--arm_profile` 是否一致。若 Leader 动而 Follower 不动，先查 host 是否启动、型号是否一致，再查从臂供电与端口。

## 启动双臂遥操作

先在树莓派端启动 host（保持终端运行）：

```bash
ssh pi5@<树莓派IP>
conda activate lerobot_alohamini
cd ~/lerobot_alohamini
python -m lerobot.robots.alohamini.alohamini_host \
  --robot_model alohamini2pro
```

`--robot_model` 必须与 PC 端一致；默认值是 `alohamini1`，所以高中组 `alohamini2pro` 设备必须显式写出。需要单独测试底盘和升降时，可加 `--no_follower`，不连接从臂。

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
| `--robot_model` | 机器人型号，默认 `alohamini1` | 两端必须一致，当前高中组主流程传 `alohamini2pro` |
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

## 任务设计：先窄后难

课程 4.2 节强调：一个数据集建议围绕单一任务目标采集，避免混入多种操作。先确定任务类型，例如抓取、搬运、分类整理、开关按钮、抽屉开合或物品放置。采集环境尽量稳定：桌面位置固定、相机安装牢固、光照均匀、背景简洁、避免遮挡。若希望模型有一定泛化能力，后续可适当改变物体位置、姿态或背景，但要在记录中注明变化。

任务难度按三档设计：

| 难度 | 典型任务 | 适合策略 |
| --- | --- | --- |
| 初级 | 固定位置抓取、固定位置放置、单一物体搬运 | ACT，先验证全流程 |
| 中级 | 随机位置抓取、不同姿态物体抓取 | 数据更多后再尝试更强模型 |
| 高级 | 双臂协同、多步骤连续操作、复杂场景 | π0.5 等泛化能力更强的模型 |

ACT 适合简单、重复性高的任务，场景稳定、动作一致有助于收敛；π0.5 可尝试随机位置、多物体、双臂协同和多步骤任务。课程示例中，ACT 做固定位置抓一个积木放到固定位置，不涉及底盘和升降；π0.5 可在地面随机位置抓取后移动并放下，可包含底盘和升降动作。初学者先用 ACT 跑通流程，再根据任务需要升级。

## 示教四时刻：接近、夹取、搬运、释放

无论是单臂还是双臂，一次抓放示范都可以拆成四个关键时刻：

1. **接近**：夹爪对准物体，手腕姿态稳定，避免多余转动。
2. **夹取**：夹爪合拢并确认夹稳，停留时间足够，避免刚碰到就抬。
3. **搬运**：路径平顺，速度均匀，避开桌面和其他物体；双臂交接时明确哪只手先松、哪只手先接。
4. **释放**：到达目标位置后先稳定再张开，确认物体落下后再撤臂。

示教时每个回合都尽量保持同样的节奏和路径；若某回合出现抓空、碰倒、无效转动或复位动作，记下回合号，后续筛选数据时删除。动作分解与模型学习可结合 [动作分块](/naict/#s2) 和 [模型对比](/naict/#models) 理解。

## 自检清单

- [ ] 能解释 Leader 如何映射到 Follower，以及网络、型号、校准各自影响什么。
- [ ] 能在树莓派启动 host，在 PC 启动 `teleoperate_bi.py`，并知道 `--fps`、`--remote_ip`、`--leader_id`、`--arm_profile` 的含义。
- [ ] 知道 `--no_leader` 与 `--no_robot` 分别用在什么测试。
- [ ] 任务只有一个目标，桌面、相机、光照、背景稳定。
- [ ] 每个示范都能指出接近、夹取、搬运、释放四个时刻。

接下来进入 [数据采集](/naict/guide/05-collect-data/)，把遥操作过程变成可训练的数据集。
