---
cover: /images/covers/diffusion-and-flow.svg
coverAlt: 分散的采样点沿不同路径汇聚
title: "从 Diffusion Policy 到 π₀.₅，机器人怎样选一条路？"
description: "读懂 Push-T 的三个时间窗口、流匹配的速度场和 π₀.₅ 的跨场景实验，再看 X-VLA 如何让模型适配不同机器人。"
date: 2026-12-28
category: "论文笔记"
tags: ["NAiCT", "Diffusion Policy", "π₀.₅", "X-VLA", "流匹配"]
---

桌上的杯子挡住了去路。示范里有人从左绕，有人从右绕。若只看某一时刻的横向位移，一半为 $-8$ cm，一半为 $+8$ cm，用均方误差拟合单个常数会得到 0。两边都能通行，平均路线却可能碰杯子。

这里有两个问题。策略能否表示多条路线？选定一条以后，后续动作能否保持连贯？这也是我把 Diffusion Policy、π₀ 和 π₀.₅ 放在一起读的原因。

<aside class="abstract">
<strong>原论文摘要 · 中文概述</strong>
<p><a href="https://arxiv.org/abs/2303.04137">Diffusion Policy · Chi et al. ↗</a>　作者将机器人根据视觉做决策的过程建模为条件扩散。模型从噪声出发，反复修正一段动作，执行其中一部分后再观察环境。这样，同一个场景可以对应多种可行的动作序列。论文在四套基准的十二项任务上评估了这个方法，相对已有方法的平均提升为 46.9%。</p>
</aside>

## Diffusion Policy 去噪的对象是动作

[Chi et al. 的 Diffusion Policy](https://diffusion-policy.cs.columbia.edu/) 把一段示范动作写成一个矩阵。每一行是一个时刻，每一列是一个动作维度。相机图像和机器人状态提供条件，模型在**动作矩阵**上做去噪。

<figure class="paper-chart">
<a href="/images/papers/diffusion.png"><img src="/images/papers/diffusion.png" width="1618" height="463" loading="lazy" alt="Diffusion Policy 图 2，从左向右读，图像和状态用作条件，反复去噪的是中间那段动作，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2303.04137v5#page=3">Diffusion Policy · Chi et al.，原文图 2</a>　从左向右读，图像和状态用作条件，反复去噪的是中间那段动作。右侧展示了两种网络结构。</figcaption>
</figure>

训练时，从数据中取一段动作 $A$，采样噪声等级 $k$ 和高斯噪声 $\epsilon$。用标准的噪声预测写法构造带噪样本

$$
A_k=\sqrt{\bar{\alpha}_k}\,A+\sqrt{1-\bar{\alpha}_k}\,\epsilon .
$$

$\bar{\alpha}_k$ 决定保留多少原始信号。网络看到观测、$A_k$ 和 $k$，学习估计 $\epsilon$。推理时只有观测和随机噪声，调度器反复利用网络的估计更新整个动作块。同一观测用不同初始噪声，可能得到不同路线。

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

联合生成整段动作，给了模型学习“既然从左边绕，接下来就沿左边走”的机会。它仍可能在下一次规划时换边。要检验这一点，可以把多次试验的轨迹叠起来，再单独检查每条轨迹内部有没有折返。

## 表 7 里的 2、6、16 分别是什么

[原文表 7](https://arxiv.org/pdf/2303.04137#page=17) 列出了 CNN 版策略在不同任务上的设置。注意最后一列和预测长度恰好可能相等，含义却不同。

| Push-T 条件 | 观测步数 | 执行步数 | 预测窗口 | 推理去噪轮数 |
| --- | ---: | ---: | ---: | ---: |
| 仿真 | 2 | 8 | 16 | 100 |
| 实物 | 2 | 6 | 16 | 16 |

拿实物行举例。假设当前是第 20 帧，观测是第 19、20 帧。按 [LeRobot 的窗口切片](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/src/lerobot/policies/diffusion/modeling_diffusion.py#L307-L331)，预测窗口按第 19 帧开始对齐，从下标 1 取出第 20 至 25 帧的六个动作。到第 26 帧，再用新观测规划。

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

由此能直接算出约束 $T_a\le T_p-T_o+1$。预测 16 步、观察 2 步时，最多可以从当前时刻取 15 步。论文图 5 讨论的是执行段的取舍。执行太短可能反复改变选择，太长则来不及响应物体移动。上述数字只描述作者的实验设置。

[在专栏里写出这个切片，并试试窗口不足的情况 →](/naict/#exercise-window)

## π₀ 学的是哪个方向

[π₀ 原论文](https://arxiv.org/abs/2410.24164) 把视觉语言主干与动作专家结合。用流匹配理解动作专家，可以先看一条连接噪声 $\epsilon$ 与示范动作 $A$ 的直线。下面把时间定义成从噪声走向动作。

<figure class="paper-chart">
<a href="/images/papers/pi0.png"><img src="/images/papers/pi0.png" width="1684" height="498" loading="lazy" alt="π₀ 图 3，跟着右上角的动作块往下看，动作专家接收带噪动作，也能读到左边的图像和语言信息，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2410.24164v4#page=4">π₀ · Black et al.，原文图 3</a>　跟着右上角的动作块往下看，动作专家接收带噪动作，也能读到左边的图像和语言信息。</figcaption>
</figure>

$$
x_s=(1-s)\epsilon+sA,\qquad 0\le s\le1.
$$

这条训练样本路径的速度是 $A-\epsilon$。举个一维例子，若起点为 $-2$，终点为 6，走到四分之一时 $x_{0.25}=0$，目标速度为 8。训练时模型要根据中间点、时间和当前观测估计方向。真正推理时终点未知，需要反复估计速度并逐步积分，也不保证走直线。

这里的 $s$ 是生成过程内部的时间。一段动作生成完毕后，机器人还要按控制周期执行。把积分步数从 10 改成 5，改变的是求解过程，动作序列没有因此缩短一半。不同实现也可以反向编号时间，读代码时要连同更新步长的正负一起看。

## π₀.₅ 如何区分选错和抓空

<aside class="abstract">
<strong>原论文摘要 · 中文概述</strong>
<p><a href="https://arxiv.org/abs/2504.16054">π₀.₅ · Physical Intelligence ↗</a>　如果换一间从未见过的厨房，机器人还能收拾餐具吗？团队把多种机器人的操作记录、网络视觉语言数据和高层任务标注一起用于训练。模型既学习判断下一件该做的事，也学习具体的动作。作者在陌生住宅中展示了整理厨房和卧室等需要连续完成多个步骤的任务。</p>
</aside>

<figure class="paper-chart">
<a href="/images/papers/pi05.png"><img src="/images/papers/pi05.png" width="1684" height="689" loading="lazy" alt="π₀.₅ 图 3，右半边把高层任务预测和连续动作分开了，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2504.16054v1#page=4">π₀.₅ · Physical Intelligence，原文图 3</a>　右半边把高层任务预测和连续动作分开了。选错要收拾的物品和伸手没夹住，可以沿这两条线分别排查。</figcaption>
</figure>

[π₀.₅ 论文图 4](https://arxiv.org/html/2504.16054v1) 展示了多类训练来源。除了机器人动作，还有高层子任务标注和视觉语言数据。论文的预训练阶段用离散动作 token 学习，后训练阶段引入流匹配动作专家。高层语义能表达“拿起枕头”，连续动作则负责把机械臂移动到合适的位置。

[图 8 的对照](https://arxiv.org/pdf/2504.16054) 很值得细看。作者改变训练地点的数量，在没见过的测试住宅中评估收餐具、整理抽屉、收衣物和铺床。用 104 个训练地点及完整联合训练方案的模型，在这四项任务上的整体表现接近一个训练中接触过测试住宅的对照模型。移除其他联合训练任务后，表现明显下降。

这组结果能支持“训练环境多样性和训练任务组合都重要”。它不能保证把任意检查点放到一台新机械臂上就能工作。[本专栏对照的 pi05 处理器](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/src/lerobot/policies/pi05/processor_pi05.py#L51-L86)会将任务描述与分箱后的状态组合。部署一个低层动作模型，不等于同时部署了论文中所有高层规划能力。

### 一个可复用的四格测试

把两个同形状的杯子摆在左右两侧。每轮重置场景，交叉改变指令与位置。

| 布局 | 指令 | 应选位置 |
| --- | --- | --- |
| 红左蓝右 | 拿红杯 | 左 |
| 红左蓝右 | 拿蓝杯 | 右 |
| 蓝左红右 | 拿红杯 | 右 |
| 蓝左红右 | 拿蓝杯 | 左 |

每格重复相同次数，并随机化测试顺序。分别记录选对目标的次数、选对后抓稳的次数、最终放对的次数。一台始终抓左边的机器人，在平衡的四格测试中也能选对一半。只测第一格就无法发现这种位置偏好。这是一份测试设计，没有填入未经实测的成绩。

## X-VLA 把机器人差异放在哪里

[X-VLA 原论文表 1](https://arxiv.org/html/2510.10274v1) 给出一条逐步增加改动的对照路径。模型通过可学习的软提示向量，编码不同机器人或数据域的特征。自然语言提供任务目标，软提示则帮助共享模型适应具体的机器人。

<figure class="paper-chart">
<a href="/images/papers/x-vla.png"><img src="/images/papers/x-vla.png" width="1606" height="434" loading="lazy" alt="X-VLA 图 2，比较四种接入不同机器人的做法，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2510.10274v1#page=4">X-VLA · Zheng et al.，原文图 2</a>　比较四种接入不同机器人的做法。最右侧的软提示和观测一起进入模型。</figcaption>
</figure>

以 Simpler-WidowX 的适配成功率为例，表中加入软提示之前一行为 64.6%，加入后为 73.8%，相差 9.2 个百分点。后面还有扩大模型和两阶段适配等变化，不能把最后一行的全部提升归给软提示。

回到双臂数据，先核对左腕图片是否真的来自左腕、动作向量是关节角还是末端位姿、左右臂的列顺序是否一致。模型再大也不能替数据采集者定义字段的物理含义。

[回到模型对比](/naict/#models) · [试一试推理延迟](/naict/#rtc) · [阅读手部重建与跨本体迁移笔记](/blog/hand-to-robot/)
