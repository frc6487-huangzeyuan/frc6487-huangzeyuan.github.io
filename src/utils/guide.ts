import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from './paths';

export type GuideEntry = CollectionEntry<'guide'>;

export async function getGuide(): Promise<GuideEntry[]> {
  const entries = await getCollection('guide', ({ data }) => !data.draft);
  return entries.sort((a, b) => a.data.order - b.data.order);
}

export const guideLink = (entry: GuideEntry) => url(`naict/guide/${entry.id}/`);
