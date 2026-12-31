---
cover: /images/covers/act-timing.svg
coverAlt: 多个动作块在同一时刻的预测
title: "ACT 读到算法 2，夹爪为什么晚了一拍？"
description: "把三次预测按目标时刻排成一张表，算一次时间集成，再对照 AM-ACT 的分类头、夹爪处理和 RTC 的延迟补偿。"
date: 2026-12-28
category: "论文笔记"
tags: ["NAiCT", "ACT", "AM-ACT", "RTC", "模仿学习"]
---

假设机械臂已经靠近杯子。前两次预测认为夹爪还应该张开，最新一次预测要求立刻合拢。三个结果都针对**现在**，究竟发哪一个？

读 [Zhao et al. 的 ACT 论文](https://arxiv.org/abs/2304.13705) 时，我最关心的是算法 2 里那个看起来很普通的加权平均。对照双臂评估代码后，有三个时间量值得分开看。模型一次看多远，程序多久重新预测，以及最后一条命令什么时候到达。

<aside class="abstract">
<strong>原论文摘要 · 中文概述</strong>
<p><a href="https://arxiv.org/abs/2304.13705">ACT · Zhao et al. ↗</a>　低成本机械臂能完成装电池这样的精细操作吗？作者用遥操作采集双臂示范，让 Transformer 一次生成一段动作，以缓解逐步决策的误差积累，并容纳不同操作者的动作差异。论文报告了六项实物任务，其中开调料杯和装电池等任务只用了约十分钟的示范数据，成功率达到 80% 至 90%。</p>
</aside>

## 图 8 里有两个不同的实验

ACT 把未来一段动作作为一个训练目标。示范时有的操作者接近杯子很快，有的会停顿再夹紧。训练阶段，条件变分自编码器用隐变量 $z$ 表示示范的差异。ACT 用 L1 误差约束预测动作，用 KL 项约束隐变量分布。部署时看不到未来示范，论文算法 2 采用 $z=0$。

[原论文第 VI-A 节、图 8](https://arxiv.org/pdf/2304.13705v1#page=10) 把两个因素拆开了。

- **先改预测长度。** 关闭时间集成，对每种块长分别训练。两个仿真任务各配上脚本示范和人工示范，共四种设置。作者报告的平均成功率在 $K=1$ 时为 1%，在 $K=100$ 时为 44%。继续加到 200 或 400 步时，表现略降。
- **再比较是否集成。** 开关两组分别调参，比较各自的最好结果。ACT 在这组实验中受益，另一种方法 VINN 却退步了。

<figure class="paper-chart">
<a href="/images/papers/act-results.png"><img src="/images/papers/act-results.png" width="1624" height="416" loading="lazy" alt="ACT 图 8，本文看左边两幅，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2304.13705v1#page=10">ACT · Zhao et al.，原文图 8</a>　本文看左边两幅。图 (a) 改变动作块长度，图 (b) 比较是否启用时间集成。图 (c) 和 (d) 分别讨论 CVAE 和控制频率。</figcaption>
</figure>

这解释了为什么不能把“100 步”当成比赛的固定答案。把训练时预测的长度从 1 改到 100，需要重新训练。把已有模型的执行段从 10 步缩到 4 步，改变的是推理时重新取观测的节奏。两者回答的问题不同。

## 把算法 2 写成一张表

<figure class="paper-chart">
<a href="/images/papers/act-chunks.png"><img src="/images/papers/act-chunks.png" width="552" height="428" loading="lazy" alt="ACT 图 5，每行是一轮预测，同一列才是给同一时刻的动作建议，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2304.13705v1#page=4">ACT · Zhao et al.，原文图 5</a>　每行是一轮预测，同一列才是给同一时刻的动作建议。沿列往下读，就能看出哪些值要一起加权。</figcaption>
</figure>

下面是手算例子。每行是一轮预测，每列代表希望执行动作的时刻。数字是夹爪开度，单位为毫米。

| 预测发起时刻 | 第 8 步 | 第 9 步 | 第 10 步 | 第 11 步 | 第 12 步 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 第 8 步 | 36 | 33 | **30** | — | — |
| 第 9 步 | — | 31 | **24** | 16 | — |
| 第 10 步 | — | — | **6** | 5 | 5 |

到第 10 步，要沿着加粗的这一列计算。拿同一行里 6、5、5 求平均会把未来时刻混进来。正确的三个数是 30、24、6。

原论文把最早给出的预测编号为 $i=0$。若有 $n$ 个候选值，执行值为

$$
a_t=\frac{\sum_{i=0}^{n-1} e^{-mi}\,\hat a_t^{(i)}}{\sum_{i=0}^{n-1} e^{-mi}}.
$$

$m=0$ 时三者等权，结果是 $(30+24+6)/3=20$ mm。取 $m=\ln 2$，相对权重变成 $4:2:1$，结果是 $174/7\approx24.86$ mm。正系数给较早的预测更大权重。想知道负系数会发生什么，可以直接拖动[时间集成实验](/naict/#ensemble)里的滑块。

还有一个实现细节。[原作者的推理脚本](https://github.com/tonyzhaozh/act/blob/main/imitate_episodes.py)按预测发起时刻排列候选值。[LeRobot 中的实现](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/src/lerobot/policies/act/modeling_act.py#L166-L213)在线更新加权结果。调试时要看清缓存的顺序。如果把最新预测排在数组首位却沿用相同的指数权重，偏好就会反过来。

## 从 ACT 到夹爪分维处理

对照双臂评估脚本时，我把夹爪和手臂分开看。腕部要沿着一段路径靠近物体，小幅抖动可能影响接触。夹爪在某一帧却需要从张开转为合拢，平均值可能推迟这个切换。

在这次整理的 ACT 评估变体里，先按原算法融合全部维度，再把识别出的夹爪维度替换为最新动作块的第 0 步。用上表的数据，夹爪会取 6 mm，其他维度仍然保留加权结果。这是代码路径和手算结果，实机是否抓得更稳还需要对照测试。

可以用三组回放检验这个想法。

1. 每步预测，只执行最新值。
2. 每步预测，全部动作维度做时间集成。
3. 保留第二组的手臂处理，仅让夹爪使用最新值。

固定相同的检查点和观测序列，先比较夹爪首次越过闭合阈值的帧号、腕部相邻命令的变化幅度。离线回放只能看命令差异，实机闭环还要单独记录是否抓空、是否滑落。若没有看到另一只手已经接稳，过早松开同样会失败。

## AM-ACT 多加了哪一步

[AM-ACT 的项目说明](https://alohamini.github.io/Alohamini-docs/en/upstream/software--src-lerobot-policies-am_act-readme.html)给出了 AlohaMini 对 ACT 的扩展。对速度档位这种只有少数取值的维度，可以训练分类头。对连续关节采用回归，还可单独配置固定维度和分组损失。原始 ACT 论文没有定义这套配置。

举个归一化后的教学例子。某个动作只允许 $-1,0,1$，三次分类解码分别输出 $1,1,0$。即使三次都选中了合法档位，后续等权平均也会给出 $2/3$。所以检查日志时，要分别看**分类结果、融合结果、发出的命令**。

还有两处容易踩坑。

- 在核对的 [AM-ACT 模型代码](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/src/lerobot/policies/am_act/modeling_am_act.py#L148-L194)里，`temporal_ensemble_coeff=None` 关闭集成，设成 0 则做等权集成。启用时 `n_action_steps` 要为 1。
- 本地双臂时间集成变体的快捷开关有 `type == "act"` 条件。加载 `am_act` 检查点时，单凭这个开关无法证明集成已生效，还要核对策略对象的实际配置。原版 [evaluate_bi.py](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/examples/alohamini/evaluate_bi.py#L130-L161) 另有同步和 RTC 两条推理路径。

## RTC 处理的是等待时间

如果策略以 20 Hz 取动作，计算下一块耗时 180 ms，计算结束时已经跨过了 $\lceil180/50\rceil=4$ 个周期。就算有了很好的融合公式，也无法让迟到的预测回到过去。

<figure class="paper-chart">
<a href="/images/papers/rtc.png"><img src="/images/papers/rtc.png" width="1204" height="475" loading="lazy" alt="RTC 图 3，左边深色部分是推理期间已经来不及改的动作，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2506.07339v2#page=4">RTC · Black et al.，原文图 3</a>　左边深色部分是推理期间已经来不及改的动作。往右看，旧动作对新预测的约束逐渐减弱。</figcaption>
</figure>

[Black et al. 的 RTC 论文](https://arxiv.org/abs/2506.07339) 把新旧动作块的交接看作序列补全。机器人继续执行旧块，后台根据推理延迟估计哪些动作已经来不及更改。这一段给新块强约束，后面仍可调整的重叠部分逐渐减弱约束，使新观测有机会改变后续计划。

[图 6](https://arxiv.org/pdf/2506.07339#page=8)同时比较了任务进度和真实经过的时间。作者用每回合完成比例除以耗时，再对回合求平均。在额外注入 100 ms、200 ms 延迟的两组实验中，RTC 的平均吞吐量优势达到统计显著。这里量的是单位时间完成的任务进度，不能把它读成所有策略在任何机器人上都能提升相同的成功率。

<figure class="paper-chart">
<a href="/images/papers/rtc-results.png"><img src="/images/papers/rtc-results.png" width="1257" height="677" loading="lazy" alt="RTC 图 6，上排分任务看进度，下排左图看实际耗时，右图比较额外推理延迟对吞吐量的影响，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2506.07339v2#page=8">RTC · Black et al.，原文图 6</a>　上排分任务看进度，下排左图看实际耗时，右图比较额外推理延迟对吞吐量的影响。</figcaption>
</figure>

在专栏所用的 AlohaMini 版本中，π₀ 和 π₀.₅ 能接收旧块余量与推理延迟。ACT、AM-ACT 和 Diffusion Policy 的现有接口没有接入这条 RTC 路径。论文讨论的适用范围比具体软件版本更广。

[试一试队列延迟实验](/naict/#rtc) · [回到论文笔记](/naict/#papers)
