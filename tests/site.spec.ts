import { test, expect } from './fixtures';
import { getDeployment } from '../deployment.mjs';

const root = getDeployment().base;

test('首屏按钮、点云视图、主题持久化、页脚跳转', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('h1')).toBeVisible();
  expect(
    requests.some((request) => /arm-model|three-core|zrender|chart\..+js|pagefind/.test(request)),
  ).toBe(false);
  await page.locator('[data-step="1"]').click();
  await expect(page.locator('.plot-label')).toContainText('Ripple');
  await page.locator('[data-step="-1"]').click();
  await expect(page.locator('.plot-label')).toContainText('Point');
  await page.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByText('探索项目', { exact: true }).click();
  expect(new URL(page.url()).pathname).toBe(root + 'projects/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('#theme-toggle').click();
  await page.locator('.brand').click();
  await page.getByLabel('返回顶部').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByText('阅读博客').click();
  await expect(page.locator('#main-nav [aria-current]')).toHaveText('博客');
});

test('移动导航键盘操作、返回焦点与路由', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto('./');
  await expect(page.locator('#main-nav')).toBeHidden();
  await page.locator('#menu-toggle').click();
  await expect(page.locator('#main-nav a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu-toggle')).toBeFocused();
  await expect(page.locator('#main-nav')).toBeHidden();
  await page.locator('#menu-toggle').click();
  await page.locator('#main-nav').getByText('应用').click();
  await expect(page.locator('h1')).toHaveText('独立应用');
  await page.locator('#menu-toggle').click();
  await page.locator('#main-nav').getByText('关于').click();
  await expect(page.locator('main')).toContainText('教育背景');
  await expect(page.locator('main')).toContainText('竞赛经历');
  await expect(page.locator('#main-nav')).toBeHidden();
});

test('Pagefind 使用构建索引搜索中文和代码，键盘进入目标页面', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('./');
  await page.keyboard.press('Control+k');
  const dialog = page.locator('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#search-input')).toBeFocused();
  await page.fill('#search-input', '运动学');
  const link = page.locator('#search-results a').filter({ hasText: '从两个关节' });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', root + 'blog/robot-arm-kinematics/');
  expect(requests.some((s) => s.includes('/pagefind/pagefind.js'))).toBeTruthy();
  expect(requests.some((s) => s.includes('search.json'))).toBeFalsy();
  await page.fill('#search-input', '轨迹编辑器');
  await expect(page.locator('#search-results a').first()).toHaveAttribute(
    'href',
    root + 'apps/trajectory/',
  );
  await page.fill('#search-input', 'Catmull');
  await expect(page.locator('#search-results')).toContainText('轨迹');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#search-results a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.keyboard.press('/');
  await page.fill('#search-input', 'zzz-no-result-000');
  await expect(page.locator('#search-status')).toContainText('没有找到');
  await page.fill('#search-input', '运动学');
  await link.click();
  await expect(page.locator('.prose')).toContainText('关节角');
  await expect(page.locator('h1')).toContainText('正运动学');
});

test('搜索资源不可达时使用静态清单', async ({ page }) => {
  await page.route('**/pagefind/pagefind.js', (r) =>
    r.fulfill({ contentType: 'application/javascript', body: 'throw new Error("index offline");' }),
  );
  await page.goto('./');
  await page.locator('[data-search-open]').click();
  await page.fill('#search-input', '网格寻路');
  await expect(page.locator('#search-results')).toContainText('网格寻路实验');
  await page.locator('#search-results a').filter({ hasText: '网格寻路实验' }).first().click();
  await expect(page.locator('#map')).toBeVisible();
});

test('分类、标签、无匹配、目录、公式、高亮与前后文', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read']);
  await page.goto('blog/');
  const total = await page.locator('[data-item]').count();
  await page.getByRole('button', { name: '机器人', exact: true }).click();
  await expect(page.locator('article:visible')).toHaveCount(1);
  await page.selectOption('#tag', 'A*');
  await expect(page.locator('#filter-empty')).toBeVisible();
  await page.click('#clear-filters');
  await expect(page.locator('[data-item]:visible')).toHaveCount(total);
  await page.click('.tags a:text-is("#运动学")');
  await expect(page.locator('#tag')).toHaveValue('运动学');
  await page.locator('article:visible h3 a').click();
  await expect(page.locator('.example')).toContainText('示例');
  await expect(page.locator('.katex-display').first()).toBeVisible();
  await expect(page.locator('.prose pre.astro-code')).toBeVisible();
  await page.locator('.toc a').nth(2).click();
  await expect(page.locator('.toc a').nth(2)).toHaveAttribute('aria-current', 'location');
  await page.getByRole('button', { name: '复制代码' }).click();
  await expect(page.locator('.code-block button')).toHaveText('已复制');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('function forward(');
  await page.getByText('上一篇', { exact: true }).click();
  await expect(page.locator('h1')).toContainText('弧长采样');
  await page.getByText('下一篇', { exact: true }).click();
  await expect(page.locator('h1')).toContainText('正运动学');
  await page.locator('.article-header .tag').first().click();
  await expect(page.locator('#tag')).toHaveValue('运动学');
  await page.getByText('文章归档', { exact: true }).click();
  await expect(page.locator('.archive-link')).toHaveCount(total);
  await page.locator('.archive-link').last().click();
  await expect(page.locator('.prose table')).toBeVisible();
  await expect(page.locator('.prose .katex-display')).toBeVisible();
  await page.locator('.prose a').last().click();
  await expect(page.locator('#map')).toBeVisible();
});

test('项目筛选与独立应用原生导航', async ({ page }) => {
  await page.goto('projects/');
  await page.getByRole('button', { name: '自主系统' }).click();
  await expect(page.locator('[data-item]:visible')).toHaveCount(1);
  await page.locator('.project:visible').click();
  await expect(page.locator('h1')).toContainText('Trajectory');
  await page.getByText('运行演示').click();
  expect(new URL(page.url()).pathname).toBe(root + 'apps/trajectory/');
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.locator('header a').click();
  await page.getByRole('button', { name: '人工智能' }).click();
  await expect(page.locator('.app:visible')).toHaveCount(1);
  await page.locator('.app:visible').click();
  await expect(page.locator('#map')).toBeVisible();
});

test('404 响应和恢复入口', async ({ page }) => {
  const response = await page.goto('missing-test-page/path/');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('没有找到这个页面');
  await page.locator('main [data-search-open]').click();
  await expect(page.locator('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByText('返回首页', { exact: true }).click();
  await expect(page.locator('#main-title')).toBeVisible();
});

test('资源失效不会遮挡项目入口', async ({ page }) => {
  await page.route('**/images/arm-lab.webp', (r) =>
    r.fulfill({ contentType: 'image/webp', body: 'unavailable' }),
  );
  await page.goto('projects/');
  await expect(page.locator('.project .media.failed')).toHaveCount(1);
  await page.locator('.project').first().click();
  await expect(page.locator('h1')).toContainText('ArmLab');
});

test.describe('静态阅读', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
  test('不启用脚本时也能在手机阅读文章和访问应用列表', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('#main-nav')).toBeVisible();
    await expect(page.locator('.search-trigger')).toBeHidden();
    await page.locator('#main-nav').getByText('博客').click();
    await expect(page.locator('.filters')).toBeHidden();
    await page.locator('article h3 a').first().click();
    await expect(page.locator('.prose')).toBeVisible();
    await page.locator('#main-nav').getByText('应用').click();
    await expect(page.locator('.app').first()).toBeVisible();
  });
});
