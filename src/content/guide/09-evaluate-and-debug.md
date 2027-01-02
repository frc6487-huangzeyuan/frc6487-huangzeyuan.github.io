---
title: 评估与排错
description: 为什么看录像时预测得很准，自己抓就越走越偏？分清离线误差和闭环表现，再用同一组起点比较两个 checkpoint。
order: 9
part: 评估
duration: 55 分钟
cover: /images/covers/09-evaluate-and-debug.svg
coverAlt: 夹爪与方块的位置偏差
updated: 2026-12-31
tags:
  - 模型评估
  - evaluate_bi
  - 排错
  - 失败归因
  - 成功率
draft: false
---
## 每一步都只差一点，怎么最后差了半个方块？

拿一张纸画条直线，假设它就是示范里夹爪走过的路线。每隔一厘米画个点。现在我们来做两次测试。

第一次，每到一个点，都把笔尖放回线上，再按模型说的方向走一步。假设它每次都往右偏 1 mm。走了十次，记录上每次的横向误差都只有 1 mm，似乎还行。

第二次，不许把笔拿回去。下一步就从上一步落笔的地方开始。假如偏差方向一直没变，模型又不会往回修，十步以后就偏了 1 cm。方块要是只有 2 cm 宽，笔尖已经走到边上了（）

### 模型在考试的时候自己改了题目

第一种测试每一步都喂给模型示范里的观测，叫离线评估。第二种让模型执行动作，下一张图由刚才的动作决定，叫闭环评估。训练时相机总能看见位于画面中心的方块，自己跑到第三步，方块已经靠右。接下来要答的题，训练时可能一次都没见过。这就是模仿学习里常说的分布偏移。

偏差也不一定越积越大。假设每步仍会多走 1 mm，但策略能修正现有偏差的一半。起点误差是 0，随后是 1、1.5、1.75、1.875 mm。再往下算，误差会接近 2 mm。两种策略在示范线上迈出的第一步完全一样，区别全在离开那条线以后。

**回看哪一帧？** 假设第 80 帧合爪时夹空了。往前翻，第 60 帧目标已经偏到指尖外侧。再往前，第 52 帧腕部相机被挡住，前视画面还看得清。把第 51 到 60 帧的两路图、模型输出和实际关节读数并排看。输出已经往回修，读数却没跟上，先核对延迟和执行。读数紧跟指令，指令却一路向外，才去查输入图像和偏离后的示范。单看第 80 帧，很容易得出“再多录几条合爪”的结论。

[DAgger 论文](https://proceedings.mlr.press/v15/ross11a.html)讨论了这个问题。它让当前策略访问一些状态，再请专家给这些状态标注该怎么做，合并数据后重新训练。备赛时可以先在回放里找出常见的偏离，再由熟练队员从相似的起点示范怎样回正。这样补录借用了同一个思路，但没有完整实现 DAgger。

### 两个模型都成功六次，带哪一个去比赛？

下面是虚构的十次配对测试。每种摆法都给 A、B 各一次机会，重置物体后再换模型，交替安排谁先上。每列只统计满足上一列条件的回合。

| 版本 | 尝试 | 成功提起 | 运送时没掉 | 松爪后完全入框 |
| --- | ---: | ---: | ---: | ---: |
| A | 10 | 9 | 8 | 6 |
| B | 10 | 6 | 6 | 6 |

A 的全程成功率可以拆成 9/10 × 8/9 × 6/8 = 6/10。这里分母逐步变小，因为只有已经拿起来的方块才谈得上运送。无需假定三个阶段互相独立。B 看起来放得特别准，可它只有六次放置机会，剩下四次说不定恰好是最难的摆法。

**自测**　要是只有时间补录一个阶段，A 和 B 该补同样的数据吗？

我会先看 A 最后两次没入框的录像，区分松爪前就偏了，还是落下后弹出。B 则先看四次没提起来的录像。至于最终选谁，光凭这张表还选不出来。把十组起点逐一配对，看各自独有的失败集中在哪儿，再按实际任务要求复测。用来挑版本的这批场景已经参与了选择，最后报成绩时另留一批没看过的。

## 从纸面推演回到试夹录像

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
