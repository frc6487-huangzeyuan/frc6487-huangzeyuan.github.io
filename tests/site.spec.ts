import { test, expect } from './fixtures';
import { getDeployment } from '../deployment.mjs';

const root = getDeployment().base;

test('首屏按钮、点云视图、主题持久化、页脚跳转', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('h1')).toBeVisible();
  expect(
    requests.some((request) => /arm-model|three-core|zrender|chart\..+js|pagefind/.test(request)),
  ).toBe(false);
  await page.locator('[data-step="1"]').click();
  await expect(page.locator('.plot-label')).toContainText('Ripple');
  await page.locator('[data-step="-1"]').click();
  await expect(page.locator('.plot-label')).toContainText('Point');
  await page.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByText('探索项目', { exact: true }).click();
  expect(new URL(page.url()).pathname).toBe(root + 'projects/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('#theme-toggle').click();
  await page.locator('.brand').click();
  await page.getByLabel('返回顶部').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByText('浏览文章').click();
  await expect(page.locator('#main-nav [aria-current]')).toHaveText('文章');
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
  await expect(page.getByRole('heading', { name: '技术兴趣' })).toBeVisible();
  await expect(page.locator('main')).not.toContainText('待补充');
  await expect(page.locator('.interest-link', { hasText: 'FRC Robot Dashboard' })).toHaveAttribute('href', root + 'projects/robot-dashboard/');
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
  await page.fill('#search-input', '时间集成');
  const link = page.locator('#search-results a').filter({ hasText: '夹爪为什么晚了一拍' });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', root + 'blog/act-timing/');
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
  await page.fill('#search-input', '时间集成');
  await link.click();
  await expect(page.locator('.prose')).toContainText('加权平均');
  await expect(page.locator('h1')).toContainText('夹爪');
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

test('文章列表、标签筛选、目录、公式、高亮与前后文', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read']);
  await page.goto('blog/');
  await expect(page.locator('[data-item]:visible')).toHaveCount(8);
  const pager = page.locator('nav.pagination');
  await expect(pager).toBeVisible();
  await expect(pager.locator('[aria-current="page"]')).toHaveText('1');
  await expect(pager.locator('.prev')).toHaveCount(0);
  await expect(pager.locator('a.next')).toHaveAttribute('href', root + 'blog/page/2/');
  await expect(pager).toHaveAttribute('data-pagefind-ignore', '');
  await page.getByRole('button', { name: '论文笔记', exact: true }).click();
  await expect(page.locator('article:visible')).toHaveCount(4);
  await expect(pager).toBeHidden();
  await page.selectOption('#tag', 'HaMeR');
  await expect(page.locator('article:visible')).toHaveCount(1);
  await expect(page.locator('article:visible')).toContainText('手部');
  await page.goBack();
  await expect(page.locator('article:visible')).toHaveCount(4);
  await page.click('#clear-filters');
  await expect(page.locator('[data-item]:visible')).toHaveCount(8);
  // 卡片标签链接带 ?tag=，进入后只留下对应文章。
  await page.click('.tags a:text-is("#RTC")');
  await expect(page.locator('#tag')).toHaveValue('RTC');
  await expect(page.locator('article:visible')).toHaveCount(1);
  await expect(page.locator('article:visible h2 a')).toContainText('夹爪');
  await page.locator('article:visible h2 a').click();
  await expect(page.locator('.katex-display').first()).toBeVisible();
  await expect(page.locator('h1')).toContainText('夹爪');
  await page.locator('.toc a').nth(2).click();
  await expect(page.locator('.toc a').nth(2)).toHaveAttribute('aria-current', 'location');
  // 相邻文章：上一篇是 diffusion-and-flow，再点下一篇回到 act-timing。
  await page.getByText('上一篇', { exact: true }).click();
  await expect(page.locator('h1')).toContainText('Diffusion Policy');
  await expect(page.locator('.prose pre.astro-code')).toBeVisible();
  await page.getByRole('button', { name: '复制代码' }).click();
  await expect(page.locator('.code-block button')).toHaveText('已复制');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('def executable_slice(');
  await page.getByText('下一篇', { exact: true }).click();
  await expect(page.locator('h1')).toContainText('夹爪');
  // 文章头部的标签链接回到博客列表并按标签筛选。
  await page.locator('.article-header .tag').first().click();
  await expect(page.locator('#tag')).toHaveValue('NAiCT');
  // 归档列出全部 9 篇；最后一篇是 hand-to-robot，含表格、公式和站内链接。
  await page.getByRole('link', { name: '文章归档', exact: true }).click();
  await expect(page.locator('.archive-link')).toHaveCount(9);
  await page.locator('.archive-link').last().click();
  await expect(page.locator('h1')).toHaveText('看懂人手动作，离机器人学会抓取还有多远？');
  await expect(page.locator('.prose table')).toBeVisible();
  await expect(page.locator('.prose .katex-display')).toHaveCount(5);
  for (const equation of await page.locator('.prose .katex-display').all()) await expect(equation).toBeVisible();
  await page.locator('.prose a').last().click();
  await expect(page.locator('h1')).toContainText('夹爪');
});

test('手机文章入口、旧第二页链接与筛选返回', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto('./');
  await page.locator('.latest article').first().locator('h3 a').click();
  await expect(page.locator('h1')).toContainText('国一复盘');
  await page.locator('.mobile-posts').click();
  await expect(page).toHaveURL(root + 'blog/');
  const pager = page.locator('nav.pagination');
  await pager.locator('a.next').click();
  await expect(page).toHaveURL(root + 'blog/page/2/');
  await expect(page.locator('[data-item]:visible')).toHaveCount(1);
  await expect(pager.locator('[aria-current="page"]')).toHaveText('2');
  await expect(pager.locator('.next')).toHaveCount(0);
  await expect(pager.locator('a.prev')).toHaveAttribute('href', root + 'blog/');
  await expect(pager.locator('a.page', { hasText: '1' })).toHaveAttribute('href', root + 'blog/');
  await page.selectOption('#tag', 'AM-ACT');
  await expect(page.locator('article:visible')).toHaveCount(2);
  await page.click('#clear-filters');
  await page.selectOption('#tag', 'HaMeR');
  await expect(page.locator('article:visible')).toHaveCount(1);
  await page.locator('article:visible h2 a').click();
  await expect(page.locator('h1')).toHaveText('看懂人手动作，离机器人学会抓取还有多远？');
  await expect(page.locator('.prose table')).toBeVisible();
  await page.locator('.reading-return').click();
  await expect(page.locator('#tag')).toHaveValue('HaMeR');
  // 第 1 页路由不重复生成。
  const duplicate = await page.request.get('blog/page/1/');
  expect(duplicate.status()).toBe(404);
});

test('教程分页、部分筛选与章节跳转', async ({ page }) => {
  await page.goto('naict/guide/');
  // 10 章、每页 6 章：第 1 页 01–06，第 2 页 07–10。
  const cards = page.locator('.guide-card:visible');
  await expect(cards).toHaveCount(6);
  await expect(cards.first()).toContainText('01');
  await expect(cards.last()).toContainText('06');
  const pager = page.locator('nav.pagination');
  await expect(pager).toBeVisible();
  await expect(pager.locator('[aria-current="page"]')).toHaveText('1');
  await expect(pager.locator('.prev')).toHaveCount(0);
  await expect(pager.locator('a.next')).toHaveAttribute('href', root + 'naict/guide/page/2/');
  await page.getByRole('button', { name: '云端', exact: true }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('08');
  await expect(pager).toBeHidden();
  await page.selectOption('#tag', '舵机');
  await expect(page.locator('#filter-empty')).toBeVisible();
  await page.click('#clear-filters');
  await page.getByRole('button', { name: '准备', exact: true }).click();
  await expect(page.locator('.guide-card:visible')).toHaveCount(2);
  await page.locator('.guide-card:visible h2').first().click();
  await expect(page).toHaveURL(root + 'naict/guide/01-robot-and-stack/');
  await expect(page.locator('h1')).toHaveText('认识设备与软件栈');
  await page.locator('.back-link').click();
  await expect(page).toHaveURL(root + 'naict/guide/');
  // 翻到第 2 页。
  await page.locator('nav.pagination a.next').click();
  await expect(page).toHaveURL(root + 'naict/guide/page/2/');
  await expect(cards).toHaveCount(4);
  await expect(cards.first()).toContainText('07');
  await expect(cards.last()).toContainText('10');
  await expect(pager.locator('[aria-current="page"]')).toHaveText('2');
  await expect(pager.locator('.next')).toHaveCount(0);
  await expect(pager.locator('a.prev')).toHaveAttribute('href', root + 'naict/guide/');
  await expect(pager.locator('a.page', { hasText: '1' })).toHaveAttribute('href', root + 'naict/guide/');
  await page.getByRole('button', { name: '数据', exact: true }).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('05');
  await page.click('#clear-filters');
  await page.locator('.guide-card h2', { hasText: '比赛日流程与检查表' }).click();
  await expect(page).toHaveURL(root + 'naict/guide/10-competition-day/');
  await expect(page.locator('h1')).toHaveText('比赛日流程与检查表');
  await expect(page.locator('.back-link')).toHaveAttribute('href', root + 'naict/guide/page/2/');
  await expect(page.locator('.edit-page')).toHaveAttribute('href', root + 'admin/?file=src%2Fcontent%2Fguide%2F10-competition-day.md');
  const duplicate = await page.request.get('naict/guide/page/1/');
  expect(duplicate.status()).toBe(404);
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
  await expect(page.locator('.app:visible')).toHaveCount(2);
  await page.locator('.app:visible').filter({ hasText: '网格寻路实验' }).click();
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
    await page.locator('#main-nav').getByText('文章').click();
    await expect(page.locator('.filters')).toBeHidden();
    await expect(page.locator('article:visible')).toHaveCount(8);
    await page.locator('article:visible h2 a').first().click();
    await expect(page.locator('.prose')).toBeVisible();
    await page.locator('#main-nav').getByText('应用').click();
    await expect(page.locator('.app').first()).toBeVisible();
  });
});

test('手机直达章节、按小节续读，检查表独立保存和重置', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('naict/guide/');
  await page.locator('#toggle-chapters').click();
  await expect(page.locator('#chapters a:visible')).toHaveCount(10);
  await page.locator('#chapters a').last().click();
  await page.locator('.mobile-toc summary').click();
  await page.locator('.mobile-toc a').filter({ hasText: /^比赛日检查表$/ }).click();
  const first = page.locator('ul.contains-task-list').first();
  const second = page.locator('ul.contains-task-list').nth(1);
  await first.locator('label').first().click();
  await second.locator('label').first().click();
  await page.reload();
  await expect(first.getByRole('checkbox').first()).toBeChecked();
  await expect(second.getByRole('checkbox').first()).toBeChecked();
  await expect(page.locator('.check-summary output').first()).toContainText('1 / 8');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '重置本组' }).first().click();
  await expect(first.getByRole('checkbox').first()).not.toBeChecked();
  await expect(second.getByRole('checkbox').first()).toBeChecked();
  await page.locator('.mobile-toc summary').click();
  await page.locator('.mobile-toc a').filter({ hasText: '时间与算力分配' }).click();
  await expect(page.locator('[data-current-section]')).toHaveText('时间与算力分配');
  await page.goto('naict/guide/');
  await expect(page.locator('#guide-resume')).toContainText('时间与算力分配');
  await page.locator('#guide-resume').click();
  await expect(page.locator('#时间与算力分配')).toBeInViewport();
  await page.goBack();
  await page.locator('#forget-reading').click();
  await expect(page.locator('#guide-resume')).toContainText('开始阅读');
});

test('搜索优先命中小节，项目列表可直接使用应用', async ({ page }) => {
  await page.goto('./');
  await page.keyboard.press('Control+k');
  await page.locator('#search-input').fill('赛场训练策略');
  const first = page.locator('#search-results a').first();
  await expect(first.locator('mark').first()).toContainText('赛场训练策略');
  await first.click();
  await expect(page.locator('#赛场训练策略')).toBeInViewport();
  expect(decodeURIComponent(new URL(page.url()).hash)).toBe('#赛场训练策略');
  await page.goto('projects/');
  await page.getByRole('button', { name: '机器人', exact: true }).click();
  await expect(page.getByText('FRC Robot Dashboard', { exact: false }).first()).toBeVisible();
  await page.getByRole('link', { name: '直接运行 · 轨迹编辑器' }).click();
  await expect(page).toHaveURL(root + 'apps/trajectory/');
});

test('Attention 原图、Softmax 平移与 Query 交换', async ({ page }) => {
  await page.goto('blog/why-you-need-attention/');
  const figures = page.locator('.paper-chart img');
  await expect(figures).toHaveCount(2);
  for (const image of await figures.all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((element: HTMLImageElement) => element.decode());
  }
  const soft = page.locator('attention-lab[data-mode="softmax"]');
  await expect(soft).toContainText('66.52%');
  await soft.locator('[data-change]').click();
  await expect(soft).toContainText('66.52%');
  await soft.locator('[data-equal]').click();
  await expect(soft).toContainText('33.33%');
  const attention = page.locator('attention-lab[data-mode="attention"]');
  await expect(attention).toContainText('(0.755, 0.335)');
  await attention.locator('[data-change]').click();
  await expect(attention).toContainText('(0.755, 0.91)');
  await attention.getByRole('checkbox').uncheck();
  await expect(attention).not.toContainText('(0.755, 0.91)');
});
