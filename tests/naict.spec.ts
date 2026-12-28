import { test, expect } from './fixtures';

test('按模型定位，验证 ACT 权重方向和 RTC 队列边界', async ({ page }) => {
  await page.goto('naict/#pi05');
  await expect(page.locator('#pi05 .body')).toBeVisible();
  await expect(page.locator('#am_act .body')).toBeVisible();
  await expect(page.locator('#opening')).toHaveText('20.0 mm');
  await page.fill('#decay', '1');
  await expect(page.locator('#opening')).toHaveText('26.4 mm');
  await page.fill('#decay', '-1');
  await expect(page.locator('#opening')).toHaveText('12.6 mm');
  const row = page.locator('#rtc .lane').last();
  await page.fill('#queue', '2');
  await page.fill('#latency', '100');
  await expect(row.locator('.gap')).toHaveCount(0);
  await page.fill('#latency', '110');
  await expect(row.locator('.gap')).toHaveCount(1);
  await expect(row.locator('.old')).toHaveCount(2);
  await expect(row.locator('.new')).toHaveCount(9);
  const colors = await row
    .locator('i')
    .evaluateAll((cells) => cells.map((c) => getComputedStyle(c).background));
  expect(new Set(colors).size).toBe(3);
});

test('专栏、原文笔记与可运行练习相互连通', async ({ page }) => {
  await page.goto('./');
  await page.locator('.camp a[href$="#papers"]').click();
  await page.locator('#papers .paper[href*="hand-to-robot"]').click();
  await page.fill('#camera-x', '12');
  await expect(page.locator('#wrist-cm')).toContainText('-2 cm');
  await page.locator('.prose a[href$="/blog/diffusion-and-flow/"]').click();
  await expect(page.locator('.katex-display').first()).toBeVisible();
  await page.locator('.prose a[href$="#exercise-window"]').click();
  for (const [id, name] of [
    ['6', 'execute'],
    ['7', 'gap'],
  ] as const) {
    if (name === 'gap') await page.locator('#rtc a[href="#exercise-delay"]').click();
    await expect(page.locator('#task')).toHaveValue(id);
    await expect(page.locator('#editor')).toHaveValue(new RegExp('def ' + name));
    await page.click('#run');
    await expect(page.locator('#result')).toContainText('AssertionError');
    await page.locator('#answer summary').click();
    await page.fill('#editor', await page.locator('#solution').innerText());
    await page.click('#run');
    await expect(page.locator('#result')).toContainText('已通过全部');
  }
});
