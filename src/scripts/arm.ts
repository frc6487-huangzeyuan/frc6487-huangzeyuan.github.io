import { arm, rad, forward, type Pose } from '@/utils/math';

const byId = (id: string) => document.getElementById(id)!;
const slider = (id: keyof Pose) => byId(id) as HTMLInputElement;
const stage = byId('arm-stage');
const axes = ['yaw', 'shoulder', 'elbow'] as const;
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-view]');

// WebGL 不可用时继续提供可操控的侧视与俯视图。
function projection(canvas: HTMLCanvasElement) {
  byId('fallback-note').hidden = false;
  buttons[0]!.hidden = true;
  const ctx = canvas.getContext('2d')!;
  let top = false,
    scale = 1;
  function resize() {
    canvas.width = canvas.clientWidth * 2;
    canvas.height = canvas.clientHeight * 2;
  }
  function pose(p: Pose) {
    const w = canvas.width,
      h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const end = forward(p);
    const horizontal = Math.cos(rad(p.shoulder)) * arm.upper;
    const joint = [
      horizontal * Math.cos(rad(p.yaw)),
      horizontal * Math.sin(rad(p.yaw)),
      arm.base + Math.sin(rad(p.shoulder)) * arm.upper,
    ];
    const x = [0, 0, joint[0]!, end.x];
    const y = top ? [0, 0, joint[1]!, end.y] : [0, arm.base, joint[2]!, end.z];
    const sx = (Math.min(...x) + Math.max(...x)) / 2;
    const sy = (Math.min(...y) + Math.max(...y)) / 2;
    const unit =
      Math.min(w / (Math.max(...x) - Math.min(...x) + 24), h / (Math.max(...y) - Math.min(...y) + 22)) *
      scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = unit * 3.6;
    ctx.strokeStyle = '#b5cde4';
    ctx.beginPath();
    x.forEach((v, i) => ctx.lineTo(w / 2 + (v - sx) * unit, h / 2 - (y[i]! - sy) * unit));
    ctx.stroke();
    x.forEach((v, i) => {
      ctx.fillStyle = '#14253c';
      ctx.lineWidth = unit * 0.7;
      ctx.strokeStyle = '#51d6ff';
      ctx.beginPath();
      ctx.arc(
        w / 2 + (v - sx) * unit,
        h / 2 - (y[i]! - sy) * unit,
        i === 3 ? unit : 2.5 * unit,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    });
  }
  return {
    resize,
    pose,
    view(kind: string) {
      top = kind === 'top';
      scale = 1;
    },
    zoom(factor: number) {
      scale = Math.max(0.4, Math.min(3, scale / factor));
    },
  };
}

async function init() {
  let canvas = document.createElement('canvas');
  let scene: ReturnType<typeof import('./arm-model').createScene> | undefined;
  stage.append(canvas);
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (gl) {
    try {
      const { createScene } = await import('./arm-model');
      scene = createScene(canvas, gl);
    } catch {
      const replacement = document.createElement('canvas');
      canvas.replaceWith(replacement);
      canvas = replacement;
    }
  }
  const model = scene || projection(canvas);
  canvas.setAttribute('aria-label', '三维机械臂模型');
  canvas.setAttribute('role', 'img');
  byId('loading').remove();
  let perspective = scene ? 'perspective' : 'side';
  function update() {
    const pose = {
      yaw: slider('yaw').valueAsNumber,
      shoulder: slider('shoulder').valueAsNumber,
      elbow: slider('elbow').valueAsNumber,
    };
    const { x, y, z } = forward(pose);
    for (const [k, n] of Object.entries({ X: x, Y: y, Z: z }))
      byId('tcp-' + k).textContent = Number(n.toFixed(2)).toFixed(2);
    model.pose(pose);
  }
  function selectView(kind: string) {
    perspective = kind;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.view === kind));
    model.view(kind);
    update();
  }
  for (const axis of axes) slider(axis).addEventListener('input', update);
  for (const button of buttons) button.onclick = () => selectView(button.dataset.view!);
  canvas.addEventListener('orbit', () => {
    perspective = '';
    buttons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
  });
  byId('zoom-in').onclick = () => {
    model.zoom(0.84);
    update();
  };
  byId('zoom-out').onclick = () => {
    model.zoom(1 / 0.84);
    update();
  };
  byId('reset').onclick = () => {
    for (const axis of axes) {
      slider(axis).value = slider(axis).defaultValue;
      slider(axis).dispatchEvent(new Event('input'));
    }
    selectView(scene ? 'perspective' : 'side');
  };
  new ResizeObserver(() => {
    model.resize();
    if (perspective) selectView(perspective);
    else update();
  }).observe(stage);
}
void init();
