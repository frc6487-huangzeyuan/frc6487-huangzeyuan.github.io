import { github } from './site';

export const profile = {
  name: 'Zeyuan Huang',
  brand: 'Zeyuan',
  greeting: 'Hello, World!',
  focus: ['具身智能', '机器人'],
  tagline: '这里记下机械臂夹取、飞控仿真和调试过程。',
  description: '关注具身智能、机器人与自主系统，分享技术笔记、项目和可交互的实验。',
  intro:
    '我喜欢把机器人调试时碰到的问题写下来。夹爪为什么晚了一拍？底盘换一条路线会快多少？有些问题看日志就能找到线索，有些要写个小实验试试。',
  github: `https://github.com/${github.username}`,
  email: '', // 填写愿意公开的邮箱后才会显示邮件入口
  education: [] as { period: string; title: string; detail: string }[],
  competitions: [] as { period: string; title: string; detail: string }[],
  interests: [
    { zh: '具身智能', en: 'Embodied AI', detail: '用 AlohaMini 录一段夹取示范，再从腕部录像里找抓空的原因。', link: '赛道四备赛指南', path: 'naict/guide/' },
    { zh: '机器人', en: 'Robotics', detail: '调试 FRC 机器人时，对照传感器读数、供电和机构动作。', link: 'FRC Robot Dashboard', path: 'projects/robot-dashboard/' },
    { zh: '自主系统', en: 'Autonomous Systems', detail: '比较不同插值方式下的位移、速度和加速度。', link: '运动曲线分析', path: 'tools/motion/' },
    {
      zh: '人工智能',
      en: 'Artificial Intelligence',
      detail: '调大推理延迟，观察机械臂还剩多少条动作可以执行。',
      link: '推理延迟实验', path: 'naict/#rtc',
    },
    {
      zh: '计算机科学',
      en: 'Computer Science',
      detail: '用 Python 在带有障碍的网格上求最短路径。',
      link: '网格最短路径练习', path: 'naict/#exercise-min_steps',
    },
  ],
  // 展示的是项目中用到的技术，不作个人水平或履历声明
  stack: [
    { label: '开发语言', items: ['TypeScript', 'JavaScript', 'HTML', 'CSS'] },
    { label: '交互与可视化', items: ['Three.js', 'WebGL', 'Canvas', 'ECharts'] },
    { label: '站点与工程', items: ['Astro', 'Tailwind CSS', 'Git', 'GitHub Actions'] },
  ],
};
