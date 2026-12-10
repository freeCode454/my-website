/**
 * Pagefind 组件 UI 的按需加载入口（仅客户端调用）。
 *
 * 组件 UI 自带全部语言的翻译，体积不小；放进动态 import，
 * 保证首屏包体不含搜索代码，索引分片也要等第一次搜索才请求
 * （验收清单 F-14 / P-08）。
 */
let pending: Promise<unknown> | null = null;

export function loadSearchUi(): Promise<unknown> {
  pending ??= Promise.all([
    import("@pagefind/component-ui"),
    import("@pagefind/component-ui/css/pagefind-component-ui.css"),
  ]);
  return pending;
}
