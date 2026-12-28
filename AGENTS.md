# 个人站
- 正式仓库 frc6487-huangzeyuan/frc6487-huangzeyuan.github.io，由 main 上的 deploy.yml 发布 GitHub Pages。Node 24.14+，npm ci 后运行 npm run check、npm run test:unit、npm run build、npm run verify。
- NAiCT 入口在 src/data/site.ts 和 src/pages/index.astro。专栏页面 src/pages/naict.astro，题库与交互 src/scripts/naict.js。public/naict 内的 Skulpt 1.2.0 和许可证需一起保留，独立 Worker 在首次运行时加载。
- 四份高中组材料只用作学习参考，勿发布培训文件、账号与连接信息。实验使用合成数据，不代表实机成绩或官方规则。
- scripts/capture.mjs 从本地 4322 端口正在提供的构建目录生成项目封面，需要 Chrome。检查站点时须使用 HTTP 服务以便加载 Worker。
