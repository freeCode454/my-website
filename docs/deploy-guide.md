# 上线部署操作清单（Vercel · 备选方案）

> **当前主方案已改为阿里云服务器自建部署**：见 [`deploy-guide-cloud.md`](deploy-guide-cloud.md) 与仓库 `deploy/` 目录（Caddy + systemd + GitHub webhook / 定时器）。
> 本文保留作为**备选方案**（想用 Vercel 零配置部署时）与技术对照，不再作为默认上线路径。

- 适用版本：`master` 分支当前代码（Next.js 16 + Pagefind + `/admin` 在线编辑）
- 目标：把 `freeCode454/my-website` 部署到 Vercel Hobby（免费版），先用 `*.vercel.app` 域名跑通，后续可再绑自定义域名
- 预计耗时：首次 10–15 分钟（首次构建约 1–3 分钟）
- 安全提醒：本文不包含任何真实密钥。所有密钥由你在本机生成并直接填进 Vercel，**不要发到聊天、不要提交进仓库、不要加 `NEXT_PUBLIC_` 前缀**

---

## 0. 开始前确认

| 项目 | 要求 |
| --- | --- |
| GitHub 仓库 | `freeCode454/my-website`，远端默认分支为 **`master`** |
| 仓库可见性 | 建议 Private（草稿源文件与提交历史不提前公开）；无论哪种，Vercel GitHub App 都必须被授权访问该仓库 |
| Vercel 账号 | 用 GitHub 账号登录即可，选择 Hobby（免费）个人账户 |
| 需要自己准备的三样秘密 | `AUTH_SECRET`、`ADMIN_PASSWORD`、`GITHUB_TOKEN`（生成方式见第 4 步） |

仓库侧已就绪（无需你改动）：

- `package.json` 已声明 `engines.node = 22.x`，`build` 脚本为 `check:content → check:serialize → next build`，`postbuild` 自动生成并校验 Pagefind 索引；
- 不需要 `vercel.json`，也不需要本地安装 Vercel CLI；`.vercel/` 与 `public/pagefind/` 已在 `.gitignore`。

---

## 1. 用 GitHub 登录 Vercel 并导入仓库

1. 打开 <https://vercel.com/login>，选择 **Continue with GitHub**，用 GitHub 账号 `freeCode454` 登录并授权（首次会自动创建 Hobby 个人账户；若让你选 Scope，选个人账户，不要新建 Team）。
2. 进入 Dashboard → **Add New… → Project**。
3. 首次使用会要求安装 **Vercel GitHub App**：
   - 点 Install / Configure；
   - Repository access 选 **Only select repositories**，只勾选 `freeCode454/my-website`；
   - 保存并回到 Vercel。
   - 如果列表里看不到仓库：去 GitHub → Settings → Applications → Installed GitHub Apps → Vercel → Configure，把 `my-website` 加进授权范围。
4. 在 Import Git Repository 列表中选择 `freeCode454/my-website` → **Import**。
5. 在配置页按下表填写（其余保持默认）：

| 配置项 | 填写/选择 | 说明 |
| --- | --- | --- |
| Project Name | `my-website` | 决定默认域名 `my-website.vercel.app`；若被占用会自动加后缀，**记住最终域名**（第 3 步要用） |
| Framework Preset | `Next.js` | 自动识别；若没识别出来手动选 Next.js |
| Root Directory | `./` | 仓库根目录 |
| Build Command | 保持默认即可 | Next.js 预设会自动执行 `package.json` 的 `build` 脚本（即 `npm run build`），其 `postbuild` 会跑 Pagefind。若你手动打开了 Override，请填 `npm run build`，**不要只写 `next build`** |
| Output Directory | 默认 `.next` | 不要改成静态导出；本站的 `/admin` 需要服务端函数 |
| Install Command | 默认（`npm install`） | 无需修改 |
| Node.js Version | `22.x` | `engines` 已声明；项目创建后可在 Settings → Build and Deployment 里核对显示 22.x |

6. **先配环境变量再点 Deploy**：在配置页展开 **Environment Variables**，按第 4 步逐项填入（`SITE_URL` 可以先填一个暂定值或等首部署拿到域名后再补，补完要 Redeploy 一次）。
7. 点击 **Deploy**，等待构建完成（约 1–3 分钟）。构建日志里应出现：

   ```text
   > npm run build
     check:content / check:serialize / next build
   > postbuild
   > npm run build:search && npm run check:search
   ✓ Pagefind 索引已生成：...索引 14 个内容页...
   ✓ B-09 索引页数与公开内容一致
   ```

   若日志里没有 `postbuild` / Pagefind 步骤，说明 Build Command 被改成了跳过生命周期的命令，改回 `npm run build` 后 Redeploy。

---

## 2. 项目设置核对（Settings）

部署完成后进入项目 → **Settings**，逐项确认（Vercel 控制台菜单文案可能略有更新，以实际界面为准）：

| 位置 | 设置 | 期望值 |
| --- | --- | --- |
| Build and Deployment → Framework Settings | Framework Preset | Next.js |
| 同上 | Root Directory | `./` |
| 同上 | Build Command | 默认（自动读取 `package.json` 的 build）或显式 `npm run build` |
| 同上 | Output Directory | `.next` |
| 同上 | Node.js Version | `22.x` |
| Git | Production Branch | **`master`**（不是 `main`；仓库实际分支是 `master`） |
| Git | Automatic Deployments | 开启（push 到 `master` 自动部署） |
| Git / Environments | Preview Deployments | 建议**关闭**（首版口径；也避免 Preview 出现额外入口） |
| 其他 | Ignored Build Step | 不要配置跳过构建 |

---

## 3. 域名：先用 `*.vercel.app`

1. 首部署完成后，在项目 **Overview / Domains** 看到生产域名，例如 `https://my-website.vercel.app`（重名时形如 `https://my-website-xxxx.vercel.app`）。
2. 把**实际域名**（`https://` 开头、**无尾斜杠**）填到环境变量 `SITE_URL`（第 4 步），保存后必须触发一次 **Redeploy**：
   - Deployments → 最新 Production 部署右侧 `⋯` → **Redeploy**。
   - 原因：`SITE_URL` 在构建期写入 canonical、sitemap、robots；环境变量变更不会自动影响已有部署。
3. 暂时不需要自定义域名。以后要绑定自有域名时：
   - Settings → Domains → Add Domain，按提示在域名服务商处配置 DNS，等待验证通过并自动签发 HTTPS 证书；
   - 把 `SITE_URL` 改成 `https://你的域名` 后再 Redeploy 一次，保证 sitemap/canonical 与新域名一致。

---

## 4. 环境变量（Settings → Environment Variables）

| 名称 | 用途 | 值 / 生成方式 | 环境 |
| --- | --- | --- | --- |
| `SITE_URL` | canonical / sitemap / robots / metadataBase 的站点根地址 | 第 3 步拿到的真实地址，如 `https://my-website.vercel.app`，**无尾斜杠** | Production |
| `AUTH_SECRET` | 管理员会话 Cookie `kb_admin` 的 AES-256-GCM 加密密钥（≥ 32 字节） | 本机终端运行 `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`，复制输出 | Production（Preview 如需登录另设不同值） |
| `ADMIN_PASSWORD` | 管理员登录密码（仅作者使用，≥ 20 位随机） | 运行 `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"` 生成，或自己用密码管理器生成 | Production |
| `GITHUB_TOKEN` | `/admin` 读写内容仓库（Contents API） | GitHub fine-grained PAT，生成步骤见下 | **仅 Production**（Preview 不配） |
| `GITHUB_OWNER` | 仓库所有者 | `freeCode454` | Production |
| `GITHUB_REPO` | 仓库名 | `my-website` | Production |
| `GITHUB_BRANCH` | 内容分支，需与 Production Branch 一致 | `master` | Production |

不要在生产配置 `GITHUB_API_BASE`（它只用于本地 mock 冒烟）。

### GITHUB_TOKEN 生成步骤（fine-grained PAT）

1. GitHub 右上角头像 → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**。
2. Token name 任意（如 `my-website-admin`）；Resource owner 选 `freeCode454`。
3. Repository access 选 **Only select repositories** → 只勾 `my-website`。
4. Repository permissions 只给 **Contents: Read and write**（Metadata 会自动变成只读）；不要给 Actions、Administration、Secrets、Webhooks 等权限。
5. Expiration 建议 90 天–1 年，在日历里记下到期提醒；到期前重新生成并更新 Vercel 环境变量。
6. 生成后立即粘贴到 Vercel 的 `GITHUB_TOKEN`（GitHub 只显示一次）。不要写进 `.env.example`、README、聊天或任何提交。

### 配置注意

- 每个变量按环境勾选 **Production**；`GITHUB_TOKEN` 不要勾 Preview。
- 全部是服务端变量，**不要加 `NEXT_PUBLIC_` 前缀**。
- 任何环境变量新增或修改后，都要 **Redeploy** 才会生效。
- 修改 `AUTH_SECRET` 会让已登录的管理员会话全部失效（应急改密码/密钥时同时换 `ADMIN_PASSWORD` 与 `AUTH_SECRET`）。

---

## 5. 开启 Vercel Web Analytics

代码侧已接好：`@vercel/analytics` 的 `<Analytics mode="production" />` 放在根布局，且仅当 `VERCEL_ENV === "production"` 时渲染（Preview 与本地不采集），无需改代码。

1. 打开 Vercel 项目 → 左侧 **Analytics**（Web Analytics）→ 点击 **Enable**。
2. 官方说明启用后的统计路由在**下一次部署**生效：回到 Deployments 对最新 Production 部署点一次 **Redeploy**。
3. 验证：线上打开任意页面 → 浏览器 DevTools → Network 过滤 `insights` 或 `_vercel`，可见脚本请求 200；过一段时间在 Analytics 面板看到 PV/访客数据。

---

## 6. 部署后验收清单（约 10 分钟）

把 `<域名>` 换成你的 `SITE_URL`：

- [ ] **构建日志**：最新 Production 部署 Ready；日志含 `check:content`、`next build`、`Pagefind 索引已生成（14 个内容页）`、`check:search（zh-cn，14 页）`；Node 版本 22.x
- [ ] **页面可用**：`/`、`/pitfalls`、`/techniques`、`/prompts`、`/tools`、`/insights` 与任意文章页返回 200
- [ ] **搜索**：顶栏搜索或 `/search` 输入「提示词」「Suspense」有结果，点击结果 URL 无 `.html` 且能打开
- [ ] **sitemap / robots**：`/sitemap.xml` 返回 200、共 20 条（首页 1 + 栏目 5 + 内容 14），域名是 `SITE_URL`；`/robots.txt` 含 `Disallow: /admin`、`/api/` 与完整 sitemap 地址
- [ ] **404**：访问不存在的路径返回 404 且显示自定义「回到首页」页面
- [ ] **管理区门禁**：未登录访问 `/admin` 跳转到 `/admin/login`；用 `ADMIN_PASSWORD` 登录成功
- [ ] **在线编辑链路**：`/admin` 能看到内容列表（说明 token 正常）→ 打开一篇文章 → 不改内容直接保存 → 提示「已提交到 GitHub，Vercel 将在约 1–3 分钟内自动部署」→ 等 1–3 分钟自动部署后线上内容更新
- [ ] **统计**：Network 有 analytics 请求；Vercel Analytics 面板有数据
- [ ] **缓存头**：静态页响应头含 `x-vercel-cache: HIT`；`/_next/static/*` 含 `immutable`
- [ ] **回滚方案（建议演练一次）**：Deployments → 选上一个成功部署 → `⋯` → Instant Rollback 可立即恢复；内容错误应 `git revert` 后 push（回滚只是临时止损，下次 push 会重新部署最新提交）

---

## 7. Vercel Hobby 免费额度与注意事项

以下为架构文档（2026-12 查询）记录的口径，**以 Vercel 控制台与官网最新说明为准**：

| 项目 | Hobby 额度 | 对本站的影响 |
| --- | --- | --- |
| 用途限制 | 仅个人、非商业 | 接广告/赞助/商业内容需升级或迁移 |
| Fast Data Transfer | 100 GB/月 | 个人站远用不完 |
| CDN 请求 | 约 100 万/月 | 静态页为主，正常访问无压力 |
| 函数调用 | 100 万/月 | 只有 `/admin` 与登录/保存 API 消耗 |
| 部署次数 | 100 次/天 | **每次 `/admin` 保存 = 1 次 GitHub commit = 1 次自动部署**，不要高频连续保存 |
| 并发构建 | 1 | 连续保存会排队；构建中/排队中属正常 |
| 构建分钟 | 约 6000 分钟/月 | 每次约 1–3 分钟，个人写作足够 |
| Web Analytics | 5 万事件/月、30 天留存 | 个人站足够，超限停止收集不计费 |
| 图片优化 | 5000 次变换/月 | 本站用 `public/` 静态图，不消耗 |
| 函数限制 | 最长 300s、2 GB/1 vCPU、请求体 4.5 MB | 编辑器正文限制 1 MB，安全 |

其他注意：

- **中国大陆访问速度**：Vercel 无大陆节点，升级 Pro 也不改变网络路径；上线后请用目标网络实测首页、长文、搜索的访问速度，再决定是否接受。
- **Preview 部署**：首版建议关闭；若开启，不要给 Preview 配可写 `GITHUB_TOKEN`。
- **超出额度**：通常不会按量计费，而是相关功能等待 30 天重置或暂停（以官方说明为准）。
- **仓库可见性**：建议保持 Private，避免 `draft: true` 草稿源文件与历史提前公开。

---

## 8. 常见问题排查

| 现象 | 原因与处理 |
| --- | --- |
| 导入时看不到仓库 | Vercel GitHub App 未授权 `my-website`：GitHub → Settings → Applications → Vercel → Configure，补选仓库 |
| 构建失败 | 看 Deployments 构建日志；本地先跑 `npm ci && npm run build` 复现。常见为内容校验失败（`check:content`）或 Pagefind 页数不一致（`check:search`） |
| 构建日志没有 Pagefind | Build Command 不是 `npm run build`：恢复默认或填 `npm run build` 后 Redeploy |
| push 到 `master` 没触发部署 | 检查 Settings 里 Git 集成与 Production Branch=`master`；在 Vercel 控制台点 Redeploy；确认 GitHub App 仍有仓库权限 |
| sitemap / canonical 还是 `localhost:3000` | 构建时缺少 `SITE_URL`：配置为真实域名后 Redeploy |
| 搜索没结果 / 索引 404 | 确认构建日志包含 `build:search` 与 `check:search`；`npm run dev` 不生成索引，属正常 |
| `/admin` 显示「无法读取内容仓库」 | `GITHUB_TOKEN` 缺失/过期/权限不足，或 `GITHUB_OWNER/REPO/BRANCH` 不对；更新变量后 Redeploy。公开站不受影响 |
| 登录报「服务端未配置 ADMIN_PASSWORD」或 500 | 缺 `ADMIN_PASSWORD`，或 `AUTH_SECRET` 未配置/不足 32 字节；补齐后 Redeploy |
| 保存时提示 409 冲突 | 文件已被其他修改：在编辑器里点「加载最新版本」对比后重存，或二次确认后「以我的版本覆盖」 |
| Analytics 没有数据 | 是否点了 Enable、是否 Redeploy 过、是否访问的是 Production 域名（Preview 不采集） |

---

## 附：仓库侧预检结果（2026-12-15，供核对）

- `package.json`：`engines.node = 22.x`；`build` / `postbuild` 脚本完整，`postbuild` 被 `npm run build` 自动触发；
- 无 `vercel.json`（与架构文档 6.2 一致：依赖 Vercel 原生 Next.js 预设，无需项目关联文件）；
- `next.config.ts` 为空配置（无 `output: export`、无忽略类型检查）；
- `.gitignore` 已包含 `node_modules/`、`.next/`、`.vercel/`、`public/pagefind/`、`.env*`（保留 `.env.example`）；
- README 已包含部署概述并链接本文档；
- 环境变量清单与 `.env.example` 一致：`SITE_URL`、`AUTH_SECRET`、`ADMIN_PASSWORD`、`GITHUB_TOKEN`、`GITHUB_OWNER`、`GITHUB_REPO`、`GITHUB_BRANCH`（`GITHUB_API_BASE` 仅本地 mock 使用，生产不配）。
