/** 本地构建的默认值。Actions 会根据 GITHUB_REPOSITORY 自动识别部署目标。 */
export const github = {
  username: 'frc6487-huangzeyuan',
  ownerId: 297761718, // 站内编辑台同时校验固定用户 ID 和仓库管理权限
  repository: '', // 为空表示 <username>.github.io，普通项目可填仓库名称
};

export const navigation = [
  { label: '首页', path: '/' },
  { label: '博客', path: '/blog/' },
  { label: '项目', path: '/projects/' },
  { label: '应用', path: '/apps/' },
  { label: '工具', path: '/tools/' },
  { label: 'NAiCT', path: '/naict/' },
  { label: '关于', path: '/about/' },
];
