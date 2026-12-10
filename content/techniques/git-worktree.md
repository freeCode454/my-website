---
title: "git worktree：同时维护两条分支的省心姿势"
date: 2026-11-23
column: techniques
summary: "不用反复 stash 也能在两条分支之间切换：用 git worktree 开第二个工作目录，配合固定命名与清理习惯。"
tags:
  - Git
  - 工作流
  - 技巧
---

## 为什么不用 stash

`git stash` 适合「手头改动很小、马上回来」的情况。一旦要长时间在另一条分支上做事，stash 会变成一个没人记得的堆栈，回到原分支时还得回忆当初 stash 了什么。

## 基本用法

```bash
# 在当前仓库旁边开一个工作目录
git worktree add ../my-site-hotfix hotfix/header

# 查看已有工作目录
git worktree list

# 用完删除（目录与登记信息一起清掉）
git worktree remove ../my-site-hotfix
```

## 我的习惯

- **目录名带分支语义**：`../项目名-分支名`，一眼能看出里面是哪条分支。
- **只给长任务开 worktree**：十分钟内能回来的改动，直接 stash 更省事。
- **定期清理**：`git worktree prune` 清掉已经不存在的目录登记。

## 注意事项

- 同一个分支不能在两个 worktree 里同时检出，Git 会直接拒绝。
- worktree 里的 `node_modules` 需要各自安装；可以用共享缓存减少耗时。
- 删除目录前确认没有未提交改动，否则会一起丢掉。

## 小结

worktree 的价值不是「更快的切换」，而是让两条分支都有完整的工作环境。把它用在需要长时间并行的任务上，切换成本几乎为零。
