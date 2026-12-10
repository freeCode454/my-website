/**
 * Pagefind Component UI 的自定义元素声明。
 *
 * 组件本身是 Web Components（见 @pagefind/component-ui），
 * React 19 可以直接渲染带连字符的未知标签，这里只补类型。
 * 属性列表取自组件源码里的 getAttribute(...) 调用，值一律按字符串属性传递。
 */
import type { DetailedHTMLProps, HTMLAttributes } from "react";

interface PagefindAttributes {
  /** 输入框/触发按钮的占位文案 */
  placeholder?: string;
  /** 索引 bundle 目录，默认 /pagefind/ */
  "bundle-path"?: string;
  /** 结果链接的基地址 */
  "base-url"?: string;
  /** 输入防抖（毫秒） */
  debounce?: string | number;
  "max-results"?: string | number;
  "max-sub-results"?: string | number;
  "hide-sub-results"?: string;
  "show-sub-results"?: string;
  "show-images"?: string;
  "link-target"?: string;
  "reset-on-close"?: string;
  /** 触发按钮的快捷键，默认 mod+k；本项目用 / */
  shortcut?: string;
  "hide-shortcut"?: string;
  compact?: string;
  lang?: string;
  label?: string;
  instance?: string;
  "highlight-param"?: string;
}

type PagefindElementProps = DetailedHTMLProps<
  HTMLAttributes<HTMLElement>,
  HTMLElement
> &
  PagefindAttributes;

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "pagefind-modal": PagefindElementProps;
      "pagefind-modal-trigger": PagefindElementProps;
      "pagefind-input": PagefindElementProps;
      "pagefind-summary": PagefindElementProps;
      "pagefind-results": PagefindElementProps;
      "pagefind-searchbox": PagefindElementProps;
    }
  }
}
