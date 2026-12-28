'use strict';

const $ = (id) => document.getElementById(id);
const canvas = $('map');
const ctx = canvas.getContext('2d');
const cols = 22,
  rows = 14,
  size = cols * rows;
const cell = (x, y) => x + y * cols;
const cx = (id) => id % cols;
const cy = (id) => Math.floor(id / cols);
const inBounds = (x, y) => x >= 0 && x < cols && y >= 0 && y < rows;

let start,
  goal,
  walls,
  mode = 'wall',
  algo = 'astar',
  iso = true;
let result = null,
  shown = 0,
  timer = 0;
let width, height, unit, ox, oy, ax, ay, bx, by;
const wallHeight = 0.61;
let pointer = null,
  lastCell = -1,
  cursor = 0,
  keyboard = false;

function initMap() {
  start = cell(1, 10);
  goal = cell(20, 2);
  walls = new Set();
  const blocks = [
    [2, 2, 3, 2],
    [4, 7, 1, 5],
    [5, 7, 3, 1],
    [7, 1, 1, 4],
    [8, 4, 4, 1],
    [10, 8, 2, 5],
    [12, 8, 3, 1],
    [14, 2, 1, 5],
    [17, 5, 3, 2],
    [18, 9, 1, 3],
    [14, 11, 2, 1],
    [1, 6, 1, 1],
  ];
  for (const [x, y, w, h] of blocks) {
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) walls.add(cell(i, j));
  }
  cursor = start;
}

function solve() {
  const estimate = (id) =>
    algo === 'astar' ? Math.abs(cx(id) - cx(goal)) + Math.abs(cy(id) - cy(goal)) : 0;
  const costs = new Array(size).fill(Infinity);
  const closed = new Set(),
    open = new Set([start]);
  const parent = new Int32Array(size).fill(-1);
  const order = [],
    path = [];
  costs[start] = 0;
  while (open.size) {
    let best = Infinity,
      current = -1;
    for (const id of open) {
      const score = costs[id] + estimate(id);
      if (score < best || (score === best && costs[id] > costs[current])) {
        best = score;
        current = id;
      }
    }
    open.delete(current);
    closed.add(current);
    order.push(current);
    if (current === goal) {
      for (let id = current; id !== -1; id = parent[id]) path.push(id);
      path.reverse();
      break;
    }
    for (const [dx, dy] of [
      [1, 0],
      [0, -1],
      [-1, 0],
      [0, 1],
    ]) {
      const x = cx(current) + dx,
        y = cy(current) + dy;
      const id = cell(x, y);
      if (!inBounds(x, y) || walls.has(id) || closed.has(id)) continue;
      if (costs[current] + 1 < costs[id]) {
        costs[id] = costs[current] + 1;
        parent[id] = current;
        open.add(id);
      }
    }
  }
  return { order, path };
}
function pause() {
  clearInterval(timer);
  timer = 0;
}
function clearResult() {
  pause();
  result = null;
  shown = 0;
  update();
}
function update() {
  const done = result && shown === result.order.length;
  $('status').textContent = !result
    ? '等待运行'
    : done
      ? result.path.length
        ? '已找到最短路径'
        : '无法抵达终点'
      : timer
        ? '搜索中…'
        : '已暂停';
  $('visited').textContent = shown;
  $('distance').textContent = done && result.path.length ? result.path.length - 1 + ' 步' : '—';
  $('run').textContent = timer ? '暂停' : done ? '重新搜索' : result ? '继续搜索' : '运行搜索';
  draw();
}
function advance() {
  if (!result || shown >= result.order.length) {
    result = solve();
    shown = 0;
  }
  shown++;
  if (shown === result.order.length) pause();
  update();
}
$('run').onclick = () => {
  if (timer) {
    pause();
    update();
    return;
  }
  timer = setInterval(advance, 28);
  advance();
};
$('step').onclick = () => {
  pause();
  advance();
};
$('reset').onclick = () => {
  initMap();
  clearResult();
};
$('clear').onclick = () => {
  walls.clear();
  clearResult();
};
$('view').onclick = () => {
  iso = !iso;
  $('view').textContent = iso ? '俯视图' : '立体图';
  $('view').setAttribute('aria-label', '切换到' + $('view').textContent);
  resize();
};
document.querySelectorAll('[data-mode]').forEach((button) => {
  button.onclick = () => {
    mode = button.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b === button));
  };
});
document.querySelectorAll('[data-algo]').forEach((button) => {
  button.onclick = () => {
    algo = button.dataset.algo;
    document.querySelectorAll('[data-algo]').forEach((b) => b.setAttribute('aria-pressed', b === button));
    $('method').textContent =
      algo === 'astar' ? '代价 + 到终点的曼哈顿距离' : '按从起点出发的已知最小代价搜索';
    clearResult();
  };
});

function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // 两组基向量在平面与立体视图间切换，点击时用同一变换的逆矩阵取回格子。
  [ax, ay, bx, by] = iso ? [1, 0.36, -0.72, 0.58] : [1, 0, 0, 1];
  const w = ax * cols - bx * rows,
    h = ay * cols + by * rows;
  unit = Math.min(width / (w + 2.6), height / (h + 2.3));
  ox = (width - (ax * cols + bx * rows) * unit) / 2;
  oy = (height - h * unit) / 2 + (iso ? 0.15 * unit : 0);
  draw();
}
function project(x, y, z = 0) {
  return [ox + (x * ax + y * bx) * unit, oy + (x * ay + y * by - z) * unit];
}
function polygon(points, color, stroke) {
  ctx.beginPath();
  for (const p of points) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = Math.max(0.7, unit / 28);
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function drawTile(id, color, seen) {
  const x = cx(id),
    y = cy(id);
  const wall = walls.has(id),
    z = iso && wall ? wallHeight : 0,
    gap = 0.033;
  const a = project(x + gap, y + gap, z),
    b = project(x + 1 - gap, y + gap, z);
  const c = project(x + 1 - gap, y + 1 - gap, z),
    d = project(x + gap, y + 1 - gap, z);
  if (iso) {
    const e = project(x + 1 - gap, y + 1 - gap, -0.2);
    polygon([b, c, e, project(x + 1 - gap, y + gap, -0.2)], wall ? '#3a4060' : '#1b1e35');
    polygon([c, d, project(x + gap, y + 1 - gap, -0.2), e], wall ? '#282d4a' : '#13172a');
  }
  const border = keyboard && cursor === id ? '#fff' : wall ? '#a6accc' : seen ? '#9b82ff' : '#384462';
  polygon([a, b, c, d], color, border);
}
function draw() {
  if (!width) return;
  const bg = ctx.createRadialGradient(
    width * 0.55,
    height * 0.38,
    0,
    width * 0.5,
    height * 0.5,
    width * 0.72,
  );
  bg.addColorStop(0, '#221e46');
  bg.addColorStop(1, '#070b19');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const visited = new Set(result?.order.slice(0, shown));
  const path = result && shown === result.order.length ? result.path : [];
  const route = new Set(path);
  for (let id = 0; id < size; id++) {
    const seen = visited.has(id);
    const color =
      id === start
        ? '#42cca5'
        : id === goal
          ? '#ffac51'
          : walls.has(id)
            ? '#737d9e'
            : route.has(id)
              ? '#247395'
              : seen
                ? '#654fc6'
                : '#1a243e';
    drawTile(id, color, seen);
  }
  if (path.length) {
    ctx.beginPath();
    for (const id of path) ctx.lineTo(...project(cx(id) + 0.5, cy(id) + 0.5, 0.02));
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = '#68edff';
    ctx.shadowBlur = unit * 0.52;
    ctx.strokeStyle = '#88f5ff';
    ctx.lineWidth = Math.max(2, 0.16 * unit);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  for (const id of [start, goal]) {
    const [x, y] = project(cx(id) + 0.5, cy(id) + 0.5);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, unit * 0.25), 0, 2 * Math.PI);
    ctx.fillStyle = id === start ? '#60ffbe' : '#ffba67';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = unit * 0.65;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1, unit * 0.07);
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }
  if (keyboard) {
    const [x, y] = project(cx(cursor) + 0.5, cy(cursor) + 0.5, iso && walls.has(cursor) ? wallHeight : 0);
    ctx.beginPath();
    ctx.arc(x, y, unit * 0.43, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
function locate(e) {
  const r = canvas.getBoundingClientRect();
  const px = (e.clientX - r.left - ox) / unit,
    py = (e.clientY - r.top - oy) / unit;
  const det = ax * by - ay * bx;
  function hit(z) {
    const x = Math.floor((px * by - (py + z) * bx) / det);
    const y = Math.floor(((py + z) * ax - px * ay) / det);
    return inBounds(x, y) ? cell(x, y) : -1;
  }
  // 擦除和移动端点时优先命中凸起的顶面。画墙始终沿地面连续落笔。
  if (iso && mode !== 'wall') {
    const top = hit(wallHeight);
    if (walls.has(top)) return top;
  }
  return hit(0);
}
function edit(id, from = id) {
  if (id < 0) return;
  if (mode === 'wall' || mode === 'erase') {
    // 指针事件可能跳过若干格，补齐中间的线段并只重绘一次。
    const first = from < 0 ? id : from;
    const dx = cx(id) - cx(first),
      dy = cy(id) - cy(first);
    const count = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let i = 1; i <= count; i++) {
      const x = Math.round(cx(first) + (dx * i) / count);
      const y = Math.round(cy(first) + (dy * i) / count);
      const target = cell(x, y);
      if (target === start || target === goal) continue;
      if (mode === 'wall') walls.add(target);
      else walls.delete(target);
    }
  } else {
    if (id === start || id === goal) return;
    walls.delete(id);
    if (mode === 'start') start = id;
    if (mode === 'goal') goal = id;
  }
  cursor = id;
  clearResult();
}
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || !e.isPrimary) return;
  keyboard = false;
  pointer = e.pointerId;
  canvas.setPointerCapture(pointer);
  lastCell = locate(e);
  edit(lastCell);
};
canvas.onpointermove = (e) => {
  if (pointer !== e.pointerId || (mode !== 'wall' && mode !== 'erase')) return;
  const id = locate(e);
  if (id !== lastCell) edit(id, lastCell);
  lastCell = id;
};
canvas.onlostpointercapture = () => {
  pointer = null;
  lastCell = -1;
};
canvas.onblur = () => {
  keyboard = false;
  draw();
};
canvas.onfocus = () => {
  keyboard = canvas.matches(':focus-visible');
  draw();
};
canvas.onkeydown = (e) => {
  const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
  if (!delta && !['Enter', ' '].includes(e.key)) return;
  e.preventDefault();
  keyboard = true;
  if (delta) {
    const x = cx(cursor) + delta[0],
      y = cy(cursor) + delta[1];
    if (inBounds(x, y)) cursor = cell(x, y);
  } else edit(cursor);
  const type = cursor === start ? '起点' : cursor === goal ? '终点' : walls.has(cursor) ? '障碍' : '空地';
  $('cursor').textContent = `第 ${cy(cursor) + 1} 行，第 ${cx(cursor) + 1} 列，${type}`;
  draw();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && timer) {
    pause();
    update();
  }
});
initMap();
new ResizeObserver(resize).observe(canvas);
