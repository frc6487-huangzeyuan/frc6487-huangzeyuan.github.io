// 高度场沿观察方向逐行投影。页面静止时不占用动画帧或 WebGL 上下文。
const canvas = document.querySelector<HTMLCanvasElement>('#landscape')!;
const ctx = canvas.getContext('2d')!;
const label = document.querySelector<HTMLElement>('.plot-label')!;
const modes = ['Point Cloud', 'Ripple Field', 'Sine Wave'];
let mode = 0;
const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function height(x: number, z: number) {
  if (mode === 1) {
    const radius = Math.hypot((x - 0.63) * 1.75, z - 0.48);
    return 0.1 + (0.38 * Math.cos(radius * 18)) / (1 + radius * 4) + 0.06 * Math.sin(x * 6);
  }
  if (mode === 2)
    return (
      0.17 + 0.14 * Math.sin(13 * x + z * 4) + 0.105 * Math.sin(z * 12 - x * 3) + 0.06 * Math.cos(4 * x)
    );
  return (
    0.39 * bell(x - 0.66 + z * 0.1, 0.15) * bell(z - 0.34, 0.27) +
    0.25 * bell(x - 0.32 - z * 0.08, 0.14) * bell(z - 0.58, 0.27) +
    0.28 * bell(x - 0.96 + z * 0.075, 0.16) * bell(z - 0.65, 0.28) +
    0.068 * Math.sin(10 * x - z * 5) +
    0.028 * Math.cos(20 * x + z * 8)
  );
}

function draw() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, Math.max(devicePixelRatio, 1.5));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);
  const light = document.documentElement.dataset.theme === 'light';
  const mobile = matchMedia('(max-width:760px)').matches;
  const background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  const scale = mobile ? 0.8 : 1;
  // 固定种子的稀疏背景粒子，在调整尺寸时保持相同布局。
  let seed = 73;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < w * 0.56; i++) {
    const x = random(),
      y = random();
    ctx.fillStyle = light ? '#5161d5' : '#92daff';
    ctx.globalAlpha =
      (0.18 + random() * 0.63) * clamp(1 - Math.abs(y - 0.47) * 2.1) * clamp((x - 0.15) * 2.5);
    const r = random() * 1.45 + 0.35;
    ctx.fillRect(x * w, y * h, r, r);
  }
  ctx.globalAlpha = 1;
  const columns = Math.ceil(w / (mobile ? 4.2 : 5.2));
  const rows = mobile ? 60 : 91;
  const colors = Array.from({ length: 64 }, (_, i) => {
    const t = i / 63;
    const hue = light ? 264 - 88 * t : 225 - 44 * t;
    const l = light ? 63 - 21 * t : 54 + 20 * t;
    return `hsl(${hue} ${light ? 92 : 100}% ${l}%)`;
  });
  const points: { x: number; y: number; value: number }[] = [];
  const offset = Math.ceil(columns * 0.19);
  const prior = new Float32Array(columns + offset + 2);
  for (let row = 0; row <= rows; row++) {
    const z = row / rows;
    const visibility = clamp(z * 5 + 0.08) * clamp((1 - z) * 3.5);
    points.length = 0;
    ctx.beginPath();
    for (let i = -1 - offset; i <= columns + 1; i++) {
      const x = i / columns + 0.19 * z;
      const value = height(x, z);
      const y = (0.464 + 0.455 * z - value * 0.98) * h;
      points.push({ x: x * w, y, value });
      ctx.lineTo(x * w, y);
    }
    // 逐行遮挡，保留透过粒子之间缝隙可见的远处网格。
    ctx.lineTo(w + 10, h + 1);
    ctx.lineTo(-10, h + 1);
    ctx.closePath();
    ctx.globalAlpha = visibility * 0.18;
    ctx.fillStyle = background;
    ctx.fill();
    for (let j = 1; j < points.length - 1; j++) {
      const { x, y, value } = points[j]!;
      if (x < -1 || x > w + 4) continue;
      const color = colors[Math.round(63 * clamp(0.1 + value * 2.14 + z * 0.06))]!;
      const fade = clamp((x / w - (mobile ? -0.1 : 0.125)) * 4.35) * clamp((1 - y / h) * 4);
      const a = visibility * fade * (light ? 0.85 : 1);
      const prev = points[j - 1]!;
      if (row % 3 === 0) {
        ctx.globalAlpha = 0.3 * a;
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.67;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      if (row && j % 5 === 0 && prior[j]) {
        ctx.globalAlpha = a * 0.13;
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.67;
        ctx.beginPath();
        ctx.moveTo(x - (w * 0.19) / rows, prior[j]!);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      prior[j] = y;
      ctx.globalAlpha = a * (0.49 + 0.46 * clamp(value * 3 + z / 2));
      ctx.fillStyle = color;
      const radius = (0.48 + z * 0.9 + Math.max(0, value) * 0.8) * scale;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(0.15, '#000');
  fade.addColorStop(0.69, '#000');
  fade.addColorStop(0.98, 'transparent');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

let frame = 0;
function schedule() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(draw);
}
new ResizeObserver(schedule).observe(canvas);
document.addEventListener('themechange', schedule);
document.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((button) => {
  button.addEventListener('click', () => {
    mode = (mode + Number(button.dataset.step) + modes.length) % modes.length;
    label.textContent = `0${mode + 1} / ${modes[mode]}`;
    draw();
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
      canvas.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 350, easing: 'ease-out' });
    }
  });
});
