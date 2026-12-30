import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { contentSchema } from './utils/content-schema';

const blog = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/blog' }),
  schema: contentSchema.blog,
});

const guide = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/guide' }),
  schema: contentSchema.guide,
});

export const collections = { blog, guide };
