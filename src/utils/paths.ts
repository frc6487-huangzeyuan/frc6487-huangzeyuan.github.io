/** 所有传入路径相对站点根目录。不要在内容文件中拼接仓库名。 */
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

export function url(path = '') {
  if (/^(?:https?:|mailto:|#)/i.test(path)) return path;
  return base + path.replace(/^\/+/, '');
}

export function absolute(path: string, site: URL | undefined) {
  return new URL(url(path), site).href;
}

export function dateText(value: string | Date, style: 'short' | 'long' = 'short') {
  const date = new Date(value);
  return style === 'short'
    ? date.toISOString().slice(0, 10).replaceAll('-', '.')
    : new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long', timeZone: 'UTC' }).format(date);
}
