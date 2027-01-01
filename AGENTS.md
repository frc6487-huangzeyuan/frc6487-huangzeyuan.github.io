# 个人站
- 公式速查页 src/pages/naict/cheatsheet.astro 使用 KaTeX 静态渲染，打印布局为两张 A4。修改后用 Chromium 按 CSS 纸张尺寸导出 public/naict/NAiCT-Cheat-Sheet.pdf，检查两页是否裁切。
- 正式仓库 frc6487-huangzeyuan/frc6487-huangzeyuan.github.io，由 main 上的 deploy.yml 发布 GitHub Pages。Node 24.14+，npm ci 后运行 npm run check、npm run test:unit、npm run build、npm run verify。
- NAiCT 入口在 src/data/site.ts 和 src/pages/index.astro。专栏页面 src/pages/naict.astro，题库与交互 src/scripts/naict.js。public/naict 内的 Skulpt 1.2.0 和许可证需一起保留，独立 Worker 在首次运行时加载。
- 四份高中组材料只用作学习参考，勿发布培训文件、账号与连接信息。实验使用合成数据，不代表实机成绩或官方规则。
- scripts/capture.mjs 从本地 4322 端口正在提供的构建目录生成项目封面，需要 Chrome。检查站点时须使用 HTTP 服务以便加载 Worker。
- NAiCT 的 #models、#inference、#papers 由 src/components/PolicyGuide.astro 渲染。模型对比按 src/data/naict.ts 锁定的上游版本核实，区分原论文、AlohaMini 实现和本地评估变体。博客分类“论文笔记”且带 NAiCT 标签才进入该专栏。
- 保持 #s0 到 #s4 原有链接和 Python 题号稳定，草稿和通过记录按题号保存在浏览器。时间集成以最旧预测为第 0 项，RTC 演示按 20 Hz 整周期向上取整，均为教学计算。
- 默认浅色由 Site.astro 在首屏设置，保留 site-theme 偏好。顶栏和点云读取 global.css 的 --bg。论文摘要用中文概述并链接原文，重绘图标明来源和评估口径。
- 2026-12-28 用户要求删除模板示例文章与“示例文章”标记：博客现只保留 3 篇 NAiCT 论文笔记，`example` 字段已从 schema/组件/RSS 移除，不要再加回。
- NAiCT 备赛教程在 `src/content/guide/`（collection `guide`，字段 title/description/order/part/tags/duration/updated/draft），页面 `src/pages/naict/guide/index.astro` 与 `[...id].astro`，工具 `src/utils/guide.ts`。教程是操作讲义，与 #models/#inference/#papers 互补；章节中只用占位符，不写培训资料里的账号、密码、主机地址和真实姓名。第 02 章保留公开课程仓库地址 `git clone https://gitee.com/kuaweishuren/lerobot_alohamini`（公开仓库，无需替换）；其余 9 章不得出现真实密码、租户名、192.168.x.x、真实人名或“示例文章”字样。
- 首页、项目列表及搜索均不再展示独立应用。已移除轨迹编辑器、策略执行模拟器和网格寻路实验及应用列表。保留 /admin/ 内容管理、/tools/ 工具、NAiCT 内嵌实验与 Python 题。
- 作品集里的 TVC Studio、FRC Robot Dashboard、NAiCT 专栏对应真实仓库 `frc6487-huangzeyuan/TVC-Studio`、`ClockworkKnights/FRC-Robot-Dashboard`（只读数据、队伍标识 6487）与本专栏；封面 `public/images/tvc-studio.webp`、`tvc-research.webp`、`robot-dashboard.webp` 来自本机真实截图，已裁掉本机路径。

## 内容管理与发布
- 后续文章修改统一在 Pages CMS 中进行。先核对当前草稿和远端版本，不直接改本地文章后推送。发布网站代码时单独检查已有内容差异，避免覆盖 CMS 的更新。
- `/admin/` 的 GitHub 登录使用 Pages CMS，配置在根目录 `.pages.yml`，仅授权这个网站仓库。博客、教程和已有 MDX 分集合，正文保持源码。新增字段同时维护 `src/utils/content-schema.ts`、CMS 和站内表单。站内绑定用 `src/data/site.ts` 的账号名及固定用户 ID 核对仓库权限。禁止向前端、仓库或日志写入真实令牌和管理员密码。
- 管理员密码只解锁当前浏览器加密的凭据与草稿。上传仅允许 UTF-8 的单个 .md，更新时保留原文件 SHA 核对并发更改。`src/utils/markdown.mjs` 清理普通 Markdown 和后台预览中的活动内容。MDX 在构建时会执行组件，只允许可信源码。
- 博客与教程共用 `src/utils/catalog.ts`、`src/components/Catalog.astro` 和 `src/layouts/Reading.astro`。分页首屏静态可读，筛选可跨页。保留文章旧链接和编辑入口的仓库相对路径。管理页不进 sitemap 或搜索。
- `deploy.yml` 对 main 推送排队构建，不提交 dist、node_modules、.astro 或测试输出。使用 Node 24 运行上方检查后，`npm test` 针对构建产物做浏览器验证，可通过 CHROMIUM_PATH 指定 Chrome。后台测试拦截 GitHub API，实际发布另查提交对应的 Actions 和 Pages。FRC Robot Dashboard 目前未核实公开可访问的仓库地址，项目卡只展示说明。

## NAiCT 赛道四
- 备赛指南只面向赛道四（青少年具身智能大赛），目前写高中组 AlohaMini 单臂夹取。赛场训练默认只练一侧，双臂协同仅作题目要求时的补充。区分单臂任务与双臂设备接口，不能把训练建议写成比赛规定。保留专栏、目录和章节的赛道标识。用具体动作、日志、出错现象与判断方法写讲义，少用套话。区分训练示例、培训设备配置与当届正式要求。
- 参赛前置知识在第 01 章开头，由专栏 #s0 直接进入。保留原章节地址。四帧开度是教学数据，ROS 2 话题名是示例，均不代表现场设备配置。
- 第 07 章“赛场训练策略”按两台单卡 L40S 和两台各配 RTX 3060 12 GB 的本地台式机分工，08、10 章链接该节。
- 指南目录由 GuideIndex 和 GuideList 共用已发布章节，保留分页与旧网址。训练策略、比赛日检查表直达链接对应第 07、10 章的同名标题，改标题时同步检查。续读按章节 ID 和小节锚点恢复，勾选仅留在本机，按小节和条目文字匹配。手动验收时覆盖手机目录、刷新和分组重置。

文章与指南共用 `cover`、`coverAlt`，插图放在 `public/images/covers/`。原论文配图放在 `public/images/papers/`，保留坐标轴和图例，图注链接到 arXiv 具体版本和 PDF 页码，区别于教学示意图。章节末用能在现场核对的结果代替术语自测。
论文笔记的正文、摘要和图注中，多人作者按站主指定的格式写作 `Zhao et al.`。

## 阅读入口与兼容路径
- 主导航“文章”和首页“浏览文章”直达 /blog/，首页最新文章直接进入正文。手机顶栏保留独立文章链接。文章列表每页 8 篇，未满两页时旧 /blog/page/2/ 跳转列表并保留脚本环境下的查询参数。文章从筛选列表进入时按同源来源恢复筛选，教程仍返回章节所在页。
- 首页 NAiCT 照片直达指南，标题旁“进入专栏”到 /naict/。两处照片共用 src/components/Medal.astro，public/images/naict-medal-{720,1440}.webp 的奖牌位于右上，调整裁切时保留完整奖牌。
- 2027-01-01 新增比赛复盘 naict-2026-review 与四篇入门教程，替代此前仅有 3 篇论文笔记的数量描述。/naict/start/ 按 naict-start-XX 顺序生成课程，课间导航独立于普通博客时间线。第 1、2、4 题锚点为 #exercise-frames、#exercise-rate、#exercise-split。复盘中 SO-101 算力是当时估算，过拟合是推测。入门练习数字不可当作实测。
- NAiCT 学习主页 /naict/start/ 使用 ?from=study 显示 StudyBar，按 src/utils/study.ts 的稳定项目 ID 保存手动进度并返回 #item-…。与原有自动判题、章节续读和比赛日勾选分开。题库与锚点统一由 src/data/exercises.ts 提供，src/scripts/naict.js 负责运行交互。新增学习项时核对主页总数和 tests/naict.spec.ts。
- 17 道 Python 练习中第 14–17 题为挑战，题组可在测试数组后附提示。比赛复盘的现场图 naict-pass.webp、naict-hall.webp 按站主要求保留完整画面，包括姓名、桌牌和证件二维码。
- 比赛复盘用“我们”讲团队共同的判断与成绩，按实际经历写，避免替个人分配功劳或虚构现场对话。
- 复盘以站主提供的新版为准，个人观感用“我”，团队操作用“我们”。博客从实际疑问讲起，调侃后可用“（）”，不用每段都加。报到日与正式比赛第一天分开写。
- 首页大标题读取 github.username，不显示下方标语。署名和页脚仍使用 profile.name。
