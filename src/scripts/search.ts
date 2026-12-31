import { base, url } from '@/utils/paths';

interface Entry {
  title: string;
  description: string;
  url: string;
  type: string;
  content?: string;
  section?: string;
  excerpt?: string;
}
interface Indexed {
  url: string;
  meta: Partial<Entry>;
  excerpt: string;
  sub_results?: {
    title: string;
    url: string;
    excerpt: string;
    anchor?: { element: string };
  }[];
}
interface Pagefind {
  options: (options: { baseUrl: string; excerptLength: number }) => Promise<void>;
  search: (term: string) => Promise<{ results: { data: () => Promise<Indexed> }[] }>;
}

const shortcut = document.querySelector<HTMLElement>('.search-trigger kbd');
if (shortcut && !/Mac|iPhone|iPad/.test(navigator.platform)) shortcut.textContent = 'Ctrl K';
const dialog = document.querySelector<HTMLDialogElement>('#search-dialog')!;
const input = dialog.querySelector('input')!;
const results = document.getElementById('search-results')!;
const status = document.getElementById('search-status')!;
const quickLinks = document.getElementById('quick-links')!;
let engine: Promise<Pagefind> | undefined;
let fallback: Promise<Entry[]> | undefined;
let version = 0;
let timer = 0;

async function initEngine() {
  const modulePath = url('pagefind/pagefind.js');
  const pagefind: Pagefind = await import(/* @vite-ignore */ modulePath);
  await pagefind.options({ baseUrl: base, excerptLength: 30 });
  return pagefind;
}

// 开发模式还没有构建后的索引。此清单也用于索引资源加载失败时的降级搜索。
async function simpleSearch(term: string) {
  fallback ??= fetch(url('search.json')).then((response) => response.json());
  const entries = await fallback!;
  const words = term.toLowerCase().split(/\s+/);
  return entries.filter((entry) => {
    const text = [entry.title, entry.description, entry.content].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

async function search(term: string): Promise<Entry[]> {
  if (import.meta.env.DEV) return simpleSearch(term);
  try {
    const pagefind = await (engine ??= initEngine());
    const response = await pagefind.search(term);
    if (!response.results.length) return simpleSearch(term);
    const matches = await Promise.all(response.results.map((entry) => entry.data()));
    const query = term.toLowerCase();
    return matches.map(({ meta, url: path, excerpt, sub_results }) => {
      // 保留文档入口。命中小节标题或正文时，直接定位到对应标题。
      const title = meta.title || path;
      const sections = sub_results?.filter(s => s.anchor && /^h[23]$/.test(s.anchor.element)) || [];
      const exact = sections.find(s => s.title.toLowerCase() === query);
      // 指南的导语和标签常常也含有关键字，优先找讲解它的小节。
      const passage = path.includes('/naict/guide/') ?
        sections.find(s => s.excerpt.replace(/<\/?mark>/g, '').toLowerCase().includes(query)) : undefined;
      const section = title.toLowerCase().includes(query) ? undefined :
        exact || passage || (sub_results?.[0]?.anchor ? sections[0] : undefined);
      return {
        url: section?.url || path,
        title,
        section: section?.title,
        description: meta.description || '',
        excerpt: section?.excerpt || excerpt,
        type: meta.type || '页面',
      };
    });
  } catch {
    engine = undefined;
    return simpleSearch(term);
  }
}

function resultLink(entry: Entry) {
  const link = document.createElement('a');
  const details = document.createElement('div');
  const title = document.createElement('strong');
  const desc = document.createElement('p');
  const type = document.createElement('span');
  link.href = entry.url;
  title.textContent = entry.title;
  if (entry.section) {
    const section = document.createElement('small');
    section.textContent = ' › ' + entry.section;
    title.append(section);
  }
  // 只重建 Pagefind 的匹配标记，文档中的 HTML 始终按文本展示。
  if (entry.excerpt?.includes('<mark>')) {
    const parts = entry.excerpt.replaceAll('</mark><mark>', '').split(/<\/?mark>/);
    parts.forEach((part, index) => {
      if (index % 2 === 0) desc.append(part);
      else {
        const mark = document.createElement('mark');
        mark.textContent = part;
        desc.append(mark);
      }
    });
  } else desc.textContent = entry.description;
  type.textContent = entry.type;
  details.append(title, desc);
  link.append(details, type);
  return link;
}

function update() {
  const term = input.value.trim();
  const request = ++version;
  clearTimeout(timer);
  quickLinks.hidden = Boolean(term);
  results.replaceChildren();
  document.getElementById('search-scroll')!.scrollTop = 0;
  status.textContent = term ? '正在搜索…' : '快速访问';
  if (!term) return;
  timer = window.setTimeout(async () => {
    try {
      const hits = await search(term);
      if (version !== request) return;
      status.textContent = hits.length ? `找到 ${hits.length} 条结果` : '没有找到结果，试试其他关键词。';
      // 按完整名称查找时，优先进入对应作品，不让列表页排在前面。
      const name = term.toLowerCase();
      const rank = (entry: Entry) => {
        const title = entry.title.toLowerCase();
        const section = entry.section?.toLowerCase();
        if (title === name) return 4;
        if (section === name) return 3;
        if (title.startsWith(name)) return 2;
        return title.includes(name) || section?.includes(name) ? 1 : 0;
      };
      hits.sort((a, b) => rank(b) - rank(a));
      results.replaceChildren(...hits.map(resultLink));
    } catch {
      if (version !== request) return;
      fallback = undefined;
      status.textContent = '暂时无法加载搜索索引，请稍后重试。';
      quickLinks.hidden = false;
    }
  }, 140);
}

function openSearch() {
  if (!dialog.open) dialog.showModal();
  input.focus();
  input.select();
}
document.querySelectorAll('[data-search-open]').forEach((btn) => btn.addEventListener('click', openSearch));
dialog.querySelector('[data-close]')?.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
input.addEventListener('input', update);
document.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  const editing =
    e.target instanceof HTMLElement &&
    (e.target.matches('input,textarea,select') || e.target.isContentEditable);
  if (
    ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') ||
    (e.key === '/' && !editing && !dialog.open)
  ) {
    e.preventDefault();
    openSearch();
  } else if (dialog.open && ['ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) {
    const links = Array.from((quickLinks.hidden ? results : quickLinks).querySelectorAll('a'));
    if (e.key === 'Enter') {
      if (document.activeElement === input && input.value.trim()) links[0]?.click();
      return;
    }
    e.preventDefault();
    const current = links.findIndex((link) => link === document.activeElement);
    const next = current + (e.key === 'ArrowDown' ? 1 : -1);
    if (current < 0 && next < 0) links.at(-1)?.focus();
    else (links[next] ?? input).focus();
  }
});
