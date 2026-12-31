import { readFile, writeFile } from 'node:fs/promises';
import { parse, serialize } from 'parse5';
import { getDeployment } from '../deployment.mjs';

const { home, base } = getDeployment();
const target = 'naict/NAiCT-Guide.html';

function* walk(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* walk(child);
}
const attr = (node, key) => node.attrs.find(a => a.name === key);
const page = async path => parse(await readFile('dist/' + path + 'index.html', 'utf8'));

// 只合并公开目录中的章节，沿用主站已清理、已高亮的正文。源文件和草稿不参与导出。
const directory = await page('naict/guide/');
const list = [...walk(directory)].find(node => attr(node, 'id')?.value === 'chapters');
const chapters = new Map();
for (const link of list ? walk(list) : []) {
  if (link.tagName !== 'a') continue;
  const path = attr(link, 'href').value;
  chapters.set(path, { key: 'ch-' + (chapters.size + 1), title: serialize(link) });
}
const nav = [];
const body = [];
for (const [path, { key, title }] of chapters) {
  const document = await page(decodeURIComponent(path.slice(base.length)));
  const prose = [...walk(document)].find(node => attr(node, 'data-guide'));
  const sections = [];
  for (const node of walk(prose)) {
    // 同名小节在多章出现，给每章的锚点和互链加同一前缀。
    const id = attr(node, 'id');
    if (id) {
      id.value = key + '-' + id.value;
      if (node.tagName === 'h2') {
        sections.push(`<a href="#${encodeURIComponent(id.value)}">${serialize(node)}</a>`);
      }
    }
    const href = attr(node, 'href');
    if (href) {
      const link = new URL(href.value, new URL(path, home));
      const dest = link.origin === new URL(home).origin && chapters.get(link.pathname);
      href.value = dest ? '#' + dest.key + (link.hash ? '-' + link.hash.slice(1) : '') : link.href;
    }
    if (node.tagName === 'input' && attr(node, 'type')?.value === 'checkbox') {
      node.attrs = node.attrs.filter(a => a.name !== 'disabled');
      node.attrs.push({ name: 'aria-label', value: '勾选检查项' });
    }
  }
  nav.push(`<a href="#${key}">${title}</a>`);
  body.push(`<article id="${key}"><h2>${title}</h2>
    <nav aria-label="本章目录">${sections.join('')}</nav>
    ${serialize(prose)}<a href="#top">↑ 回到目录</a></article>`);
}
if (chapters.size) {
  const css = await readFile('src/styles/offline-guide.css', 'utf8');
  const result = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>NAiCT 赛道四备赛指南 · 离线版</title>
<link rel="canonical" href="${new URL(target, home)}">
<meta property="og:image" content="${new URL('images/naict-prep.webp', home)}">
<style>${css}</style></head>
<body id="top" data-pagefind-ignore>
<header><b>NAiCT　/　高中组　·　离线版</b><a href="#top">章节目录 ↑</a></header>
<main><h1>赛道四备赛指南</h1>
<p>已收录 ${chapters.size} 章。用浏览器的「在页面中查找」搜索命令。勾选仅在本次打开时有效。带 ↗ 的链接需要联网。</p>
<nav aria-label="全部章节">${nav.join('')}</nav>
<a href="${home}naict/guide/">查看在线更新</a>
${body.join('\n')}</main></body></html>`;
  await writeFile('dist/' + target, result);
  console.log('离线版已导出', chapters.size, '章');
}
