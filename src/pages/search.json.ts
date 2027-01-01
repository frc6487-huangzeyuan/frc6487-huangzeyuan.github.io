import type { APIRoute } from 'astro';
import { profile } from '@/data/profile';
import { navigation } from '@/data/site';
import { policies } from '@/data/naict';
import { apps } from '@/data/apps';
import { projects } from '@/data/projects';
import { toolGroups } from '@/data/tools';
import { getPosts, postLink } from '@/utils/blog';
import { getGuide, guideLink } from '@/utils/guide';
import { url } from '@/utils/paths';

export const GET: APIRoute = async () => {
  const posts = await getPosts();
  const guide = await getGuide();
  return Response.json([
    {
      title: 'NAiCT 学习主页 · 零基础学习路线',
      type: '教程',
      url: url('naict/start/'),
      description: '从四帧夹爪记录、Python 入门到采集计划、模型评估和上机练习。',
    },
    {
      title: 'NAiCT 赛道四备赛指南',
      type: '教程',
      url: url('naict/guide/'),
      description: '青少年具身智能大赛高中组，AlohaMini 单臂夹取示教、训练和真机评估。',
    },
    ...guide.map((entry) => ({
      title: entry.data.title,
      type: '教程',
      url: guideLink(entry),
      description: entry.data.description,
      content: [entry.data.part, ...entry.data.tags, entry.body].join(' '),
    })),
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
      content: [p.category, ...(p.alsoIn ?? []), ...p.tech, ...p.description].join(' '),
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
