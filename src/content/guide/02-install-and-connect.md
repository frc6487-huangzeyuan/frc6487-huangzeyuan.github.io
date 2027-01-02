---
title: 遥操 PC 环境部署与连接
description: 相机能出图，为什么抓的总是上一秒的位置？从传感器、时间戳和队列延迟讲到两台电脑之间怎样传数据。
order: 2
part: 准备
duration: 50 分钟
cover: /images/covers/02-install-and-connect.svg
coverAlt: 电脑与控制板之间的连接
updated: 2026-12-31
tags:
  - 环境部署
  - Ubuntu
  - Conda
  - udev
  - 连接检查
draft: false
---
## 相机 30 帧，控制 20 次，究竟听谁的？

假如一段录像里的方块从左往右移动，夹爪一直跟在它后面，差不多差了一个指头的距离。我把摄像头从 30 fps 换成 60 fps，能解决吗？

得先知道我们现在看到的是多久以前的方块。

### 一张照片从曝光到变成动作

下面是同一时钟下的一次虚构记录。拿纸把这五个时刻标在一条线上。

| 事件 | 时间 | 刚才花的时间去了哪儿 |
| --- | ---: | --- |
| 相机曝光 | 0 ms | 画面对应这一刻 |
| 电脑收到图片 | 25 ms | 读出、编码、传输 |
| 模型开始处理 | 65 ms | 前一批还没算完，排队等了 40 ms |
| 模型输出动作 | 115 ms | 推理用了 50 ms |
| 控制器收到动作 | 125 ms | 发指令用了 10 ms |

如果你只给模型的推理函数计时，会得到 50 ms。可指令到达时，照片已经拍完 125 ms 了，电机还没开始响应。假设目标相对相机以每秒 160 mm 匀速移动，125 ms 就走了 160 × 0.125 = **20 mm**。桌上的方块即使一动不动，腕部相机跟着夹爪走，也会产生相对运动。

### 帧率、延迟和吞吐量到底差在哪儿

假设曝光、传输、推理三个环节各用 20 ms，三个环节能同时处理不同的帧。第一帧走完要 60 ms，第二帧却可以在第 20 ms 就开始曝光。只要各环节不互相阻塞，从第 60 ms 起，每隔 20 ms 就能得到一次结果。

帧率告诉你每秒产生几张图，吞吐量告诉你每秒处理完几张，延迟告诉你其中一张从头走到尾花了多久。相机每秒发 30 张，程序每秒只处理 20 张，如果所有图片都排队又一张不丢，一秒后就积了大约 10 张。再过一秒呢？即使每次推理耗时从来没变，肉眼看起来也会越来越卡。

实时控制可以考虑取最近一帧，记录训练数据时却得保留时间关系，丢了帧也要能查出来。用多帧历史的模型还要核对帧间隔。把队列里任意三张图拼起来，未必就是训练时那段历史。

### 为什么回放里偶尔会少掉整个合爪动作？

设相机每 50 ms 取样一次，曝光很短。第 0、50、100 ms 各拍了一张。手指在第 55 ms 碰到方块，在第 90 ms 已经滑开。三张照片里哪张能证明发生过接触？

一张都不能。即使每帧都准时到达，35 ms 的接触仍可能整个落在两次采样之间。把录像放慢十倍也找不回这段过程。若关节电流每 10 ms 记录一次，倒可以回头查第 60 到 90 ms 的变化，再结合另一个视角判断。电流变化也可能来自加速或摩擦，不能单凭一个尖峰断定碰到了方块。

还有一种情况，接触拍到了，边缘却拖成了一条线。假设指尖在图像中每秒扫过 600 像素，曝光 10 ms 就走过约 6 像素。即使把帧率提高一倍，只要曝光时间没变，单帧里的拖影仍约为 6 像素。缩短曝光有助于看清边缘，也会减少进光量。检查回放时先区分缺帧、采样太稀和单帧模糊。

### 两台电脑的时间能直接相减吗？

树莓派说它在 10:00:00.200 发出了图像，电脑说 10:00:00.180 就已经收到了。直接相减会得到 −20 ms。这个负数提醒我们，两台机器的时钟可能没有对齐。

先拿同一个事件对表。假设确认电脑的钟比树莓派慢 35 ms，那电脑读数换到树莓派时间就是 215 ms，这趟才是 15 ms。没有对过表时，可以分别在各自机器上量本地耗时，别拿两个不同起点的计时器硬减。

### 留给你的三条记录

三次推理都用了 40 ms，开始推理时图片分别已经拍了 20、70、120 ms。忽略后面的传输，输出动作时照片各有多旧？你会先查显卡还是先查队列？

**核对**　60、110、160 ms。每次多出来的 50 ms 都出现在推理开始前。先查画面到达的时间、队列长度和取帧方式。如果收到时就已经很旧，才往相机和网络方向继续找。

## 把这条链路接起来

插上两条主臂的数据线，电脑可能会列出 `ttyACM0` 和 `ttyACM1`，也可能是 `ttyUSB0` 和 `ttyUSB1`。末尾的数字表示枚举顺序，不能据此判断左右。下面用 `ttyACM` 举例，实际名称看这台电脑的输出。

[第 01 章 · SSH、终端和 Python 解释器](/naict/guide/01-robot-and-stack/#开发环境)

## Ubuntu 基础工具与显卡驱动

### 赛场电脑已经装过环境，先看这几行

在本地台式机上打开 Ubuntu 终端。已经装好环境的机器，先做下面的检查，不必从头装一遍。

```bash
hostname
nvidia-smi
conda env list
```

找到 `lerobot_alohamini` 后再执行：

```bash
conda activate lerobot_alohamini
which python
python -c "import torch, lerobot; print(torch.__version__, torch.cuda.is_available())"
ls -l /dev/am_arm_leader_*
```

- `nvidia-smi` 能列出 3060，Python 却打印 `False`，先对照解释器路径和当前环境装的 PyTorch。两处都正常再训练。
- 串口别名已配置就直接核对左右，进入[设备测试与校准](/naict/guide/03-calibrate-and-test/)。缺别名时先看下面的接线和 udev 部分。
- 连 `conda` 都找不到，先问一下赛场电脑用的是什么环境。统一管理的电脑不要在比赛前临时升级系统或更换驱动。

### 从空白 Ubuntu 环境开始

以下步骤留给赛前自备的开发电脑。先按电脑的 Ubuntu 版本确认显卡驱动，再安装需要的基础工具。驱动和 [PyTorch 能否调用 CUDA](https://docs.pytorch.org/docs/main/generated/torch.cuda.is_available.html) 分开检查。

```bash
sudo apt update
sudo apt install build-essential g++ cmake openssh-client git git-lfs curl wget
```

## Miniconda 与 LeRobot 环境

下面按 x86-64 版 Ubuntu 举例。已有 Conda 的电脑从 `cd ~` 开始。已有课程仓库就进入原目录，别重复克隆。

```bash
mkdir -p ~/miniconda3
wget https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-x86_64.sh -O ~/miniconda3/miniconda.sh
bash ~/miniconda3/miniconda.sh -b -u -p ~/miniconda3
rm ~/miniconda3/miniconda.sh
~/miniconda3/bin/conda init bash
source ~/.bashrc

cd ~
git clone https://gitee.com/kuaweishuren/lerobot_alohamini
cd ~/lerobot_alohamini
conda create -y -n lerobot_alohamini python=3.12
conda activate lerobot_alohamini
pip install -i https://pypi.tuna.tsinghua.edu.cn/simple -e ".[all]"
pip install pyzmq feetech-servo-sdk
conda install -y ffmpeg=7.1.1 -c conda-forge
pip install opencv-python-headless==4.12.0.88
```

`-e ".[all]"` 表示以可编辑方式安装仓库及全部可选依赖，后续修改代码会直接生效；`pyzmq` 与 `feetech-servo-sdk` 用于 PC 与机器人端通信和舵机控制；`ffmpeg=7.1.1` 与 `opencv-python-headless` 是视频读写依赖。克隆地址来自讲义；如果课堂提供的镜像或内网仓库不同，以现场地址为准，不要自行替换成不明来源的 fork。

装好后用同一个 Python 检查安装路径和依赖。`python -m pip show lerobot` 的可编辑项目路径应指向刚才克隆的仓库。

```bash
which python
python --version
python -m pip show lerobot
python -c "import lerobot, cv2, zmq"
```

## x11 检查

在本地桌面打开终端，检查图形会话类型。远程 SSH 窗口里的结果不能代表本地桌面。

```bash
echo "$XDG_SESSION_TYPE"
```

课程的演示环境用 X11。如果你的桌面显示 `wayland`，先实际看看预览能否打开、录制窗口能否收到方向键。两项正常就继续。若键盘监听确实有问题，再按现场电脑的配置选用可用的 Xorg 会话。

## Leader 接线、供电与 udev 端口别名

主臂的 USB 数据线接遥操 PC。不同批次的供电方式可能不同。接电前逐项核对机身、电源适配器和随箱接线图，标识对不上的请现场老师确认。串口提示权限不足时，先用 `ls -l` 查看所属组。设备属于 `dialout`、当前用户又不在组里时，才需要在有管理权限的机器上执行：

```bash
sudo usermod -a -G dialout $USER
```

该命令需要重新登录或重启后才对当前会话完全生效。接着确认两个串口设备并读取序列号，把左右主臂固定成别名：

```bash
ls /dev/ttyACM*
udevadm info --attribute-walk --name=/dev/ttyACM0 | awk -F'"' '/ATTRS{serial}/{print $2; exit}'
udevadm info --attribute-walk --name=/dev/ttyACM1 | awk -F'"' '/ATTRS{serial}/{print $2; exit}'
```

先核对左、右序列号，不能留空或重复。若左臂对应 `ttyACM1`，下面的两个端口就要互换。已有 `90-mydevice.rules` 时先对照原文件，保留其他设备的规则。下面只给还没有这份文件的机器新建。

```bash
LEFT_SERIAL=$(udevadm info --attribute-walk --name=/dev/ttyACM0 | awk -F'"' '/ATTRS{serial}/{print $2; exit}') && \
RIGHT_SERIAL=$(udevadm info --attribute-walk --name=/dev/ttyACM1 | awk -F'"' '/ATTRS{serial}/{print $2; exit}') && \
[ -n "$LEFT_SERIAL" ] && [ -n "$RIGHT_SERIAL" ] && [ "$LEFT_SERIAL" != "$RIGHT_SERIAL" ] && \
[ ! -e /etc/udev/rules.d/90-mydevice.rules ] && \
sudo tee /etc/udev/rules.d/90-mydevice.rules >/dev/null <<EOF
SUBSYSTEM=="tty", ATTRS{serial}=="${LEFT_SERIAL}", SYMLINK+="am_arm_leader_left"
SUBSYSTEM=="tty", ATTRS{serial}=="${RIGHT_SERIAL}", SYMLINK+="am_arm_leader_right"
EOF
sudo udevadm control --reload-rules
sudo udevadm trigger
ls /dev/am*
```

正常情况下 `ls /dev/am*` 会显示 `am_arm_leader_left` 与 `am_arm_leader_right`。如果拔插后顺序变化，别名仍应保持不变；若没有出现，先看序列号是否读空、规则文件是否写入了换行，再检查用户是否在 `dialout` 组。

## 连接树莓派与相机

树莓派上电后连接 5 GHz Wi-Fi，查看其 IP；PC 与树莓派需在同一网络。先在 PC 上 `ping`，再尝试 SSH：

```bash
read -rp "树莓派 IP: " ROBOT_IP
ping -w 5 "${ROBOT_IP:?请填写地址}"
ssh "pi5@$ROBOT_IP"
```

`ping` 有回复时再试 SSH。登录后先用 `hostname` 确认目标，避免在 PC 和树莓派上开错程序。树莓派端一般已经配好环境。

## 连不上树莓派时查什么

| 卡在哪一步 | 先做什么 |
| --- | --- |
| 脚本提示找不到 `lerobot` | 比较 `which python` 和 `python -m pip show lerobot`，看是不是同一个环境 |
| 左右腕画面反了 | 先确认观察的是哪只手臂，再对照腕部相机名和设备节点，不要直接调换动作列 |
| SSH 超时 | 核对当前网络、地址和树莓派的 SSH 服务 |
| SSH 能连接，但 host 启动失败 | 在树莓派上查环境和 `ls /dev/am_*`，对照日志找缺失的设备 |

启用相机后重启相应的 host 或遥操作程序，逐路检查前视、胸前、后视和左右腕。把任务实际用到的相机名、分辨率、帧率记下来，后面看数据和训练都要用。

## 开机检查清单

- [ ] `nvidia-smi` 能显示显卡与驱动。
- [ ] `conda activate lerobot_alohamini` 成功，`python --version` 为 3.12。
- [ ] `cd ~/lerobot_alohamini` 后 `pip show lerobot` 可见可编辑安装。
- [ ] 预览能打开，录制时方向键能被程序接收。
- [ ] `ls /dev/am*` 看到 `am_arm_leader_left`、`am_arm_leader_right`。
- [ ] SSH 能登录目标树莓派，已核对 `hostname`。
- [ ] 相机数量、名称和左右位置与任务一致。
