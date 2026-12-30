import { isMap, parseDocument, stringify } from 'yaml';
import { contentSchema, type Collection } from '../../utils/content-schema.ts';

export interface DocumentFile {
  path: string;
  source: string;
  original: string;
  sha?: string;
}

export const prefix = (group: Collection) => 'src/content/' + group + '/';
export const filename = (path: string) => path.split('/').slice(3).join('/');

export function collection(path: string): Collection {
  const group = path.split('/')[2];
  if ((group !== 'blog' && group !== 'guide') || !path.startsWith(prefix(group)) ||
    !/^(?:[\p{L}\d][\p{L}\d_-]*\/)*[\p{L}\d][\p{L}\d_-]*\.mdx?$/u.test(filename(path))) {
    throw new Error('只能编辑博客或教程目录下的 Markdown 文件。');
  }
  return group;
}

export function newPath(group: Collection, name: string, paths: Iterable<string>) {
  const slug = name.trim().replace(/\.md$/i, '');
  if (!/^[a-z0-9\p{Script=Han}]+(?:-[a-z0-9\p{Script=Han}]+)*$/u.test(slug))
    throw new Error('文件名可用小写英文、汉字和数字，词间用短横线连接。');
  if (/^(?:index|page|archive|con|prn|aux|nul|com\d|lpt\d)$/.test(slug))
    throw new Error('这个名称是保留路径，请换一个文件名。');
  const path = prefix(group) + slug + '.md';
  for (const existing of paths) {
    if (existing.toLowerCase().replace(/(?:\/index)?\.mdx?$/, '.md') === path)
      throw new Error('这个地址已有同名文件，请打开已有文档或更换文件名。');
  }
  return path;
}

export function splitDocument(source: string) {
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(source);
  if (!match || match.index !== 0) throw new Error('请在文件顶部用两行 --- 包住文档信息。');
  const doc = parseDocument(match[1]!);
  if (doc.errors[0]) throw new Error('YAML 格式错误，' + doc.errors[0].message);
  if (!isMap(doc.contents)) throw new Error('文档信息需要按 “字段名: 内容” 填写。');
  const fields: Record<string, unknown> = doc.toJS({ maxAliasCount: 20 });
  return { doc, fields, body: source.slice(match[0].length) };
}

const fieldLabels: Record<string, string> = {
  title: '标题', description: '摘要', date: '发布日期', updated: '更新日期', tags: '标签列表',
  category: '分类', part: '章节分组', duration: '阅读时长', order: '章节序号', draft: '草稿状态',
  cover: '封面路径', coverAlt: '封面说明',
};

export function checkDocument(path: string, source: string, requireBody = true) {
  const group = collection(path);
  const { fields, body } = splitDocument(source);
  if ('slug' in fields) throw new Error('请用文件名设置文章地址，不在文档信息中设置 slug。');
  for (const key of ['date', 'updated']) {
    const value = fields[key];
    if (value === undefined) continue;
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)
      throw new Error(fieldLabels[key] + '请填写有效日期，格式为 YYYY-MM-DD。');
  }
  const result = contentSchema[group].safeParse(fields);
  if (!result.success) {
    const key = String(result.error.issues[0]?.path[0] || '');
    throw new Error('请检查文档信息中的' + (fieldLabels[key] || key) + '。');
  }
  if (requireBody && !body.trim()) throw new Error('请填写正文后再推送。');
  return result.data;
}

// 只在确认修改字段时重写 YAML。源码直接编辑时原样提交，MDX 组件和正文不做转换。
export function withFields(source: string, values: Record<string, unknown>) {
  if (!source) return '---\n' + stringify(values, { lineWidth: 0 }) + '---\n\n';
  const { doc, fields, body } = splitDocument(source);
  for (const [key, value] of Object.entries(values)) {
    if (JSON.stringify(fields[key]) === JSON.stringify(value)) continue;
    if (value === undefined) doc.delete(key);
    else doc.set(key, value);
  }
  return '---\n' + doc.toString({ lineWidth: 0 }) + '---\n' + body;
}

export function encodeSource(source: string) {
  const bytes = new TextEncoder().encode(source);
  let data = '';
  for (let i = 0; i < bytes.length; i += 8192)
    data += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(data);
}

export function decodeSource(data: string) {
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
    Uint8Array.from(atob(data), (char) => char.charCodeAt(0)),
  );
}
