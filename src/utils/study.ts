import { base } from './paths';

export function studyId(target: URL) {
  if (!target.pathname.startsWith(base)) return '';
  const path = target.pathname.slice(base.length);
  if (path === 'naict/') {
    const hash = target.hash.slice(1);
    return /^(s[124]|models|inference|exercise-[a-z_]+)$/.test(hash) ? hash : '';
  }
  const match = /^(blog|naict\/guide)\/(.+)\/$/.exec(path);
  return match ? (match[1] === 'blog' ? 'post-' : 'guide-') + match[2] : '';
}

// 每项单独保存，允许多标签页同时勾选，不覆盖题库草稿和检查表。
export function bindCompletion(box: HTMLInputElement, update: () => void) {
  function sync() {
    const id = box.dataset.studyId;
    if (!id) return;
    try {
      box.checked = localStorage.getItem('naict-study:' + id) === '1';
    } catch {
      box.checked = false;
      warn();
    }
    update();
  }
  function warn() {
    const status = document.querySelector<HTMLElement>('[data-storage-warning]');
    if (status) status.hidden = false;
  }
  box.addEventListener('change', () => {
    const key = 'naict-study:' + box.dataset.studyId;
    try {
      if (box.checked) localStorage.setItem(key, '1');
      else localStorage.removeItem(key);
    } catch { warn(); }
    update();
  });
  window.addEventListener('pageshow', sync);
  window.addEventListener('storage', event => {
    if (!event.key || event.key === 'naict-study:' + box.dataset.studyId) sync();
  });
  sync();
  return sync;
}
