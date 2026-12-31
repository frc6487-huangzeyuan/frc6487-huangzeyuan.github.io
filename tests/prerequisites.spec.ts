import { test, expect } from '@playwright/test';

test('从赛道四目录算末端坐标和梯度，再按小节续读', async ({ page }) => {
  await page.setViewportSize({width:390, height:844});
  await page.goto('naict/guide/');
  await page.getByRole('link', {name:'参赛前置知识', exact:true}).click();
  await expect(page.locator('#参赛前置知识')).toBeInViewport();
  await page.getByRole('link', {name:'运动学与视觉', exact:true}).click();
  const arm=page.locator('.arm-lab');
  await expect(arm.locator('.readout')).toContainText('(20.00, 15.00)');
  await arm.locator('input').last().fill('0');
  await expect(arm.locator('.readout')).toContainText('(35.00, 0.00)');
  const loss=page.locator('.loss-lab');
  await loss.locator('input').first().fill('0.5');
  await expect(loss.locator('.readout')).toContainText('第 8 步 40.00');
  await expect(page.locator('.katex-error')).toHaveCount(0);
  await page.locator('.mobile-toc summary').click();
  await page.locator('.mobile-toc a[href="#移动底盘与导航"]').click();
  await expect(page.locator('#移动底盘与导航')).toBeInViewport();
  await page.reload();
  await expect(page.locator('#移动底盘与导航')).toBeInViewport();
  await expect(page.locator('[data-current-section]')).toHaveText('移动底盘与导航');
  await page.goto('naict/guide/');
  await expect(page.locator('#guide-resume')).toContainText('移动底盘与导航');
  await page.locator('#guide-resume').click();
  await expect(page.locator('#移动底盘与导航')).toBeInViewport();
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
