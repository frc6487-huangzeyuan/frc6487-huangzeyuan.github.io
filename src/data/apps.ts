export interface AppEntry {
  name: string;
  description: string;
  category: string;
  /** 预览图、应用地址均相对于 public/，不要写仓库前缀 */
  preview: string;
  path: `apps/${string}`;
  updated: string;
  tech?: string[];
}

export const apps: AppEntry[] = [
  {
    name: '轨迹编辑器',
    description: '拖动控制点，比较折线与平滑曲线，回放轨迹并导出坐标。',
    category: '机器人',
    preview: 'images/trajectory.webp',
    path: 'apps/trajectory/',
    updated: '2026-12-27',
    tech: ['Canvas', 'JavaScript'],
  },
  {
    name: '网格寻路实验',
    description: '画出障碍，设置起点和终点，观察 A* 和 Dijkstra 如何搜索同一张地图。',
    category: '人工智能',
    preview: 'images/pathfinding.webp',
    path: 'apps/pathfinding/',
    updated: '2026-12-27',
    tech: ['Canvas', 'A*', 'Dijkstra'],
  },
];
