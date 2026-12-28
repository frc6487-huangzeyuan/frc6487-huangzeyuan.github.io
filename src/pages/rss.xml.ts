import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts, postLink } from '@/utils/blog';
import { profile } from '@/data/profile';
import { absolute } from '@/utils/paths';

export async function GET({ site }: APIContext) {
  const posts = await getPosts();
  return rss({
    title: profile.name + ' · 技术博客',
    description: profile.description,
    site: absolute('/', site),
    customData: '<language>zh-CN</language>',
    items: posts.map((post) => ({
      title: (post.data.example ? '【示例】' : '') + post.data.title,
      description: post.data.description,
      categories: [post.data.category, ...post.data.tags],
      pubDate: post.data.date,
      link: new URL(postLink(post), site).href,
    })),
  });
}
