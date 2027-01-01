import { rememberSection, setupChecklists } from './guide-progress';

const links = [...document.querySelectorAll<HTMLAnchorElement>('.toc a')];
const headings = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
const progress = document.querySelector<HTMLElement>('.reading-progress')!;
const prose = document.querySelector<HTMLElement>('.article-grid .prose')!;
const header = document.querySelector<HTMLElement>('.site-header')!;
const chapter = prose.dataset.guide;
const mobileToc = document.querySelector<HTMLDetailsElement>('.mobile-toc');
const mobileLinks = [...document.querySelectorAll<HTMLAnchorElement>('.mobile-toc a')];
const section = mobileToc?.querySelector<HTMLElement>('[data-current-section]');
if (chapter) setupChecklists(prose, chapter);

// 从筛选结果进入正文时，两个返回入口都回到同一份列表。
const back = document.querySelector<HTMLAnchorElement>('.reading-links .back-link');
if (!chapter && back && document.referrer) {
  const from = new URL(document.referrer);
  const root = back.pathname.replace(/page\/\d+\/$/, '');
  if (from.origin === location.origin && from.pathname.startsWith(root) &&
      /^(page\/\d+\/)?$/.test(from.pathname.slice(root.length)) &&
      (from.searchParams.has('category') || from.searchParams.has('tag'))) {
    back.href = from.href;
    document.querySelector<HTMLAnchorElement>('.reading-return')!.href = from.href;
    back.querySelector('span')!.textContent = '返回筛选结果';
  }
}
let active = -2;
let framePending = false;

function highlight() {
  framePending = false;
  const headerHeight = header.offsetHeight + (mobileToc?.offsetHeight || 0);
  const bounds = prose.getBoundingClientRect();
  const distance = Math.max(1, bounds.height - window.innerHeight + headerHeight);
  const ratio = Math.max(0, Math.min(1, (headerHeight - bounds.top) / distance));
  progress.style.transform = `scaleX(${ratio})`;
  const current = headings.findLastIndex(
    (heading) => heading && heading.getBoundingClientRect().top <= headerHeight + 64,
  );
  if (active === current) return;
  links[active]?.removeAttribute('aria-current');
  mobileLinks[active]?.removeAttribute('aria-current');
  active = current;
  if (chapter && !document.hidden) rememberSection(chapter, headings[current]);
  if (section) section.textContent = links[current]?.textContent || '';
  mobileLinks[current]?.setAttribute('aria-current', 'location');
  const link = links[current];
  if (!link) return;
  link.setAttribute('aria-current', 'location');
  const nav = link.closest('nav')!;
  const box = link.getBoundingClientRect();
  const viewport = nav.getBoundingClientRect();
  if (box.bottom > viewport.bottom) nav.scrollTop += box.bottom - viewport.bottom;
  else if (box.top < viewport.top) nav.scrollTop += box.top - viewport.top;
}

function track() {
  if (!framePending) requestAnimationFrame(highlight);
  framePending = true;
}
document.addEventListener('scroll', track, { passive: true });
window.addEventListener('resize', track);
new ResizeObserver(track).observe(prose);
track();

if (mobileToc) {
  document.addEventListener('click', (event) => {
    if (!mobileToc.open || !(event.target instanceof Element)) return;
    if (!mobileToc.contains(event.target) || event.target.closest('a')) mobileToc.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && mobileToc.open) {
      mobileToc.open = false;
      mobileToc.querySelector('summary')?.focus();
    }
  });
  mobileToc.addEventListener('toggle', () => {
    if (mobileToc.open && mobileLinks[active]) {
      const list = mobileToc.querySelector('ol')!;
      list.scrollTop = mobileLinks[active]!.offsetTop - list.clientHeight / 3;
    }
  });
}

for (const table of prose.querySelectorAll('table')) table.tabIndex = 0;

document.querySelectorAll<HTMLPreElement>('.prose pre').forEach((pre) => {
  const code = pre.querySelector('code');
  if (!code) return;
  const frame = document.createElement('div');
  frame.className = 'code-block';
  pre.before(frame);
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '复制';
  button.setAttribute('aria-label', '复制代码');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent || '');
      button.textContent = '已复制';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      button.textContent = '已选中';
    }
    window.setTimeout(() => {
      button.textContent = '复制';
    }, 1800);
  });
  frame.append(pre, button);
});
