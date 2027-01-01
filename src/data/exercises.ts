export const tasks = [
  [
    '帧数换算',
    'frames(seconds, fps)',
    '输入整数秒数与采样频率，返回总帧数。用 * 做乘法。',
    'return seconds * fps',
    [
      ['5, 30', '150'],
      ['0, 20', '0'],
      ['12, 25', '300'],
    ],
  ],
  [
    '统计任务成功率',
    'rate(results)',
    '列表里 1 代表成功、0 代表失败。返回成功比例，空列表返回 0。试试 sum 和 len。',
    'return sum(results) / len(results) if results else 0',
    [
      ['[1, 0, 1, 1]', '0.75'],
      ['[]', '0'],
      ['[0, 0]', '0'],
    ],
  ],
  [
    '成对清洗观测与动作',
    'clean(obs, act)',
    '两个等长列表中，任一侧是 None 就跳过该帧，返回有效的 [观测, 动作] 对组成的列表。0 是有效数值。',
    'pairs = []\n    for x, y in zip(obs, act):\n        if x is not None and y is not None:\n            pairs.append([x, y])\n    return pairs',
    [
      ['[0, None, 2], [1, 2, 3]', '[[0, 1], [2, 3]]'],
      ['[2, 3], [None, 0]', '[[3, 0]]'],
      ['[], []', '[]'],
    ],
  ],
  [
    '按回合划分数据',
    'split(episodes, n)',
    '把最后 n 个完整回合留作验证集。返回 [训练列表, 验证列表]。已知 0 < n < 回合数。列表切片不包含右端点。',
    'return [episodes[:-n], episodes[-n:]]',
    [
      ['[1, 2, 3], 1', '[[1, 2], [3]]'],
      ['[[1], [2], [3]], 2', '[[[1]], [[2], [3]]]'],
    ],
  ],
  [
    '动作标准化',
    'normalize(x, mean, std)',
    '使用训练集均值和标准差，返回 (x − mean) / std。标准差为 0 时将分母替换为 1。',
    'return (x - mean) / (std if std else 1)',
    [
      ['8, 4, 2', '2'],
      ['5, 5, 0', '0'],
      ['3, 4, 2', '-0.5'],
    ],
  ],
  [
    '构造动作块',
    'chunks(actions, k)',
    '输入单个回合和正整数 k，逐帧滑动，返回所有长度恰好为 k 的连续子列表。想想最后一个合法起点是多少。',
    'return [actions[i:i+k] for i in range(len(actions)-k+1)]',
    [
      ['[1, 2, 3], 2', '[[1, 2], [2, 3]]'],
      ['[4], 2', '[]'],
      ['[1, 2], 1', '[[1], [2]]'],
    ],
  ],
  [
    'Diffusion 的执行窗口',
    'execute(window, obs_steps, action_steps)',
    '预测窗口的第 0 项对齐最早一帧观测。当前帧位于下标 obs_steps − 1。请从当前帧起取出 action_steps 个动作。两个步数都是正整数，窗口不足时返回空列表。',
    'start = obs_steps - 1\n    stop = start + action_steps\n    if stop > len(window):\n        return []\n    return window[start:stop]',
    [
      ['[19, 20, 21, 22], 2, 2', '[20, 21]'],
      ['[3, 4, 5], 1, 3', '[3, 4, 5]'],
      ['[7, 8, 9], 3, 2', '[]'],
    ],
  ],
  [
    'RTC 队列缺口',
    'gap(delay_ms, fps, remaining)',
    '计算等待新块期间缺少几个动作周期。先将延迟毫秒数乘以频率，再除以 1000 并向上取整，最后减去旧队列余量，结果最小为 0。输入均为非负整数，fps 大于 0。提示：整数向上取整可以先加 999 再用 // 1000。',
    'ticks = (delay_ms * fps + 999) // 1000\n    return max(0, ticks - remaining)',
    [
      ['180, 20, 2', '2'],
      ['200, 20, 4', '0'],
      ['201, 20, 4', '1'],
      ['110, 30, 1', '3'],
      ['0, 20, 3', '0'],
    ],
  ],
  [
    '时间集成加权平均',
    'ensemble(actions, decay)',
    '动作块里 actions[0] 是最旧的预测，最后一项是最新的。从最新一项开始往回，权重依次为 1、decay、decay²……，返回加权平均值（权重总和为分母）。空列表返回 0。decay 是 0 到 1 之间的小数，例如 0.5。',
    'if not actions:\n        return 0\n    total = 0\n    weight_sum = 0\n    weight = 1\n    for x in reversed(actions):\n        total += x * weight\n        weight_sum += weight\n        weight *= decay\n    return total / weight_sum',
    [
      ['[1, 2, 3], 0.5', '2.428571', '1e-5'],
      ['[4], 0.5', '4', '1e-6'],
      ['[], 0.9', '0', '1e-6'],
      ['[10, 20], 1', '15', '1e-6'],
      ['[2, 4, 6, 8], 0.5', '6.533333', '1e-5'],
    ],
  ],
  [
    '滑动窗口最大值',
    'window_max(values, k)',
    '返回每个长度为 k 的连续窗口中的最大值，窗口每次向右移动一格。k 不是正数或大于列表长度时返回空列表。用单调队列可以做到 O(n)，不必每个窗口重新扫描。',
    'from collections import deque\n    if k <= 0 or k > len(values):\n        return []\n    q = deque()\n    out = []\n    for i, v in enumerate(values):\n        while q and q[0] <= i - k:\n            q.popleft()\n        while q and values[q[-1]] <= v:\n            q.pop()\n        q.append(i)\n        if i >= k - 1:\n            out.append(values[q[0]])\n    return out',
    [
      ['[1, 3, -1, -3, 5, 3, 6, 7], 3', '[3, 3, 5, 5, 6, 7]'],
      ['[4, 2, 1], 1', '[4, 2, 1]'],
      ['[1, 2], 3', '[]'],
      ['[], 2', '[]'],
      ['[5, 5, 5, 1], 2', '[5, 5, 5]'],
    ],
  ],
  [
    '网格最短路径',
    'min_steps(grid)',
    'grid 是 0/1 矩阵，0 表示可通行、1 表示障碍。从左上角 (0, 0) 出发，每次只能上下左右移动一格，返回到右下角的最少步数；不可达、起点或终点是障碍、空网格都返回 -1。起点和终点重合时返回 0。用广度优先搜索（BFS）。',
    'from collections import deque\n    if not grid or not grid[0]:\n        return -1\n    rows = len(grid)\n    cols = len(grid[0])\n    if grid[0][0] == 1 or grid[rows - 1][cols - 1] == 1:\n        return -1\n    q = deque([(0, 0, 0)])\n    seen = [[False] * cols for _ in range(rows)]\n    seen[0][0] = True\n    while q:\n        r, c, d = q.popleft()\n        if r == rows - 1 and c == cols - 1:\n            return d\n        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):\n            nr = r + dr\n            nc = c + dc\n            if 0 <= nr < rows and 0 <= nc < cols and not seen[nr][nc] and grid[nr][nc] == 0:\n                seen[nr][nc] = True\n                q.append((nr, nc, d + 1))\n    return -1',
    [
      ['[[0, 0, 0], [0, 1, 0], [0, 0, 0]]', '4'],
      ['[[0]]', '0'],
      ['[[0, 1], [1, 0]]', '-1'],
      ['[[0, 1, 0]]', '-1'],
      ['[[0, 0], [1, 0]]', '2'],
      ['[[1]]', '-1'],
      ['[]', '-1'],
    ],
  ],
  [
    '多轮 RTC 缺口统计',
    'rtc_stats(delays_ms, fps, chunks, start)',
    '连续进行多轮推理。第 i 轮开始前旧队列还剩 remaining 步，等待新块耗时 delays_ms[i] 毫秒，chunks[i] 是新块的动作步数。每轮把等待时间按 fps 向上取整为动作周期数 ticks，缺口为 max(0, ticks − remaining)；新块到达后，下一轮开始时的 remaining 就是 chunks[i]。返回 [缺口总数, 发生缺口的轮数]。初始 remaining 为 start。',
    'total = 0\n    rounds = 0\n    remaining = start\n    for delay, chunk in zip(delays_ms, chunks):\n        ticks = (delay * fps + 999) // 1000\n        if ticks > remaining:\n            total += ticks - remaining\n            rounds += 1\n        remaining = chunk\n    return [total, rounds]',
    [
      ['[100, 120], 20, [5, 5], 2', '[0, 0]'],
      ['[200, 300], 20, [4, 3], 1', '[5, 2]'],
      ['[], 20, [], 3', '[0, 0]'],
      ['[0, 0], 30, [2, 2], 0', '[0, 0]'],
      ['[100, 50, 200], 20, [3, 2, 6], 0', '[4, 2]'],
      ['[201], 20, [10], 4', '[1, 1]'],
    ],
  ],
  [
    '带裁剪的去噪更新',
    'denoise(start, grads, lr, clip)',
    '从初始动作 start 开始，按顺序用梯度 grads 做去噪更新：每次先把梯度限制在 [−clip, clip] 内，再执行 x = x − lr × 梯度。返回更新后的 x。grads 为空时返回 start。',
    'x = start\n    for g in grads:\n        if g > clip:\n            g = clip\n        elif g < -clip:\n            g = -clip\n        x = x - lr * g\n    return x',
    [
      ['10, [2, -1, 0.5], 0.1, 5', '9.85', '1e-6'],
      ['0, [10, -10], 0.5, 4', '0', '1e-6'],
      ['5, [], 0.1, 1', '5', '1e-6'],
      ['1, [0.3, 0.2], 0.5, 10', '0.75', '1e-6'],
      ['-2, [5], 0.2, 3', '-2.6', '1e-6'],
    ],
  ],
  [
    '双相机时间戳最优配对',
    'align(front, wrist, limit)',
    '两路毫秒时间戳已按非降序排列，可重复。按原顺序一对一匹配，时间差绝对值不超过 limit，可跳帧。先让配对数最多，再让时间差绝对值之和最小。返回 [对数, 总误差]。两路各至多 100 帧，limit 非负。',
    `prev = [(0, 0)] * (len(wrist) + 1)
    for a in front:
        row = [(0, 0)]
        for j, b in enumerate(wrist):
            best = max(prev[j+1], row[-1])
            gap = abs(a - b)
            if gap <= limit:
                count, neg = prev[j]
                best = max(best, (count+1, neg-gap))
            row.append(best)
        prev = row
    return [prev[-1][0], -prev[-1][1]]`,
    [
      ['[4, 7], [1, 5], 3', '[2, 5]'],
      ['[1, 4], [3], 2', '[1, 1]'],
      ['[], [3], 0', '[0, 0]'],
      ['[2,2,2], [2,2], 0', '[2, 0]'],
      ['[0,10], [4,16], 3', '[0, 0]'],
      ['[0,3,7,8], [2,8], 3', '[2, 1]'],
    ],
    '第一组若把 4 就近配给 5，7 就没法配了。考虑两段前缀的最后一帧，可以跳过任一侧，或者配成一对。用 (对数, 负总误差) 比较优劣。',
  ],
  [
    '抓取后最长稳定区间',
    'stable(heights, tolerance)',
    '等间隔记录物体离桌高度（毫米）。0 表示落桌，None 表示丢帧，两者都中断区间。找出连续正高度中最大值减最小值不超过 tolerance 的最长段，返回从 0 开始的 [起点, 长度]。并列选最早，无解返回 [-1, 0]。容差非负，目标 O(n)。',
    `from collections import deque
    lo, hi = deque(), deque()
    left = 0
    best = [-1, 0]
    for i, x in enumerate(heights):
        if x is None or x <= 0:
            lo, hi = deque(), deque()
            left = i + 1
            continue
        while lo and heights[lo[-1]] >= x:
            lo.pop()
        while hi and heights[hi[-1]] <= x:
            hi.pop()
        lo.append(i)
        hi.append(i)
        while heights[hi[0]] - heights[lo[0]] > tolerance:
            left = min(lo[0], hi[0]) + 1
            if lo[0] < left:
                lo.popleft()
            if hi[0] < left:
                hi.popleft()
        if i-left+1 > best[1]:
            best = [left, i-left+1]
    return best`,
    [
      ['[0, 8, 10, 12, 11, None, 9], 2', '[2, 3]'],
      ['[], 1', '[-1, 0]'],
      ['[None,0], 3', '[-1, 0]'],
      ['[3,3,0,4,4], 0', '[0, 2]'],
      ['[5,4,3,2,1], 2', '[0, 3]'],
      ['[7,8,None,2,2,2], 1', '[3, 3]'],
      ['[2,9,3,5,4,3], 2', '[2, 4]'],
    ],
    '只比较相邻帧会漏掉缓慢漂移。用两个单调队列分别存最小值和最大值的下标。极差过大时，两个极值中更早的那个一定得离开窗口。',
  ],
  [
    '带延迟和缺帧的动作块融合',
    'fuse(blocks, n)',
    '模拟第 0 到 n−1 拍。每块为 [起始拍, 到达拍, 预测列表]，到达不早于起始，块可乱序。下标 j 的预测只对起始拍+j 有效，若此时尚未到达或值为 None 则跳过。按权重 len(列表)−j 融合同拍预测，均值向下取整。无预测则沿用上拍，初值 0。请只遍历每个预测一次。',
    `sums = [0] * n
    weights = [0] * n
    for start, arrival, values in blocks:
        for j, x in enumerate(values):
            t = start + j
            if 0 <= t < n and t >= arrival and x is not None:
                w = len(values) - j
                sums[t] += w * x
                weights[t] += w
    last = 0
    out = []
    for t in range(n):
        if weights[t]:
            last = sums[t] // weights[t]
        out.append(last)
    return out`,
    [
      ['[[0, 1, [4, 8, 10]], [1, 1, [2, 4]]], 4', '[0, 5, 7, 7]'],
      ['[], 3', '[0, 0, 0]'],
      ['[[0,0,[3,None,0]]], 4', '[3, 3, 0, 0]'],
      ['[[1,1,[4,5]], [0,0,[2,1]]], 3', '[2, 3, 5]'],
      ['[[0,0,[-2]], [0,0,[-1]]], 1', '[-2]'],
      ['[[0,3,[8,9]], [1,1,[3,4,5]]], 2', '[0, 3]'],
      ['[[0,0,[2]]], 0', '[]'],
    ],
    '把预测按目标拍累加分子和分母，最后再从左到右补空拍。迟到的动作不能整体顺延，数值 0 也不能当作缺帧。',
  ],
  [
    '带朝向约束的底盘最短路径',
    'dock(grid, start_dir, goal_dir)',
    '非空矩形地图中 0 可通行，1 为障碍。从左上角出发，到右下角且朝向 goal_dir 才算停靠。方向 0、1、2、3 对应北、东、南、西。每拍可前进一格或原地左转、右转 90°，不能倒车。返回最少拍数。起终点被堵或无路返回 −1。',
    `from collections import deque
    h, w = len(grid), len(grid[0])
    if grid[0][0] or grid[-1][-1]:
        return -1
    dirs = [(-1,0), (0,1), (1,0), (0,-1)]
    q = deque([(0,0,start_dir,0)])
    seen = {(0,0,start_dir)}
    while q:
        r, c, d, t = q.popleft()
        if r == h-1 and c == w-1 and d == goal_dir:
            return t
        dr, dc = dirs[d]
        for a,b,k in [(r,c,(d+1)%4), (r,c,(d+3)%4), (r+dr,c+dc,d)]:
            if 0 <= a < h and 0 <= b < w and not grid[a][b]:
                if (a,b,k) not in seen:
                    seen.add((a,b,k))
                    q.append((a,b,k,t+1))
    return -1`,
    [
      ['[[0,0],[0,0]], 1, 2', '3'],
      ['[[0]], 0, 2', '2'],
      ['[[0]], 1, 1', '0'],
      ['[[1]], 0, 0', '-1'],
      ['[[0,1],[1,0]], 1, 1', '-1'],
      ['[[0,0,0]], 3, 3', '6'],
      ['[[0,1,0],[0,0,0],[1,1,0]], 1, 1', '8'],
      ['[[0,1]], 1, 2', '-1'],
    ],
    '同一个格子朝向不同，下一步的选择也不同。把行、列、朝向一起记入访问集合，按耗时逐层扩展。到达目标格后还可能要原地旋转。',
  ],
] as const;

// 题序与个人草稿、通过记录对应，保留原有题目锚点。
export const exercises = tasks.map(([title, signature], i) => ({
  title,
  level: i < 4 ? '入门' : i < 8 ? '基础' : i < 13 ? '进阶' : '挑战',
  id: 'exercise-' + (i === 6 ? 'window' : i === 7 ? 'delay' : signature.split('(')[0]),
}));
