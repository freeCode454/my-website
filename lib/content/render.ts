import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeSlug from "rehype-slug";
import rehypePrettyCode from "rehype-pretty-code";
import rehypeStringify from "rehype-stringify";
import githubLight from "@shikijs/themes/github-light";
import type { ThemeRegistrationRaw } from "shiki";
import GithubSlugger from "github-slugger";
import { SKIP, visit } from "unist-util-visit";
import { toString } from "mdast-util-to-string";
import type { Root as MdastRoot } from "mdast";
import type {
  Element,
  ElementContent,
  Properties,
  Root as HastRoot,
} from "hast";

export interface TocItem {
  id: string;
  text: string;
  depth: 2 | 3;
}

export interface TocDisplayItem extends TocItem {
  /** 二级标题的序号，形如 01 */
  num?: string;
}

export interface RenderOptions {
  /** 是否给代码块加「复制」按钮（仅提示词库） */
  withCopyButtons?: boolean;
  /** 生产态渲染缓存键，通常传节点的文件路径 */
  cacheKey?: string;
}

export interface RenderedArticle {
  html: string;
  toc: TocItem[];
}

/**
 * github-light 中注释 / 关键字 / 标签（diff 新增行等）在暖色代码底
 * --code-bg (#f7f3ea) 上低于 WCAG AA 4.5:1，用 Shiki 的 colorReplacements
 * 把这些色阶整体加深，其余配色保持原样（A-02）：
 *   注释 #6a737d (4.35) → #586069 (5.76)
 *   关键字 #d73a49 (4.13) → #b31d28 (6.07)
 *   标签/新增行 #22863a (4.18) → #116329 (6.68)
 *   变量 #e36209 (3.15) → #9a4a06 (5.65)
 */
const codeTheme: ThemeRegistrationRaw = {
  ...githubLight,
  // isJSONTheme（rehype-pretty-code）靠对象是否自带 tokenColors 判断内联主题；
  // Shiki 规范化时以 settings 为准，两者都保留同一份 token 规则。
  settings: [...(githubLight.tokenColors ?? [])],
  colorReplacements: {
    "#6a737d": "#586069",
    "#d73a49": "#b31d28",
    "#22863a": "#116329",
    "#e36209": "#9a4a06",
  },
};

const LANGUAGE_LABEL: Record<string, string> = {
  text: "TEXT",
  ts: "TS",
  tsx: "TSX",
  js: "JS",
  jsx: "JSX",
  json: "JSON",
  bash: "BASH",
  sh: "SH",
  css: "CSS",
  html: "HTML",
  md: "MD",
  yaml: "YAML",
  sql: "SQL",
  diff: "DIFF",
};

function languageLabel(language: string): string {
  return LANGUAGE_LABEL[language] ?? language.toUpperCase();
}

/** 只收 h2 / h3，id 与 rehype-slug 的生成规则保持一致 */
function collectToc(tree: MdastRoot): TocItem[] {
  const slugger = new GithubSlugger();
  const items: TocItem[] = [];

  visit(tree, "heading", (node) => {
    if (node.depth !== 2 && node.depth !== 3) return;
    const text = toString(node).trim();
    if (!text) return;
    items.push({ id: slugger.slug(text), text, depth: node.depth });
  });

  return items;
}

/** 给二级标题编号，目录与正文徽标共用同一套序号 */
export function withSectionNumbers(items: TocItem[]): TocDisplayItem[] {
  let section = 0;
  return items.map((item) =>
    item.depth === 2
      ? { ...item, num: String(++section).padStart(2, "0") }
      : item,
  );
}

function el(
  tagName: string,
  properties: Properties,
  children: ElementContent[] = [],
): Element {
  return { type: "element", tagName, properties, children };
}

/**
 * 给 rehype-pretty-code 产出的 figure 补一个「代码块页眉」：
 * 左侧三个圆点，右侧语言标签；提示词库额外带复制按钮。
 */
function rehypeCodeToolbar(options: { withCopyButton: boolean }) {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "figure") return;
      const props = node.properties ?? {};
      if (!("data-rehype-pretty-code-figure" in props)) return;

      const pre = node.children.find(
        (child): child is Element =>
          child.type === "element" && child.tagName === "pre",
      );
      const code = pre?.children.find(
        (child): child is Element =>
          child.type === "element" && child.tagName === "code",
      );
      const language = String(code?.properties?.["data-language"] ?? "code");

      const headChildren: ElementContent[] = [
        el("span", { className: ["code-dots"], ariaHidden: "true" }, [
          el("i", {}),
          el("i", {}),
          el("i", {}),
        ]),
        el("span", { className: ["code-file"] }, [
          { type: "text", value: languageLabel(language) },
        ]),
      ];

      if (options.withCopyButton) {
        headChildren.push(
          el(
            "button",
            {
              type: "button",
              className: ["copy-code"],
              "data-copy-code": "true",
            },
            [{ type: "text", value: "复制" }],
          ),
        );
      }

      node.children.unshift(el("div", { className: ["code-head"] }, headChildren));

      const existing = Array.isArray(props.className)
        ? (props.className as string[])
        : [];
      node.properties = { ...props, className: [...existing, "code-block"] };
    });
  };
}

/** 正文图片统一懒加载，避免长文首屏被拖慢 */
function rehypeImageAttrs() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "img") return;
      node.properties = {
        ...(node.properties ?? {}),
        loading: "lazy",
        decoding: "async",
      };
    });
  };
}

/** 表格外包一层可横向滚动、可键盘聚焦的容器，避免窄屏把版心撑破 */
function rehypeTableWrap() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node, index, parent) => {
      if (node.tagName !== "table") return;
      if (!parent || typeof index !== "number") return;
      parent.children[index] = el(
        "div",
        {
          className: ["table-wrap"],
          tabIndex: 0,
          role: "group",
          ariaLabel: "表格，可横向滚动",
        },
        [node],
      );
      return SKIP;
    });
  };
}

const renderCache = new Map<string, RenderedArticle>();

/**
 * Markdown → HTML。服务端一次性渲染，正文以 HTML 注入，
 * 目录从同一棵 mdast 上取，保证锚点与标题一一对应。
 */
export async function renderMarkdown(
  markdown: string,
  options: RenderOptions = {},
): Promise<RenderedArticle> {
  const cacheKey =
    process.env.NODE_ENV === "production" ? options.cacheKey : undefined;
  if (cacheKey) {
    const cached = renderCache.get(cacheKey);
    if (cached) return cached;
  }

  const mdast = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .parse(markdown) as MdastRoot;

  const toc = collectToc(mdast);

  const hast = await unified()
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(rehypePrettyCode, { theme: codeTheme, keepBackground: false })
    .use(rehypeCodeToolbar, {
      withCopyButton: options.withCopyButtons === true,
    })
    .use(rehypeImageAttrs)
    .use(rehypeTableWrap)
    .run(mdast);

  const html = unified()
    .use(rehypeStringify)
    .stringify(hast as HastRoot);

  const result: RenderedArticle = { html: String(html), toc };

  if (cacheKey) renderCache.set(cacheKey, result);
  return result;
}
