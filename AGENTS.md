# 个人站
- 公式速查页 src/pages/naict/cheatsheet.astro 使用 KaTeX 静态渲染，打印布局为两张 A4。修改后用 Chromium 按 CSS 纸张尺寸导出 public/naict/NAiCT-Cheat-Sheet.pdf，检查两页是否裁切。
- 正式仓库 frc6487-huangzeyuan/frc6487-huangzeyuan.github.io，由 main 上的 deploy.yml 发布 GitHub Pages。Node 24.14+，npm ci 后运行 npm run check、npm run test:unit、npm run build、npm run verify。
- NAiCT 入口在 src/data/site.ts 和 src/pages/index.astro。专栏页面 src/pages/naict.astro，题库与交互 src/scripts/naict.js。public/naict 内的 Skulpt 1.2.0 和许可证需一起保留，独立 Worker 在首次运行时加载。
- 四份高中组材料只用作学习参考，勿发布培训文件、账号与连接信息。实验使用合成数据，不代表实机成绩或官方规则。
- scripts/capture.mjs 从本地 4322 端口正在提供的构建目录生成项目封面，需要 Chrome。检查站点时须使用 HTTP 服务以便加载 Worker。
- NAiCT 的 #models、#inference、#papers 由 src/components/PolicyGuide.astro 渲染。模型对比按 src/data/naict.ts 锁定的上游版本核实，区分原论文、AlohaMini 实现和本地评估变体。博客分类“论文笔记”且带 NAiCT 标签才进入该专栏。
- 保持 #s0 到 #s4 原有链接和 Python 题号稳定，草稿和通过记录按题号保存在浏览器。时间集成以最旧预测为第 0 项，RTC 演示按 20 Hz 整周期向上取整，均为教学计算。
- 默认浅色由 Site.astro 在首屏设置，保留 site-theme 偏好。顶栏和点云读取 global.css 的 --bg。论文摘要用中文概述并链接原文，重绘图标明来源和评估口径。
