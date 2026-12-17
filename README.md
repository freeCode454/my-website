# 知新录 · 个人学习知识站

个人学习知识库：踩坑记录、工具与技巧、提示词库、常用工具、学习心得五个栏目。
读者侧全站公开、免登录；仅 `/admin` 保留作者用的在线编辑与保存能力。

## 技术栈

- **Next.js 16（App Router）+ TypeScript**：内容全站 SSG，`proxy.ts` 负责管理区门禁
- **内容**：`content/` 下的 Markdown + frontmatter（口径见 `docs/content-spec-v0.1.md`）
- **搜索**：Pagefind（extended 构建，`<html lang="zh-CN">` 驱动中文分词），构建后自动生成索引
- **管理区**：`ADMIN_PASSWORD` + `AUTH_SECRET` 加密 Cookie；保存走 GitHub Contents API（sha 乐观锁）
- **部署**：阿里云服务器自建（Caddy 自动 HTTPS + systemd 常驻 + GitHub webhook / 定时器自动重建）；Vercel 为备选方案
- **统计**：Vercel Web Analytics（仅生产环境渲染）

## 本地启动

要求 Node.js 22 LTS（见 `package.json` 的 `engines`）。

```bash
npm ci
npm run dev
```

打开 <http://localhost:3000>。读者侧页面不需要任何环境变量。

需要在本地调试 `/admin` 时，复制环境变量示例并填写（不要把真实值提交到仓库）：

```bash
cp .env.example .env.local
```

`npm run dev` 不会生成 Pagefind 索引（搜索依赖构建产物），搜索验收请用 `npm run build` 后 `npm start`。

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 开发服务器（不含搜索索引） |
| `npm run build` | 内容校验 → 类型/构建 → `postbuild` 生成并检查 Pagefind 索引 |
| `npm start` | 运行生产构建 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check:content` | 内容规范机器校验（slug、目录、seriesOrder 等） |
| `npm run check:serialize` | frontmatter 序列化往返校验 |
| `npm run build:search` | 仅重建 Pagefind 索引（需先 `next build`） |
| `npm run check:search` | 校验索引页数与语言（zh-cn） |

## 内容结构

```
content/
  <column>/<slug>.md                 # 独立文章
  <column>/<series>/index.md         # 系列总览（seriesOrder: 0）
  <column>/<series>/NN-<chapter>.md  # 系列章节（seriesOrder 与 NN 一致）
```

图片放在 `public/images/<column>/<slug>/`，走本地 Git，不经过 `/admin`。
`draft: true` 的文件不生成页面、不进 sitemap 与搜索索引。

## 后台使用（/admin）

1. 在服务器 `/etc/my-website.env`（本地调试用 `.env.local`）配置 `ADMIN_PASSWORD`、`AUTH_SECRET`（≥ 32 字节随机串）。
2. 创建 GitHub **fine-grained token**：仅选中本仓库，权限 `Contents: Read and write`，
   配置到 `GITHUB_TOKEN`；同时配置 `GITHUB_OWNER`、`GITHUB_REPO`、`GITHUB_BRANCH=master`。
3. 打开 `/admin`，输入密码登录（12 小时有效）。
4. 内容列表按栏目/系列分组；点击文件进入编辑，或「新建文章」（仅独立文章）。
5. 保存 = 一次 GitHub 提交，**不等于上线**：云服务器由 GitHub webhook（或定时器）触发重建，约 1–3 分钟后自动上线（Vercel 方案同理）。
   若两人/多标签页同时编辑，后保存者会收到 409 冲突提示（不自动合并）。
6. 正文上限 1 MB（约 10 万中文字符），超过请走本地 Git。

## 部署（当前方案：阿里云服务器自建）

**主方案**：阿里云服务器（Ubuntu 22.04/24.04 LTS）+ 自购域名，Caddy 自动 HTTPS、systemd 常驻、`/admin` 保存或 push 后经 GitHub webhook（或 3 分钟定时器）拉取并重建上线。
完整分步操作见 [`docs/deploy-guide-cloud.md`](docs/deploy-guide-cloud.md)，配套文件在 [`deploy/`](deploy/)：

- `deploy/deploy.sh`：部署/更新/回滚脚本（`--rebuild`、`--ref=<commit>`，flock 防并发，fast-forward only）
- `deploy/webhook-server.mjs` + `deploy/my-website-webhook.service`：GitHub push webhook 监听器（HMAC-SHA256 校验 secret，只接受 master）
- `deploy/my-website-deploy.service` / `.timer`：备选的定时轮询自动更新
- `deploy/my-website.service`：`next start` 常驻（127.0.0.1:3000）
- `deploy/Caddyfile.example`、`deploy/env.example`、`deploy/webhook.env.example`

要点：环境变量为 `/etc/my-website.env` 中 7 项（`SITE_URL`、`AUTH_SECRET`、`ADMIN_PASSWORD`、`GITHUB_TOKEN`、`GITHUB_OWNER`、`GITHUB_REPO`、`GITHUB_BRANCH=master`）；Node.js 22.x；构建命令 `npm run build`（`postbuild` 执行 Pagefind 索引与校验）；`public/pagefind/` 是构建产物不入库。

**备选方案（Vercel）**：仍可使用，步骤见 [`docs/deploy-guide.md`](docs/deploy-guide.md)（标注为备选，不再作为默认上线路径）。

## 文档

- `docs/deploy-guide-cloud.md`：云服务器（阿里云）部署操作清单（当前主方案）
- `docs/deploy-guide.md`：Vercel 部署操作清单（备选方案）
- `docs/architecture-v0.1.md`：平台架构（路由、搜索、鉴权、在线编辑、部署）
- `docs/acceptance-checklist-v0.1.md`：上线验收清单
- `docs/content-spec-v0.1.md`：内容规范（frontmatter 与写作口径）
