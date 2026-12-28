import type { APIRoute } from 'astro';
import { profile } from '@/data/profile';
import { navigation } from '@/data/site';
import { policies } from '@/data/naict';
import { apps } from '@/data/apps';
import { projects } from '@/data/projects';
import { toolGroups } from '@/data/tools';
import { getPosts, postLink } from '@/utils/blog';
import { url } from '@/utils/paths';

export const GET: APIRoute = async () => {
  const posts = await getPosts();
  return Response.json([
    {
      title: '基础概念与公式速查',
      type: '专栏',
      url: url('naict/cheatsheet/'),
      description: 'NAiCT Cheat Sheet · 数据与训练、动作生成与推理、16 个算例',
    },
    ...posts.map((post) => ({
      title: post.data.title,
      type: '文章',
      url: postLink(post),
      description: post.data.description,
      content: [post.data.category, ...post.data.tags, post.body].join(' '),
    })),
    ...projects.map((p) => ({
      title: p.name + ' · ' + p.title,
      type: '项目',
      url: url('projects/' + p.slug + '/'),
      description: p.summary,
      content: [p.category, ...p.tech, ...p.description].join(' '),
    })),
    ...apps.map((a) => ({
      title: a.name,
      type: '应用',
      url: url(a.path),
      description: a.description,
      content: [a.category, ...(a.tech ?? [])].join(' '),
    })),
    ...toolGroups.flatMap((g) =>
      g.tools
        .filter((t) => !t.standalone)
        .map((t) => ({
          title: t.name,
          type: '工具',
          url: url(t.path),
          description: t.description,
          content: g.name,
        })),
    ),
    ...policies.map((policy) => ({
      title: policy.name + ' · NAiCT',
      type: '专栏',
      url: url('naict/#' + policy.id),
      description: policy.scene,
      content: [
        policy.id,
        policy.id.replaceAll('_', ''),
        policy.mode,
        policy.training,
        policy.inference,
      ].join(' '),
    })),
    {
      title: '推理策略与延迟实验',
      type: '专栏',
      url: url('naict/#inference'),
      description: '同步队列、ACT 时间集成、RTC 与动作插值',
    },
    ...navigation.map((n) => ({
      title: n.path === '/' ? profile.name : n.label,
      type: '页面',
      url: url(n.path),
      description: n.path === '/about/' ? profile.intro : profile.description,
    })),
    { title: '文章归档', type: '页面', url: url('blog/archive/'), description: '按年份浏览文章' },
  ]);
};
