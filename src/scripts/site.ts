const root = document.documentElement;
const themeToggle = document.querySelector<HTMLButtonElement>('#theme-toggle')!;
const menuToggle = document.querySelector<HTMLButtonElement>('#menu-toggle')!;
const menu = document.getElementById('main-nav')!;

function updateTheme() {
  const light = root.dataset.theme === 'light';
  const label = light ? '切换到深色主题' : '切换到浅色主题';
  themeToggle.setAttribute('aria-label', label);
  themeToggle.title = label;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
}
updateTheme();
themeToggle.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  try {
    localStorage.setItem('site-theme', root.dataset.theme);
  } catch {
    /* 无存储权限时只作用于当前页面 */
  }
  updateTheme();
  document.dispatchEvent(new Event('themechange'));
});

function setMenu(open: boolean) {
  menu.toggleAttribute('data-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
}
menuToggle.addEventListener('click', () => {
  const open = !menu.hasAttribute('data-open');
  setMenu(open);
  if (open) menu.querySelector('a')?.focus();
});
document.addEventListener('click', (e) => {
  if (e.target instanceof Node && !menuToggle.contains(e.target)) setMenu(false);
});
document.addEventListener('focusin', (e) => {
  if (e.target instanceof Node && !menu.contains(e.target) && !menuToggle.contains(e.target))
    setMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.hasAttribute('data-open')) {
    setMenu(false);
    menuToggle.focus();
  }
});
matchMedia('(max-width:790px)').addEventListener('change', () => setMenu(false));

for (const image of document.querySelectorAll<HTMLImageElement>('.media img')) {
  const fallback = () => {
    const frame = image.closest<HTMLElement>('.media')!;
    frame.dataset.fallback = image.alt || '预览图暂不可用';
    image.hidden = true;
    frame.classList.add('failed');
  };
  image.addEventListener('error', fallback, { once: true });
  if (image.complete && !image.naturalWidth && image.currentSrc) fallback();
}
