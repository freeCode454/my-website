---
title: "Next.js 16 cacheComponents 初体验与踩坑"
date: 2026-12-04
updated: 2026-12-05
column: pitfalls
summary: "试了一周 Next.js 16 的 Cache Components：哪些写法被默认缓存、哪些需要显式声明，以及它和纯静态站点的取舍。"
tags:
  - Next.js
  - 缓存
  - 排错
---

## 背景

Next.js 16 提供了 Cache Components，把「哪些内容可以缓存、缓存多久」交给开发者显式声明。官方文档说它能减少重复渲染，对内容站听起来很合适，于是我拿一个纯静态的知识库试了一周。

## 打开之后发生了什么

打开开关后最直观的变化是：没有显式声明的部分会被当成动态内容，页面不再默认静态化。对一个「全部公开、构建时一次生成」的知识库来说，这等于凭空多了一层缓存心智负担。

### dynamicParams 不可用

这是最直接的一处冲突：启用 Cache Components 后，动态路由不再支持 `dynamicParams = false`，未知路径会走按需渲染。而我的内容站希望「只有内容目录里存在的路径才可访问，其余一律 404」。

```ts
// 纯静态站点需要这一行来拒绝未生成的路径
export const dynamicParams = false;
```

### 缓存边界要显式声明

要恢复原来的静态行为，需要给每个读取内容的地方加上缓存声明。改动面覆盖了内容读取、渲染管线与路由三处，收益却只是「行为和默认静态一致」。

## 我最终的选择

关掉 Cache Components，保留默认的纯静态生成：

- 内容在构建期全部生成为静态 HTML，运行时不做任何渲染。
- 路由白名单由 `generateStaticParams` + `dynamicParams = false` 保证。
- 需要更新时重新部署即可，Vercel 的构建缓存已经足够快。

## 小结

Cache Components 适合「同一页里既有静态部分又有实时数据」的应用；纯内容站用它属于反向优化。等后面真有了需要按请求变化的数据，再回头评估也不迟。
