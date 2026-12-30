import { apps } from './apps';

interface Tool {
  name: string;
  description: string;
  path: string;
  standalone?: boolean;
}

// 在应用注册表删除或调整条目时，同步更新工具入口。
function appTools(...paths: string[]): Tool[] {
  return apps
    .filter((entry) => paths.includes(entry.path))
    .map((entry) => ({ ...entry, standalone: true }));
}

export const toolGroups: { name: string; label: string; tools: Tool[] }[] = [
  {
    name: '机器人工具',
    label: 'Robotics Tools',
    tools: [
      { name: '三维机械臂', description: '调整关节角，查看末端空间位置。', path: '/tools/arm/' },
      ...appTools('apps/trajectory/'),
    ],
  },
  {
    name: '数据可视化',
    label: 'Data Visualization',
    tools: [
      {
        name: '运动曲线分析',
        description: '对比不同插值方式的位移、速度和加速度。',
        path: '/tools/motion/',
      },
    ],
  },
  {
    name: 'AI 实验',
    label: 'AI Experiments',
    tools: appTools('apps/policy-sim/', 'apps/pathfinding/'),
  },
  {
    name: '工程工具',
    label: 'Engineering Tools',
    tools: [
      { name: '旋转表示转换', description: '把欧拉角转换为四元数与旋转矩阵。', path: '/tools/rotation/' },
    ],
  },
];
