import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';

const post = 'src/content/blog/act-timing.md';
const chapter = 'src/content/guide/01-robot-and-stack.md';
const mdx = 'src/content/blog/hand-to-robot.mdx';
const token = 'mock-session-only';
const password = 'only-used-in-playwright-tests';

async function setup(page: Page, bind = true) {
  const files = new Map([post, chapter, mdx].map((path) =>
    [path, { sha: 'original', source: readFileSync(path, 'utf8').replaceAll('\r\n', '\n') }]));
  const writes: { path: string; sha?: string; branch: string; content: string; message: string }[] = [];
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.text().includes('Content Security Policy')) errors.push(msg.text().slice(0, 150));
  });
  await page.route('https://api.github.com/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const key = request.headers().authorization;
    const json = (data: unknown, status = 200) => route.fulfill({ json: data, status });
    if (url.pathname === '/user') {
      if (key === 'Bearer other-admin') return json({ id: 123, login: 'frc6487-huangzeyuan' });
      return key === 'Bearer ' + token || key === 'Bearer contributor'
        ? json({ id: 297761718, login: 'frc6487-huangzeyuan' }) : json({}, 401);
    }
    if (url.pathname.includes('/git/trees/main'))
      return json({ tree: [...files.keys(), 'AGENTS.md'].map((path) => ({ path, type: 'blob', mode: '100644' })) });
    if (!url.pathname.includes('/contents/')) return json({ permissions: { push: true, admin: key === 'Bearer ' + token } });
    const path = decodeURIComponent(url.pathname.split('/contents/')[1]!);
    const file = files.get(path);
    if (request.method() === 'PUT') {
      expect(key).toBe('Bearer ' + token);
      const data = request.postDataJSON();
      writes.push({ ...data, path });
      if (data.sha !== file?.sha) return json({}, 409);
      const sha = 'saved-' + writes.length;
      files.set(path, { source: Buffer.from(data.content, 'base64').toString('utf8'), sha });
      return json({ content: { sha }, commit: { sha: 'abc123' } }, file ? 200 : 201);
    }
    expect(url.searchParams.get('ref')).toBe('main');
    if (!file) return json({}, 404);
    return json({ path, type: 'file', encoding: 'base64', sha: file.sha, content: Buffer.from(file.source).toString('base64') });
  });
  await page.goto('admin/?file=' + encodeURIComponent(post));
  await expect(page.locator('#writer')).toBeHidden();
  await expect(page.locator('#github-login')).toHaveAttribute('href',
    'https://app.pagescms.org/github/frc6487-huangzeyuan/frc6487-huangzeyuan.github.io/main/collection/blog/entry/' + post);
  await page.click('#local-login');
  if (!bind) return { files, writes, errors };
  await authorize(page);
  await expect(page.locator('#source')).toBeEnabled();
  await expect(page.locator('#sync')).toHaveText('目录已同步');
  return { files, writes, errors };
}

async function authorize(page: Page) {
  await page.fill('#access-key', token);
  await page.fill('#password', password);
  await page.fill('#confirm-password', password);
  await page.click('#sign-in');
  await expect(page.locator('#writer')).toBeVisible();
}

test('博客在线编辑、公式与安全预览、本机恢复、更新文件并断开授权', async ({ page }) => {
  const { files, writes, errors } = await setup(page);
  await expect(page.locator('#entries button')).toHaveCount(2);
  await expect(page.locator('#rendered .katex-display').first()).toBeVisible();
  await expect(page.locator('#rendered table').first()).toBeVisible();
  const input = page.locator('#source');
  const source = (await input.inputValue()) + '\n\n## 最新修改 🎛️\n\n<script>window.untrusted = true</script>\n\n[链接](javascript:alert(1))';
  await input.fill(source);
  await expect(page.locator('#rendered h2').last()).toContainText('最新修改');
  await expect(page.locator('#rendered script,#rendered [href^="javascript:"]')).toHaveCount(0);
  await expect(page.locator('#draft-status')).toContainText('加密保存在本机');
  await page.reload();
  await expect(page.locator('#auth-title')).toHaveText('管理员登录');
  await page.fill('#password', password);
  await page.click('#sign-in');
  await expect(input).toHaveValue(source);
  await page.click('#review');
  await expect(page.locator('#diff .added')).toContainText('最新修改');
  expect(writes).toHaveLength(0);
  await page.click('#commit-form [type=submit]');
  await expect(page.locator('#commit-link')).toBeVisible();
  expect(writes[0]).toMatchObject({ path: post, sha: 'original', branch: 'main' });
  expect(files.get(post)?.source).toBe(source);
  await expect(page.locator('#review')).toBeDisabled();
  await page.click('#lock-editor');
  await expect(page.locator('#auth-title')).toHaveText('管理员登录');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(token);
  await expect(page.locator('#access-key')).toHaveValue('');
  expect(errors).toEqual([]);
});

test('新建 Markdown，阻止冲突地址，首次提交不带 SHA，二次修改携带新版 SHA', async ({ page }) => {
  const { files, writes, errors } = await setup(page);
  await page.click('#new-file');
  const form = page.locator('#fields');
  await form.locator('[name=name]').fill('hand-to-robot.md');
  await form.locator('[name=title]').fill('坐标与角度');
  await form.locator('[name=description]').fill('记录角度转换');
  await form.locator('[name=tags]').fill('传感器，机器人');
  await form.locator('[type=submit]').click();
  await expect(form.locator('.dialog-error')).toContainText('同名');
  await form.locator('[name=name]').fill('坐标-1');
  await form.locator('[type=submit]').click();
  await page.click('#review');
  await expect(page.locator('#notice')).toContainText('正文');
  const input = page.locator('#source');
  await input.fill((await input.inputValue()) + '**角度** $x=1$');
  await page.click('#review');
  await page.click('#commit-form [type=submit]');
  await expect(page.locator('#commit-link')).toBeVisible();
  const path = 'src/content/blog/坐标-1.md';
  expect(writes[0]).toMatchObject({ path, branch: 'main' });
  expect(writes[0]).not.toHaveProperty('sha');
  expect(files.get(path)?.source).toContain('机器人');
  await page.click('#metadata');
  await form.locator('[name=title]').fill('新标题');
  await form.locator('[type=submit]').click();
  await page.click('#review');
  await page.click('#commit-form [type=submit]');
  await expect(page.locator('#review')).toBeDisabled();
  expect(writes[1]).toMatchObject({ sha: 'saved-1', path });
  expect(files.get(path)?.source).toContain('新标题');
  expect(errors).toEqual([]);
});

test('远端已更新时先比较，草稿与远端均保留', async ({ page }) => {
  const { files, writes } = await setup(page);
  const original = files.get(post)!.source;
  await page.fill('#source', original + '\n本地更改');
  await page.click('#review');
  files.set(post, { sha: 'newer', source: original + '\n远端更改' });
  await page.click('#commit-form [type=submit]');
  await expect(page.locator('#compare')).toBeVisible();
  await expect(page.locator('#source')).toHaveValue(/本地更改/);
  await page.click('#compare');
  await expect(page.locator('#diff .removed')).toContainText('远端更改');
  await page.click('#commit-form [type=submit]');
  expect(writes).toHaveLength(1);
  expect(files.get(post)?.sha).toBe('newer');
  await page.fill('#source', original + '\n远端更改\n本地更改');
  await page.click('#review');
  await page.click('#commit-form [type=submit]');
  await expect(page.locator('#commit-link')).toBeVisible();
  expect(writes[1]?.sha).toBe('newer');
});

test('窄屏切换教程、预览、创建新章和无障碍检查', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const { errors } = await setup(page);
  await page.click('#open-files');
  await page.click('[data-group=guide]');
  await page.click('#entries button');
  await expect(page.locator('#doc-path')).toHaveText(chapter);
  await page.click('[data-view=preview]');
  await expect(page.locator('#rendered')).toContainText('Leader');
  await page.click('#open-files');
  await page.click('#new-file');
  await expect(page.locator('[name=group]')).toHaveValue('guide');
  await expect(page.locator('[name=order]')).toBeVisible();
  await expect(page.locator('[name=date]')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.click('#close-files');
  await page.click('#editor-theme');
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  expect(errors).toEqual([]);
});

test('仅仓库管理员可以绑定，错误密码不能解锁，锁定后无明文草稿或令牌', async ({ page }) => {
  const { writes, errors } = await setup(page, false);
  await expect(page.locator('#auth-title')).toHaveText('绑定管理员设备');
  await page.fill('#access-key', 'other-admin');
  await page.fill('#password', password);
  await page.fill('#confirm-password', password);
  await page.click('#sign-in');
  await expect(page.locator('#auth-error')).toContainText('仅允许站点所有者');
  await expect(page.locator('#writer')).toBeHidden();
  await page.fill('#access-key', 'contributor');
  await page.fill('#password', password);
  await page.fill('#confirm-password', password);
  await page.click('#sign-in');
  await expect(page.locator('#auth-error')).toContainText('仅站点仓库管理员');
  await expect(page.locator('#writer')).toBeHidden();
  await authorize(page);
  await expect(page.locator('#source')).toBeEnabled();
  await page.fill('#source', (await page.locator('#source').inputValue()) + '\n我的草稿独有文字');
  await expect(page.locator('#draft-status')).toContainText('加密保存在本机');
  const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  for (const value of [token, password, '我的草稿独有文字']) expect(storage).not.toContain(value);
  await page.click('#lock-editor');
  await expect(page.locator('#auth-title')).toHaveText('管理员登录');
  await page.fill('#password', 'this-is-not-the-password');
  await page.click('#sign-in');
  await expect(page.locator('#auth-error')).toContainText('管理员密码不正确');
  await expect(page.locator('#writer')).toBeHidden();
  await page.click('#change-token');
  await page.fill('#access-key', token);
  await page.fill('#password', password);
  await page.click('#sign-in');
  await expect(page.locator('#source')).toHaveValue(/我的草稿独有文字/);
  expect(writes).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('从本机上传有文档信息的 .md，先预览，再提交新文件', async ({ page }) => {
  const { files, writes, errors } = await setup(page);
  const source = '---\ntitle: 上传文章\ndescription: 直接上传 Markdown\ndate: 2026-12-29\ncategory: 技术笔记\n---\n\n## 直接导入\n\n**正文**\n';
  await page.setInputFiles('#choose-file', {
    name: '新笔记.md', mimeType: 'text/markdown', buffer: Buffer.from(source),
  });
  await expect(page.locator('#upload-sample')).toContainText('直接导入');
  await page.click('#upload-form [type=submit]');
  await expect(page.locator('#source')).toHaveValue(source);
  await expect(page.locator('#rendered strong')).toHaveText('正文');
  await page.click('#review');
  expect(writes).toHaveLength(0);
  await page.click('#commit-form [type=submit]');
  await expect(page.locator('#commit-link')).toBeVisible();
  expect(files.get('src/content/blog/新笔记.md')?.source).toBe(source);
  expect(writes[0]).not.toHaveProperty('sha');
  expect(errors).toEqual([]);
});

test('拖放纯 Markdown 并补齐教程字段，防止导入覆盖本机草稿', async ({ page }) => {
  const { files, writes, errors } = await setup(page);
  const body = '# 环境复核\n\n检查版本与配置。';
  await page.evaluate((body) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([body], '环境复核.md', { type: 'text/markdown' }));
    document.dispatchEvent(new DragEvent('drop', { dataTransfer }));
  }, body);
  await page.selectOption('#upload-group', 'guide');
  await page.click('#upload-form [type=submit]');
  await expect(page.locator('#fields [name=title]')).toHaveValue('环境复核');
  await page.fill('#fields [name=description]', '在启动前核对环境');
  await page.fill('#fields [name=part]', '准备');
  await page.click('#fields [type=submit]');
  await expect(page.locator('#source')).toHaveValue(/检查版本与配置。/);
  await page.setInputFiles('#choose-file', { name: '环境复核.md', mimeType: 'text/markdown', buffer: Buffer.from('其他内容') });
  await expect(page.locator('#upload-form .dialog-error')).toContainText('同名本机草稿');
  await expect(page.locator('#upload-form [type=submit]')).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.click('#review');
  await page.click('#commit-form [type=submit]');
  await expect(page.locator('#commit-link')).toBeVisible();
  expect(writes[0]?.path).toBe('src/content/guide/环境复核.md');
  expect(files.get(writes[0]!.path)?.source).toContain(body);
  expect(errors).toEqual([]);
});

test('同名 .md 使用原文件版本，纯正文更新保留原文档信息', async ({ page }) => {
  const { files, writes } = await setup(page);
  await page.setInputFiles('#choose-file', { name: 'act-timing.md', mimeType: 'text/markdown', buffer: Buffer.from('正文修订') });
  await expect(page.locator('#upload-info')).toContainText('同名文件已存在');
  await page.click('#upload-form [type=submit]');
  await expect(page.locator('#source')).toHaveValue(/ACT 读到算法[\s\S]*正文修订/);
  await page.click('#review');
  await expect(page.locator('#diff')).toContainText('正文修订');
  await page.click('#commit-form [type=submit]');
  await expect(page.locator('#commit-link')).toBeVisible();
  expect(writes[0]).toMatchObject({ path: post, sha: 'original' });
  expect(files.get(post)?.source).toContain('正文修订');
});

test('从页脚或文章进入，GitHub 登录仅链接到本站仓库与已收录的文件', async ({ page }) => {
  const cms = 'https://app.pagescms.org/github/frc6487-huangzeyuan/frc6487-huangzeyuan.github.io';
  await page.goto('./');
  await page.getByRole('link', { name: '内容管理' }).click();
  await expect(page.locator('#github-login')).toHaveAttribute('href', cms);
  await expect(page.locator('#auth-form')).toBeHidden();
  await page.click('#local-login');
  await page.fill('#access-key', token);
  await page.click('#methods-link');
  await expect(page.locator('#access-key')).toHaveValue('');
  for (const [path, link] of [['blog/hand-to-robot/', 'mdx/entry/' + mdx], ['naict/guide/01-robot-and-stack/', 'guide/entry/' + chapter]]) {
    await page.goto(path!);
    await page.locator('.edit-page').click();
    await expect(page.locator('#github-login')).toHaveAttribute('href', cms + '/main/collection/' + link);
  }
  await page.goto('admin/?file=https%3A%2F%2Fexample.com%2Fdraft.md');
  await expect(page.locator('#github-login')).toHaveAttribute('href', cms);
  await expect(page.locator('#entry-title')).toBeHidden();
});
