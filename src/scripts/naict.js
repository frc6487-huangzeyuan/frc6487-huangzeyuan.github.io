const el = (id) => document.getElementById(id);
const done = [...document.querySelectorAll('.done')];
function save(key, value) {
  try {
    localStorage.setItem('naict-' + key, JSON.stringify(value));
  } catch {}
}
function read(key) {
  try {
    return JSON.parse(localStorage.getItem('naict-' + key));
  } catch {
    return null;
  }
}
function progress() {
  el('progress').textContent = '已完成 ' + done.filter((x) => x.checked).length + ' / 4 个阶段';
  save(
    'steps',
    done.map((x) => x.checked),
  );
}
done.forEach((x, i) => {
  x.checked = !!read('steps')?.[i];
  x.onchange = progress;
});
progress();
function loss() {
  const x = +el('pred').value,
    errors = [20, 30, 70].map((y) => y - x);
  el('mm').textContent = x + ' mm';
  el('bars').innerHTML = errors
    .map(
      (d, i) =>
        '<div style="display:flex;align-items:center;gap:14px">' +
        [20, 30, 70][i] +
        ' mm <span style="background:var(--line);flex:1"><span style="display:block;height:6px;background:var(--blue);width:' +
        Math.abs(d) / 0.9 +
        '%"></span></span>差 ' +
        Math.abs(d) +
        '</div>',
    )
    .join('');
  el('loss').textContent =
    'MSE ' +
    (errors.reduce((a, d) => a + d * d, 0) / 3).toFixed(1) +
    ' mm²　 MAE ' +
    (errors.reduce((a, d) => a + Math.abs(d), 0) / 3).toFixed(1) +
    ' mm';
}
el('pred').oninput = loss;
loss();
function chart() {
  const t = +el('time').value,
    k = +el('chunk').value,
    n = Math.min(k, 48 - t);
  el('tv').textContent = t;
  el('kv').textContent = k;
  const pts = Array.from({ length: 48 }, (_, i) => [
    18 + i * 12,
    65 + 34 * Math.sin(i / 6) + 13 * Math.cos(i / 2.4),
  ]);
  el('curve').innerHTML =
    '<rect x="' +
    (12 + t * 12) +
    '" width="' +
    n * 12 +
    '" height="135" fill="var(--soft)"/><polyline fill="none" stroke="var(--border)" stroke-width="2" points="' +
    pts.join(' ') +
    '"/>' +
    pts
      .map(
        ([x, y], i) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (i === t ? 6 : 3) +
          '" fill="var(--' +
          (i >= t && i < t + k ? 'accent' : 'muted') +
          ')"/>',
      )
      .join('');
  el('window').textContent =
    '第 ' +
    t +
    '–' +
    (t + n - 1) +
    ' 帧　·　' +
    n +
    ' 个有效动作　·　30 Hz 下覆盖 ' +
    (n / 30).toFixed(2) +
    ' s' +
    (n < k ? '　·　缺 ' + (k - n) + ' 帧' : '');
}
el('time').oninput = el('chunk').oninput = chart;
chart();
const quizzes = [...document.querySelectorAll('.quiz')];
function score() {
  el('score').textContent =
    '答对 ' + quizzes.filter((q) => q.dataset.ok === 'true').length + ' / ' + quizzes.length + ' 题';
}
quizzes.forEach((q) => {
  const buttons = [...q.querySelectorAll('button')],
    p = q.querySelector('p'),
    why = p.textContent;
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        buttons.forEach((x) => x.setAttribute('aria-pressed', String(b === x)));
        q.dataset.ok = String(i === +q.dataset.correct);
        p.hidden = false;
        p.textContent = (i === +q.dataset.correct ? '正确。' : '再想想。') + why;
        score();
      }),
  );
});
score();
const tasks = [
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
];
const task = el('task'),
  ed = el('editor'),
  run = el('run'),
  hl = el('highlight'),
  hlc = el('highlight-code');
const PY_KEYWORDS = new Set(
  (
    'False None True and as assert async await break class continue def del elif else except ' +
    'finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'
  ).split(' '),
);
const PY_BUILTINS = new Set(
  (
    'abs all any bool dict enumerate filter float int isinstance len list map max min open print range ' +
    'reversed round set sorted str sum tuple type zip Exception ValueError TypeError KeyError IndexError ' +
    'AssertionError ZeroDivisionError'
  ).split(' '),
);
const OPS3 = ['**=', '//=', '<<=', '>>=', '...'];
const OPS2 = ['**', '//', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '->', ':='];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ESC[c]);
}
function isIdentStart(c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_';
}
function isIdent(c) {
  return isIdentStart(c) || (c >= '0' && c <= '9');
}
function isDigit(c) {
  return c >= '0' && c <= '9';
}
function highlightPython(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let afterDef = false;
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) {
      let j = i + 1;
      while (j < n && /\s/.test(src[j])) j++;
      out += escapeHtml(src.slice(i, j));
      i = j;
      continue;
    }
    if (c === '#') {
      let j = i;
      while (j < n && src[j] !== '\n') j++;
      out += '<span class="tok-comment">' + escapeHtml(src.slice(i, j)) + '</span>';
      i = j;
      afterDef = false;
      continue;
    }
    let prefix = 0;
    if (isIdentStart(c)) {
      let j = i;
      while (j < n && isIdent(src[j])) j++;
      if (
        j < n &&
        (src[j] === '"' || src[j] === "'") &&
        /^(?:[rRbBuUfF]|[rR][bBfF]|[bBfF][rR])$/.test(src.slice(i, j))
      ) {
        prefix = j - i;
      }
    }
    const qp = i + prefix;
    if (src[qp] === '"' || src[qp] === "'") {
      const q = src[qp];
      const triple = src.startsWith(q + q + q, qp);
      const delim = triple ? q + q + q : q;
      let j = qp + delim.length;
      while (j < n) {
        if (src[j] === '\\') {
          j += 2;
          continue;
        }
        if (src.startsWith(delim, j)) {
          j += delim.length;
          break;
        }
        if (!triple && src[j] === '\n') break;
        j++;
      }
      out += '<span class="tok-string">' + escapeHtml(src.slice(i, j)) + '</span>';
      i = j;
      afterDef = false;
      continue;
    }
    if (isDigit(c) || (c === '.' && isDigit(src[i + 1] || ''))) {
      let j = i;
      if (c === '0' && /[xXbBoO]/.test(src[i + 1] || '')) {
        const kind = src[i + 1].toLowerCase();
        j += 2;
        const re = kind === 'x' ? /[0-9a-fA-F_]/ : kind === 'b' ? /[01_]/ : /[0-7_]/;
        while (j < n && re.test(src[j])) j++;
      } else {
        while (j < n && (isDigit(src[j]) || src[j] === '_')) j++;
        if (src[j] === '.') {
          j++;
          while (j < n && (isDigit(src[j]) || src[j] === '_')) j++;
        }
        if (src[j] === 'e' || src[j] === 'E') {
          let k = j + 1;
          if (src[k] === '+' || src[k] === '-') k++;
          if (isDigit(src[k] || '')) {
            j = k;
            while (j < n && (isDigit(src[j]) || src[j] === '_')) j++;
          }
        }
        if (src[j] === 'j' || src[j] === 'J') j++;
      }
      out += '<span class="tok-number">' + escapeHtml(src.slice(i, j)) + '</span>';
      i = j;
      afterDef = false;
      continue;
    }
    if (isIdentStart(c)) {
      let j = i + 1;
      while (j < n && isIdent(src[j])) j++;
      const word = src.slice(i, j);
      let k = j;
      while (k < n && /\s/.test(src[k])) k++;
      let cls = 'tok-name';
      if (PY_KEYWORDS.has(word)) {
        cls = 'tok-keyword';
        afterDef = word === 'def' || word === 'class';
      } else if (afterDef) {
        cls = 'tok-def';
        afterDef = false;
      } else if (src[k] === '(') {
        cls = PY_BUILTINS.has(word) ? 'tok-builtin' : 'tok-func';
      } else if (PY_BUILTINS.has(word)) {
        cls = 'tok-builtin';
      }
      out += '<span class="' + cls + '">' + escapeHtml(word) + '</span>';
      i = j;
      continue;
    }
    const three = src.slice(i, i + 3);
    if (OPS3.includes(three)) {
      out += '<span class="tok-op">' + escapeHtml(three) + '</span>';
      i += 3;
      afterDef = false;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (OPS2.includes(two)) {
      out += '<span class="tok-op">' + escapeHtml(two) + '</span>';
      i += 2;
      afterDef = false;
      continue;
    }
    if ('+-*/%=<>!&|^~@'.includes(c)) {
      out += '<span class="tok-op">' + escapeHtml(c) + '</span>';
      i++;
      afterDef = false;
      continue;
    }
    if ('()[]{}'.includes(c) || ',:;.'.includes(c)) {
      out += '<span class="tok-punct">' + escapeHtml(c) + '</span>';
      i++;
      afterDef = false;
      continue;
    }
    out += escapeHtml(c);
    i++;
    afterDef = false;
  }
  return out;
}
function syncScroll() {
  hl.scrollTop = ed.scrollTop;
  hl.scrollLeft = ed.scrollLeft;
}
function paint() {
  hlc.innerHTML = highlightPython(ed.value);
  syncScroll();
}
tasks.forEach(([name], i) => task.add(new Option(i + 1 + ' / ' + tasks.length + '　' + name, i)));
function count() {
  el('passed').textContent =
    '已通过 ' + tasks.filter((_, i) => read('ok' + i)).length + ' / ' + tasks.length;
}
function show(reset = false) {
  const [, sig, desc, answer, tests] = tasks[task.value],
    head = 'def ' + sig + ':\n    ';
  el('prompt').textContent = desc;
  el('example').textContent =
    sig.split('(')[0] + '(' + tests[0][0] + ') ' + (tests[0][2] ? '≈ ' : '→ ') + tests[0][1];
  ed.value = (!reset && read('code' + task.value)) || head + '# 在这里完成函数\n    pass';
  ed.scrollTop = 0;
  ed.scrollLeft = 0;
  el('solution').textContent = head + answer;
  el('answer').open = false;
  el('result').textContent = '';
  paint();
  count();
}
task.onchange = () => show();
function openExercise() {
  const index = { '#exercise-window': 6, '#exercise-delay': 7 }[location.hash];
  if (index !== undefined && !run.disabled) {
    task.selectedIndex = index;
    show();
  }
}
window.addEventListener('hashchange', openExercise);
el('reset').onclick = () => {
  show(true);
  save('code' + task.value, null);
};
ed.oninput = () => {
  save('code' + task.value, ed.value);
  paint();
};
ed.onscroll = () => syncScroll();
show();
openExercise();
run.onclick = () => {
  const [, sig, , , cases] = tasks[task.value],
    name = sig.split('(')[0];
  const tests = cases
    .map(([args, want, tol], i) => {
      const label = '"case ' + (i + 1) + ': expected ' + want + '"';
      return tol
        ? 'assert abs(' + name + '(' + args + ') - (' + want + ')) < ' + tol + ', ' + label
        : 'assert ' + name + '(' + args + ') == ' + want + ', ' + label;
    })
    .join('\n');
  const worker = new Worker(el('lab').dataset.worker);
  run.disabled = task.disabled = ed.disabled = el('reset').disabled = true;
  el('result').textContent = '测试中…';
  function finish(msg) {
    worker.terminate();
    clearTimeout(timer);
    run.disabled = task.disabled = ed.disabled = el('reset').disabled = false;
    el('result').textContent = msg;
  }
  const timer = setTimeout(() => finish('运行超时，请检查循环或重新运行。'), 8000);
  worker.onerror = () => finish('解释器加载失败，请刷新重试。');
  worker.onmessage = ({ data }) => {
    if (data.ok) save('ok' + task.value, true);
    count();
    finish(
      data.log + (data.ok ? '✓ 已通过全部 ' + cases.length + ' 组测试' : '\n请检查返回值和边界条件。'),
    );
  };
  worker.postMessage({ source: ed.value, tests });
};
