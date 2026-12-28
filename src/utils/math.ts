/** 单位分别为 cm 和角度。底座坐标系的 Z 轴竖直向上。 */
export const arm = { base: 13, upper: 27, fore: 26 };
export type Pose = { yaw: number; shoulder: number; elbow: number };
export const rad = (degrees: number) => (degrees * Math.PI) / 180;

export function forward({ yaw, shoulder, elbow }: Pose) {
  const a = rad(shoulder),
    b = rad(shoulder + elbow);
  const r = arm.upper * Math.cos(a) + arm.fore * Math.cos(b);
  return {
    x: r * Math.cos(rad(yaw)),
    y: r * Math.sin(rad(yaw)),
    z: arm.base + arm.upper * Math.sin(a) + arm.fore * Math.sin(b),
  };
}

/** 归一化运动曲线的一阶和二阶导数乘以时间缩放因子。 */
export function profiles(time: number, duration: number, distance: number) {
  const t = Math.min(1, Math.max(0, time / duration));
  const v = distance / duration,
    a = v / duration;
  return {
    linear: [distance * t, v, 0],
    cubic: [distance * t * t * (3 - 2 * t), v * 6 * t * (1 - t), a * 6 * (1 - 2 * t)],
    quintic: [
      distance * t ** 3 * (10 - 15 * t + 6 * t * t),
      v * 30 * t * t * (1 - t) ** 2,
      a * 60 * t * (1 - t) * (1 - 2 * t),
    ],
  } as const;
}

/** 右手系、主动旋转、列向量，R = Rz(yaw) Ry(pitch) Rx(roll)。 */
export function rotation(roll: number, pitch: number, yaw: number) {
  const r = rad(roll) / 2,
    p = rad(pitch) / 2,
    y = rad(yaw) / 2;
  const { sin, cos } = Math;
  const qx = sin(r) * cos(p) * cos(y) - cos(r) * sin(p) * sin(y);
  const qy = cos(r) * sin(p) * cos(y) + sin(r) * cos(p) * sin(y);
  const qz = cos(r) * cos(p) * sin(y) - sin(r) * sin(p) * cos(y);
  const qw = cos(r) * cos(p) * cos(y) + sin(r) * sin(p) * sin(y);
  return {
    quaternion: { x: qx, y: qy, z: qz, w: qw },
    matrix: [
      [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw)],
      [2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw)],
      [2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy)],
    ] as const,
  };
}
