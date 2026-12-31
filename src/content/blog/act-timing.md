---
cover: /images/papers/act-chunks.png
coverAlt: Zhao et al. 图 5，Action Chunking 与 Temporal Ensembling
title: "ACT 读到算法 2，夹爪为什么晚了一拍？"
description: "一次预测了未来 100 帧，为什么过了 0.02 s 又要预测一次？再算一下第 10 帧夹爪究竟该张开多少。"
date: 2026-12-28
category: "论文笔记"
tags: ["NAiCT", "ACT", "AM-ACT", "RTC", "模仿学习"]
---

<figure class="paper-chart">
<a href="/images/papers/act-chunks.png"><img src="/images/papers/act-chunks.png" width="552" height="428" loading="lazy" alt="ACT 图 5，每行是一轮预测，同一列才是给同一时刻的动作建议，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2304.13705v1#page=4">ACT · Zhao et al.，原文图 5</a>　每行是一轮预测，同一列才是给同一时刻的动作建议。沿列往下读，就能看出哪些值要一起加权。</figcaption>
</figure>

ACT 原论文算法 2 里有一步叫 Temporal Ensembling（时间集成）。先考虑下面这个问题。

假设机械臂的控制频率为 50 Hz，我用 ACT 一次预测了 100 帧动作。理论上接下来两秒钟我都不需要再读一次摄像头。那么为什么过了 0.02 s 我又要预测一次？

## Action Chunking

ACT 的全称是 **Action Chunking with Transformers**。Transformer 前面讲过了，Action Chunking 又是什么？

假设当前时刻为 $t$，机械臂的关节位置和摄像头画面等观测记为 $o_t$。最直接的做法当然是

$$
\hat a_t=\pi_\theta(o_t)
$$

但假如要把一块电池装进电池槽，光是接近电池这个动作就可能有几十帧。既然示范数据中后面几十帧的关节位置都有了，为什么不一起预测出来？

$$
\hat A_t=\pi_\theta(o_t,z)\in\mathbb R^{K\times d_a}
$$

这里 $K$ 就是 chunk size。以 [Zhao et al. 的 ACT](https://arxiv.org/pdf/2304.13705v1#page=4) 为例，双臂各 6 个关节加上一个夹爪，$K=100$ 的情况下，模型一次性要输出 $100\times14=1400$ 个数。

还有一个莫名其妙多出来的 $z$。同样是装电池，有人把电池夹起来以后停一下再往前送，有人一气呵成。训练时 CVAE 的 Encoder 可以看到示范动作，并将这段示范编码成一个分布。从中采样得到的 $z$ 也作为策略的输入。

$$
\mathcal L=\lVert A_t-\hat A_t\rVert_1+
\beta D_{\rm KL}(q_\phi(z\mid A_t,q_t)\Vert \mathcal N(0,I))
$$

这里 $q_t$ 是当前关节位置。推理时如果已经知道了未来 100 帧该怎么动，那还要模型干什么？所以原论文的算法 2 直接取 $z=0$。

[图 8](https://arxiv.org/pdf/2304.13705v1#page=10) 有个很有意思的结果。关掉 Temporal Ensembling，分别训练不同块长的模型，两个仿真任务各用脚本和人工示范，共四种设置。$K=1$ 时平均成功率只有 1%，$K=100$ 时达到了 44%。那直接改成 400 呢？反而略有下降。

<figure class="paper-chart">
<a href="/images/papers/act-results.png"><img src="/images/papers/act-results.png" width="1624" height="416" loading="lazy" alt="ACT 图 8，本文看左边两幅，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2304.13705v1#page=10">ACT · Zhao et al.，原文图 8</a>　本文看左边两幅。图 (a) 改变动作块长度，图 (b) 比较是否启用时间集成。图 (c) 和 (d) 分别讨论 CVAE 和控制频率。</figcaption>
</figure>

注意图 (b) 开关时间集成的两组各自调过参。ACT 从中受益，VINN 的结果却下降了。更何况训练时输出 100 帧和推理时连续执行 100 帧完全是两码事。

## Temporal Ensembling 时间集成

回到开头。如果我每帧都推理一次，到第 10 帧时，光是前两次推理就已经分别对第 10 帧做了一次预测。

假设只看夹爪开度，单位为 mm。为了方便计算，取 $K=3$。

| 预测发起时刻 | 第 8 步 | 第 9 步 | 第 10 步 | 第 11 步 | 第 12 步 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 第 8 步 | 36 | 33 | **30** | — | — |
| 第 9 步 | — | 31 | **24** | 16 | — |
| 第 10 步 | — | — | **6** | 5 | 5 |

第 10 帧的夹爪到底要张开多少？6 mm？最新一次推理的确是这个结果。可是前两次分别给出了 30 mm 和 24 mm。把它们平均一下，居然还有 20 mm。

这里要竖着看。横着把 6、5、5 加起来平均，相当于把未来两个时刻的动作也算进来了。

原论文用了一个指数加权平均，最早做出的预测对应 $i=0$。

$$
a_t=\frac{\sum_{i=0}^{n-1}e^{-mi}\hat a_t^{(i)}}{\sum_{i=0}^{n-1}e^{-mi}}
$$

<div class="act-lab"></div>

取 $m=\ln 2$，三个权重之比就是 $4:2:1$，算出来 $174/7\approx24.86$ mm。**最新的预测在三个数中权重最小。** 如果习惯把最新的一项放在数组开头，照抄公式就把顺序搞反了。可以对照一下 [ACT 原版代码](https://github.com/tonyzhaozh/act/blob/main/imitate_episodes.py)和 [LeRobot 的在线加权实现](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/src/lerobot/policies/act/modeling_act.py#L166-L213)。

## 夹爪要不要一起平均？

手腕从 A 点移动到 B 点，我当然希望它走得平滑一点。但是夹爪到了杯子旁边，下一帧就要合上。假设以 10 mm 作为闭合阈值，刚才三个数一平均，原本已经过了阈值的命令又回去了。

之前改双臂 evaluate 脚本时我把这两个部分拆开了。其余关节照常加权，夹爪直接取最新动作块的第 0 帧。用刚才的数据就是 6 mm。这是推理端的一处修改。至于能不能多抓到几个杯子，单凭这三个数显然算不出来。

比较的时候可以拿同一个 checkpoint 和同一段录像，分别关掉集成、全部集成、只对手臂集成。先看**发出去的夹爪命令第一次低于 10 mm 是哪一帧**。如果命令早就发出去了，夹爪还没动，就该去看执行器反馈和通信延迟了。最后还得上实机看有没有抓空、滑落。

## AM-ACT

换成 [AlohaMini 的 AM-ACT](https://alohamini.github.io/Alohamini-docs/en/upstream/software--src-lerobot-policies-am_act-readme.html)，问题又多了一层。连续关节可以用回归，只有几个档位的速度则可以单独用分类头，还可以按维度分组计算损失。

假设某一维只有 $-1,0,1$ 三个合法档位。分类头先后输出 1、1、0，每一次都没问题。整段拿去做等权平均，最后发出去的是什么档？

$$
(1+1+0)/3=2/3
$$

所以看日志时我会把分类头的输出、融合后的动作和实际发出的命令分开看。

还有个细节。[这个版本](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/src/lerobot/policies/am_act/modeling_am_act.py#L148-L194) 里 `temporal_ensemble_coeff=0` 恰好就是上面的等权平均。要关掉得设为 `None`，打开时 `n_action_steps` 要设为 1。之前本地改的快捷开关还判断了 `type == "act"`，加载 `am_act` 时自然要再去看策略本身的配置。

## 如果一帧根本算不完呢？

上面一直假设下一帧到来以前已经完成了推理。现在把控制频率改成 20 Hz，假设推理一次需要 180 ms。

$$
d=\left\lceil\frac{180}{1000/20}\right\rceil=4
$$

等结果出来，第 0、1、2、3 步的执行时间都已经过了。

<figure class="paper-chart">
<a href="/images/papers/rtc.png"><img src="/images/papers/rtc.png" width="1204" height="475" loading="lazy" alt="RTC 图 3，左边深色部分是推理期间已经来不及改的动作，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2506.07339v2#page=4">RTC · Black et al.，原文图 3</a>　左边深色部分是推理期间已经来不及改的动作。往右看，旧动作对新预测的约束逐渐减弱。</figcaption>
</figure>

[Black et al. 的 RTC](https://arxiv.org/abs/2506.07339) 把这个问题处理成了序列补全。推理期间机器人还在执行旧动作块。既然前面几帧已经来不及改，生成新动作块时干脆把这几帧作为强约束，后面重叠部分的约束再逐渐减弱。

<figure class="paper-chart">
<a href="/images/papers/rtc-results.png"><img src="/images/papers/rtc-results.png" width="1257" height="677" loading="lazy" alt="RTC 图 6，上排分任务看进度，下排左图看实际耗时，右图比较额外推理延迟对吞吐量的影响，点击放大" /></a>
<figcaption><a href="https://arxiv.org/pdf/2506.07339v2#page=8">RTC · Black et al.，原文图 6</a>　上排分任务看进度，下排左图看实际耗时，右图比较额外推理延迟对吞吐量的影响。</figcaption>
</figure>

假设两种方法都完成了 80% 的任务，一种花了 10 秒，一种花了 20 秒，光看进度当然一样。图 6 右下角算的是每个回合的完成比例除以用时，再取平均。论文在额外注入 100 ms、200 ms 延迟时观察到了显著的吞吐量优势。

[这个版本的 evaluate_bi.py](https://github.com/liyiteng/lerobot_alohamini/blob/ab4462b713aeb24d0473f1ec6c8812290ab19510/examples/alohamini/evaluate_bi.py#L130-L161) 里有同步和 RTC 两条路径。专栏对应版本的 π₀ 和 π₀.₅ 可以接收旧动作块余量及推理延迟，ACT、AM-ACT 和 Diffusion Policy 没接这条接口。

所以开头那 100 帧动作完全可以一次执行完。只不过执行到第 2 帧，杯子要是被人往左挪了 5 cm，剩下 98 帧可就全是对着原来的位置抓了。

[时间集成实验](/naict/#ensemble) · [RTC 队列实验](/naict/#rtc)
