import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { arm, rad, forward, type Pose } from '@/utils/math';

const material = (color: number, metalness = 0.1, roughness = 0.34) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
const white = material(0xe0e8ee, 0.28, 0.3);
const steel = material(0xaab8ca, 0.88, 0.26);
const dark = material(0x182230, 0.66, 0.33);
const black = material(0x080f15, 0.24, 0.52);
const blue = material(0x117594, 0.4, 0.3);
const light = new T.MeshBasicMaterial({ color: 0x4de8ff });

function add(parent: T.Object3D, mesh: T.Object3D, x = 0, y = 0, z = 0) {
  mesh.position.set(x, y, z);
  parent.add(mesh);
}
function box(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  radius = 0.18,
) {
  const obj = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), mat);
  add(parent, obj, x, y, z);
  return obj;
}
function cylinder(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  length: number,
  axis = 'y',
  end = r,
) {
  const obj = new T.Mesh(new T.CylinderGeometry(end, r, length, 48), mat);
  if (axis === 'z') obj.rotation.x = Math.PI / 2;
  if (axis === 'x') obj.rotation.z = -Math.PI / 2;
  add(parent, obj, x, y, z);
  return obj;
}
function bolts(parent: T.Object3D, r: number, offset: number, count: number, vertical = false) {
  const screw = new T.CylinderGeometry(0.21, 0.21, 0.14, 6);
  for (let i = 0; i < count; i++) {
    const theta = (i * 2 * Math.PI) / count;
    const a = Math.cos(theta) * r,
      b = Math.sin(theta) * r;
    const bolt = new T.Mesh(screw, steel);
    if (vertical) add(parent, bolt, a, offset, b);
    else {
      bolt.rotation.x = Math.PI / 2;
      add(parent, bolt, a, b, offset);
    }
  }
}

// 使用同心轴承、外壳和紧固件构建肩、肘两个关节。
function actuator(parent: T.Group, scale = 1) {
  const motor = new T.Group();
  motor.scale.setScalar(scale);
  parent.add(motor);
  cylinder(motor, white, 0, 0, 0, 5.18, 8.5, 'z');
  for (const s of [-1, 1]) {
    cylinder(motor, steel, 0, 0, 4.3 * s, 4.92, 0.34, 'z');
    cylinder(motor, dark, 0, 0, 4.66 * s, 4.78, 0.6, 'z');
    cylinder(motor, black, 0, 0, 4.97 * s, 4.26, 0.19, 'z');
    cylinder(motor, blue, 0, 0, 5.06 * s, 3.58, 0.22, 'z');
    cylinder(motor, light, 0, 0, 5.17 * s, 3.32, 0.1, 'z');
    cylinder(motor, dark, 0, 0, 5.28 * s, 3.1, 0.26, 'z');
    cylinder(motor, steel, 0, 0, 5.45 * s, 2.69, 0.16, 'z');
    cylinder(motor, dark, 0, 0, 5.55 * s, 2.52, 0.13, 'z');
    cylinder(motor, black, 0, 0, 5.64 * s, 1.3, 0.13, 'z');
    cylinder(motor, steel, 0, 0, 5.7 * s, 0.62, 0.11, 'z');
    bolts(motor, 4, 5.1 * s, 8);
  }
}
function buildArm(scene: T.Scene) {
  const base = new T.Group(),
    upper = new T.Group(),
    lower = new T.Group();
  scene.add(base);
  add(base, upper, 0, arm.base, 0);
  add(upper, lower, arm.upper, 0, 0);

  cylinder(base, black, 0, 0.46, 0, 9.3, 0.92);
  cylinder(base, steel, 0, 1.23, 0, 9, 0.75);
  cylinder(base, dark, 0, 1.76, 0, 8.96, 0.46);
  bolts(base, 8.03, 2, 12, true);
  cylinder(base, white, 0, 3.15, 0, 7.45, 2.4, 'y', 6.2);
  cylinder(base, dark, 0, 4.73, 0, 6.16, 0.98);
  cylinder(base, light, 0, 5.32, 0, 5.92, 0.26);
  cylinder(base, steel, 0, 5.71, 0, 5.96, 0.53);
  cylinder(base, white, 0, 6.94, 0, 5.8, 1.98, 'y', 5.24);
  box(base, white, 0, 9.84, 0, 9.85, 6.5, 8.4, 1.4);
  box(base, black, 0, 8.01, 4.18, 4.9, 1.53, 0.28, 0.28);
  for (let i = -1; i < 2; i++) box(base, i === 1 ? light : steel, i * 1.18, 8.04, 4.35, 0.74, 0.26, 0.1);
  actuator(upper);
  // 上臂的深色承力件和可拆卸侧板。
  box(upper, dark, arm.upper / 2, 0, 0, arm.upper, 7.3, 7.6, 1.35);
  box(upper, white, arm.upper / 2, 0, 0, 18.7, 7.7, 7.96, 1.22);
  for (const s of [-1, 1]) {
    box(upper, steel, 13.4, 0, 3.99 * s, 15.7, 4.26, 0.22, 0.12);
    box(upper, white, 13.4, 0, 4.1 * s, 15.4, 4.03, 0.28, 0.13);
    box(upper, dark, 14.7, 0, 4.27 * s, 9.2, 0.73, 0.06);
    box(upper, light, 17.95, 0, 4.32 * s, 1.7, 0.25, 0.052);
    for (let n = 0; n < 4; n++) box(upper, dark, 7.15 + n * 0.55, 0, 4.25 * s, 0.22, 1.85, 0.09);
  }
  cylinder(upper, steel, 13.5, -3.68, 0, 0.88, 19.8, 'x');
  actuator(lower, 0.86);
  box(lower, dark, 9.25, 0, 0, 17.9, 5.5, 5.6, 0.85);
  box(lower, white, 9.55, 0, 0, 12.2, 5.94, 6.4, 1.15);
  for (const s of [-1, 1]) {
    box(lower, steel, 10.35, 0, 3.21 * s, 8.54, 2.38, 0.15);
    box(lower, dark, 10.35, 0, 3.3 * s, 8.33, 2.18, 0.12);
    box(lower, blue, 10.35, 0, 3.38 * s, 6.8, 0.51, 0.08);
    for (let i = 0; i < 3; i++) box(lower, light, 8 + i * 0.74, 0, 3.45 * s, 0.4, 0.4, 0.055);
  }
  cylinder(lower, steel, 15.76, 0, 0, 3.22, 0.78, 'x');
  cylinder(lower, black, 16.67, 0, 0, 3.11, 1.26, 'x');
  cylinder(lower, light, 17.3, 0, 0, 2.95, 0.26, 'x');
  cylinder(lower, steel, 17.82, 0, 0, 3.02, 0.82, 'x', 2.63);
  cylinder(lower, dark, 18.6, 0, 0, 2.46, 0.85, 'x');
  box(lower, dark, 19.7, 0, 0, 1.8, 6.2, 4.3, 0.33);
  for (const s of [-1, 1]) {
    box(lower, steel, 21.95, 2.58 * s, 0, 3.8, 1.05, 2.47, 0.19);
    box(lower, steel, 23.85, 2.21 * s, 0, 1.15, 1.8, 2.4);
    box(lower, dark, 24.82, 1.71 * s, 0, arm.fore - 23.64, 0.95, 2.35, 0.16);
    box(lower, black, 25.04, 1.21 * s, 0, 1.89, 0.32, 1.95, 0.07);
    cylinder(lower, black, 21.24, 2.58 * s, 1.25, 0.25, 0.12, 'z');
  }
  return { base, upper, lower };
}

export function createScene(element: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new T.WebGLRenderer({ canvas: element, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  const scene = new T.Scene();
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0, 0.1, 100, { size: 64 }).texture;
  scene.environmentIntensity = 0.65;
  room.dispose();
  pmrem.dispose();
  const key = new T.DirectionalLight(0xeaf6ff, 2.6);
  key.position.set(-20, 50, 45);
  scene.add(key);
  const rim = new T.DirectionalLight(0x3dcfff, 3.8);
  rim.position.set(30, 18, -30);
  scene.add(rim);
  scene.add(new T.HemisphereLight(0xd3e7ff, 0x243554, 1.05));
  const { base, upper, lower } = buildArm(scene);
  const grid = new T.GridHelper(240, 48, 0x398dae, 0x285070);
  grid.material.opacity = 0.42;
  grid.material.transparent = true;
  scene.add(grid);
  scene.fog = new T.FogExp2(0x081423, 0.0029);
  for (const radius of [12, 18, 27]) {
    const ring = new T.Mesh(
      new T.RingGeometry(radius - 0.045, radius + 0.045, 128),
      new T.MeshBasicMaterial({
        color: 0x478ebf,
        transparent: true,
        opacity: 0.53,
        side: T.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    add(scene, ring, 0, 0.03, 0);
  }
  const target = new T.Mesh(
    new T.RingGeometry(0.98, 1.22, 40),
    new T.MeshBasicMaterial({ color: 0x5ae6ff, side: T.DoubleSide }),
  );
  target.rotation.x = -Math.PI / 2;
  scene.add(target);
  const guide = new T.Line(
    new T.BufferGeometry(),
    new T.LineDashedMaterial({
      color: 0x66daff,
      dashSize: 0.7,
      gapSize: 0.68,
      transparent: true,
      opacity: 0.84,
    }),
  );
  scene.add(guide);
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 700);
  const controls = new OrbitControls(camera, element);
  controls.enablePan = false;
  controls.minDistance = 28;
  controls.maxDistance = 270;
  controls.maxPolarAngle = Math.PI * 0.57;
  // 预设视角会自动退到足以装下整个机械臂的位置。手动旋转或缩放后保留用户镜头。
  let autoDistance = 0;
  function fitView(center: T.Vector3, joint: T.Vector3, tip: T.Vector3) {
    if (!autoDistance) return;
    const eye = camera.position.clone().sub(center).normalize();
    const right = new T.Vector3().crossVectors(camera.up, eye).normalize();
    const up = new T.Vector3().crossVectors(eye, right);
    const slope = Math.tan(rad(camera.fov / 2)) * 0.93;
    let distance = autoDistance;
    // 在相机坐标系内按关节外缘计算所需的水平和垂直视野。
    function include(point: T.Vector3, radius: number) {
      const delta = point.clone().sub(center);
      const width = (Math.abs(delta.dot(right)) + radius) / camera.aspect;
      const height = Math.abs(delta.dot(up)) + radius;
      distance = Math.max(distance, delta.dot(eye) + Math.max(width, height) / slope);
    }
    include(new T.Vector3(0, 3, 0), 7.5);
    include(new T.Vector3(0, arm.base, 0), 6);
    include(joint, 5.3);
    include(tip, 3);
    camera.position.copy(center).addScaledVector(eye, distance);
  }

  let raf = 0;
  const render = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      renderer.render(scene, camera);
    });
  };
  controls.addEventListener('change', render);

  function resize() {
    const { clientWidth: w, clientHeight: h } = element;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function pose(p: Pose) {
    base.rotation.y = rad(p.yaw);
    upper.rotation.z = rad(p.shoulder);
    lower.rotation.z = rad(p.elbow);
    const end = forward(p);
    target.position.set(end.x, 0.1, -end.y);
    guide.geometry.setFromPoints([new T.Vector3(end.x, end.z, -end.y), target.position]);
    guide.computeLineDistances();
    // Three.js 使用 Y 向上，界面的 (X, Y, Z) 等价于场景中的 (x, -z, y)。
    const joint = lower.getWorldPosition(new T.Vector3());
    const center = new T.Vector3(
      (joint.x + end.x) / 3,
      (Math.max(arm.base, joint.y, end.z) + Math.min(0, joint.y, end.z)) / 2,
      (joint.z - end.y) / 3,
    );
    camera.position.add(center.clone().sub(controls.target));
    controls.target.copy(center);
    fitView(center, joint, new T.Vector3(end.x, end.z, -end.y));
    controls.update();
    render();
  }
  function view(kind: string) {
    const direction = kind === 'top' ? [0, 1, 0.001] : kind === 'side' ? [0, 0, 1] : [0.42, 0.31, 1];
    autoDistance = (kind === 'top' ? 105 : 99) * Math.max(1, 1.31 / camera.aspect);
    camera.position
      .set(direction[0]!, direction[1]!, direction[2]!)
      .normalize()
      .multiplyScalar(autoDistance)
      .add(controls.target);
    controls.update();
    render();
  }
  function zoom(factor: number) {
    autoDistance = 0;
    camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
    controls.update();
  }
  controls.addEventListener('start', () => {
    autoDistance = 0;
    element.dispatchEvent(new Event('orbit'));
  });
  return { resize, pose, view, zoom };
}
