interface Tool {
  name: string;
  description: string;
  path: string;
}

export const toolGroups: { name: string; label: string; tools: Tool[] }[] = [
  {
    name: '机器人工具',
    label: 'Robotics Tools',
    tools: [
      { name: '三维机械臂', description: '调整关节角，查看末端空间位置。', path: '/tools/arm/' },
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
    name: '工程工具',
    label: 'Engineering Tools',
    tools: [
      { name: '旋转表示转换', description: '把欧拉角转换为四元数与旋转矩阵。', path: '/tools/rotation/' },
    ],
  },
];
