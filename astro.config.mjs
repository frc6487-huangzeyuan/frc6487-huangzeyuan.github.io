import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { visit } from 'unist-util-visit';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { staticMarkdown } from './src/utils/markdown.mjs';
import { getDeployment } from './deployment.mjs';
import { apps } from './src/data/apps.ts';

const { site, base, home } = getDeployment();

// Vite 的开发服务器默认只解析 public 下完整文件名。
// 让本地目录链接与 GitHub Pages 一样读取 index.html，不改写应用内容。
const appDirectoryIndex = {
  name: 'public-app-directory-index',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const raw = req.url || '';
      const path = raw.split('?')[0];
      const isApp = [base + 'apps/', '/apps/'].some((root) => path.startsWith(root) && path !== root);
      if (isApp && path.endsWith('/')) req.url = path + 'index.html' + raw.slice(path.length);
      next();
    });
  },
};

// Markdown 中标准的 / 开头链接也跟随项目路径，外站和相对路径保持原样。
function remarkSitePaths() {
  return (tree) =>
    visit(tree, ['link', 'image', 'definition'], (node) => {
      if (node.url?.startsWith('/') && !node.url.startsWith('//')) {
        node.url = base + node.url.slice(1);
      }
    });
}

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  integrations: [
    mdx(),
    sitemap({
      customPages: apps.map((app) => new URL(app.path, home).href),
      filter: (url) => !/\/(404|admin)\/?$/.test(url),
    }),
  ],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath, remarkSitePaths],
      rehypePlugins: [staticMarkdown, [rehypeKatex, { trust: false, strict: 'warn' }]],
    }),
    shikiConfig: {
      themes: { light: 'github-light-default', dark: 'github-dark-default' },
      wrap: false,
    },
  },
  vite: {
    plugins: [appDirectoryIndex, tailwindcss()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-core', test: /\/three\/build\/three\.core\.js$/ },
              { name: 'math-typesetting', test: /\/node_modules\/katex\/dist\/katex\.mjs$/ },
              { name: 'zrender', test: /\/node_modules\/zrender\// },
            ],
          },
        },
      },
    },
  },
});
