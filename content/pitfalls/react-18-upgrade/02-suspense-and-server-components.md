---
title: "Suspense 与 Server Components 的配合方式"
date: 2026-11-20
column: pitfalls
series: react-18-upgrade
seriesOrder: 2
summary: "Suspense 在服务端与客户端的边界不完全一样：整理两个容易踩的坑，以及「什么时候该把边界放在客户端」的经验。"
tags:
  - React
  - Suspense
  - Server Components
---

## 两个环境，两套边界

服务端渲染时，Suspense 负责把「还在等数据」的部分先流式输出占位；到了客户端，Suspense 更多是配合懒加载与并发渲染。边界放错位置，表现出来就是「骨架屏闪一下又消失」或者「整页被卡住」。

### 坑一：把整页包进一个边界

```tsx
// 整个页面一起等，最慢的一段决定首屏
<Suspense fallback={<PageSkeleton />}>
  <Header />
  <Article />
  <Comments />
</Suspense>
```

改成按区块拆边界，快的那部分先出来，慢的各自加载。

### 坑二：在客户端组件里读取服务端数据

客户端组件拿不到服务端组件的上下文，常见做法是把数据作为 props 传进来。如果确实需要在客户端继续读取，就显式标注 `"use client"`，并接受这一段不进服务端渲染。

## 什么时候把边界放在客户端

- 需要和用户输入联动的加载状态。
- 依赖浏览器 API 的重交互组件（图表、编辑器）。
- 首屏不是关键路径的次要模块。

其余情况优先放在服务端：数据更早到达，骨架屏也更容易做得干净。

## 小结

Suspense 不是「加个 loading」的语法糖，它决定了哪些内容能先流式到达。先按区块拆边界，再决定哪些区块值得搬到客户端。
