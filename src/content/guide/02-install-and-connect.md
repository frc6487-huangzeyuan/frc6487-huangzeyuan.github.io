---
title: 遥操 PC 环境部署与连接
description: 从 Ubuntu 工具、显卡驱动、Conda 与 LeRobot 仓库安装，到 Leader 接线、udev 端口别名和树莓派连通性检查，一次把遥操 PC 配到可用。
order: 2
part: 准备
tags: [环境部署, Ubuntu, Conda, udev, 连接检查]
duration: 50 分钟
updated: 2026-12-28
---

拿到遥操 PC 后，真正影响后续效率的不是“装没装完”，而是每一步能否复现：显卡驱动是否可用、Conda 环境是否激活、仓库是否可编辑安装、Leader 端口是否固定成稳定别名、树莓派是否在同一网络。这一章按课程 2.2 节与教程 2.3–2.4 节整理成一条可照做的部署路线，并在最后给出开机检查清单。

## Ubuntu 基础工具与显卡驱动

先更新系统并安装常用工具。课程给出的软件清单如下（以 Ubuntu 终端执行）：

```bash
sudo apt update
sudo apt upgrade
sudo snap install --classic code
sudo apt install build-essential g++ cmake openssh-server vim \
  git git-lfs terminator net-tools vlc simplescreenrecorder \
  p7zip-full curl nmap wget sshpass
```

这些工具分别覆盖编译、SSH、版本管理、压缩、抓包/网络排查和录屏。装完显卡驱动后必须重启，再用 `nvidia-smi` 检查：

```bash
sudo ubuntu-drivers autoinstall
sudo reboot
nvidia-smi
```

`nvidia-smi` 能输出驱动版本、CUDA 版本和显卡信息才算驱动就绪；如果命令不存在或提示找不到设备，先不要继续装 LeRobot，先解决驱动与显卡识别。

## Miniconda 与 LeRobot 环境

按讲义安装 Miniconda，初始化 bash，然后克隆仓库并创建 Python 3.12 环境：

```bash
mkdir -p ~/miniconda3
wget https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-x86_64.sh -O ~/miniconda3/miniconda.sh
bash ~/miniconda3/miniconda.sh -b -u -p ~/miniconda3
rm ~/miniconda3/miniconda.sh
~/miniconda3/bin/conda init bash
source ~/.bashrc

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

装完后先确认命令确实来自当前 Conda 环境：执行 `which python` 与 `python --version`，路径应位于 `~/miniconda3/envs/lerobot_alohamini/` 下；再执行 `pip show lerobot` 查看安装位置（以实际仓库包名为准），并用 `python -c "import lerobot, cv2, zmq"` 检查核心依赖能否导入。若 `conda activate` 后仍提示找不到命令，先确认 shell 已执行 `conda init bash` 并重新打开终端，不要把系统 Python 或另一个虚拟环境的包混进来。安装过程若卡在下载，先检查网络与 pip 镜像；若编译依赖报错，回到上一步确认 `build-essential`、`cmake` 与 `ffmpeg` 是否装好。环境验证通过后再配置 udev 和连接树莓派，可以把软件问题和硬件连接问题分开排查。

## x11 检查

LeRobot 的图像显示和部分相机/可视化工具依赖 x11。先查当前会话类型：

```bash
echo $XDG_SESSION_TYPE
```

输出 `x11` 即可跳过；如果输出 `wayland`，编辑 `/etc/gdm3/custom.conf`，取消 `WaylandEnable=false` 的注释（或将其设为 `false`），保存后重启，再查一次应输出 `x11`：

```bash
sudo gedit /etc/gdm3/custom.conf
sudo reboot
echo $XDG_SESSION_TYPE
```

## Leader 接线、供电与 udev 端口别名

Leader 臂接遥操 PC，不接树莓派。按课程说明，先用 5V 电源通过 DC 线给两个主臂供电，再把两条数据线的另一端接到 PC（教程 2.4 节使用的是 12V 电源适配器 + Type-C 数据线；以随箱电源与线材标识为准，不要混接电压）。接好后给当前用户串口权限：

```bash
sudo usermod -a -G dialout $USER
```

该命令需要重新登录或重启后才对当前会话完全生效。接着确认两个串口设备并读取序列号，把左右主臂固定成别名：

```bash
ls /dev/ttyACM*
udevadm info --attribute-walk --name=/dev/ttyACM0 | awk -F'"' '/ATTRS{serial}/{print $2; exit}'
udevadm info --attribute-walk --name=/dev/ttyACM1 | awk -F'"' '/ATTRS{serial}/{print $2; exit}'
```

确认哪个序列号对应左/右主臂后，写入规则文件 `90-mydevice.rules` 并重载：

```bash
LEFT_SERIAL=$(udevadm info --attribute-walk --name=/dev/ttyACM0 | awk -F'"' '/ATTRS{serial}/{print $2; exit}') && \
RIGHT_SERIAL=$(udevadm info --attribute-walk --name=/dev/ttyACM1 | awk -F'"' '/ATTRS{serial}/{print $2; exit}') && \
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

树莓派上电后连接 5G WiFi，查看其 IP；PC 与树莓派需在同一网络。先在 PC 上 `ping`，再尝试 SSH：

```bash
ping -w 5 <树莓派IP>
ssh pi5@<树莓派IP>
```

`ping` 有回包只说明网络层可达，不等于 SSH 账号可用；SSH 成功进入提示符才说明能远程启动 host。树莓派端默认已部署环境，通常无需重装。相机共有 5 路，对应设备节点为 `/dev/am_camera_forward`、`chest`、`backward`、`wrist_left`、`wrist_right`；默认可能是关闭状态，需要按任务在 `config_alohamini.py` 中开启。PC 与树莓派两端的相机配置必须保持一致，后续测试时再逐路核对画面。

## 连接排错与常见坑

部署阶段最常见的误区，是把“命令执行过”当成“环境已就绪”。例如 `conda activate` 成功，但当前终端仍指向系统 Python；此时 `python examples/debug/motors.py` 可能报找不到 `lerobot`，而实际原因是解释器路径不对。每次新开终端都先执行 `which python` 和 `conda env list`，确认星号在 `lerobot_alohamini` 环境上，再进入仓库运行脚本。若 `nvidia-smi` 正常但训练仍提示没有可用 CUDA，检查安装的 PyTorch 是否为 CUDA 版本，并确认驱动是在重启后加载的。

udev 别名不稳定时，不要直接用 `/dev/ttyACM0` 或 `/dev/ttyACM1` 代替 `/dev/am_arm_leader_left/right`：这两个编号会随插拔顺序变化，今天左臂是 0，明天可能变成 1，后续采集会把左右动作写反。正确做法是核对序列号与物理左右臂的对应关系，把规则写入 `/etc/udev/rules.d/90-mydevice.rules` 后执行 `udevadm control --reload-rules` 和 `udevadm trigger`，再用 `ls -l /dev/am*` 查看软链接指向。若规则文件修改后不生效，检查文件名是否以 `.rules` 结尾、语法是否有换行遗漏，并重新插拔设备。

树莓派连接失败时，按“网络层 → SSH 层 → 环境层”排查：先确认 PC 与树莓派在同一 5G WiFi 或同一网段，`ping` 有回包；再确认 SSH 能登录并看到提示符；最后在树莓派上执行 `conda activate lerobot_alohamini` 和 `ls /dev/am_*`。如果 PC 能 ping 通但 SSH 超时，检查树莓派是否开启 SSH 服务、IP 是否变化；如果 SSH 能登录但 host 启动失败，再看从臂供电、相机节点和校准文件，而不是反复重启 PC。

相机配置也要在部署阶段留痕：把实际启用的相机名称、设备节点、分辨率和帧率写入队伍记录，PC 与树莓派两端对照。默认关闭的相机不会因为接上线就自动参与采集；改完 `config_alohamini.py` 后要重启对应 host 或遥操作程序，并按当前仓库支持的相机检查命令（教程 3.1.2 节使用 `lerobot-find-cameras`）或画面预览逐路确认。不要把“配置文件里写了”当成“画面已经正确”，左右腕互换、镜头遮挡和掉帧都只能在真实画面中看出来。

## 开机检查清单

- [ ] `nvidia-smi` 能显示显卡与驱动。
- [ ] `conda activate lerobot_alohamini` 成功，`python --version` 为 3.12。
- [ ] `cd ~/lerobot_alohamini` 后 `pip show lerobot` 可见可编辑安装。
- [ ] `echo $XDG_SESSION_TYPE` 为 `x11`。
- [ ] `ls /dev/am*` 看到 `am_arm_leader_left`、`am_arm_leader_right`。
- [ ] `ping` 与 `ssh pi5@<树莓派IP>` 均成功。
- [ ] 相机数量、名称和左右位置与任务一致。

下一章将检查电机状态、树莓派端口和机械臂校准。相关背景可回看 [设备与软件栈](/naict/guide/01-robot-and-stack/)。
