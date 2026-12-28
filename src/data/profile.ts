import { github } from './site';

export const profile = {
  name: 'Zeyuan Huang',
  brand: 'Zeyuan',
  greeting: 'Hello, World!',
  focus: ['具身智能', '机器人'],
  tagline: '探索智能体如何感知、决策与行动。',
  description: '关注具身智能、机器人与自主系统，分享技术笔记、项目和可交互的实验。',
  intro:
    '我对智能体如何感知环境、规划路径并完成动作感兴趣。这个网站用来整理我的技术笔记、项目和可以在浏览器里运行的小实验。',
  github: `https://github.com/${github.username}`,
  email: '', // 填写愿意公开的邮箱后才会显示邮件入口
  education: [] as { period: string; title: string; detail: string }[],
  competitions: [] as { period: string; title: string; detail: string }[],
  interests: [
    { zh: '具身智能', en: 'Embodied AI', detail: '让智能体从观察中学习，在与环境的交互中改进动作。' },
    { zh: '机器人', en: 'Robotics', detail: '理解机械臂的几何结构、运动学和控制方式。' },
    { zh: '自主系统', en: 'Autonomous Systems', detail: '研究如何在约束和不确定性下做出决策、规划路径。' },
    {
      zh: '人工智能',
      en: 'Artificial Intelligence',
      detail: '探索感知、学习和推理如何结合，解决实际问题。',
    },
    {
      zh: '计算机科学',
      en: 'Computer Science',
      detail: '从数据结构、算法到可视化，关注支撑实验的软件系统。',
    },
  ],
  // 展示的是项目中用到的技术，不作个人水平或履历声明
  stack: [
    { label: '开发语言', items: ['TypeScript', 'JavaScript', 'HTML', 'CSS'] },
    { label: '交互与可视化', items: ['Three.js', 'WebGL', 'Canvas', 'ECharts'] },
    { label: '站点与工程', items: ['Astro', 'Tailwind CSS', 'Git', 'GitHub Actions'] },
  ],
};
