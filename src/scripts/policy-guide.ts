// 直接访问模型链接时展开对应内容，手动打开的其他对照条目保持原状。
function revealPolicy() {
  const policy = document.getElementById(location.hash.slice(1));
  if (policy instanceof HTMLDetailsElement && policy.closest('#models')) policy.open = true;
}
window.addEventListener('hashchange', revealPolicy);
revealPolicy();

const decay = document.querySelector<HTMLInputElement>('#decay')!;
const estimates = [...document.querySelectorAll<HTMLElement>('#ensemble .estimate')];
function updateEnsemble() {
  // 同一目标时刻，按推理发生的先后排序。0 对应最早的预测。
  const m = decay.valueAsNumber;
  const weights = estimates.map((_, index) => Math.exp(-m * index));
  const total = weights.reduce((a, b) => a + b, 0);
  let opening = 0;
  estimates.forEach((row, index) => {
    const ratio = weights[index]! / total;
    const percent = (100 * ratio).toFixed(1) + '%';
    row.querySelector<HTMLElement>('.weight')!.style.width = percent;
    row.querySelector('.percent')!.textContent = percent;
    opening += Number(row.dataset.mm) * ratio;
  });
  document.getElementById('opening')!.textContent = opening.toFixed(1) + ' mm';
  document.getElementById('decay-value')!.textContent = m.toFixed(2);
}
decay.addEventListener('input', updateEnsemble);
updateEnsemble();

const latency = document.querySelector<HTMLInputElement>('#latency')!;
const queue = document.querySelector<HTMLInputElement>('#queue')!;
const lanes = [...document.querySelectorAll('#rtc .lane')].map((row) => [...row.querySelectorAll('i')]);
function updateTiming() {
  // 20 Hz 示例，一个动作周期为 50 ms。每一列画一个完整周期。
  const ms = latency.valueAsNumber;
  const q = queue.valueAsNumber;
  const d = Math.ceil(ms / 50);
  document.getElementById('ms-value')!.textContent = ms + ' ms';
  document.getElementById('queue-value')!.textContent = q + ' 步';
  lanes[0]!.forEach((cell, i) => (cell.className = i < d ? 'gap' : 'new'));
  lanes[1]!.forEach((cell, i) => (cell.className = i < d ? 'busy' : ''));
  lanes[2]!.forEach((cell, i) => (cell.className = i >= d ? 'new' : i < q ? 'old' : 'gap'));
  const coverage =
    q < d
      ? '旧队列少了 ' + (d - q) + ' 步，可能出现停顿。'
      : q === d
        ? '刚好衔接，没有给延迟波动留出余量。'
        : '旧队列能覆盖等待期，还多 ' + (q - d) + ' 步。';
  document.getElementById('timing')!.textContent =
    '计算占用 ' + d + ' 个周期。' + coverage + (d ? ' 新块跳过前 ' + d + ' 步。' : ' 新块可从第一步开始。');
}
latency.addEventListener('input', updateTiming);
queue.addEventListener('input', updateTiming);
updateTiming();
