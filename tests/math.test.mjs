import test from 'node:test';
import assert from 'node:assert/strict';
import { arm, forward, rotation, profiles } from '../src/utils/math.ts';
import { getDeployment } from '../deployment.mjs';

const close = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} 应约等于 ${expected}`);
test('用户主页、项目仓库和自定义域名的 base 路径', () => {
  const resolve = (repo) => getDeployment({ GITHUB_REPOSITORY: repo });
  assert.equal(resolve('Sample/sample.github.io').home, 'https://sample.github.io/');
  assert.equal(resolve('Sample/Sample.GitHub.IO').base, '/');
  assert.equal(resolve('Sample/Robot-Lab').home, 'https://sample.github.io/Robot-Lab/');
  assert.equal(getDeployment({ SITE_URL: 'https://example.com/works' }).home, 'https://example.com/works/');
  assert.throws(() => getDeployment({ SITE_URL: 'https://example.com/?test' }));
});
test('机械臂零姿态与直角姿态', () => {
  let p = forward({ yaw: 0, shoulder: 0, elbow: 0 });
  close(p.x, arm.upper + arm.fore);
  close(p.y, 0);
  close(p.z, arm.base);
  p = forward({ yaw: 90, shoulder: 90, elbow: -90 });
  close(p.x, 0);
  close(p.y, arm.fore);
  close(p.z, arm.base + arm.upper);
});
test('底座旋转保持高度与水平半径', () => {
  for (const angle of [-120, -45, 0, 60, 90, 135, 180]) {
    const a = forward({ yaw: angle, shoulder: 54, elbow: -86 });
    const b = forward({ yaw: 0, shoulder: 54, elbow: -86 });
    close(a.z, b.z);
    close(Math.hypot(a.x, a.y), b.x);
  }
});
test('三种插值满足起止位置，三次和五次满足速度约束', () => {
  const start = profiles(0, 4, 80),
    end = profiles(4, 4, 80);
  for (const name of ['linear', 'cubic', 'quintic']) {
    close(start[name][0], 0);
    close(end[name][0], 80);
    if (name !== 'linear') {
      close(start[name][1], 0);
      close(end[name][1], 0);
    }
  }
  close(start.quintic[2], 0);
  close(end.quintic[2], 0);
  const t = 1.7,
    h = 1e-5;
  for (const name of ['linear', 'cubic', 'quintic'])
    for (const n of [1, 2]) {
      const derivative =
        (profiles(t + h, 4, 80)[name][n - 1] - profiles(t - h, 4, 80)[name][n - 1]) / (2 * h);
      close(derivative, profiles(t, 4, 80)[name][n], 1e-6);
    }
});
test('四元数为单位长度，旋转矩阵正交，坐标轴方向符合右手系', () => {
  for (const angles of [
    [0, 0, 0],
    [20, 45, -72],
    [-180, 180, 90],
    [90, -90, 0],
  ]) {
    const { quaternion, matrix } = rotation(...angles);
    close(Math.hypot(...Object.values(quaternion)), 1);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        close(
          matrix[i].reduce((n, v, k) => n + v * matrix[j][k], 0),
          i === j ? 1 : 0,
        );
      }
  }
  const right = rotation(0, 0, 90);
  close(right.matrix[1][0], 1);
  close(right.matrix[0][1], -1);
  close(right.quaternion.z, Math.SQRT1_2);
});
