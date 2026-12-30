import type { Root } from 'hast';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import { staticMarkdown } from '@/utils/markdown.mjs';
import rehypeKatex from 'rehype-katex';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import { url } from '@/utils/paths';
import 'katex/dist/katex.min.css';

// 保留站内论文图表的静态元素。先清理用户 HTML，再使用受信任的 KaTeX 渲染公式。
// 预览永远不会编译 MDX，也不会加载第三方图片。
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(staticMarkdown)
  .use(() => (tree: Root) => {
    visit(tree, 'element', (node) => {
      const props = node.properties;
      if (node.tagName === 'pre' || node.tagName === 'table') props.tabIndex = 0;
      // 预览链接只用来核对地址，不会带走当前编辑页。
      if (node.tagName === 'a') {
        if (typeof props.href === 'string' && /^\/(?!\/)/.test(props.href)) props.href = url(props.href);
        props.target = '_blank';
        props.rel = ['noopener', 'noreferrer'];
      }
      if (node.tagName === 'img') {
        const src = String(props.src || '');
        if (/^\/(?![\\/])/.test(src)) props.src = url(src);
        else delete props.src;
        delete props.srcSet;
      }
    });
  })
  .use(rehypeKatex, { trust: false, strict: 'ignore' })
  .use(rehypeStringify);

export function renderPreview(markdown: string) {
  return String(processor.processSync(markdown));
}
