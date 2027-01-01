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

export const apps: AppEntry[] = [];
