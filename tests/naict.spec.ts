import { test, expect } from './fixtures';

test('按模型定位，验证 ACT 权重方向和 RTC 队列边界', async ({ page }) => {
  await page.goto('naict/#pi05');
  await expect(page.locator('h1')).toContainText('赛道四');
  await expect(page.locator('main header p').first()).toContainText('单臂夹取');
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

test('算法练习可通过，编辑器提供语法高亮且可正常输入', async ({ page }) => {
  await page.goto('naict/');
  const select = page.locator('#task');
  const editor = page.locator('#editor');
  const code = page.locator('#highlight-code');

  await expect(select.locator('option')).toHaveCount(13);
  await select.selectOption('8');
  await expect(page.locator('#prompt')).toContainText('加权平均');
  await expect(editor).toHaveValue(/def ensemble/);
  await expect(code.locator('.tok-keyword')).not.toHaveCount(0);
  await expect(code.locator('.tok-def')).toHaveText('ensemble');
  await expect(code.locator('.tok-comment')).toContainText('# 在这里完成函数');

  await page.click('#run');
  await expect(page.locator('#result')).toContainText('请检查返回值和边界条件');

  await page.locator('#answer summary').click();
  await page.fill('#editor', await page.locator('#solution').innerText());
  await expect(code.locator('.tok-comment')).toHaveCount(0);
  await expect(code.locator('.tok-number')).not.toHaveCount(0);
  await expect(code.locator('.tok-op')).not.toHaveCount(0);
  await page.click('#run');
  await expect(page.locator('#result')).toContainText('已通过全部 5 组测试');
  await expect(page.locator('#passed')).toContainText('已通过 1 / 13');

  const sample = 'x = "a<b & \'c\'"  # 注释 <script>\nif x:\n    return 42';
  await page.fill('#editor', sample);
  await expect(editor).toHaveValue(sample);
  await expect(code.locator('.tok-string').first()).toHaveText('"a<b & \'c\'"');
  await expect(code.locator('.tok-comment')).toHaveText('# 注释 <script>');
  await expect(code.locator('script')).toHaveCount(0);
  await expect(code.locator('.tok-number').last()).toHaveText('42');

  const longCode = Array.from({ length: 40 }, (_, i) => 'x' + i + ' = ' + i).join('\n');
  await page.fill('#editor', longCode);
  const scrolled = await page.evaluate(() => {
    const ed = document.getElementById('editor') as HTMLTextAreaElement;
    const pre = document.getElementById('highlight') as HTMLElement;
    ed.scrollTop = 240;
    ed.dispatchEvent(new Event('scroll'));
    return { ed: ed.scrollTop, pre: pre.scrollTop };
  });
  expect(scrolled.ed).toBeGreaterThan(0);
  expect(scrolled.pre).toBe(scrolled.ed);

  await page.click('#reset');
  await expect(editor).toHaveValue(/def ensemble/);
  await expect(code.locator('.tok-keyword')).not.toHaveCount(0);

  for (const [id, name, count] of [
    ['9', 'window_max', 5],
    ['10', 'min_steps', 7],
    ['11', 'rtc_stats', 6],
    ['12', 'denoise', 5],
  ] as const) {
    await select.selectOption(id);
    await expect(editor).toHaveValue(new RegExp('def ' + name));
    await page.locator('#answer summary').click();
    await page.fill('#editor', await page.locator('#solution').innerText());
    await page.click('#run');
    await expect(page.locator('#result')).toContainText('已通过全部 ' + count + ' 组测试');
  }
  await expect(page.locator('#passed')).toContainText('已通过 5 / 13');
});
