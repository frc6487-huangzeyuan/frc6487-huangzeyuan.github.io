import { chromium } from '@playwright/test';
import sharp from 'sharp';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 }, deviceScaleFactor: 1.45 });
  page.on('pageerror', console.error);
  const base = 'http://127.0.0.1:4322/';
  await page.goto(base + 'tools/arm/', { waitUntil: 'networkidle' });
  await page.waitForSelector('#arm-stage canvas');
  for (const kind of ['arm-lab', 'arm-side']) {
    if (kind === 'arm-side') await page.locator('[data-view=side]').click();
    await page.waitForTimeout(800);
    await sharp(await page.locator('#arm-stage').screenshot())
      .resize(1120)
      .webp()
      .toFile('public/images/' + kind + '.webp');
  }
} finally {
  await browser.close();
}
