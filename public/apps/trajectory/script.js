'use strict';

// 原生静态应用，所有坐标使用固定的逻辑单位，导出值与屏幕尺寸无关。
const byId = (id) => document.getElementById(id);
const board = byId('board');
const ctx = board.getContext('2d');
const initial = [
  [6, 13],
  [25, 44],
  [43, 32],
  [61, 16],
  [79, 43],
  [94, 49],
];
const maxPoints = 24;
const limit = (value, max) => Math.min(max, Math.max(0, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const makePoints = () => initial.map(([x, y]) => ({ x, y }));
let points = makePoints(),
  selected = 2,
  curve = 'spline';
let samples = [],
  lengths = [],
  total = 0,
  progress = 0;
let playing = false,
  frame = 0,
  lastTime = 0,
  dragging = null;
let width = 0,
  height = 0,
  step = 1,
  left = 0,
  bottom = 0;
const px = (x) => left + x * step;
const py = (y) => bottom - y * step;

function interpolate(a, b, c, d, t) {
  if (curve === 'linear') return b + (c - b) * t;
  return (
    0.5 *
    (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
  );
}

function samplePath() {
  samples = [points[0]];
  lengths = [0];
  total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] || points[i],
      b = points[i],
      c = points[i + 1],
      d = points[i + 2] || c;
    const n = curve === 'linear' ? 1 : 80;
    for (let j = 1; j <= n; j++) {
      const x = interpolate(a.x, b.x, c.x, d.x, j / n);
      const y = interpolate(a.y, b.y, c.y, d.y, j / n);
      const point = { x, y };
      total += distance(point, samples.at(-1));
      lengths.push(total);
      samples.push(point);
    }
  }
}

// 在单调递增的累计弧长表里查找位置，重合点也不会引起除零。
function position(ratio) {
  const target = limit(ratio, 1) * total;
  let lo = 0,
    hi = lengths.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid] < target) lo = mid;
    else hi = mid;
  }
  const u = (target - lengths[lo]) / (lengths[hi] - lengths[lo] || 1);
  const a = samples[lo],
    b = samples[hi];
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}

function resize() {
  width = board.clientWidth;
  height = board.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  board.width = Math.round(width * dpr);
  board.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  step = Math.min((width - 38) / 100, (height - 38) / 60);
  left = (width - 100 * step) / 2;
  bottom = (height + 60 * step) / 2;
  render();
}

function circle(x, y, r, fill, stroke, line = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = line;
    ctx.stroke();
  }
}
function trace(list) {
  ctx.beginPath();
  list.forEach((p) => ctx.lineTo(px(p.x), py(p.y)));
}
function grid() {
  const bg = ctx.createRadialGradient(
    width * 0.42,
    height * 0.5,
    0,
    width * 0.48,
    height * 0.5,
    width * 0.69,
  );
  bg.addColorStop(0, '#112654');
  bg.addColorStop(0.55, '#0b1936');
  bg.addColorStop(1, '#070d1c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = -10; i <= 30; i++) {
    ctx.beginPath();
    ctx.moveTo(px(i * 5), 0);
    ctx.lineTo(px(i * 5), height);
    ctx.moveTo(0, py(i * 5));
    ctx.lineTo(width, py(i * 5));
    ctx.lineWidth = 0.75;
    ctx.strokeStyle = i % 2 ? '#44649b30' : '#506ca552';
    ctx.stroke();
  }
  for (let x = 0; x <= 100; x += 10) {
    for (let y = 0; y <= 60; y += 10) {
      ctx.fillStyle = 'rgba(148,188,255,.45)';
      ctx.fillRect(px(x) - 1, py(y) - 1, 2, 2);
    }
  }
  if (width > 540) {
    ctx.fillStyle = '#8198bc';
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    for (let x = 0; x <= 100; x += 20) ctx.fillText(x, px(x), height - 10);
    for (let y = 20; y < 60; y += 20) ctx.fillText(y, 16, py(y) + 4);
  }
}

function render() {
  if (!width) return;
  grid();
  const scale = Math.max(0.78, width / 900);
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  gradient.addColorStop(0, '#6781ff');
  gradient.addColorStop(0.42, '#398dff');
  gradient.addColorStop(0.78, '#36e0ff');
  gradient.addColorStop(1, '#a0fbff');
  trace(points);
  ctx.strokeStyle = '#a7ceff7a';
  ctx.lineWidth = 1.4 * scale;
  ctx.setLineDash([6 * scale, 7 * scale]);
  ctx.stroke();
  ctx.setLineDash([]);
  trace(samples);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = gradient;
  ctx.shadowColor = '#227fff';
  ctx.shadowBlur = 18 * scale;
  ctx.lineWidth = 7 * scale;
  ctx.globalAlpha = 0.44;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 3.5 * scale;
  ctx.stroke();
  ctx.shadowBlur = 0;
  for (let i = 0; i <= 100; i++) {
    const p = position(i / 100);
    circle(px(p.x), py(p.y), 1.45 * scale, '#e0fcff');
  }
  points.forEach((p, i) => {
    const x = px(p.x),
      y = py(p.y);
    const color = i === selected ? '#50ecff' : '#d9efff';
    if (i === selected) circle(x, y, 16 * scale, '#43b3ff22', '#7ae2ff96', 1.4 * scale);
    circle(x, y, 7 * scale, '#0b1935', color, 2.5 * scale);
    circle(x, y, 2.4 * scale, color);
    if (width > 520) {
      ctx.textAlign = 'center';
      ctx.font = `${13 * scale}px monospace`;
      ctx.fillStyle = '#cadcf4';
      ctx.fillText('P' + (i + 1), x, y < 38 ? y + 32 * scale : y - 21 * scale);
    }
  });
  const marker = position(progress);
  ctx.shadowBlur = 16 * scale;
  ctx.shadowColor = '#8af6ff';
  circle(px(marker.x), py(marker.y), 6 * scale, '#f1fdff', '#67f6ff', 2 * scale);
  ctx.shadowBlur = 0;
  byId('progress').value = Math.round(progress * 1000);
  byId('percentage').value = Math.round(progress * 100) + '%';
}

function sync() {
  const picker = byId('selected');
  if (picker.options.length !== points.length) {
    picker.replaceChildren(...points.map((_, i) => new Option('P' + (i + 1), String(i))));
  }
  picker.value = selected;
  byId('pos-x').value = points[selected].x.toFixed(1);
  byId('pos-y').value = points[selected].y.toFixed(1);
  byId('count').textContent = points.length;
  byId('length').textContent = total.toFixed(2);
  byId('remove').disabled = points.length <= 2;
  byId('insert').disabled = points.length >= maxPoints;
  byId('play').disabled = total === 0;
  byId('method').textContent = curve === 'linear' ? '分段线性插值' : 'Catmull–Rom 样条';
  document
    .querySelectorAll('[data-curve]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.curve === curve));
}

function pause() {
  playing = false;
  cancelAnimationFrame(frame);
  byId('play').textContent = progress >= 1 ? '重播' : '播放';
}
function refresh() {
  progress = 0;
  pause();
  samplePath();
  sync();
  render();
}
function tick(now) {
  if (!playing) return;
  progress = Math.min(1, progress + ((now - lastTime) * Number(byId('speed').value)) / 6000);
  lastTime = now;
  render();
  if (progress >= 1) pause();
  else frame = requestAnimationFrame(tick);
}
byId('play').onclick = () => {
  if (playing) return pause();
  if (progress >= 1) progress = 0;
  playing = true;
  byId('play').textContent = '暂停';
  lastTime = performance.now();
  frame = requestAnimationFrame(tick);
};
byId('progress').oninput = (event) => {
  progress = Number(event.target.value) / 1000;
  pause();
  render();
};
document.querySelectorAll('[data-curve]').forEach((btn) => {
  btn.onclick = () => {
    curve = btn.dataset.curve;
    refresh();
  };
});
byId('selected').onchange = (e) => {
  selected = Number(e.target.value);
  sync();
  render();
};
byId('insert').onclick = () => {
  if (points.length >= maxPoints) return;
  const next = Math.min(selected + 1, points.length - 1);
  const a = points[next - 1],
    b = points[next];
  points.splice(next, 0, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  selected = next;
  refresh();
};
byId('remove').onclick = () => {
  if (points.length <= 2) return;
  points.splice(selected, 1);
  selected = Math.min(selected, points.length - 1);
  refresh();
};
byId('reset').onclick = () => {
  points = makePoints();
  selected = 2;
  curve = 'spline';
  byId('speed').value = '1';
  refresh();
};
for (const key of ['x', 'y']) {
  byId('pos-' + key).onchange = (event) => {
    const n = event.target.valueAsNumber;
    if (Number.isFinite(n)) points[selected][key] = limit(n, key === 'x' ? 100 : 60);
    refresh();
  };
}

function pointer(e) {
  const bounds = board.getBoundingClientRect();
  return {
    x: limit((e.clientX - bounds.left - left) / step, 100),
    y: limit((bottom - e.clientY + bounds.top) / step, 60),
  };
}
board.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  const p = pointer(e);
  const near = points.reduce((best, v, i) => (distance(p, v) < distance(p, points[best]) ? i : best), 0);
  if (distance(p, points[near]) * step < 16) {
    selected = near;
    pause();
    sync();
    render();
  } else if (points.length < maxPoints) {
    points.push(p);
    selected = points.length - 1;
    refresh();
  } else return;
  board.setPointerCapture(e.pointerId);
  dragging = e.pointerId;
};
board.onpointermove = (e) => {
  if (dragging !== e.pointerId) return;
  points[selected] = pointer(e);
  refresh();
};
board.onlostpointercapture = () => {
  dragging = null;
};
board.onkeydown = (e) => {
  const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key];
  if (e.key === 'Delete') byId('remove').click();
  if (!delta) return;
  e.preventDefault();
  const size = e.shiftKey ? 5 : 0.5;
  const p = points[selected];
  p.x = limit(p.x + delta[0] * size, 100);
  p.y = limit(p.y + delta[1] * size, 60);
  refresh();
};
byId('export').onclick = () => {
  const content = JSON.stringify({ curve, controlPoints: points, length: total, samples }, null, 2);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  link.download = 'trajectory.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
refresh();
new ResizeObserver(resize).observe(board);
