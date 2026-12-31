import { base } from '@/utils/paths';

const prefix = base + 'naict/guide/';
const bookmark = prefix + 'last';

interface Position {
  id: string;
  anchor: string;
  section: string;
}

export function lastReading(): Position | null {
  try {
    return JSON.parse(localStorage.getItem(bookmark) || 'null');
  } catch {
    return null;
  }
}

export function forgetReading() {
  try {
    localStorage.removeItem(bookmark);
  } catch {
    // 隐私模式下仍可使用静态目录。
  }
}

export function rememberSection(id: string, heading?: HTMLElement | null) {
  const position: Position = {
    id,
    anchor: heading?.id || '',
    section: heading?.textContent?.trim() || '',
  };
  try {
    localStorage.setItem(bookmark, JSON.stringify(position));
  } catch {
    // 浏览器不允许持久化时照常阅读。
  }
}

// 从 Markdown 的任务列表生成。以小节和条目文字匹配，增删、重排条目时不会错勾下一行。
export function setupChecklists(prose: HTMLElement, id: string) {
  let heading = '';
  for (const element of prose.querySelectorAll<HTMLElement>('h2, h3, ul.contains-task-list')) {
    if (element.tagName !== 'UL') {
      heading = element.id;
      continue;
    }
    const items = [...element.querySelectorAll<HTMLInputElement>(':scope > li > input[type=checkbox]')];
    if (!items.length) continue;
    const key = prefix + id + '/checks/' + heading;
    const names = items.map(box => box.parentElement!.textContent!.trim());
    let saved: string[] = [];
    let persistent = true;
    try {
      const value = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(value)) saved = value;
    } catch {
      persistent = false;
    }

    const bar = document.createElement('div');
    bar.className = 'check-summary';
    bar.setAttribute('data-pagefind-ignore', '');
    const count = document.createElement('output');
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.textContent = '重置本组';
    bar.append(count, clear);
    element.before(bar);

    function update(save = true) {
      const checked = names.filter((_, i) => items[i]!.checked);
      if (save) {
        try {
          if (checked.length) localStorage.setItem(key, JSON.stringify(checked));
          else localStorage.removeItem(key);
          persistent = true;
        } catch {
          persistent = false;
        }
      }
      count.textContent = `已完成 ${checked.length} / ${items.length} · ${persistent ? '仅本机保存' : '仅本页有效'}`;
      clear.disabled = checked.length === 0;
    }

    items.forEach((box, i) => {
      const label = document.createElement('label');
      const item = box.parentElement!;
      label.append(...item.childNodes);
      item.append(label);
      box.checked = saved.includes(names[i]!) || box.defaultChecked;
      box.disabled = false;
      box.addEventListener('change', () => update());
    });
    clear.addEventListener('click', () => {
      if (!window.confirm('清除这一组的勾选记录？其他检查表和阅读位置会保留。')) return;
      for (const box of items) box.checked = false;
      update();
      items[0]!.focus();
    });
    update(false);
  }
}
