import { readdir, readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { parse } from 'parse5';
import { getDeployment } from '../deployment.mjs';
import { apps } from '../src/data/apps.ts';

const { site, base, home } = getDeployment();
const errors = new Set();
const references = [];
const anchors = new Map();
const fail = (message) => errors.add(message);
const content = (name) => readFile('dist/' + name, 'utf8');

async function filesIn(path) {
  const entries = await readdir(path, { recursive: true, withFileTypes: true });
  return entries
    .filter((item) => item.isFile())
    .map((item) => posix.join(item.parentPath.replaceAll('\\', '/'), item.name).slice(path.length + 1));
}
const files = new Set(await filesIn('dist'));

function requireFile(file) {
  if (!files.has(file)) fail('缺少构建文件 ' + file);
}
for (const path of [
  'index.html',
  '404.html',
  'favicon.svg',
  'robots.txt',
  'rss.xml',
  'sitemap-index.xml',
  'pagefind/pagefind.js',
  'pagefind/pagefind-entry.json',
  'search.json',
])
  requireFile(path);

function link(file, value, source) {
  if (
    typeof value === 'string' &&
    value &&
    !/^(?:data:|blob:|mailto:|tel:|javascript:|\/\/)/i.test(value)
  ) {
    references.push({ file, value, source });
  }
}

function collectCss(file, css, source) {
  for (const match of css.matchAll(/url\(\s*["']?([^'")]+)["']?\s*\)/gi)) {
    if (!match[1].startsWith('#')) link(file, match[1], source);
  }
}

function collectHtml(file, root) {
  const ids = new Set();
  const source = new URL(encodeURI(file.replace(/(^|\/)index\.html$/, '$1')), home).href;
  let canonical, og, lang, title, refresh;
  function walk(node) {
    if (node.tagName) {
      const attr = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
      if (attr.id) ids.add(attr.id);
      if (node.tagName === 'a' && attr.name) ids.add(attr.name);
      if (node.tagName === 'html') lang = attr.lang;
      if (node.tagName === 'title') title = true;
      if (attr['http-equiv'] === 'refresh') refresh = attr.content;
      if (attr.rel === 'canonical') canonical = attr.href;
      if (attr.property === 'og:image') og = attr.content;
      if (
        node.tagName === 'meta' &&
        ['og:image', 'twitter:image', 'og:url'].includes(attr.property || attr.name)
      ) {
        // 在 Pages 上，404 页会出现在任意路径。它本身不需要收录。
        if (file !== '404.html' || attr.property !== 'og:url') link(file, attr.content, source);
      }
      for (const key of ['src', 'href', 'poster', 'action']) link(file, attr[key], source);
      if (attr.srcset && !attr.srcset.startsWith('data:')) {
        for (const item of attr.srcset.split(',')) link(file, item.trim().split(/\s+/)[0], source);
      }
      if (attr.style) collectCss(file, attr.style, source);
      if (node.tagName === 'style') collectCss(file, node.childNodes.map((n) => n.value).join(''), source);
    }
    for (const child of node.childNodes || []) walk(child);
  }
  walk(root);
  anchors.set(file, ids);
  if (!file.startsWith('apps/') || file === 'apps/index.html') {
    if (!title || !lang || !og) fail(file + ' 缺少必要的文档元数据');
    const expected = file === 'blog/page/2/index.html' && refresh === '0;url=' + base + 'blog/'
      ? new URL('blog/', home).href : source;
    if (file !== '404.html' && canonical !== expected)
      fail(`${file} canonical 地址不符，期望 ${expected}，实际 ${canonical}`);
  }
}

for (const file of files) {
  if (file.endsWith('.html')) collectHtml(file, parse(await content(file)));
  if (file.endsWith('.css')) collectCss(file, await content(file), new URL(encodeURI(file), home).href);
  if (/^(rss|sitemap[-\w]*)\.xml$/.test(file)) {
    const xml = await content(file);
    for (const match of xml.matchAll(/<(?:loc|link)>([^<]+)<\//g)) {
      const target = match[1].replaceAll('&amp;', '&');
      if (!target.startsWith(home)) fail(`${file} 链接不在本站目录：${target}`);
      link(file, target, home);
    }
  }
}
for (const item of JSON.parse(await content('search.json'))) link('search.json', item.url, home);
if (!(await content('robots.txt')).includes(home + 'sitemap-index.xml'))
  fail('robots.txt 引用了不正确的 Sitemap');
const registered = new Set();
for (const entry of apps) {
  if (registered.has(entry.path)) fail('重复的应用路径 ' + entry.path);
  registered.add(entry.path);
  if (!entry.path.startsWith('apps/') || entry.path === 'apps/' || entry.path.includes('..'))
    fail('检查应用路径 ' + entry.path);
  link('src/data/apps.ts', entry.path, home);
  link('src/data/apps.ts', entry.preview, home);
}

let checked = 0;
for (const { file, value, source } of references) {
  try {
    const u = new URL(value, source);
    if (u.origin !== site) continue;
    if (!u.pathname.startsWith(base)) {
      fail(`${file} 路径遗漏 ${base} 前缀：${value}`);
      continue;
    }
    const path = decodeURIComponent(u.pathname.slice(base.length));
    const target =
      !path || path.endsWith('/') ? path + 'index.html' : files.has(path) ? path : path + '/index.html';
    if (!files.has(target)) fail(`${file} 引用不存在：${value} → ${target}`);
    if (
      u.hash.length > 1 &&
      anchors.has(target) &&
      !anchors.get(target).has(decodeURIComponent(u.hash.slice(1)))
    ) {
      fail(`${file} 页内定位不存在：${value}`);
    }
    checked++;
  } catch {
    fail(`${file} 链接格式有误：${value}`);
  }
}

// Git 不保留空文件夹。删掉最后一个示例应用后，public/apps 可能已不存在。
const assets = (await filesIn('public'))
  .filter((file) => file.startsWith('apps/'))
  .map((file) => file.slice('apps/'.length));
for (const file of assets) {
  requireFile('apps/' + file);
  if (!files.has('apps/' + file)) continue;
  const [src, dist] = await Promise.all([readFile('public/apps/' + file), readFile('dist/apps/' + file)]);
  if (!src.equals(dist)) fail('独立应用文件被改写：' + file);
}
if (errors.size) {
  console.error([...errors].join('\n'));
  process.exitCode = 1;
} else {
  console.log(
    `验证通过 ${home} — ${anchors.size} 个 HTML，${checked} 个站内引用，${assets.length} 个独立应用文件逐字节一致。`,
  );
}
