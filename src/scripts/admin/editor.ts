import { diffLines } from 'diff';
import { checkDocument, collection, filename, newPath, splitDocument, type DocumentFile } from './document';
import { type repositoryClient, VersionConflict } from './github';
import { uploadMarkdown } from './upload';
import { editFields } from './fields';
import { localDrafts } from './drafts';
import type { Collection } from '@/utils/content-schema';

type Entry = { path: string; title: string; order?: number };
export async function startEditor(github: ReturnType<typeof repositoryClient>, key: CryptoKey, salt: string) {
  const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const button = (id: string) => el<HTMLButtonElement>(id);
  const studio = document.querySelector<HTMLElement>('.studio')!;
  const repo = document.body.dataset.repository!;
  const drafts = await localDrafts(repo, key, salt);
  const source = el<HTMLTextAreaElement>('source');
  const search = el<HTMLInputElement>('file-filter');
  const library: Entry[] = JSON.parse(document.body.dataset.library!);
  const entries = new Map(library.map((item) => [item.path, item]));
  const review = el<HTMLDialogElement>('changes');
  const message = el<HTMLInputElement>('message');
  const mobile = matchMedia('(max-width: 860px)');
  const narrow = matchMedia('(max-width: 1060px)');
  let remotePaths = [...entries.keys()];
  let selected: Collection = 'blog';
  let current: DocumentFile | undefined;
  let incoming: DocumentFile | undefined;
  let openId = 0;
  let previewId = 0;
  let timer = 0;

  function notice(text = '', kind: 'error' | 'ok' | 'info' = 'info', commit?: string) {
    const box = el('notice');
    box.hidden = !text;
    box.dataset.kind = kind;
    box.querySelector('span')!.textContent = text;
    button('compare').hidden = !incoming;
    const link = el<HTMLAnchorElement>('commit-link');
    link.hidden = !commit;
    if (commit) link.href = `https://github.com/${repo}/commit/${commit}`;
  }

  function showFiles(open: boolean) {
    studio.toggleAttribute('data-files', open);
    button('open-files').setAttribute('aria-expanded', String(open));
    if (mobile.matches) {
      el('writer').inert = open;
      if (open) search.focus();
      else button('open-files').focus();
    } else el('writer').inert = false;
  }
  button('open-files').onclick = () => showFiles(true);
  button('close-files').onclick = () => showFiles(false);
  mobile.addEventListener('change', () => {
    studio.removeAttribute('data-files');
    button('open-files').setAttribute('aria-expanded', 'false');
    el('writer').inert = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && studio.hasAttribute('data-files') && !document.querySelector('dialog[open]'))
      showFiles(false);
  });
  for (const close of document.querySelectorAll<HTMLButtonElement>('[data-close]'))
    close.onclick = () => close.closest('dialog')!.close();
  button('dismiss').onclick = () => notice();

  function paths() {
    return Array.from(new Set([...drafts.files.keys(), ...remotePaths]));
  }

  function showLibrary() {
    const all = paths();
    for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-group]')) {
      tab.setAttribute('aria-pressed', String(tab.dataset.group === selected));
      tab.querySelector('span')!.textContent = String(all.filter((path) => collection(path) === tab.dataset.group).length);
    }
    const keyword = search.value.trim().toLowerCase();
    const list = el('entries');
    list.replaceChildren();
    for (const path of all) {
      if (collection(path) !== selected) continue;
      const title = entries.get(path)?.title || filename(path).replace(/\.mdx?$/, '');
      if (!`${title} ${filename(path)}`.toLowerCase().includes(keyword)) continue;
      const item = document.createElement('button');
      item.type = 'button';
      item.dataset.path = path;
      if (path === current?.path) item.setAttribute('aria-current', 'true');
      const label = document.createElement('strong');
      label.textContent = title;
      const name = document.createElement('span');
      name.textContent = filename(path);
      item.append(label, name);
      if (drafts.files.has(path)) {
        const draft = document.createElement('small');
        draft.textContent = '本地草稿';
        item.append(draft);
      }
      item.onclick = () => openFile(path);
      list.append(item);
    }
    if (!list.childElementCount) list.textContent = keyword ? '没有匹配的文档' : '暂无文档，点击上方按钮新建。';
  }
  for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-group]')) {
    tab.onclick = () => {
      selected = tab.dataset.group as Collection;
      search.value = '';
      showLibrary();
    };
  }
  search.oninput = showLibrary;

  async function refresh() {
    button('refresh').disabled = true;
    el('sync').textContent = '读取远端目录…';
    try {
      remotePaths = await github.list();
      el('sync').textContent = '目录已同步';
      showLibrary();
    } catch (e) {
      el('sync').textContent = '目录未同步';
      notice((e as Error).message, 'error');
    } finally {
      button('refresh').disabled = false;
    }
  }
  button('refresh').onclick = async () => {
    await refresh();
    if (current) await openFile(current.path);
    else if (paths()[0]) await openFile(paths()[0]!);
  };

  function status() {
    const dirty = current && drafts.files.has(current.path);
    button('discard').hidden = !dirty;
    button('review').disabled = !dirty || source.disabled;
    button('metadata').disabled = button('download').disabled = !current;
    const label = el('draft-status');
    label.textContent = !current ? '' : dirty ? '正在加密保存…' : '与读取版本一致';
    if (dirty) void drafts.flush().then(() => {
      if (current && drafts.files.has(current.path))
        label.textContent = drafts.persistent ? '草稿已加密保存在本机' : '保存失败，请先下载备份';
    });
    el('stats').textContent = current ? source.value.replace(/\s/g, '').length.toLocaleString() + ' 字符' : '';
    el('lines').textContent = current ? source.value.split('\n').length + ' 行' : '';
  }

  function rememberTitle(file: DocumentFile) {
    try {
      const { fields } = splitDocument(file.source);
      if (typeof fields.title === 'string') {
        entries.set(file.path, { path: file.path, title: fields.title,
          order: typeof fields.order === 'number' ? fields.order : undefined });
      }
    } catch { /* 允许输入暂时不完整的 YAML */ }
  }

  async function preview() {
    if (!current) return;
    const id = ++previewId;
    const title = el('preview-head').querySelector('h2')!;
    const intro = el('preview-head').querySelector('p')!;
    const body = el('rendered');
    const mdx = current.path.endsWith('.mdx');
    el('preview-label').textContent = mdx ? 'MDX 组件仅在发布后运行' : '';
    try {
      const { fields, body: text } = splitDocument(current.source);
      title.textContent = el('doc-title').textContent = String(fields.title || filename(current.path));
      intro.textContent = String(fields.description || '');
      if (studio.dataset.mode === 'edit') return;
      const { renderPreview } = await import('./preview');
      if (id !== previewId) return;
      body.innerHTML = renderPreview(text);
      for (const formula of body.querySelectorAll<HTMLElement>('.katex-display')) {
        if (formula.scrollWidth > formula.clientWidth) formula.tabIndex = 0;
      }
    } catch (e) {
      if (id !== previewId) return;
      title.textContent = '暂时无法预览';
      intro.textContent = (e as Error).message;
      body.replaceChildren();
    }
  }

  function setView(mode: string) {
    studio.dataset.mode = mode;
    for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-view]'))
      tab.setAttribute('aria-pressed', String(tab.dataset.view === mode));
    void preview();
  }
  for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-view]')) {
    tab.onclick = () => setView(tab.dataset.view!);
  }
  narrow.addEventListener('change', () => setView(narrow.matches ? 'edit' : 'split'));

  function activate(file: DocumentFile) {
    current = file;
    incoming = undefined;
    notice();
    selected = collection(file.path);
    el('doc-path').textContent = file.path;
    el('doc-path').title = file.path;
    el('doc-title').textContent = filename(file.path);
    source.disabled = false;
    source.value = file.source;
    source.scrollTop = 0;
    document.querySelector('.preview-scroll')!.scrollTop = 0;
    rememberTitle(file);
    showLibrary();
    status();
    void preview();
    const locationURL = new URL(location.href);
    locationURL.searchParams.set('file', file.path);
    history.replaceState(null, '', locationURL);
  }

  async function openFile(path: string) {
    const id = ++openId;
    incoming = undefined;
    if (studio.hasAttribute('data-files')) showFiles(false);
    const local = drafts.files.get(path);
    if (local) {
      activate(local);
      if (!local.sha && !remotePaths.includes(path)) return;
    } else {
      notice('正在从 GitHub 读取 ' + filename(path) + '…');
      source.disabled = true;
      button('metadata').disabled = button('review').disabled = true;
      button('discard').hidden = true;
    }
    try {
      const file = await github.read(path);
      if (id !== openId) return;
      const draft = drafts.files.get(path);
      if (!draft || draft.source === file.source) {
        if (draft) drafts.save(file);
        activate(file);
      } else if (draft.sha !== file.sha) {
        incoming = file;
        notice('远端内容已更新，你的草稿仍保留在本机。', 'error');
      }
    } catch (e) {
      if (id !== openId) return;
      source.disabled = !current;
      status();
      notice((e as Error).message, 'error');
    }
  }

  function saveEdit() {
    if (!current || source.disabled) return;
    const wasDirty = drafts.files.has(current.path);
    current.source = current.original.includes('\r\n') ? source.value.replaceAll('\n', '\r\n') : source.value;
    drafts.save(current);
    if (wasDirty !== drafts.files.has(current.path)) showLibrary();
    status();
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (current) rememberTitle(current);
      if (!el('entries').contains(document.activeElement)) showLibrary();
      void preview();
    }, 220);
  }
  source.oninput = saveEdit;
  source.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      saveEdit();
    }
  });
  window.addEventListener('beforeunload', (event) => {
    if (drafts.files.size && !drafts.persistent) {
      event.preventDefault();
    }
  });

  function openDraft(file: DocumentFile) {
    openId++;
    search.value = '';
    if (studio.hasAttribute('data-files')) showFiles(false);
    drafts.save(file);
    activate(file);
    if (studio.dataset.mode === 'preview') setView('edit');
    source.focus();
  }
  function properties(create: boolean, upload?: { name: string; body: string }) {
    try {
      const nextOrder = 1 + Math.max(0, ...Array.from(entries.values(), (item) => item.order ?? 0));
      editFields(create ? undefined : current, selected, paths(), nextOrder, (file) => {
        openDraft(file);
        if (create && !upload) source.setSelectionRange(source.value.length, source.value.length);
      }, upload);
    } catch (e) {
      notice((e as Error).message, 'error');
    }
  }
  uploadMarkdown({
    group: () => selected,
    paths,
    hasDraft: (path) => drafts.files.has(path),
    read: github.read,
    open: openDraft,
    complete: (group, upload) => { selected = group; properties(true, upload); },
    error: (text) => { showFiles(false); notice(text, 'error'); },
    unlocked: () => github.connected,
  });
  button('new-file').onclick = () => properties(true);
  button('metadata').onclick = () => properties(false);
  button('discard').onclick = async () => {
    if (!current || !confirm('确定放弃这篇文档的本地更改？远端文件不受影响。')) return;
    openId++;
    previewId++;
    const file = current;
    drafts.remove(file.path);
    if (file.sha || incoming) {
      activate(incoming || { ...file, source: file.original });
    } else {
      current = undefined;
      entries.delete(file.path);
      source.value = '';
      source.disabled = true;
      el('doc-title').textContent = 'Markdown 编辑器';
      el('doc-path').textContent = '请打开文档或新建一篇';
      el('preview-head').querySelector('h2')!.textContent = '';
      el('preview-head').querySelector('p')!.textContent = '';
      el('rendered').replaceChildren();
      history.replaceState(null, '', location.pathname);
      status();
      showLibrary();
      if (paths()[0]) await openFile(paths()[0]!);
    }
  };
  button('download').onclick = () => {
    if (!current) return;
    const link = document.createElement('a');
    link.download = current.path.split('/').at(-1)!;
    link.href = URL.createObjectURL(new Blob([current.source], { type: 'text/markdown;charset=utf-8' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  };

  const formats: Record<string, [string, string]> = {
    heading: ['## ', ''], bold: ['**', '**'], italic: ['*', '*'], quote: ['> ', ''],
    link: ['[', '](https://)'], code: ['`', '`'], math: ['$', '$'],
  };
  for (const control of document.querySelectorAll<HTMLButtonElement>('[data-format]')) {
    control.onclick = () => {
      if (source.disabled) return;
      const { selectionStart: start, selectionEnd: end, value } = source;
      const [before, after] = formats[control.dataset.format!]!;
      source.focus();
      source.setRangeText(before + value.slice(start, end) + after, start, end);
      source.setSelectionRange(start + before.length, end + before.length);
      saveEdit();
    };
  }

  function showDiff(file: DocumentFile, remote?: DocumentFile) {
    const original = remote?.source ?? file.original;
    const changes = diffLines(original, file.source, { ignoreNewlineAtEof: false });
    const output = el('diff');
    output.replaceChildren();
    let adds = 0, removes = 0;
    for (const [index, change] of changes.entries()) {
      const line = document.createElement('div');
      const count = change.count;
      if (change.added) adds += count;
      if (change.removed) removes += count;
      line.className = change.added ? 'added' : change.removed ? 'removed' : '';
      const prefix = change.added ? '+ ' : change.removed ? '− ' : '  ';
      const lines = change.value.replace(/\n$/, '').split('\n');
      if (!line.className && count > 6) {
        const above = index ? lines.slice(0, 2) : [];
        const below = index < changes.length - 1 ? lines.slice(-2) : [];
        lines.splice(0, count, ...above, '…', ...below);
      }
      line.textContent = lines.map((s) => prefix + s).join('\n');
      output.append(line);
    }
    el('target').textContent = 'main / ' + file.path;
    review.querySelector('.dialog-error')!.textContent = '';
    el('message-label').hidden = message.disabled = Boolean(remote);
    el('review-title').textContent = remote ? '远端与本机的差异' : '确认推送';
    const submit = review.querySelector<HTMLButtonElement>('button[type=submit]')!;
    if (remote) {
      el('review-info').textContent = '红色为远端，绿色为本机。保留本机内容后可继续合并，确认推送前不会写入 GitHub。';
      submit.textContent = '保留本机内容并继续编辑';
    } else {
      const data = checkDocument(file.path, file.source);
      message.value = (file.sha ? '更新' : '新增') + '「' + data.title + '」';
      const effect = data.draft ? '网页不会展示，GitHub 仍公开可见。' : '将提交到公开仓库并触发网站构建。';
      el('review-info').textContent = `新增 ${adds} 行，移除 ${removes} 行。${effect}`;
      submit.textContent = '确认推送到 main';
    }
    review.showModal();
    output.scrollTop = 0;
  }

  button('compare').onclick = () => {
    if (current && incoming) showDiff(current, incoming);
  };
  function prepareReview() {
    if (!current) return;
    try {
      checkDocument(current.path, current.source);
      if (incoming) return showDiff(current, incoming);
      showDiff(current);
    } catch (e) {
      notice((e as Error).message, 'error');
    }
  }
  button('review').onclick = prepareReview;

  const form = el<HTMLFormElement>('commit-form');
  let pushing = false;
  review.oncancel = (event) => { if (pushing) event.preventDefault(); };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (!current || pushing) return;
    if (incoming) {
      const file = { ...incoming, source: current.source };
      drafts.save(file);
      activate(file);
      review.close();
      notice('已用最新远端版本作为比较基准，请核对并合并需要保留的修改。');
      return;
    }
    const error = form.querySelector('.dialog-error')!;
    if (!message.value.trim()) {
      error.textContent = '请填写提交说明。';
      return;
    }
    const file = current;
    openId++;
    pushing = true;
    for (const control of form.querySelectorAll('button, input')) (control as HTMLButtonElement).disabled = true;
    error.textContent = '正在核对远端并推送…';
    try {
      checkDocument(file.path, file.source);
      // 新文章须一并检查同名 .mdx。更新则让 GitHub 对原始 blob SHA 做原子比较。
      if (!file.sha) newPath(collection(file.path), filename(file.path), await github.list());
      const { sha, commit } = await github.push(file, message.value.trim());
      const saved = { ...file, sha, original: file.source };
      drafts.save(saved);
      if (!remotePaths.includes(file.path)) remotePaths.unshift(file.path);
      activate(saved);
      review.close();
      notice('已推送到 main。网站将在 GitHub Actions 构建成功后更新。', 'ok', commit);
    } catch (e) {
      if (e instanceof VersionConflict) {
        try { incoming = await github.read(file.path); } catch { /* 已删除的远端文件不能覆盖 */ }
        review.close();
        notice(e.message + (incoming ? '' : '请刷新目录确认文件是否仍然存在。'), 'error');
      } else {
        error.textContent = (e as Error).message;
      }
    } finally {
      pushing = false;
      for (const control of form.querySelectorAll('button, input')) (control as HTMLButtonElement).disabled = false;
    }
  };

  for (const file of drafts.files.values()) rememberTitle(file);
  setView(narrow.matches ? 'edit' : 'split');
  showLibrary();
  const requested = new URL(location.href).searchParams.get('file');
  const initial = requested && paths().includes(requested) ? requested : paths()[0];
  if (initial) void openFile(initial);
  void refresh().then(() => {
    if (requested && requested !== initial && remotePaths.includes(requested) && openId <= 1)
      void openFile(requested);
  });
  return drafts.flush;
}
