import { z } from 'astro/zod';

// 编辑器和构建共用同一份字段约束，推送前即可发现不符合内容集合要求的文档。
const common = {
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  updated: z.coerce.date().optional(),
  tags: z.array(z.string()).default([]),
  draft: z.boolean().default(false),
};

export const contentSchema = {
  blog: z.object({
    ...common,
    date: z.coerce.date(),
    category: z.string().trim().min(1),
    cover: z.string().optional(),
    coverAlt: z.string().optional(),
  }),
  guide: z.object({
    ...common,
    order: z.number().int().min(1),
    part: z.string().trim().min(1),
    duration: z.string().optional(),
  }),
};

export type Collection = keyof typeof contentSchema;
