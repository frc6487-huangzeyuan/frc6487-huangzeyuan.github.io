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
];
const task = el('task'),
  ed = el('editor'),
  run = el('run');
tasks.forEach(([name], i) => task.add(new Option(i + 1 + ' / ' + tasks.length + '　' + name, i)));
function count() {
  el('passed').textContent =
    '已通过 ' + tasks.filter((_, i) => read('ok' + i)).length + ' / ' + tasks.length;
}
function show(reset = false) {
  const [, sig, desc, answer, tests] = tasks[task.value],
    head = 'def ' + sig + ':\n    ';
  el('prompt').textContent = desc;
  el('example').textContent = sig.split('(')[0] + '(' + tests[0][0] + ') → ' + tests[0][1];
  ed.value = (!reset && read('code' + task.value)) || head + '# 在这里完成函数\n    pass';
  el('solution').textContent = head + answer;
  el('answer').open = false;
  el('result').textContent = '';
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
ed.oninput = () => save('code' + task.value, ed.value);
show();
openExercise();
run.onclick = () => {
  const [, sig, , , cases] = tasks[task.value],
    name = sig.split('(')[0];
  const tests = cases
    .map(
      ([args, want], i) =>
        'assert ' + name + '(' + args + ') == ' + want + ', "case ' + (i + 1) + ': expected ' + want + '"',
    )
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
