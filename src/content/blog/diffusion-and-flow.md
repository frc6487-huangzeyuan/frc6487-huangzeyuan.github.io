---
title: 从 Diffusion Policy 到 π₀.₅，机器人怎样选一条路？
description: 50 次从左边绕，50 次从右边绕，训练出来的机械臂却正好撞上了杯子。那往动作里加点噪声呢？
date: 2026-12-28
category: 论文笔记
tags:
  - Diffusion Policy
  - π₀.₅
  - X-VLA
  - 流匹配
cover: /images/papers/diffusion.png
coverAlt: Chi et al. 图 2，条件扩散策略对动作序列去噪
draft: false
---
<figure class="paper-chart">
<a href="/images/papers/diffusion.png"><img src="/images/papers/diffusion.png" width="1618" height="463" loading="lazy" alt="Diffusion Policy 图 2，从左向右读，图像和状态用作条件，反复去噪的是中间那段动作，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2303.04137v5#page=3">Diffusion Policy · Chi et al.，原文图 2</a>　从左向右读，图像和状态用作条件，反复去噪的是中间那段动作。右侧展示了两种网络结构。</figcaption>
</figure>

假设我录了 100 条完全成功的示范，结果训练出来的模型一次也没成功，有没有这种可能？

考虑下面这个极端的情况。桌子正中间放了一个杯子，机械臂要从杯子前面移动到后面。50 次从左边绕，50 次从右边绕。运动到杯子旁边时，末端的横坐标分别为 $-8$ cm 和 $8$ cm。

<figure class="paper-chart">
<strong>同一个起点，绕杯子的两种选择</strong>
<svg viewBox="0 0 460 216" role="img" aria-label="俯视图。蓝色轨迹向上绕过杯子，绿色轨迹向下绕过杯子。两者的逐点均值穿过了杯子。">
<g fill="none" stroke-width="4" stroke-linecap="round">
<path stroke="var(--accent)" d="M40 108 C120 108 130 32 230 32 S340 108 420 108"/>
<path stroke="var(--blue)" d="M40 108 C120 108 130 184 230 184 S340 108 420 108"/>
<circle cx="230" cy="108" r="38" stroke="var(--violet)" fill="var(--soft)"/>
<path d="M40 108H420" stroke="var(--muted)" stroke-width="2" stroke-dasharray="6 7"/>
</g>
<g fill="var(--text)" text-anchor="middle" font-size="16">
<circle cx="40" cy="108" r="6"/><circle cx="420" cy="108" r="6"/>
<text x="40" y="137">起点</text><text x="420" y="137">终点</text><text x="230" y="100">杯子</text>
<text x="230" y="21" fill="var(--accent)">路线 A</text><text x="230" y="207" fill="var(--blue)">路线 B</text><text x="129" y="100">均值</text>
</g>
</svg>
<figcaption>根据 <a href="https://diffusion-policy.cs.columbia.edu/">Diffusion Policy</a> 的多模式动作分布概念绘制。两条曲线关于虚线对称，逐点平均后就会撞杯。这是教学示意，轨迹没有经过实机采样。</figcaption>
</figure>

假设这时的观测条件相同，只让模型回归一个数 $x$，用 MSE（Mean Squared Error 均方误差）作为损失函数。

$$
L(x)=\frac{(x+8)^2+(x-8)^2}{2}=x^2+64
$$

显然当 $x=0$ 时损失最小。结果恰好撞上了杯子。

那么换成 ACT 用的 L1 呢？可以自己算一下，$[-8,8]$ 里的任何一个数都能让这项损失最小。这里只考虑了单个数的回归，ACT 还有前面讲的隐变量和整段动作预测。

## Diffusion Policy

提到 Diffusion，第一反应大概是文生图。那 [Chi et al.](https://arxiv.org/abs/2303.04137) 要让机械臂动起来，难道还要先生成一张机械臂运动以后的照片？

看封面图中间那一小段彩色的点。假设双臂一共有 14 个动作维度，一次预测 16 帧。我们完全可以把这 $16\times14$ 个数排成一个矩阵，直接往里面加噪声。

$$
A_k=\sqrt{\bar\alpha_k}A+\sqrt{1-\bar\alpha_k}\epsilon
$$

其中 $A$ 是示范动作，$\epsilon$ 是和它同形状的标准高斯噪声。既然噪声是我自己加的，自然知道加了多少。把相机图像和关节状态等观测记为 $O_t$，训练时就可以让网络猜刚才加进去的噪声。

$$
L=\mathbb E\left[\lVert\epsilon-\epsilon_\theta(A_k,k,O_t)\rVert_2^2\right]
$$

预测的噪声和实际噪声越接近，由上式反推出来的动作也就越接近示范。

$$
\hat A=\frac{A_k-\sqrt{1-\bar\alpha_k}\hat\epsilon}{\sqrt{\bar\alpha_k}}
$$

为什么推理时还要反复去噪？看一下分母就知道了。假设 $\bar\alpha_k=0.01$，噪声估错 0.1，反推出的动作就差了约 0.995。实际采样时由 Scheduler 分步更新整段动作。

这样即使相机拍到的是同一个杯子，两次采样的初始噪声也可以不同。一次从左边绕，一次从右边绕都有可能。至于走到一半重新推理会不会突然换边，那又和一次执行几步有关。

## 2、6、16、16

这是 [Diffusion Policy 原论文表 7](https://arxiv.org/pdf/2303.04137v5#page=17) 中 CNN 版本的一组参数。

| Push-T 条件 | 观测步数 | 执行步数 | 预测窗口 | 推理去噪轮数 |
| --- | ---: | ---: | ---: | ---: |
| 仿真 | 2 | 8 | 16 | 100 |
| 实物 | 2 | 6 | 16 | 16 |

这里居然有两个 16。一个是动作序列里有 16 帧，另一个是把这整段动作去噪 16 轮。把去噪轮数改成 100，输出照样只有 16 帧。

再看实物实验。假设我现在拿到第 19、20 帧图像，模型输出从第 19 帧开始对齐的 16 帧动作。要连续执行 6 帧，直接取前 6 个吗？

第一个动作是给第 19 帧的，现在已经是第 20 帧了。[LeRobot 里](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/src/lerobot/policies/diffusion/modeling_diffusion.py#L307-L331) 实际取的这一段可以简化成下面几行。

```python
def executable_slice(window, obs_steps, action_steps):
    # window[0] 对齐最早一帧观测，当前帧在 obs_steps - 1
    start = obs_steps - 1
    stop = start + action_steps
    if obs_steps < 1 or action_steps < 1 or stop > len(window):
        raise ValueError("当前窗口不够长")
    return window[start:stop]

print(executable_slice(list(range(19, 35)), 2, 6))
# [20, 21, 22, 23, 24, 25]
```

如果写成一般形式，从第 $T_o-1$ 个下标开始，总共还能取 $T_p-T_o+1$ 个动作。于是

$$
T_a\le T_p-T_o+1
$$

所以预测 16 帧，哪怕推理完全不花时间，这个例子里从当前时刻开始也最多只能执行 15 帧。[自己改一下切片试试。](/naict/#exercise-window)

## π₀ 和 Flow Matching

<figure class="paper-chart">
<a href="/images/papers/pi0.png"><img src="/images/papers/pi0.png" width="1684" height="498" loading="lazy" alt="π₀ 图 3，跟着右上角的动作块往下看，动作专家接收带噪动作，也能读到左边的图像和语言信息，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2410.24164v4#page=4">π₀ · Black et al.，原文图 3</a>　跟着右上角的动作块往下看，动作专家接收带噪动作，也能读到左边的图像和语言信息。</figcaption>
</figure>

[π₀](https://arxiv.org/abs/2410.24164) 左边的 VLM（Vision Language Model）负责处理图像、语言等输入，右边的 Action Expert 生成动作。这里又出现了一个新的概念，Flow Matching。

还是从一个数开始。随机采样得到 $-2$，希望最后得到 6。把这两个点连起来，规定从噪声走到动作所用的时间为 1。

$$
x_s=(1-s)\epsilon+sA,\quad 0\le s\le1
$$

$$
\frac{\mathrm d x_s}{\mathrm d s}=A-\epsilon
$$

<div class="flow-lab"></div>

当 $s=0.25$ 时，位置恰好是 0，速度是 8。那么模型只要学会输出 8 就行了？

假设另一次采样起点为 2，终点为 $-6$。在同一时刻居然也经过 0，速度却是 $-8$。给定某个中间点，经过它的训练路径可能有很多条。所以训练时还得把观测等条件一起给模型。用平方误差拟合速度，学到的是给定这些条件的平均速度场。

$$
x_{s+\Delta s}\approx x_s+v_\theta(x_s,s,O_t)\Delta s
$$

推理时并不知道终点，走一步就重新算一次速度。训练样本连的是直线，最后积分出来的轨迹未必是直线。还有一点，这里的 $s$ 和机械臂运动了多少秒毫无关系。积分 10 次和 5 次都可以生成同样长度的动作块。读代码时还要看清时间是从 0 到 1 还是从 1 到 0。

## π₀.₅ 到底听没听懂指令？

在桌子左边放一个红杯子，右边放一个蓝杯子。让机械臂拿红杯子，成功了 10 次。能证明它认识红色吗？

| 布局 | 指令 | 应选位置 |
| --- | --- | --- |
| 红左蓝右 | 拿红杯 | 左 |
| 红左蓝右 | 拿蓝杯 | 右 |
| 蓝左红右 | 拿红杯 | 右 |
| 蓝左红右 | 拿蓝杯 | 左 |

如果它每次都往左抓，第一行成功率就是 100%。四种情况打乱顺序，每种做相同次数，它照样能选对一半。还得把选对、夹稳、放到指定位置分开记录。

$$
P(\text{完成})=P(\text{选对})P(\text{夹稳}\mid\text{选对})P(\text{放对}\mid\text{选对且夹稳})
$$

<figure class="paper-chart">
<a href="/images/papers/pi05.png"><img src="/images/papers/pi05.png" width="1684" height="689" loading="lazy" alt="π₀.₅ 图 3，右半边把高层任务预测和连续动作分开了，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2504.16054v1#page=4">π₀.₅ · Physical Intelligence，原文图 3</a>　右半边把高层任务预测和连续动作分开了。选错要收拾的物品和伸手没夹住，可以沿这两条线分别排查。</figcaption>
</figure>

[π₀.₅ 原论文](https://arxiv.org/html/2504.16054v1) 里给机器人的任务复杂得多。收餐具、整理抽屉、收衣物、铺床，甚至测试的时候连房子都换了。以铺床为例，「拿起枕头」可以作为一个高层子任务，至于每一个关节要转多少则交给连续动作模型。

预训练时作者用了离散动作 token，后训练再引入流匹配动作专家。图 8 中，用 104 个地点的数据并结合其他任务训练，在这四项任务上的整体表现已经接近训练时见过测试住宅的对照组。去掉其他联合训练任务，成绩又明显下降了。

再去看 [AlohaMini 里的 pi05 processor](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/src/lerobot/policies/pi05/processor_pi05.py#L51-L86)，它会把分箱后的状态和任务描述组合起来。只加载低层动作模型，论文里负责拆解家务的高层策略可不会自动一起跑起来。

## X-VLA

<figure class="paper-chart">
<a href="/images/papers/x-vla.png"><img src="/images/papers/x-vla.png" width="1606" height="434" loading="lazy" alt="X-VLA 图 2，比较四种接入不同机器人的做法，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2510.10274v1#page=4">X-VLA · Zheng et al.，原文图 2</a>　比较四种接入不同机器人的做法。最右侧的软提示和观测一起进入模型。</figcaption>
</figure>

假设我把同一条「拿红杯子」的指令分别发给两台机器人。一台是单臂，一台是双臂，连动作维度都不一样，怎么共用一个模型？

[X-VLA](https://arxiv.org/html/2510.10274v1) 引入了 Soft Prompt。这里的 Prompt 是训练出来的一组向量，用来表示机器人或数据域的差异。表 1 里 Simpler-WidowX 的适配成功率从 64.6% 到了 73.8%，相差 9.2 个百分点。再往下几行还改了模型规模和适配过程，当然不能把后面的增量也全算给 Soft Prompt。

不过在双臂上我会先做一个更简单的实验。只动左臂，看看录像里哪一路相机在动，数据集里又是哪几列在变。假如左腕相机和右腕相机接反了，问题在采集数据的时候就已经出现了。

[模型对比](/naict/#models) · [推理延迟](/naict/#rtc) · [从人手到机械臂](/blog/hand-to-robot/)
