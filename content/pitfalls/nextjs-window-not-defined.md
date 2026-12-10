---
title: "Next.js 构建报错 window is not defined 的定位与解法"
date: 2026-12-09
updated: 2026-12-10
column: pitfalls
summary: "复盘 Next.js 构建期 window is not defined 的排查路径：先分清是哪一阶段出的问题，再按改造成本从低到高挑解法，附对照表。"
tags:
  - Next.js
  - React
  - SSR
  - 排错
---

## 问题现场

本地 `next dev` 一切正常，`next build` 跑到「Collecting page data」阶段直接崩，终端里躺着这样一段：

```text
ReferenceError: window is not defined
    at Object.<anonymous> (.next/server/app/page.js:1:234)
    at Module._compile (node:internal/modules/cjs/loader:1565:14)
```

报错位置通常指向打包产物里某个第三方库，而不是我们自己写的组件。这类报错有个共同点：代码在 Node 里被执行了，但它其实只想在浏览器里跑。

## 为什么会这样

Next.js 的页面默认在服务端渲染（SSR / SSG），构建阶段还会把页面提前跑一遍。**只要模块顶层出现了对 `window`、`document`、`localStorage` 的访问，服务端就会立刻炸。**

常见的三类来源：

1. 第三方库在模块顶层读 `window`（图表库、编辑器、播放器最常见）。
2. 自己写的常量在模块顶层用了 `typeof window === "undefined"` 之外的浏览器 API。
3. `use client` 组件被当成服务端组件渲染——客户端组件的代码同样会在服务端先跑一遍。

### 定位三步

1. **看报错栈里的模块名**，确认是第三方库还是自己的文件。
2. **全局搜 `window` / `document` / `navigator`**，找出模块顶层的直接访问（函数体内、事件回调里的可以先放过）。
3. **确认引用路径**：组件是不是被服务端组件直接 import 了。

```bash
# 在依赖里找模块顶层的 window 访问
grep -rn "window\." node_modules/some-lib/dist --include="*.js" | head
```

## 七种解法

### 解法一：把代码挪进 useEffect

如果只是自己组件里的逻辑，最省事的做法是把浏览器相关的代码推迟到挂载之后：

```tsx
useEffect(() => {
  const width = window.innerWidth;
  setWidth(width);
}, []);
```

副作用函数只在浏览器执行，构建期不会触发。缺点是首屏拿不到这段数据。

### 解法二：用 dynamic 关闭 SSR

第三方库没法改源码时，用 `next/dynamic` 关掉服务端渲染：

```tsx
import dynamic from "next/dynamic";

const Chart = dynamic(() => import("@/components/chart"), {
  ssr: false,
  loading: () => <p className="skeleton">图表加载中…</p>,
});
```

> 注意：`ssr: false` 只能出现在客户端组件里。如果这段代码在服务端组件中，需要先包一层带 `"use client"` 的外壳。

### 解法三：加 typeof window 判断

对「有服务端兜底值」的场景，直接在模块顶层做判断：

```ts
const isBrowser = typeof window !== "undefined";
const storage = isBrowser ? window.localStorage : null;
```

代价是逻辑会分叉，写多了容易漏。适合只读一两个值的情况。

### 其他几种解法

- **换 ESM 版本**：不少库同时提供 `esm` 与 `cjs` 产物，ESM 版本有时不会在顶层访问 `window`。
- **延迟 import**：把 `import` 换成函数内的动态 `await import("...")`，只在真正需要时加载。
- **换库或打补丁**：库已经不维护时，用 `pnpm patch` 修掉顶层访问，比整体替换成本低。
- **改成纯客户端页面**：给页面加 `"use client"` 并配合动态 import，代价是这一页失去 SEO 能力。

## 一张对照表

| 解法 | 改造成本 | 适用场景 | 副作用 |
| --- | --- | --- | --- |
| 挪进 useEffect | 低 | 自己的组件逻辑 | 首屏拿不到数据 |
| dynamic + ssr: false | 低 | 第三方库 | 首屏多一次加载 |
| typeof window 判断 | 中 | 只读少量浏览器值 | 逻辑分叉 |
| 换 ESM 产物 | 低 | 库提供了双产物 | 行为可能不一致 |
| 动态 import | 中 | 只在交互后用到 | 类型与打包配置要跟上 |
| pnpm patch | 中 | 库不维护 | 升级依赖时要重打补丁 |
| 改成纯客户端页面 | 高 | 整页都是重交互 | 失去 SEO |

## 小结

遇到 `window is not defined` 先别急着加 `typeof window`，先确认是哪一类来源，再按上表从低成本往高成本挑。多数情况用「挪进 useEffect」或「dynamic + ssr: false」就解决了；只有库本身不维护、又必须 SSR 时，才值得花时间打补丁。
