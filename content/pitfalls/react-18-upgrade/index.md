---
title: "React 18 升级手记：从并发渲染说起"
date: 2026-11-18
updated: 2026-11-20
column: pitfalls
series: react-18-upgrade
seriesOrder: 0
summary: "一次真实项目升级 React 18 的系列记录：并发渲染改变了什么、Suspense 与 Server Components 怎么配合，以及迁移中失效的写法。"
tags:
  - React
  - 升级
  - 并发渲染
---

## 这个系列写什么

项目从 React 17 升到 18，表面上只是改版本号，实际改动集中在渲染模型上。这个系列把踩过的坑按顺序记下来，一共两章：

- 第一章讲并发渲染带来的行为变化，以及哪些「看起来没问题」的写法在升级后失效。
- 第二章讲 Suspense 边界与 Server Components 的配合方式。

## 适合谁读

- 手上有一个 React 17 项目，准备升级但还没动手。
- 已经在 React 18 上，但遇到渲染顺序、状态撕裂一类「说不清原因」的问题。

## 阅读建议

先看第一章的「三个失效的写法」，如果你的代码里正好有，可以先改掉再升级，能省掉一半的排查时间。
