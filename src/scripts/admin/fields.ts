import type { Collection } from '@/utils/content-schema';
import { checkDocument, collection, filename, newPath, splitDocument, withFields, type DocumentFile } from './document';

const dialog = document.querySelector<HTMLDialogElement>('#properties')!;
const form = dialog.querySelector('form')!;
const error = dialog.querySelector<HTMLElement>('.dialog-error')!;
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
const group = () => field('group').value as Collection;

function showFields() {
  for (const label of form.querySelectorAll<HTMLElement>('[data-for]')) {
    label.hidden = label.dataset.for !== group();
    label.querySelector('input')!.disabled = label.hidden;
  }
}
field('group').addEventListener('change', showFields);

export function editFields(
  file: DocumentFile | undefined,
  selected: Collection,
  paths: string[],
  nextOrder: number,
  apply: (file: DocumentFile) => void,
  upload?: { name: string; body: string },
) {
  form.reset();
  const today = new Date().toLocaleDateString('sv-SE');
  const fields: Record<string, unknown> = file ? splitDocument(file.source).fields : {
    date: today, order: nextOrder, category: '技术笔记',
    title: upload?.body.match(/^#\s+(.+)$/m)?.[1]?.trim() || upload?.name.replace(/\.md$/i, ''),
  };
  field('name').value = file ? filename(file.path) : upload?.name ?? '';
  field('group').value = file ? collection(file.path) : selected;
  field('group').disabled = field('name').disabled = Boolean(file);
  for (const key of ['title', 'description', 'date', 'updated', 'order', 'category', 'part', 'cover', 'coverAlt', 'duration']) {
    field(key).value = String(fields[key] ?? '');
  }
  field('tags').value = Array.isArray(fields.tags) ? fields.tags.join(', ') : '';
  field('draft').checked = fields.draft === true;
  dialog.querySelector('h2')!.textContent = file ? '文档信息' : upload ? '补充文档信息' : '新建 Markdown 文档';
  form.querySelector('button[type="submit"]')!.textContent = file ? '应用修改' : upload ? '导入正文' : '开始撰写';
  error.textContent = '';
  showFields();
  dialog.showModal();
  field(file ? 'title' : upload ? 'description' : 'name').focus();
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      const path = file?.path ?? newPath(group(), field('name').value, paths);
      const values: Record<string, unknown> = {};
      for (const [key, raw] of new FormData(form)) {
        if (key === 'group' || key === 'name' || key === 'draft') continue;
        const value = String(raw).trim();
        if (key === 'order') values.order = Number(value);
        else if (key === 'tags') {
          const tags = value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
          if (tags.length || 'tags' in fields) values.tags = tags;
        } else values[key] = value || undefined;
      }
      if (field('draft').checked || 'draft' in fields) values.draft = field('draft').checked;
      const source = withFields(file?.source || '', values) + (upload?.body ?? '');
      checkDocument(path, source, false);
      apply({ ...file, path, source, original: file?.original ?? '' });
      dialog.close();
    } catch (e) {
      error.textContent = (e as Error).message;
    }
  };
}
