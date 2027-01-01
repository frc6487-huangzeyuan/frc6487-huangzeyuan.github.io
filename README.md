# Zeyuan Huang 的个人技术站

以具身智能、机器人与自主系统为主线的静态网站。首页使用程序绘制的点云曲面，项目封面使用项目截图、站内实验和自绘图标。站点默认浅色，提供深色主题及键盘导航。内容和界面分开维护。

- **读文章**　`/blog/` 支持分类、标签、目录、代码高亮、KaTeX 公式、前后篇和[按年归档](src/pages/blog/archive.astro)。RSS 地址为 `/rss.xml`。
- **看作品**　`/projects/` 从配置生成分类、详情、图片和外部链接。首页展示标记为精选的作品。
- **用应用**　`/apps/` 展示原生 HTML 应用。可直接进入轨迹编辑器、策略执行模拟器和网格寻路实验，每个应用使用自己的资源。
- **做实验**　`/tools/` 按四个方向组织工具。Three.js 机械臂可调姿态，ECharts 运动曲线支持 CSV 导出，旋转转换器可复制四元数和矩阵。
- **了解作者**　`/about/` 展示介绍、技术方向、技术栈和可编辑履历。教育和竞赛信息未填时隐藏对应栏目，邮箱留空就隐藏邮件入口。

主站使用 Astro 静态生成、TypeScript、Tailwind CSS 4、Content Collections、Markdown / MDX 和 Pagefind。Three.js、ECharts 和搜索索引在需要时加载。部署后只需要静态文件服务，无需数据库、API 密钥或付费服务。

## 指南阅读

[赛道四指南](https://frc6487-huangzeyuan.github.io/naict/guide/) 可以直接打开训练策略和比赛日检查表。手机点「全部章节」按章跳转，向下阅读后可用顶部目录切换小节。站内搜索支持标题和正文定位。

阅读位置、清单勾选都只保存在当前浏览器。继续阅读旁的 × 只清除位置，检查表可以分组重置。清除网站数据会丢失记录，无法持久保存时仍可在当前页面勾选。

## 在线写作与发布

[访问主站](https://frc6487-huangzeyuan.github.io/) · [打开内容管理](https://frc6487-huangzeyuan.github.io/admin/) · [查看云端构建](https://github.com/frc6487-huangzeyuan/frc6487-huangzeyuan.github.io/actions/workflows/deploy.yml)

页面底部的“内容管理”进入后台。博客和教程的“编辑此页”会带上当前文件。两种编辑方式都写入同一个公开仓库的 `main` 分支。站内编辑器的本机草稿不会提交。提交后即使设置 `draft: true`，源文件和历史版本在 GitHub 上仍然公开。

### 使用 GitHub 登录

1. 在后台点击“使用 GitHub 登录”，或直接进入[本站的 Pages CMS](https://app.pagescms.org/github/frc6487-huangzeyuan/frc6487-huangzeyuan.github.io)。选择 GitHub 登录，在 GitHub 核对账号 `frc6487-huangzeyuan`。首次安装 [Pages CMS GitHub App](https://github.com/apps/pages-cms) 时，选 **Only select repositories**，只勾选 `frc6487-huangzeyuan.github.io`。不要向本站提供 GitHub 登录密码。
2. 选择 `main` 分支，在“技术博客”或“NAiCT 备赛教程”中新建、编辑 Markdown。文件名会成为网址的一部分，推荐小写英文、数字和短横线。避免 `index`、`archive`、`page` 或与现有文章同名。教程序号为正整数，按顺序显示。
3. 确认字段和正文，保存更改。交互文章使用“交互文章 · MDX”单独编辑，保留组件的导入和调用。外部服务的授权由 GitHub 与 Pages CMS 管理，和下方的本机密码独立。

[.pages.yml](.pages.yml) 对应[官方集合配置](https://pagescms.org/docs/configuration/content/)。正文使用源码编辑器，保留公式与嵌入组件，启用 `settings.content.merge` 保留未列出的字段。站点不保存 Pages CMS 的 OAuth 密钥。修改内容字段时同步更新[共享校验规则](src/utils/content-schema.ts)和该配置。

### 站内密码、上传和预览

1. 选“绑定设备并设置密码”。通过[细粒度令牌](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)为上述仓库单独授予 **Contents → Read and write**，其余保留默认。设置至少 12 位的独立管理员密码。编辑器核对 GitHub 用户 ID、登录名、仓库管理和推送权限，后续用本机密码解锁。实际写权限由 GitHub 控制。
2. 在博客或教程中选“新建文档”，也可以点“上传 MD”或直接拖入一个 UTF-8 的 `.md` 文件，最大 1 MiB。无 YAML 文档头的新稿会提示补齐信息。同名文档会先载入远端版本，只有正文时沿用原文档头。分栏支持表格、代码、公式和静态图表。普通 Markdown 在预览和构建时均会[过滤活动内容](src/utils/markdown.mjs)。MDX 组件不在后台运行，构建阶段会执行组件代码，仅编辑可信来源的 MDX。
3. 选择“推送到 GitHub”审阅增删行，核实目标路径和提交说明，再确认推送。编辑器通过 [GitHub Contents API](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents) 新建或更新单个文件。遇到版本冲突，先比较远端与本机内容，手动合并后重新审阅。可用下载按钮备份源稿。
4. 管理员密码通过浏览器 Web Crypto 派生密钥，加密保存在当前浏览器的令牌和本机草稿。离开前请锁定，空闲 15 分钟自动锁定。令牌过期时用“更新令牌”并输入原密码，保留本机草稿。更换浏览器、清除站点存储或遗忘密码后不能恢复未提交的本机草稿。停用设备时先备份，再到 GitHub 撤销对应令牌。

### 查看发布结果

无需本地构建。每次推送 `main`，[GitHub Actions](.github/workflows/deploy.yml) 都会在云端执行 `npm ci`、类型检查、单元测试、Astro 与 Pagefind 构建、链接和资源校验，成功后才发布到 GitHub Pages。连续推送时[按队列处理](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)。若已保存却未上线，先检查对应提交的 `build` 与 `deploy` 两个任务。构建未通过时上一个成功版本仍在线。

## 快速运行

使用 Node.js 24.14 或更高的兼容版本，推荐最新的 Node.js 24 LTS。已提供 `.nvmrc` 和 `package-lock.json`。在包含 `package.json` 的项目目录中运行以下命令。

```bash
npm ci
npm run dev
```

打开终端给出的地址，默认是 `http://localhost:4321/`。可直接访问 `/apps/trajectory/` 检查独立应用。开发环境使用静态清单搜索，查看完整的 Pagefind 结果请运行生产预览。

```bash
npm run check
npm run test:unit
npm run build
npm run verify
npm run preview
```

`npm run build` 在 `dist/` 生成站点和搜索索引。启动预览后通过终端中的 HTTP 地址访问。双击 `dist/index.html` 会受到本地文件协议、资源路径和浏览器模块限制。停止服务器可按 `Ctrl+C`。

## 目录

```text
personal-site/
├── .github/workflows/deploy.yml   推送 main 时构建、检查、部署
├── .pages.yml                     Pages CMS 集合、表单、源码字段
├── .nvmrc                         Node.js 主版本
├── astro.config.mjs               静态输出、Markdown、语法高亮、站点地图
├── deployment.mjs                 统一计算域名、部署前缀和首页地址
├── package.json
├── package-lock.json
├── playwright.config.ts
├── public/
│   ├── apps/                      独立网页，整目录原样发布
│   │   ├── trajectory/            轨迹编辑器，含 HTML、CSS、JS、图标
│   │   ├── policy-sim/            动作队列与延迟实验
│   │   └── pathfinding/           A* 和 Dijkstra 对比
│   ├── images/                    项目图与文章封面
│   ├── favicon.svg
│   └── naict/                     Python 运行时、许可证、公式速查 PDF
├── src/
│   ├── components/                首屏、导航、项目、文章、筛选和搜索组件
│   ├── layouts/                   主站、文章与教程阅读布局和工具布局
│   ├── pages/                     页面、动态路由和静态端点
│   ├── content.config.ts          博客与教程内容加载配置
│   ├── content/blog/              .md 和 .mdx 文件
│   ├── content/guide/             NAiCT 操作讲义
│   ├── pages/admin/               站内内容管理入口
│   ├── scripts/admin/             登录、编辑、上传、草稿和 GitHub 接口
│   ├── data/
│   │   ├── site.ts                GitHub 用户名、默认仓库、主导航
│   │   ├── profile.ts             个人信息、技术兴趣和联系方式
│   │   ├── projects.ts            作品集与首页精选
│   │   ├── apps.ts                独立应用注册表
│   │   └── tools.ts               工具分组及入口
│   ├── scripts/                   交互、点云、搜索、三维模型与图表
│   ├── styles/                    全局主题、文章排版与工具布局
│   └── utils/                     路径、日期、文章与公式
├── scripts/
│   ├── index-search.mjs           构建 Pagefind，补充原生应用记录
│   └── verify.mjs                 核对成品链接、元数据、资源和应用内容
└── tests/                         单元测试与 Playwright 浏览器测试
```

## 发布到 GitHub Pages

### 1. 选择仓库

[站点配置](src/data/site.ts) 中默认账号为 `frc6487-huangzeyuan`。可选以下两种方式。示例中的网址是启用 Pages 并成功部署后的目标地址。

| 用途 | GitHub 仓库名 | 站点根路径 | 轨迹编辑器地址 |
| --- | --- | --- | --- |
| 个人主站 | `frc6487-huangzeyuan.github.io` | `/` | `https://frc6487-huangzeyuan.github.io/apps/trajectory/` |
| 普通项目 | 例如 `Robot-Lab` | `/Robot-Lab/` | `https://frc6487-huangzeyuan.github.io/Robot-Lab/apps/trajectory/` |

创建一个空的公开仓库，即可使用 GitHub Free 的 Pages 功能。仓库根目录应直接包含 `package.json`、`src/`、`public/` 和 `.github/`。从 ZIP 解压后，进入 `personal-site/` 再操作，注意保留以点开头的文件和目录。

### 2. 启用 Pages 并推送

在目标仓库依次进入 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。如果空仓库还没有该选项，可在第一次推送后选择，再从 Actions 手动运行一次工作流。

以下命令适用于从源码压缩包开始的新仓库。如果已经位于 Git 仓库中，跳过初始化，并先用 `git remote -v` 确认远程地址。普通项目请将命令中的仓库名换成实际名称。

```bash
git init -b main
git add .
git commit -m "Build personal website"
git remote add origin https://github.com/frc6487-huangzeyuan/frc6487-huangzeyuan.github.io.git
git push -u origin main
```

[部署工作流](.github/workflows/deploy.yml) 在每次推送 `main` 后安装锁定依赖，执行类型检查和单元测试，生成站点与 Pagefind 索引，核对链接和应用文件，然后上传 `dist/` 并发布。无需提交 `dist/` 或 `node_modules/`。

在 **Actions → Deploy portfolio to GitHub Pages** 查看进度。部署成功后进入 `deploy` 任务的环境链接，打开首页、文章和 `apps/trajectory/`，再尝试一次搜索。也可用 **Run workflow** 重新发布。

### 3. 路径是如何确定的

[deployment.mjs](deployment.mjs) 按以下优先级确定地址。

1. `SITE_URL` 使用完整站点地址，包括普通仓库的路径前缀。Actions 从 `actions/configure-pages` 读取该值，兼容 Pages 中设置的自定义域名。
2. 有 `GITHUB_REPOSITORY` 时，按实际的 `owner/repository` 判断是个人站还是普通仓库，保留仓库名大小写。
3. 本地缺省值来自 `src/data/site.ts` 的 `github.username` 与 `github.repository`。仓库名留空时使用个人站根路径。填入 `Robot-Lab` 时本地开发和构建都使用 `/Robot-Lab/`。

可用下面的命令在本地模拟普通仓库。构建、检查和预览需要使用相同的环境变量。

```bash
export SITE_URL=https://frc6487-huangzeyuan.github.io/Robot-Lab/
npm run build
npm run verify
npm run preview
```

PowerShell 中将首行改为 `$env:SITE_URL = 'https://frc6487-huangzeyuan.github.io/Robot-Lab/'`。测试结束后在 Bash 使用 `unset SITE_URL`，PowerShell 使用 `Remove-Item Env:SITE_URL`。切换目标后重新构建。

Astro 组件和客户端脚本使用 [`url()`](src/utils/paths.ts) 生成站内链接，例如 `url('/blog/')`。封面字段与应用注册路径均使用相对 `public/` 的路径。仓库前缀只由部署配置提供。

## 修改个人信息和主题

- 编辑 [profile.ts](src/data/profile.ts) 中的 `name`、`brand`、`greeting`、`focus`、`tagline`、`intro` 和 `description` 即可修改主页及关于页。`focus` 包含两项重点方向。`interests`、`stack` 分别维护兴趣和技术栈。`education` 与 `competitions` 接受 `{ period, title, detail }` 记录。邮箱仅填写愿意公开的联系地址。
- [site.ts](src/data/site.ts) 控制 GitHub 用户名、管理员数字 ID 和主站导航。更换账号时请复核项目中引用该账号的仓库地址、[字母标志](src/components/Logo.astro)、[站点图标](public/favicon.svg) 和[分享图生成器](src/pages/images/social.png.ts)。
- [global.css](src/styles/global.css) 中 `:root` 为深色基础变量，`:root[data-theme='light']` 为浅色。调整 `--bg`、`--surface`、`--text`、`--accent`、`--blue`、`--violet` 控制配色，`--max-width`、`--gutter`、`--radius` 控制宽度、留白和圆角。`@font-face` 和 `@theme` 引入本地 Inter 与 JetBrains Mono，中文使用系统字体。
- 主题选择保存在浏览器 `localStorage` 的 `site-theme`。首次加载主题由 [Site.astro](src/layouts/Site.astro) 设置，按钮与移动菜单由 [site.ts](src/scripts/site.ts) 控制。调整主背景时，可同步修改布局、主题脚本的 `theme-color`、分享图和 [landscape.ts](src/scripts/landscape.ts) 中的点云颜色。
- 主站样式只在主站页面加载。三个独立应用的样式分别在自己的 `style.css`，可独立调整。机械臂按简化几何模型计算，无碰撞检测或实际机构约束。没有 WebGL 2 时可使用二维投影。

## 搜索、测试与排查

用 `Ctrl+K`、`⌘K` 或 `/` 打开站内搜索，用方向键和回车选择结果，按 `Esc` 关闭。生产环境的 [Pagefind 构建脚本](scripts/index-search.mjs) 在 Astro 输出完成后运行。开发模式、索引加载失败或没有匹配词时，搜索会尝试 `/search.json`。该清单包含可公开检索的博客正文和站点条目。

| 命令 | 用途 |
| --- | --- |
| `npm run check` | 检查 Astro 和 TypeScript |
| `npm run test:unit` | 测试文章和教程读写、路径、部署前缀、运动学、导数、四元数和旋转矩阵 |
| `npm run build` | 生成静态站、RSS、SEO 元数据、站点地图和搜索索引 |
| `npm run verify` | 检查本地构建结果中的 HTML、CSS、锚点、图片、站内链接、搜索清单、RSS 及站点地图，逐字节对比独立应用 |
| `npm test` | 对构建结果运行 Chromium 交互、无障碍和布局回归测试 |

如需执行浏览器测试，先完成一次构建，再运行以下命令。Playwright 会自动启动并关闭本地预览，默认测试端口为 `4351`。

```bash
npx playwright install chromium
npm test
```

如果系统已有 `/usr/bin/chromium`，可直接执行 `npm test`。也可设置 `CHROMIUM_PATH` 指定浏览器，设置 `TEST_PORT` 更换端口。较慢的环境可运行 `npm test -- --workers=1`。浏览器测试使用现有文章和教程作为交互样本，GitHub API 通过拦截请求模拟。更换样本后请同步更新 `tests/` 里的对应断言。自动部署只运行类型、单元和构建产物检查。

### 常见问题

- **Pages 首页或资源返回 404**　检查 Source 是否为 GitHub Actions，查看最近一次工作流是否成功，并确认打开的是个人主站地址还是带仓库名的地址。手动发布 `dist/` 时必须先按目标地址构建并保留 `_astro/`、`pagefind/`、`apps/` 等目录。
- **新应用只能打开 HTML，样式或数据缺失**　检查文件名大小写、末尾 `/` 和相对路径。`/style.css` 会指向域名根目录，应用内应优先写 `./style.css`。动态 `fetch` 或第三方接口仍要在浏览器中实际验证。
- **文章未出现**　检查文件位于 `src/content/blog/`，扩展名为 `.md` 或 `.mdx`，文件名未以下划线开头，`draft` 为 `false` 且必填字段完整。日期用于排序，草稿由 `draft` 显式控制。
- **搜索没有更新**　使用 `npm run build` 重新生成完整索引，并用 `npm run preview` 检查。只运行 `astro build` 会跳过项目的搜索构建步骤。

## 新增博客

在 [src/content/blog/](src/content/blog/) 中创建 `motion-notes.md`。文件名用简短的小写英文和连字符，生成路径为 `/blog/motion-notes/`。在线新建时使用单层文件名，避开已保留的 `archive` 与 `page` 路由。

````markdown
---
title: "用两个采样点估计平均速度"
description: "从距离和时间差出发，计算一段运动的平均速度。"
date: 2026-12-27
category: "机器人"
tags: ["运动学", "数值计算"]
cover: "images/trajectory.webp"
coverAlt: "标有控制点的轨迹曲线"
draft: false
---

## 计算方法

当 $\Delta t > 0$ 时，沿直线的平均速度为

$$
v = \frac{x_2 - x_1}{t_2 - t_1}
$$

```ts
const averageVelocity = (x2 - x1) / (t2 - t1);
```

可以在[运动曲线分析](/tools/motion/)中查看不同插值方式的速度。
````

- `title`、`description`、`date` 和 `category` 为必填字段。`updated` 可记录最后修改日期。日期建议使用 `YYYY-MM-DD`。
- `tags`、`cover` 和 `coverAlt` 可选。自备图片可放在 `public/images/`，推荐约 16∶9 的 WebP。
- `draft: true` 的文章不生成页面，也不进入订阅或搜索。公开仓库的 Markdown 源文件仍然公开。
- 标题使用二级和三级标题，构建时自动生成目录。主站按发布日期从新到旧排序，首页取最近三篇。
- Markdown 中 `[文字](/tools/arm/)`、`![说明](/images/arm-lab.webp)` 这样的站内链接会自动加上部署前缀。MDX 中的 JSX 属性可用 `import { url as siteUrl } from '@/utils/paths'`，再写 `<a href={siteUrl('/apps/pathfinding/')}>寻路实验</a>`。可参考[现有 MDX 文章](src/content/blog/hand-to-robot.mdx)。

## 上传和注册独立 HTML 应用

最短流程是放入应用目录、添加一条注册记录、推送 `main`。主站跳转到完整页面，每个应用独立运行。Astro 原样复制整个 `public/apps/` 目录。可以使用已有的原生 JavaScript、Canvas、WebGL、Three.js 或其他浏览器端资源。

### 1. 放入完整文件夹

下面以多级目录为例。入口也可以是 `public/apps/visualizer/index.html`。`public/apps/index.html` 留给主站的应用列表，避免路由冲突。

```text
public/apps/lab/visualizer/
├── index.html
├── style.css
├── script.js
└── assets/
    ├── preview.webp
    ├── icon.svg
    └── data.json
```

应用内引用资源时以文件自身的位置为基准。以下写法在个人站和带仓库前缀的路径下都能使用。

```html
<link rel="icon" href="./assets/icon.svg">
<link rel="stylesheet" href="./style.css">
<script type="module" src="./script.js"></script>
<a href="../../">返回应用列表</a>
```

在该示例的 `script.js` 中可使用 `fetch('./assets/data.json')`。CSS 内的 `url()` 相对于 CSS 文件，ES 模块导入相对于当前模块。多层脚本也可以使用 `new URL('../assets/data.json', import.meta.url)` 指向上级目录中的数据。顶层应用如 `apps/trajectory/` 返回列表只需 `../`。

### 2. 添加一条应用记录

在 [src/data/apps.ts](src/data/apps.ts) 的 `apps` 数组里加入以下对象，替换为实际内容。

```ts
{
  name: '信号可视化',
  description: '在浏览器中查看采样数据。',
  category: '数据可视化',
  preview: 'apps/lab/visualizer/assets/preview.webp',
  path: 'apps/lab/visualizer/',
  updated: '2026-12-27',
  tech: ['JavaScript', 'Canvas'],
},
```

- `path` 从 `apps/` 开始，指向目录时保留末尾的 `/` 并使用 `index.html`。只有一个 HTML 文件时也能使用 `apps/notes.html`。
- 预览图可放在应用内部，也可引用 `images/xxx.webp`。`tech` 可省略。应用名、简介、分类与更新时间都来自注册表。
- 分类和应用列表会自动更新。构建会将注册地址写入站点地图。没有 Pagefind 标记的原生页面会凭注册信息进入搜索。需要索引正文时，可参考[轨迹编辑器](public/apps/trajectory/index.html)，给正文容器加 `data-pagefind-body` 并为标题加 `data-pagefind-meta="title"`。
- 可选地在 [src/data/tools.ts](src/data/tools.ts) 的相应工具数组加入 `...appTools('apps/lab/visualizer/')`，让同一应用也出现在 `/tools/`。单纯发布应用无需修改工具页。

### 3. 检查并推送

```bash
npm run build
npm run verify
git add public/apps/lab/visualizer src/data/apps.ts
git commit -m "Add signal visualizer"
git push origin main
```

首次使用可运行 `npm run dev`，在 `/apps/` 找到新入口，确认 CSS、脚本和数据都能加载。示例中本地检查可按需执行，推送会自动触发构建。变更 `public/images/` 或工具配置时记得一起提交。

**发布范围**　`public/` 中的文件都可能被直接访问，未注册的应用也一样。脚本与主站共享同一来源的浏览器存储。只发布可信的前端代码，不在其中放私钥、访问令牌或个人隐私数据。建议给应用自己的存储键加目录名前缀。GitHub Pages 不执行服务端程序。

## 新增项目和工具

在 [src/data/projects.ts](src/data/projects.ts) 的 `projects` 数组里添加对象。下面的示例复用上一节的应用和预览图。

```ts
{
  slug: 'signal-viewer',
  name: 'Signal Viewer',
  title: '信号可视化',
  category: '工程',
  status: '可体验',
  summary: '使用交互图形检查一段采样数据。',
  description: [
    '第一段介绍用途和场景。',
    '第二段说明技术实现和使用方法。',
  ],
  tech: ['JavaScript', 'Canvas'],
  cover: 'apps/lab/visualizer/assets/preview.webp',
  demo: '/apps/lab/visualizer/',
  images: [
    { src: 'apps/lab/visualizer/assets/preview.webp', alt: '采样数据的显示效果' },
  ],
  featured: false,
},
```

- `slug` 是唯一的项目地址片段，上例生成 `/projects/signal-viewer/`。数组顺序决定展示顺序。设置 `featured: true` 进入首页精选。
- `github` 可填公开仓库的完整 HTTPS 地址。`demo` 支持站内路径或外部 HTTPS 地址。`images`、`github`、`demo` 和 `featured` 都可省略。
- 新的主站工具可在 `src/pages/tools/` 创建一个 `.astro` 页面，复用 [Tool 布局](src/layouts/Tool.astro)，在 `src/data/tools.ts` 对应的 `tools` 中添加 `name`、`description` 和 `path`。通用公式集中在 [math.ts](src/utils/math.ts)。
- 删除一款示例应用时，先检查项目 `demo` 和博客正文里是否还有指向它的链接。移除相关条目后执行 `npm run verify` 检查遗漏。

## NAiCT 赛道四备赛指南

仅面向赛道四（青少年具身智能大赛），内容聚焦高中组 AlohaMini 单臂夹取。现场时间有限时建议只练一侧；双臂配合按题目需要另练。赛道范围可查[首届决赛指南](https://www.sclc2017.org/c/2026-06-18/21660.shtml)。

[基础概念与公式速查](https://frc6487-huangzeyuan.github.io/naict/cheatsheet/) 提供 16 个算例和两页 A4 打印布局。

[NAiCT 学习主页](https://frc6487-huangzeyuan.github.io/naict/start/) 汇集零基础课程、上机指南、实验、Python 题、复盘和论文。勾选进度保存在当前浏览器，和代码通过记录分开。第 14–17 题提供额外提示。

访问 [/naict/](https://frc6487-huangzeyuan.github.io/naict/)，包含四阶段路线、六种模型对比、四个专栏实验、17 道 Python 编程题和 9 道自测题。练习进度和草稿保存在当前浏览器，运行时使用本站托管的 Skulpt 1.2.0。

- [备赛教程](https://frc6487-huangzeyuan.github.io/naict/guide/) 按章节序号排列，支持按分组和标签跨页筛选。博客和教程共用 [目录逻辑](src/utils/catalog.ts) 与[阅读布局](src/layouts/Reading.astro)。
- [模型对比](https://frc6487-huangzeyuan.github.io/naict/#models) 的数据在 `src/data/naict.ts`，能力以注明的 AlohaMini 代码版本为准。
- [推理策略](https://frc6487-huangzeyuan.github.io/naict/#inference) 提供时间集成与延迟演示。实验使用手算示例，浏览器不会加载机器人权重。
- [论文笔记](https://frc6487-huangzeyuan.github.io/naict/#papers) 从博客中选取分类为“论文笔记”且含 NAiCT 标签的已发布文章。正文在 `src/content/blog/`，手部重建笔记另含交互坐标示意图。
