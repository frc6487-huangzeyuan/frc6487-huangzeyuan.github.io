const links = [...document.querySelectorAll<HTMLAnchorElement>('.toc a')];
const headings = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
const progress = document.querySelector<HTMLElement>('.reading-progress')!;
const prose = document.querySelector<HTMLElement>('.article-grid .prose')!;
const header = document.querySelector<HTMLElement>('.site-header')!;
let active = -1;
let framePending = false;

function highlight() {
  framePending = false;
  const headerHeight = header.offsetHeight;
  const bounds = prose.getBoundingClientRect();
  const distance = Math.max(1, bounds.height - window.innerHeight + headerHeight);
  const ratio = Math.max(0, Math.min(1, (headerHeight - bounds.top) / distance));
  progress.style.transform = `scaleX(${ratio})`;
  const current = headings.findLastIndex(
    (heading) => heading && heading.getBoundingClientRect().top <= headerHeight + 64,
  );
  if (active === current) return;
  links[active]?.removeAttribute('aria-current');
  active = current;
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

const mobileToc = document.querySelector<HTMLDetailsElement>('.mobile-toc');
mobileToc?.addEventListener('click', (event) => {
  if (event.target instanceof HTMLAnchorElement) mobileToc.open = false;
});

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
