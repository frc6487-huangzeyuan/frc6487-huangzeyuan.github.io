import type { Collection } from '@/utils/content-schema';
import { newPath, splitDocument, type DocumentFile } from './document';

interface ImportOptions {
  group: () => Collection;
  paths: () => string[];
  hasDraft: (path: string) => boolean;
  read: (path: string) => Promise<DocumentFile>;
  open: (file: DocumentFile) => void;
  complete: (group: Collection, upload: { name: string; body: string }) => void;
  error: (text: string) => void;
  unlocked: () => boolean;
}

export function uploadMarkdown(options: ImportOptions) {
  const dialog = document.querySelector<HTMLDialogElement>('#import-file')!;
  const picker = document.querySelector<HTMLInputElement>('#choose-file')!;
  const form = dialog.querySelector('form')!;
  const group = document.querySelector<HTMLSelectElement>('#upload-group')!;
  const name = document.querySelector<HTMLInputElement>('#upload-name')!;
  const info = document.getElementById('upload-info')!;
  const output = dialog.querySelector('.dialog-error')!;
  const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const guide = document.getElementById('drop-guide')!;
  let source = '';
  let hasHeader = false;

  function target() {
    const selected = group.value as Collection;
    const path = newPath(selected, name.value, []);
    if (options.hasDraft(path)) throw new Error('已有同名本机草稿。请换个文件名，或先处理这份草稿。');
    const paths = options.paths();
    newPath(selected, name.value, paths.filter((entry) => entry !== path));
    return { selected, path, exists: paths.includes(path) };
  }

  function describe() {
    info.textContent = '';
    output.textContent = '';
    submit.disabled = false;
    try {
      const { exists } = target();
      info.textContent = exists
        ? '同名文件已存在。将以远端版本为基础，载入本机内容供比较。' +
            (hasHeader ? '' : '文件没有文档信息，将沿用原有信息。')
        : hasHeader ? '保留文件中的文档信息和正文，导入为本机草稿。' : '这个文件没有文档信息。下一步补充标题、摘要等字段。';
      submit.textContent = exists ? '载入同名文件的修改' : hasHeader ? '导入并编辑' : '下一步';
    } catch (e) {
      output.textContent = (e as Error).message;
      submit.disabled = true;
    }
  }
  name.oninput = group.onchange = describe;

  async function load(file: File) {
    if (!options.unlocked()) return;
    if (!/\.md$/i.test(file.name)) return options.error('请选择扩展名为 .md 的 Markdown 文件。');
    if (file.size > 1024 * 1024) return options.error('请选择不超过 1 MB 的 Markdown 文件。');
    try {
      source = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    } catch {
      return options.error('无法读取文件，请将它保存为 UTF-8 编码的 Markdown。');
    }
    if (!source.trim() || source.includes('\0')) return options.error('文件为空或包含二进制数据。');
    if (!options.unlocked()) return;
    hasHeader = /^---[ \t]*\r?\n/.test(source);
    group.value = options.group();
    name.value = file.name.replace(/\.md$/i, '').toLowerCase().replace(/[ _]+/g, '-') + '.md';
    dialog.querySelector('pre')!.textContent = source.slice(0, 2500) + (source.length > 2500 ? '\n…' : '');
    describe();
    dialog.showModal();
  }

  form.onsubmit = async (event) => {
    event.preventDefault();
    if (!options.unlocked()) return;
    try {
      const { selected, path, exists } = target();
      if (!exists && !hasHeader) {
        dialog.close();
        options.complete(selected, { name: name.value, body: source });
        return;
      }
      submit.disabled = name.disabled = group.disabled = true;
      const file = exists ? await options.read(path) : { path, original: '', source: '' };
      if (!dialog.open || !options.unlocked()) return;
      if (options.hasDraft(path)) throw new Error('已存在新的本机草稿，导入已暂停。');
      if (!hasHeader) {
        const { body } = splitDocument(file.source);
        file.source = file.source.slice(0, file.source.length - body.length) + '\n' + source;
      } else file.source = source;
      dialog.close();
      options.open(file);
    } catch (e) {
      output.textContent = (e as Error).message;
    } finally {
      submit.disabled = name.disabled = group.disabled = false;
    }
  };

  document.getElementById('upload')!.onclick = () => picker.click();
  picker.onchange = () => {
    const file = picker.files?.[0];
    if (file) void load(file);
    picker.value = '';
  };
  document.addEventListener('dragover', (event) => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    guide.hidden = !options.unlocked() || Boolean(document.querySelector('dialog[open]'));
  });
  document.addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) guide.hidden = true;
  });
  document.addEventListener('drop', (event) => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    guide.hidden = true;
    if (!options.unlocked() || document.querySelector('dialog[open]')) return;
    const files = event.dataTransfer.files;
    if (files.length !== 1) return options.error('每次请拖入一篇 .md 文档，分别核对后推送。');
    void load(files[0]!);
  });
}
