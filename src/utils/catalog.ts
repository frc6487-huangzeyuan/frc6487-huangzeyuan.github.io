import { getPosts } from './blog';
import { getGuide } from './guide';
import type { Collection } from './content-schema';

export const catalog = {
  blog: { size: 8, root: 'blog/', name: '全部文章' },
  guide: { size: 6, root: 'naict/guide/', name: 'NAiCT 赛道四备赛指南' },
};

export const pageOf = (index: number, group: Collection) => Math.floor(index / catalog[group].size) + 1;
export const pageHref = (group: Collection, page: number) =>
  catalog[group].root + (page > 1 ? `page/${page}/` : '');

// 第一页固定由 index.astro 输出，不生成重复的 /page/1/。
export async function catalogPaths(group: Collection) {
  const items = group === 'blog' ? await getPosts() : await getGuide();
  const count = Math.ceil(items.length / catalog[group].size);
  return Array.from({ length: Math.max(0, count - 1) }, (_, i) => ({
    params: { page: String(i + 2) },
    props: { current: i + 2 },
  }));
}
