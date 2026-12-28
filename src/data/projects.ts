import { profile } from './profile';

export interface Project {
  slug: string;
  name: string;
  title: string;
  category: string;
  summary: string;
  description: string[];
  tech: string[];
  status: string;
  cover: string;
  images?: { src: string; alt: string }[];
  github?: string;
  demo?: string;
  featured?: boolean;
}

export const projects: Project[] = [
  {
    slug: 'arm-lab',
    name: 'ArmLab',
    title: '机械臂运动学',
    category: '机器人',
    status: '可体验',
    featured: true,
    summary: '调整三个关节角，实时查看机械臂的末端坐标。',
    tech: ['Three.js', 'TypeScript', 'WebGL'],
    cover: 'images/arm-lab.webp',
    demo: '/tools/arm/',
    description: [
      '机械臂末端的位置取决于整条运动链。这个实验把底座、上臂和前臂连接成一个可以操作的三维模型。拖动滑块时，每个关节都在自己的局部坐标系里旋转，子关节跟随父关节运动。',
      '可以从侧面观察两个连杆如何展开，再切换到俯视角度旋转底座，比较末端在水平面上的投影。工具给出简化模型的坐标读数，供理解几何关系使用。',
    ],
    images: [{ src: 'images/arm-side.webp', alt: '机械臂的侧视姿态与关节结构' }],
  },
  {
    slug: 'trajectory',
    name: 'Trajectory',
    title: '轨迹规划可视化',
    category: '自主系统',
    status: '可体验',
    featured: true,
    summary: '拖动控制点绘制曲线，匀速回放并导出轨迹。',
    tech: ['Canvas', 'JavaScript', 'Catmull–Rom'],
    cover: 'images/trajectory.webp',
    demo: '/apps/trajectory/',
    description: [
      '从一组离散点出发，最直接的办法是用折线连接它们，但方向会在顶点突然改变。编辑器可以在同一组点上切换折线和 Catmull–Rom 样条，直观看到转弯处的差异。',
      '播放时先用离散采样估算弧长，再按走过的距离确定位置。导出的 JSON 保存控制点、采样坐标和插值方式，方便把实验结果用于其他程序。',
    ],
  },
  {
    slug: 'pathfinding',
    name: 'Pathfinder',
    title: '网格路径搜索',
    category: '人工智能',
    status: '可体验',
    featured: true,
    summary: '在同一张地图上对比 A* 和 Dijkstra 的搜索过程。',
    tech: ['JavaScript', 'Canvas', 'A*'],
    cover: 'images/pathfinding.webp',
    demo: '/apps/pathfinding/',
    description: [
      '把环境看作允许上下左右移动的等权网格，每个可通行的格子是一个节点。你可以修改墙体、起点和终点，逐步查看算法访问节点的顺序。',
      '在同一张地图上，Dijkstra 按已知代价扩展，A* 还会参考到终点的曼哈顿距离。切换算法后比较访问数量和最短路径长度，理解启发函数的作用。',
    ],
  },
  {
    slug: 'codex-quota-taskbar',
    name: 'CodexQuota',
    title: '额度托盘',
    category: '软件开发',
    status: '已开源',
    summary: '用 Windows 托盘中的两圈进度条显示不同时间窗口的 Codex 剩余额度。',
    tech: ['Windows', '.NET Framework'],
    cover: 'images/quota.svg',
    github: `${profile.github}/CodexQuotaTaskbar`,
    description: [
      '外圈显示五小时窗口，内圈显示每周窗口。两组读数被压缩到一个托盘图标里，悬停时再展示精确百分比与本地重置时间。',
      '在图标上单击即可刷新，也可以在菜单里切换自动刷新间隔。使用方式和编译步骤见公开仓库的说明。',
    ],
  },
];
