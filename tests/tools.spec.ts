import { readFile } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import { test, expect } from './fixtures';

async function setNumber(page: Page, label: string, value: number) {
  const input = page.getByLabel(label + ' 数值', { exact: true });
  await input.fill(String(value));
  await input.press('Enter');
}

async function downloadText(page: Page, button: Locator, filename: string) {
  const wait = page.waitForEvent('download');
  await button.click();
  const file = await wait;
  expect(file.suggestedFilename()).toBe(filename);
  return readFile(await file.path(), 'utf8');
}

test('原生轨迹应用可独立运行、编辑、播放并导出坐标', async ({ page }) => {
  await page.goto('apps/trajectory/');
  await expect(page.locator('#count')).toHaveText('6');
  const original = await page.locator('#length').innerText();
  await page.locator('#board').click({ position: { x: 250, y: 148 } });
  await expect(page.locator('#selected')).toHaveValue('1');
  await page.locator('#board').click({ position: { x: 410, y: 100 } });
  await expect(page.locator('#count')).toHaveText('7');
  await page.locator('#board').press('Delete');
  await expect(page.locator('#length')).toHaveText(original);
  await page.getByText('折线', { exact: true }).click();
  await expect(page.locator('#length')).not.toHaveText(original);
  await page.locator('#insert').click();
  await page.locator('#pos-x').fill('37.5');
  await page.locator('#pos-x').press('Tab');
  await page.locator('#board').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#pos-x')).toHaveValue('38.0');
  await page.locator('#play').click();
  await expect(page.locator('#play')).toHaveText('暂停');
  await expect(page.locator('#percentage')).not.toHaveText('0%');
  await page.locator('#play').click();
  const content = await downloadText(page, page.locator('#export'), 'trajectory.json');
  const path = JSON.parse(content);
  expect(path.curve).toBe('linear');
  expect(path.controlPoints).toHaveLength(7);
  expect(path.samples).toEqual(path.controlPoints);
  await page.locator('#reset').click();
  await expect(page.locator('#method')).toContainText('Catmull');
  await expect(page.locator('#length')).toHaveText(original);
  await expect(page.locator('#percentage')).toHaveText('0%');
});

test('寻路算法给出相同最短路，起点封闭时报告无路', async ({ page }) => {
  await page.goto('apps/pathfinding/');
  await page.click('#step');
  await expect(page.locator('#visited')).toHaveText('1');
  await page.click('#run');
  await expect(page.locator('#distance')).toHaveText('29 步');
  const a = Number(await page.locator('#visited').innerText());
  await page.click('[data-algo=dijkstra]');
  await page.click('#run');
  await expect(page.locator('#distance')).toHaveText('29 步', { timeout: 25_000 });
  expect(Number(await page.locator('#visited').innerText())).toBeGreaterThan(a);
  await page.click('#view');
  await page.click('#clear');
  await page.locator('#map').focus();
  for (const direction of ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown']) {
    await page.keyboard.press(direction);
    await page.keyboard.press('Space');
    const reverse = {
      ArrowRight: 'ArrowLeft',
      ArrowLeft: 'ArrowRight',
      ArrowUp: 'ArrowDown',
      ArrowDown: 'ArrowUp',
    };
    await page.keyboard.press(reverse[direction as keyof typeof reverse]);
  }
  await page.click('#run');
  await expect(page.locator('#status')).toHaveText('无法抵达终点');
  await page.click('#reset');
  await expect(page.locator('#status')).toHaveText('等待运行');
});

test('三维机械臂装载、视角、前向运动学与重置', async ({ page }) => {
  await page.goto('tools/arm/');
  await expect(page.locator('#tcp-X')).toHaveText('37.09', { timeout: 50_000 });
  await expect(page.locator('#arm-stage canvas')).toBeVisible();
  const webgl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
  if (webgl) await expect(page.locator('#fallback-note')).toBeHidden();
  await setNumber(page, '底座旋转', 90);
  await setNumber(page, '肩关节', 90);
  await setNumber(page, '肘关节', -90);
  await expect(page.locator('#tcp-X')).toHaveText('0.00');
  await expect(page.locator('#tcp-Y')).toHaveText('26.00');
  await expect(page.locator('#tcp-Z')).toHaveText('40.00');
  await page.getByRole('button', { name: '俯视' }).click();
  await expect(page.locator('[data-view=top]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#zoom-in');
  await page.click('#reset');
  await expect(page.locator('#tcp-X')).toHaveText('37.09');
});

test('WebGL 关闭时二维投影和滑块仍工作', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (kind: string, ...args: unknown[]) {
        return kind.includes('webgl') ? null : Reflect.apply(original, this, [kind, ...args]);
      },
    });
  });
  await page.goto('tools/arm/');
  await expect(page.locator('#fallback-note')).toBeVisible();
  await setNumber(page, '底座旋转', 0);
  await expect(page.locator('#tcp-Y')).toHaveText('0.00');
  await page.getByRole('button', { name: '俯视' }).click();
  await page.click('#zoom-out');
});

test('ECharts 改变参数、选择物理量并下载 CSV', async ({ page }) => {
  await page.goto('tools/motion/');
  await expect(page.locator('#chart svg')).toBeVisible();
  await setNumber(page, '采样进度', 50);
  for (const i of [0, 1, 2]) await expect(page.locator('#sample-' + i)).toHaveText('40');
  await page.getByRole('button', { name: '速度', exact: true }).click();
  await expect(page.locator('#sample-1')).toHaveText('30');
  await setNumber(page, '时长', 2);
  await expect(page.locator('#sample-1')).toHaveText('60');
  await page.getByRole('button', { name: '加速度' }).click();
  await expect(page.locator('#sample-2')).toHaveText('0');
  await page.click('#theme-toggle');
  await expect(page.locator('#chart svg')).toBeVisible();
  const csv = await downloadText(page, page.locator('#download'), 'motion-profiles.csv');
  expect(csv.split('\n')).toHaveLength(102);
  expect(csv.trim().split('\n').at(-1)?.split(',')[0]).toBe('2');
  await page.locator('#reset').click();
  await expect(page.locator('#time')).toHaveText('1.40');
});

test('旋转工具可读写标准值，复制完整结果', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read']);
  await page.goto('tools/rotation/');
  await page.click('#zero');
  await expect(page.locator('#qw')).toHaveText('1.00000');
  await expect(page.locator('#m00')).toHaveText('1.00000');
  await setNumber(page, '偏航 Yaw', 90);
  await expect(page.locator('#qz')).toHaveText('0.70711');
  await expect(page.locator('#m01')).toHaveText('-1.00000');
  await page.click('#copy');
  await expect(page.locator('#copy span')).toHaveText('已复制');
  const result = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(result.matrix[1][0]).toBeCloseTo(1);
});

test('立体网格按可见顶面擦除，快速拖动时保持连续的障碍', async ({ page }) => {
  await page.goto('apps/pathfinding/');
  await page.click('#clear');
  const grid = page.locator('#map');
  const bounds = (await grid.boundingBox())!;
  // 立体视图中心附近的第 8 行第 11 列，顶面比地面高 0.61 个格宽。
  const unit = Math.min(bounds.width / 34.68, bounds.height / 18.34);
  const x = bounds.width / 2 - 0.86 * unit;
  const y = bounds.height / 2 + 0.26 * unit;
  await grid.click({ position: { x, y } });
  await page.click('[data-mode=erase]');
  await grid.click({ position: { x, y: y - 0.61 * unit } });
  await grid.press('ArrowLeft');
  await grid.press('ArrowRight');
  await expect(page.locator('#cursor')).toHaveText('第 8 行，第 11 列，空地');

  await page.click('[data-mode=wall]');
  await page.mouse.move(bounds.x + x, bounds.y + y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + x + 6 * unit, bounds.y + y + 6 * 0.36 * unit);
  await page.mouse.up();
  for (let i = 0; i < 3; i++) await grid.press('ArrowLeft');
  await expect(page.locator('#cursor')).toHaveText('第 8 行，第 14 列，障碍');
});

test('图表脚本加载失败时仍可计算和导出数据', async ({ page }) => {
  await page.route('**/_astro/chart.*.js', route => route.fulfill({
    contentType: 'application/javascript', body: 'throw new Error("chart offline")',
  }));
  await page.goto('tools/motion/');
  await expect(page.locator('#chart')).toContainText('图表加载失败');
  await setNumber(page, '采样进度', 50);
  await setNumber(page, '路程', 160);
  await expect(page.locator('#sample-1')).toHaveText('80');
  const csv = await downloadText(page, page.locator('#download'), 'motion-profiles.csv');
  expect(csv.trim().split('\n').at(-1)?.split(',')[1]).toBe('160');
});

test('策略执行模拟器默认同步模式与 RTC 预设给出合理读数', async ({ page }) => {
  await page.goto('apps/policy-sim/');
  await expect(page.locator('#stat-ticks')).toHaveText('120');
  await expect(page.locator('#preset-sync')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#trace-mode')).toHaveText('同步模式');
  const syncInferences = Number(await page.locator('#stat-inferences').innerText());
  const syncGaps = Number(await page.locator('#stat-gaps').innerText());
  expect(syncInferences).toBeGreaterThan(0);
  expect(syncGaps).toBeLessThan(120);
  await page.click('#preset-sync');
  await expect(page.locator('#preset-sync')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#stat-inferences')).toHaveText(String(syncInferences));
  await expect(page.locator('#stat-gaps')).toHaveText(String(syncGaps));
  await page.click('#preset-rtc');
  await expect(page.locator('#preset-rtc')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#trace-mode')).toHaveText('RTC 模式');
  const rtcInferences = Number(await page.locator('#stat-inferences').innerText());
  const rtcGaps = Number(await page.locator('#stat-gaps').innerText());
  expect(rtcInferences).toBeGreaterThan(0);
  expect(rtcGaps).toBeLessThan(120);
});