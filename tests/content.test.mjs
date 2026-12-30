import assert from 'node:assert/strict';
import test from 'node:test';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { staticMarkdown } from '../src/utils/markdown.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import {
  checkDocument, collection, newPath, encodeSource, decodeSource, splitDocument, withFields,
} from '../src/scripts/admin/document.ts';

test('已有文章与教程都能按原格式读取，改标题时保留正文和 MDX 组件', () => {
  for (const group of ['blog', 'guide']) {
    const root = 'src/content/' + group + '/';
    for (const name of readdirSync(root, { recursive: true })) {
      const path = root + name.replaceAll('\\', '/');
      if (!/\.mdx?$/.test(name) || name.split(/[\\/]/).at(-1).startsWith('_')) continue;
      const source = readFileSync(path, 'utf8');
      const data = checkDocument(path, source, false);
      assert.equal(collection(path), group);
      assert.equal(decodeSource(encodeSource(source)), source);
      const updated = withFields(source, { title: data.title + ' · 修订' });
      assert.equal(splitDocument(updated).body, splitDocument(source).body);
      assert.equal(checkDocument(path, updated, false).title, data.title + ' · 修订');
    }
  }
});

test('新建文件不能覆盖现有地址或写到内容目录之外', () => {
  const paths = ['src/content/blog/note.mdx', 'src/content/blog/page-two/index.md'];
  for (const name of ['note', 'page-two.md', 'archive', 'index.md', 'page', '../guide/abc', 'a.md.md', 'foo.mdx', '_draft'])
    assert.throws(() => newPath('blog', name, paths));
  assert.equal(newPath('guide', 'note', paths), 'src/content/guide/note.md');
  assert.equal(newPath('blog', '机器人-1.md', paths), 'src/content/blog/机器人-1.md');
  for (const path of ['README.md', 'src/content/blog/../guide/n.md', 'src/content/guide/%2e%2e/x.md', 'src/content/blog/x.js'])
    assert.throws(() => collection(path));
});

test('日期、类型、正文和新教程序号在推送前校验', () => {
  const fields = { title: '题目', description: '中文摘要', date: '2026-12-29', category: '笔记' };
  const article = (values) => withFields('', { ...fields, ...values }) + '正文 🎛️';
  const path = 'src/content/blog/a.md';
  assert.equal(checkDocument(path, article({})).draft, false);
  for (const change of [{ title: ' ' }, { date: '2026-02-29' }, { tags: 'tag' }, { slug: 'archive' }, { draft: 'false' }])
    assert.throws(() => checkDocument(path, article(change)));
  assert.throws(() => checkDocument(path, withFields('', fields)));
  assert.throws(() => checkDocument(path, '---\ntitle: [\n---\n正文'));
  assert.throws(() => checkDocument('src/content/guide/a.md', article({ part: '操作', order: 0 })));
  const content = article({ part: '操作', order: 2, draft: true });
  assert.equal(checkDocument('src/content/guide/a.md', content).order, 2);
  assert.equal(decodeSource(encodeSource(content.repeat(1200))), content.repeat(1200));
});

test('Markdown 公开页面清理活动内容，同时保留图表、代码和链接', async () => {
  const processor = await createMarkdownProcessor({ rehypePlugins: [staticMarkdown] });
  const { code } = await processor.render([
    '<script>alert(1)</script>', '<iframe src="/"></iframe>', '',
    '<a href="https://example.com/" onclick="alert(2)">参考</a>', '',
    '<figure class="paper-chart"><svg viewBox="0 0 4 4"><path d="M0 0L4 4" stroke="var(--accent)"/></svg></figure>', '',
    '```js', 'const answer = 42;', '```',
  ].join('\n'));
  assert.doesNotMatch(code, /<script|<iframe|onclick|alert\(/i);
  assert.match(code, /<a href="https:\/\/example.com\/">参考<\/a>/);
  assert.match(code, /<svg viewBox="0 0 4 4"><path [^>]*stroke="var\(--accent\)"/);
  assert.match(code, /class="astro-code/);
});
