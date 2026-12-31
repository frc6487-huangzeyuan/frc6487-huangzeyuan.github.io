import { profile } from './profile';

export interface Project {
  slug: string;
  name: string;
  title: string;
  category: string;
  alsoIn?: string[];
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
    title: '轨迹编辑器',
    category: '自主系统',
    alsoIn: ['机器人'],
    status: '可体验',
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
    title: '网格寻路实验',
    category: '人工智能',
    status: '可体验',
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
    slug: 'tvc-studio',
    name: 'TVC Studio',
    title: '双轴推力矢量台架与飞控仿真',
    category: '机器人',
    status: '已开源',
    featured: true,
    summary: '从 ESP32-S3 飞控、MuJoCo 固件在环仿真到 Windows 桌面工作台，研究双轴云台的姿态控制。',
    tech: ['TypeScript', 'Python', 'MuJoCo', 'ESP32-S3', 'Tauri'],
    cover: 'images/tvc-studio.webp',
    github: `${profile.github}/TVC-Studio`,
    description: [
      'TVC（Thrust Vector Control）台架用两轴舵机偏转推力方向，让箭体在扰动下回到目标倾角。项目包含 ESP32-S3 飞控固件、Web 控制台、本地 FastAPI 引擎、MuJoCo 物理模型和 Tauri 2 桌面壳，打包为 Windows x64 便携版发布在 GitHub Releases。',
      '飞控 IDE 支持在界面内编辑、编译固件，并生成供 MuJoCo 调用的完整固件 SIL。真实飞控页通过串口或 Wi-Fi 连接台架，可做 IMU 安装方向标定、PID 调参、姿态目标下发与遥测采集；仿真实验台用同一套物理模型比较不同控制参数。',
      '在 README 记录的仿真工况中，按实测称重调整配平与工作台增益后，20 秒工况的峰值倾角从 67.22° 降到 21.56°，RMS 从 29.47° 降到 4.42°。这些是仿真结果，尚未通过实物验证。',
    ],
    images: [{ src: 'images/tvc-research.webp', alt: '神经网络补偿与原始 PID 的倾角对比曲线' }],
  },
  {
    slug: 'robot-dashboard',
    name: 'FRC Robot Dashboard',
    title: '机器人调试仪表盘',
    category: '软件开发',
    alsoIn: ['机器人'],
    featured: true,
    status: '项目展示',
    summary: '通过 NetworkTables 4 实时查看 FRC 机器人的传感器、供电、机构状态与趋势，并扫描 Java 源码建立 Topic 绑定。',
    tech: ['Electron', 'JavaScript', 'NetworkTables', 'Java'],
    cover: 'images/robot-dashboard.webp',
    description: [
      '面向 FRC 机器人的 Windows 本地调试工具。连接 roboRIO 后可以查看传感器、供电和机构状态，记录并回放 .frclog 日志，还提供比赛自检、PathPlanner 路线可视化、PhotonVision 视频与抛物线仿真。',
      '3.0.0 把总线分析改成从左向右展开的思维导图：节点默认收起，点击展开下一级，数据项显示 Topic 名称与当前值，并附上 Java 源码位置和绑定依据。所有机器人数据功能只读，不会向机器人发送控制指令。',
      '源码扫描面向不同队伍的代码库，不绑定 6487。PID 与抛物线参数只用于本地仿真。',
    ],
  },
  {
    slug: 'naict-prep',
    name: 'NAiCT',
    title: '赛道四备赛指南',
    category: '人工智能',
    status: '持续更新',
    featured: true,
    summary: 'AlohaMini 单臂夹取笔记。对照前视和腕部录像，分清抓空、夹偏和提起后滑落。',
    tech: ['Astro', 'TypeScript', 'Skulpt', 'KaTeX'],
    cover: 'images/naict-prep.webp',
    demo: '/naict/',
    description: [
      '这份笔记只面向 NAiCT 赛道四（青少年具身智能大赛）高中组，记录单臂夹取示教、数据检查、训练和评估。',
      '推理部分用交互实验演示时间集成、同步队列与 RTC 的延迟补偿，并附可打印的公式速查页。Python 练习在浏览器内由 Skulpt 运行，不需要安装环境。',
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
