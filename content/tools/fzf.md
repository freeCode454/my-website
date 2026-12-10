---
title: "fzf：命令行里的模糊查找入口"
date: 2026-11-15
column: tools
summary: "fzf 把「找文件、找历史命令、找分支」都变成一次模糊搜索：安装方式、三个最常用的绑定，以及我的日常用法。"
tags:
  - CLI
  - 效率
  - 工具
toolUrl: https://github.com/junegunn/fzf
toolPlatforms:
  - macOS
  - Linux
  - Windows
  - CLI
toolPricing: free
toolOpenSource: true
---

## 一句话定位

`fzf` 是一个通用的命令行模糊查找器：给它一个候选列表，它给你一个可搜索的选择界面。文件、历史命令、Git 分支、进程列表，都可以接进来。

## 上手

```bash
# macOS
brew install fzf

# 启用快捷键与补全
eval "$(fzf --bash)"
```

安装脚本会注入三个常用快捷键：

- `Ctrl + R`：模糊搜索历史命令。
- `Ctrl + T`：把当前目录下的文件路径插入命令行。
- `Alt + C`：模糊搜索目录并直接 `cd` 进去。

## 我常用的场景

- **找文件再打开**：`vim $(fzf)`，比先 `ls` 再复制路径快得多。
- **切分支**：`git checkout $(git branch --all | fzf)`，分支多的时候尤其有用。
- **挑进程**：`kill -9 $(ps aux | fzf | awk '{print $2}')`。

## 优缺点

优点：启动快、几乎不占资源、可组合性强；缺点是默认界面没有语法高亮，需要配合 `bat`、`fd` 这类工具一起用。

## 小结

`fzf` 属于「装了就回不去」的那类工具。它的价值不在功能多，而在于把一堆需要记忆的路径和名字，变成了一个搜索框。
