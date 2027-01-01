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
