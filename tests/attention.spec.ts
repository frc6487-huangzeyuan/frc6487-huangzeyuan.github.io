import { test, expect } from '@playwright/test';

test('英文输入运行真实故事模型，检查因果掩码、层切换和下一个 token', async ({ page }) => {
  await page.goto('blog/why-you-need-attention/');
  const lab = page.locator('.sentence-lab');
  const input = lab.locator('textarea');
  const run = lab.locator('.run');
  await input.fill('中文');
  await run.click();
  await expect(lab).toContainText('请输入英文');
  await input.fill('Once upon a time');
  await run.click();
  await expect(lab.locator('.prediction')).toContainText(', 96.88%');
  await lab.locator('.layer').selectOption('4');
  await lab.locator('.head').selectOption('7');
  await lab.locator('.mode').selectOption({ index: 1 });
  await lab.locator('.tokens button').first().click();
  await expect(lab.locator('.fan')).toContainText('100.00%');
  await expect(lab.locator('.fan')).toContainText('Mask');
  await input.fill('x '.repeat(100));
  await run.click();
  await expect(lab.locator('[role=status]')).toContainText('96');
});

test('位置、夹爪、速度及成像实验随输入重新计算', async ({ page }) => {
  for (const [slug, name] of [
    ['why-you-need-attention', 'position'], ['act-timing', 'act'],
    ['diffusion-and-flow', 'flow'], ['hand-to-robot', 'depth'],
  ]) {
    await page.goto('blog/'+slug+'/');
    const lab = page.locator('.'+name+'-lab');
    const out = lab.locator('.readout');
    const initial = await out.innerText();
    await lab.locator('input').first().press('ArrowRight');
    await expect(out).not.toHaveText(initial);
    await expect(page.locator('.katex-error')).toHaveCount(0);
  }
});
