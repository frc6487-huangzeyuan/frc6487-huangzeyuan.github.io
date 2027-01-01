import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from './paths';

export type Post = CollectionEntry<'blog'>;

export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id));
}

export const postLink = (post: Post) => url(`blog/${post.id}/`);

export const isLesson = (post: Post) => /^naict-start-\d+$/.test(post.id);
