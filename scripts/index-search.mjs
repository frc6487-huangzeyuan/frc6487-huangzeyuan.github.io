import { readFile } from 'node:fs/promises';
import * as pagefind from 'pagefind';
import { apps } from '../src/data/apps.ts';

function check(result) {
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  return result;
}

// 主站通过 data-pagefind-body 指定正文。未加标记的纯 HTML 也能按注册信息搜到，
// 不向应用中注入任何标签，避免脚本或 HTML 结构被改写。
try {
  const { index } = check(await pagefind.createIndex());
  const { page_count } = check(await index.addDirectory({ path: 'dist' }));
  let extra = 0;
  for (const app of apps) {
    const entry = app.path.endsWith('/') ? app.path + 'index.html' : app.path;
    if (!entry.startsWith('apps/') || entry.includes('..')) throw new Error('检查应用路径 ' + app.path);
    const html = await readFile('dist/' + entry, 'utf8');
    if (/<[^>]+\sdata-pagefind-body\b/i.test(html)) continue;
    check(
      await index.addCustomRecord({
        url: '/' + app.path,
        language: 'zh-cn',
        content: [app.name, app.category, app.description, ...(app.tech ?? [])].join(' '),
        meta: { title: app.name, description: app.description, type: '应用' },
      }),
    );
    extra++;
  }
  check(await index.writeFiles({ outputPath: 'dist/pagefind' }));
  console.log(`Pagefind 已处理 ${page_count} 个 HTML，补充 ${extra} 条独立应用记录。`);
} finally {
  await pagefind.close();
}
