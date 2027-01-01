import { AxeBuilder } from '@axe-core/playwright';
import { test, expect } from './fixtures';

const paths = [
  './',
  'projects/',
  'projects/arm-lab/',
  'blog/',
  'blog/archive/',
  'blog/page/2/',
  'blog/act-timing/',
  'blog/diffusion-and-flow/',
  'blog/hand-to-robot/',
  'naict/',
  'naict/start/',
  'blog/naict-start-02/?from=study',
  'blog/naict-2026-review/',
  'naict/cheatsheet/',
  'naict/guide/',
  'naict/guide/page/2/',
  'naict/guide/01-robot-and-stack/',
  'apps/',
  'apps/trajectory/',
  'apps/policy-sim/',
  'apps/pathfinding/',
  'tools/',
  'tools/motion/',
  'tools/rotation/',
  'tools/arm/',
  'about/',
  'admin/',
];

test('手机、平板和桌面下没有横向溢出，滑块留有操作间距', async ({ page }) => {
  test.setTimeout(240_000);
  const overflow: string[] = [];
  for (const path of paths) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    if (path === 'tools/arm/') await expect(page.locator('#loading')).toHaveCount(0, { timeout: 50_000 });
    if (path === 'tools/motion/') await expect(page.locator('#chart svg')).toBeVisible();
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const result = await page.evaluate(async () => {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const viewport = document.documentElement.clientWidth;
        const outside = [
          ...document.querySelectorAll(
            'h1, .button, .header-inner, .data-readout, .viewer, .workspace, .app, .project, article, main, footer',
          ),
        ]
          .filter((n) => {
            const r = n.getBoundingClientRect();
            return r.right > viewport + 1 || r.left < -1;
          })
          .map((n) => n.className || n.tagName);
        const sliders = Array.from(document.querySelectorAll('.settings .slider'), (s) =>
          s.getBoundingClientRect(),
        );
        const crowded = sliders.some((s, i) => i > 0 && s.top - sliders[i - 1]!.bottom < 12);
        return { w: document.documentElement.scrollWidth, viewport, outside, crowded };
      });
      if (result.w > result.viewport + 1 || result.outside.length > 0 || result.crowded)
        overflow.push(`${path} ${width} ${JSON.stringify(result)}`);
    }
  }
  expect(overflow).toEqual([]);
});

test('抽检无障碍规则，覆盖深浅主题、表单和独立应用', async ({ page }) => {
  test.setTimeout(240_000);
  const issues: string[] = [];
  for (const path of [
    './',
    'projects/',
    'blog/',
    'blog/page/2/',
    'blog/act-timing/',
    'blog/diffusion-and-flow/',
    'blog/hand-to-robot/',
    'naict/',
    'naict/start/',
    'blog/naict-start-02/?from=study',
    'blog/naict-2026-review/',
    'naict/cheatsheet/',
    'naict/guide/',
    'naict/guide/page/2/',
    'apps/',
    'apps/policy-sim/',
    'tools/',
    'tools/arm/',
    'tools/rotation/',
    'tools/motion/',
    'apps/trajectory/',
    'apps/pathfinding/',
    'about/',
    'admin/',
  ]) {
    await page.goto(path);
    if (path === 'tools/motion/') await expect(page.locator('#chart svg')).toBeVisible();
    for (const mode of ['./', 'admin/', 'blog/', 'blog/page/2/', 'blog/act-timing/', 'naict/', 'naict/guide/'].includes(path)
      ? ['dark', 'light']
      : ['light']) {
      if (
        (await page.locator('#theme-toggle, #editor-theme').count()) &&
        (await page.locator('html').getAttribute('data-theme')) !== mode
      )
        await page.locator('#theme-toggle, #editor-theme').click();
      await page.evaluate(() => document.fonts.ready);
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      for (const issue of result.violations) {
        issues.push(
          `${path} ${mode} ${issue.id} ${issue.nodes
            .slice(0, 3)
            .map((n) => n.target + ' ' + n.failureSummary)
            .join('\n')}`,
        );
      }
    }
  }
  expect(issues).toEqual([]);
});
