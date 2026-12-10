---
title: "用 pnpm patch 临时修一个上游依赖的 bug"
date: 2026-12-06
column: techniques
summary: "依赖还没发新版、问题又必须今天修：pnpm patch 的完整流程、补丁文件的写法，以及升级依赖时如何不把补丁弄丢。"
tags:
  - pnpm
  - 依赖管理
  - 技巧
---

## 适用场景

- 上游已经确认是 bug，但新版本还没发布。
- 改动很小（一两行），不值得 fork 整个仓库。
- 需要把修复带进 CI，而不是只在本地 `node_modules` 里手改。

## 操作步骤

1. 生成补丁目录：

```bash
pnpm patch some-lib@1.4.2
```

2. 按提示打开临时目录，改掉有问题的代码。

3. 提交补丁：

```bash
pnpm patch-commit /path/to/temp/dir
```

这一步会在项目里生成 `patches/some-lib@1.4.2.patch`，并把它写进 `package.json` 的 `pnpm.patchedDependencies`。

4. 之后每次 `pnpm install` 都会自动打补丁，CI 上同样生效。

## 补丁文件长什么样

```diff
diff --git a/dist/index.js b/dist/index.js
index 1234567..89abcde 100644
--- a/dist/index.js
+++ b/dist/index.js
@@ -12,7 +12,7 @@
-  const width = window.innerWidth;
+  const width = typeof window === "undefined" ? 0 : window.innerWidth;
```

## 注意点

- 补丁和版本号绑定，升级依赖后要重新确认补丁是否还适用。
- 补丁文件要提交进仓库，否则别人装依赖时不会生效。
- 修完记得给上游提 issue，补丁只是过渡方案。

## 小结

`pnpm patch` 把「临时手改」变成了可提交、可复现的产物。它的定位是过渡：上游修好之后，第一时间把补丁删掉。
