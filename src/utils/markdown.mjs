import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';

// Markdown 上传与公开渲染使用同一套静态元素。代码高亮只需要 Shiki 的排版和颜色。
const style = /^(?:(?:background-color|color|--shiki-dark(?:-bg)?):#[\da-f]{3,8};?|(?:--shiki-dark-)?(?:font-style|font-weight|text-decoration):(?:italic|bold|underline|normal|none);?|\s*overflow-x:\s*auto;?)+$/i;
const paint = /^(?:none|currentColor|#[\da-f]{3,8}|var\(--[\w-]+\))$/i;
const drawing = [['stroke', paint], ['fill', paint], 'strokeWidth', 'strokeLineCap', 'strokeDashArray'];
const parse = rehypeRaw();
const clean = rehypeSanitize({
  ...defaultSchema,
  tagNames: [...defaultSchema.tagNames, 'aside', 'figure', 'figcaption', 'meter', 'svg', 'g', 'path', 'circle', 'text'],
  attributes: {
    ...defaultSchema.attributes,
    pre: [['className', 'astro-code', 'astro-code-themes', 'github-light-default', 'github-dark-default'],
      ['style', style], 'dataLanguage', ['tabIndex', 0]],
    code: [['className', /^language-./, 'math-inline', 'math-display']],
    span: [['className', 'line'], ['style', style]],
    aside: [['className', 'abstract']],
    figure: [['className', 'paper-chart']],
    div: [['className', 'bar-row', 'act-lab', 'flow-lab', 'arm-lab', 'loss-lab']],
    meter: ['min', 'max', 'value', 'ariaLabel'],
    svg: ['viewBox', 'role', 'ariaLabel'],
    g: [...drawing, 'textAnchor', 'fontSize'],
    path: [...drawing, 'd'],
    circle: [...drawing, 'cx', 'cy', 'r'],
    text: [...drawing, 'x', 'y'],
  },
});

/** @type {import('unified').Plugin<[], import('hast').Root>} */
export function staticMarkdown() {
  // 仅构建仓库中的 MDX 时保留受信任的 Astro 组件。编辑预览不传路径，总是清理。
  return (tree, file) => file.extname === '.mdx' ? tree : clean(parse(tree, file));
}
