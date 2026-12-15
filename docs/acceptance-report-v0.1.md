# 个人学习知识站 · 验收报告（轮次 1）

- 版本：v0.1
- 验收时间：2026-12-11 20:08–20:30（本机时间）
- 验收基准：commit `2761c8b`（`master`，与 `origin/master` 同步，fetch 后无 ahead/behind）
- 清单版本：`docs/acceptance-checklist-v0.1.md`（v0.1 修订版，共 85 条）
- 验收方式：本地自动化（构建/内容脚本/HTTP 爬取/CDP 浏览器操作）+ 仓库自带 `/admin` mock 冒烟；**未修改任何业务代码**
- 环境：Windows 10.0.26300 x64；Node.js v24.18.0（本地；`engines` 声明 22.x，未在 22.x 复验）；npm 11.16.0；Next.js 16.5.1；Chrome 158.0.8127.108；Edge 158.0.4370.61；GitHub mock（`scripts/mock-github-server.mjs`，127.0.0.1:4010）；生产构建本地 serve（127.0.0.1:3100）
- 结论速览：**通过 57 · 失败 2 · 需人工确认 26**（合计 85）；另有用户本轮要求的 lint 检查失败（非清单条目，单列 §3.3）。**不建议本轮判定可上线**：A-02 为阻塞项失败，且 17 项阻塞项待人工确认。

## 1. 结果总览

| 区块 | 通过 | 失败 | 需人工确认 | 合计 |
| --- | --- | --- | --- | --- |
| 1 构建与静态检查（B） | 11 | 0 | 0 | 11 |
| 2 功能验收（F） | 23 | 0 | 2 | 25 |
| 3 响应式与兼容（R） | 7 | 1 | 2 | 10 |
| 4 性能基线（P） | 5 | 0 | 6 | 11 |
| 5 可访问性基础（A） | 5 | 1 | 1 | 7 |
| 6 上线前清单（L） | 4 | 0 | 10 | 14 |
| 7 发布回归流程（G） | 2 | 0 | 5 | 7 |
| **合计** | **57** | **2** | **26** | **85** |

附加检查（不在清单 85 条内，按本轮任务要求执行）：`npm run lint` 失败（§3.3）。

## 2. 通过项（57）

### 2.1 构建与静态检查（11/11）

- B-01 干净环境构建：`npm ci && npm run build` 退出码 0（干净复验见 §7；npm EBADENGINE 警告：engines 要求 22.x，当前 v24.18.0）；路由生成 31 个静态页。
- B-02 类型检查：`tsc --noEmit` 退出码 0。
- B-03 内容校验：`check:content` 通过（独立文章 11 / 系列 1 / 章节 2，草稿 1 个未发布）；2 条 `promptVariables` 告警按内容规范口径仅提示、不阻断。
- B-04 站内链接：爬取全站，20 个站内链接目标全部 200（`/admin` 门禁单独验证）。
- B-05 外链可达：站点外链 2 个（`toolUrl`：fzf GitHub、Raycast 官网）抽样均可达；正文外链 0。
- B-06 锚点有效性：12 个内容页 TOC 锚点全部命中；全站 173 个页内/跨页锚点全部有效，无重复 id。
- B-07 图片引用：N/A —— `public/images/` 无资源、正文无图片引用（记通过，样本缺失）。
- B-08 draft 排除：`node-version-migration` 公开 URL 404、构建产物无 HTML、sitemap 无、搜索唯一短语「待补的原生模块」0 命中。
- B-09 Pagefind 页数：索引 14 页 = 文章 11 + 系列总览 1 + 章节 2，语言 `zh-cn`；构建产物中带 `data-pagefind-body` 的 HTML 恰为 14 个。
- B-10 aliases：N/A —— 当前无 `aliases` 配置。
- B-11 长文预算（记录）：最长页 `/pitfalls/nextjs-window-not-defined`，HTML 53.0 KB（未压缩）/ gzip 10.4 KB / brotli 8.1 KB（正文约 2,027 字；仓库无 10 万字样本）。

### 2.2 功能验收（23/25）

- F-01 栏目聚合：首页含 5 栏目入口，顺序为 踩坑记录 → 工具与技巧 → 提示词库 → 常用工具 → 学习心得。
- F-02 最新内容时间线：首页展示 10 条最新内容（符合 10–20），链接均可达。
- F-03 栏目页：5 个栏目页均 200，列表含全部非 draft 条目，draft 不在列表。
- F-04 三种内容形态：12 个内容页 + 系列总览 + 2 章节正常渲染；各页单 `h1`，元信息齐全。
- F-05 左侧目录：仅收 `##/###` 两级；TOC 锚点逐条命中，无重复 id。
- F-06 目录联动与阅读进度：滚动至第 2/第 6 个标题时 `aria-current` 精确匹配（两处复测 `match: true`）；顶部进度条 `scaleX` 0.58 → 0.99 随滚动更新。
- F-07 字号切换：`A−/A＋` 16px → 18px，下限 14px 时按钮 `disabled`；数值 `aria-live` 同步（18px/14px）。
- F-08 衬线切换：正文 `--body-font-family` 切至 `var(--font-serif)`，`aria-pressed` 同步。
- F-09 提示词复制：prompts 页面每代码块含复制按钮（非 prompts 页面 0 个）；点击后复制内容与代码块一致（Windows 剪贴板将 LF 规范化为 CRLF：322 → 342 字符，字符语义等价；按钮反馈「已复制」）。
- F-10 系列章节导航：系列总览含 2 章清单；首章仅「下一章」、次章有「上一章」，顺序与 `seriesOrder` 一致。
- F-11 搜索入口：头部按钮打开 `pagefind-modal`，`/` 快捷键同样打开，`aria-expanded` 同步为 true。
- F-12 中文查询验收集（抽测）：`水合` 7 条、`缓存` 2 条、`React` 4 条、`React 18 升级` 3 条；各查询前 3 条含目标页，结果 URL 无 `.html` 后缀。
- F-13 搜索负例：结果不含 `/admin` 与栏目根 URL；draft 唯一短语 0 命中。（`管理员登录` 查询返回 3 篇正文相关页，属 Pagefind 分词相关性边界，非路径泄露，见 §6.4。）
- F-14 索引懒加载：文章页空闲时 `/pagefind/` 请求 0；打开搜索仅加载组件 45.4 KB，未提前拉索引分片。
- F-16 管理区门禁：未登录 `/admin` → 307 `/admin/login?next=…`；登录页 200 且带 `X-Robots-Tag: noindex`；未登录 `POST /api/admin/save` 401（smoke）。
- F-17 内容文件列表：mock 登录后按栏目/系列分组展示（独立文章 + 系列 index + 章节）。
- F-18 编辑表单：编辑页正常渲染；未知字段 `customField` 被识别并原样保留（smoke）。
- F-19 保存与格式：提交信息 `content: update demo-post`；不改内容保存后 mock 文件逐字节一致；`check:serialize` 对 15 篇内容文件往返逐字节相同。
- F-21 新建独立文章：新建成功且按规范顺序序列化（title 首行、引号正确、`draft: false` 不写入）；路径已存在返回 422；系列/章节新建不在首版范围。
- F-22 保存 ≠ 上线：保存响应含「Vercel 将在约 1–3 分钟内自动部署」提示。
- F-23 正文大小上限：1,000,001 字正文被拒绝（422/413）。
- F-24 Token 失效处理：错误 token 下 `/api/admin/file` 返回 502 + `code: token_invalid` 与可读中文提示，非 500 白屏。
- F-25 图片上传（v1.1 条件项，按 v1 分支判定）：编辑页无 `input[type=file]`；提示「图片请走本地 Git：public/images/…，首版不提供上传」。

### 2.3 响应式与兼容（7/10）

- R-01 1440px：无横向滚动；桌面双栏与 sticky 目录布局正常（`menuDisplay: none`，目录 `display: block`）。
- R-02 1024px：完整导航（>920px 断点），目录保持桌面形态，无横向滚动。
- R-03 768px：汉堡出现（`menuDisplay: flex`）、目录切折叠（`details display: block`）、正文单栏无溢出。
- R-04 390px：无横向滚动（scrollW = clientW = 390），汉堡与折叠目录可用。
- R-05 320px：无横向滚动、功能不丢失。
- R-06 汉堡菜单：开合正常，`aria-expanded` 同步；Esc 关闭；点击导航跳转后菜单收起（`expandedAfterNav: false`）。
- R-07 移动端目录折叠：`<details>` 默认收起，summary 为「展开目录 · 10 个标题」，展开后锚点跳转正确。

### 2.4 性能基线（5/11）

- P-01 测量口径（记录）：本机无 Lighthouse/axe 环境，改用 CDP 近似（4× CPU 节流 + 150ms RTT + 约 1.6Mbps/0.75Mbps）；Chrome/Edge 各跑一遍，真机口径见 §4 P-02/P-03。
- P-07 图片：N/A —— 无图片资源（记通过，样本缺失）。
- P-08 首屏资源：首页/文章页 First Load JS 传输 146.9 KB（gzip/encoded，8 个 chunk，≤150 KB 预算，余量约 3%）；首屏无搜索索引请求；无字体文件请求（系统 CJK 字体栈）。
- P-09 搜索索引体积：`public/pagefind/` 总体积 623.2 KB（27 个文件，≤5 MB）；打开搜索加载 45.4 KB（≤300 KB）。
- P-11 构建时长：完整构建（check:content → serialize → next build → Pagefind → check:search）约 11 s（≤5 分钟）。

### 2.5 可访问性基础（5/7）

- A-01 键盘导航：首焦点为「跳到主要内容」skip link；Tab 顺序为 skip → 品牌 → 5 导航 → 搜索按钮；focus-visible 轮廓 2px solid；`/` 快捷键聚焦搜索。
- A-03 语义化：`<html lang="zh-CN">`；单 `h1`；header/nav/main/footer 地标齐全；目录 `nav` 带 `aria-label`。
- A-04 控件状态：0 个无名称按钮/链接；`aria-expanded`/`aria-pressed`/`aria-live` 状态与交互同步（见 F-06～F-09、R-06）。
- A-05 图片 alt：N/A —— 无图片（记通过，样本缺失）。
- A-06 动效减弱：模拟 `prefers-reduced-motion: reduce` 后 `transition/animation` 时长约 0s（1e-05s）。

### 2.6 上线前清单（4/14）

- L-02 404：未知路径返回 404 且渲染自定义 not-found（含回首页/栏目链接）；未知 slug 404（`dynamicParams=false`）；`/images/` 返回 308，未被内容路由捕获。
- L-03 sitemap：`/sitemap.xml` 200，条目 20 = 首页 1 + 栏目 5 + 非 draft 内容 14；无 `/admin` `/api` `/search` 与 draft；含 `lastmod`；20 条 URL 全部 200。
- L-04 robots：200；`Disallow: /admin`、`/admin/`、`/api/`；声明 sitemap 完整地址。
- L-12 生产搜索复跑：基于生产构建（`next start`）复跑索引查询，索引页数与公开内容一致、结果可跳转。

### 2.7 发布回归流程（2/7）

- G-01 变更清单：本轮验收对象为阶段二提交（`386a07b`、`8b66c0b`、`0ef2a87`、`d6892ea`、`5ff0bf8`、`2761c8b`）后的 HEAD `2761c8b`。
- G-02 本地全量构建：`npm run build` 全链路通过（含内容校验、序列化校验、Pagefind 生成与一致性检查）。

## 3. 失败项（2 + 附加 1）

### 3.1 A-02（阻塞）文本对比度不达 AA

- 现象：两处小字号次要文本对比度 **4.35:1 < 4.5:1**（WCAG 2.1 AA 普通文本阈值）。
  - 文章页面包屑链接「首页」：13px，`rgb(124, 116, 104)`（token `--ink-3: #7c7468`）于 `#FAF8F4` 背景。
  - 桌面目录标题「本页目录」：12px，同色同背景。
- 其余抽样通过：正文段落 15.24、`h1` 15.24、正文代码 5.19、页脚更新时间 4.54、目录激活项 14.0。
- 复现：打开 `/pitfalls/nextjs-window-not-defined`，在 DevTools 选取上述元素读取 `color` 与有效背景色；或按 WCAG 相对亮度公式计算（本报告测量值由 CDP 注入脚本计算）。
- 影响：站点多处小字号辅助文本使用 `--ink-3`，属 token 级问题；修复应调整 `app/globals.css` 的 `--ink-3`（或仅对小于 18.66px 的文本提高对比），目标 ≥ 4.5:1。**交回样式/前端 Bot 修复，本轮不改代码。**

### 3.2 R-09（非阻塞）触控目标小于 44×44px

- 现象（390×844，`getBoundingClientRect` 实测）：搜索按钮 44×44 达标；其余未达标——
  - 打开菜单 40×40、黑体/衬线 49×29、减小字号 30×26、增大字号 34×26、复制本文链接 30×30、代码块复制 46×31。
- 复现：390px 视口下执行 `[...document.querySelectorAll('button')].map(b => b.getBoundingClientRect())`。
- 说明：条目允许「等效间隔」豁免，但当前尺寸明显偏小，建议增大命中区或增加间距。交回样式/前端 Bot。

### 3.3 LINT-01（附加，用户本轮要求）`npm run lint` 失败

- 结果：退出码 1，**21 errors / 721 warnings**。
- 错误构成：
  - 19 个来自构建产物 `public/pagefind/*.js`（`@typescript-eslint/no-this-alias`）——`eslint.config.mjs` 未忽略该目录（`.gitignore` 不影响 ESLint）。建议 `globalIgnores` 增加 `public/pagefind/**`。
  - `app/admin/(protected)/edit/[...path]/page.tsx:41:12`：`react-hooks/error-boundaries`（Avoid constructing JSX within try/catch）。
  - `components/admin/content-editor.tsx:310:9`：`react-hooks`（Calling setState synchronously within an effect can trigger cascading renders）。
- 复现：`npm run lint`；关键输出如上。
- 影响：`npm run build` 不执行 lint，故不阻断构建；若后续以 lint 作为 CI 门禁会直接失败。交回前端/配置 Bot。

## 4. 需人工确认（26）

### 4.1 功能（2）

- F-15 搜索结果与移动端：结果 URL 跳转正确性已验证；390px 面板的真实触控、键盘弹出遮挡与高亮片段视觉需人工确认。
- F-20 并发冲突 UI：API 层 409（过期 sha、更新后旧 sha）已通过；两标签页冲突提示与「加载最新版本时保留本地草稿」的界面行为未自动化（最新提交 `2761c8b` 专门修复此项），需人工双标签页复验。

### 4.2 响应式与兼容（2）

- R-08 桌面目录 sticky：目录存在且滚动高亮正确；「滚动至文末仍可见」为视觉表现，需人工确认。
- R-10 浏览器矩阵：Chrome 158 与 Edge 158 冒烟通过（无横向滚动、搜索命中、无页面异常）；Firefox、macOS Safari、iOS Safari（Pagefind Web Components、`<details>`、scroll-spy）需人工在对应浏览器验证。

### 4.3 性能（6）

- P-02 首页真机指标：本机 CDP 节流近似 LCP 468 ms / CLS 0 / TTFB 152 ms（达标参考值）；真机 4G 中位与 INP 需人工实测。
- P-03 常规文章页：同上，lab LCP 528 ms / CLS 0；真机与 INP 需人工。
- P-04 10 万字长文指标：仓库当前最长正文约 2,027 字，**无 10 万字样本**；可交互 ≤3.5s、TOC 跳转 ≤300ms 未实测（校验脚本与路由已就绪）。
- P-05 长文滚动表现：无长文样本；Long Task、`content-visibility` 与实际滚动流畅度未实测。
- P-06 长文内存：无长文样本；JS heap ≤100/150 MB 未实测。
- P-10 缓存命中：本地 `x-nextjs-cache: HIT`、`_next/static` 为 `public, max-age=31536000, immutable`；`x-vercel-cache: HIT` 与 CDN TTFB 仅在 Vercel 线上可验。

### 4.4 可访问性（1）

- A-07 自动化门槛：环境未安装 Lighthouse/axe（未联网安装），Lighthouse Accessibility ≥95 与 axe 0 critical/serious 需在 CI 或人工 DevTools 中执行；本次已自动抽查语义、名称、对比度与 reduced-motion。

### 4.5 上线前与发布流程（15）

- L-01 HTTPS/混合内容：需在生产域名验证证书、http→https 与 Admin Cookie `Secure`。
- L-05 Analytics：本地未渲染（符合预期）；需部署后确认仅 Production 注入且面板有数据。
- L-06 环境变量：`SITE_URL`、`AUTH_SECRET`、`ADMIN_PASSWORD`、`GITHUB_TOKEN/OWNER/REPO/BRANCH` 需在 Vercel 逐项核对；本地 mock 已覆盖读取路径。
- L-07 仓库可见性与历史安全：需在 GitHub 侧确认可见性决策与历史提交无敏感信息。
- L-08 回滚演练：需在 Vercel 控制台执行 Instant Rollback + `git revert` 流程并记录耗时。
- L-09 域名与 canonical：本地构建未设 `SITE_URL`，canonical/sitemap 主机为 `http://localhost:3000`；生产域名、DNS 与 `SITE_URL` 一致性需人工验证。
- L-10 Vercel 项目设置：GitHub App 授权、Production Branch `master`、Node 22.x、Build Command `npm run build`（Pagefind 生效）需在 Vercel 核对。
- L-11 内容敏感信息：自动模式扫描仅命中 `.env.example` 占位符（`github_pat_REPLACE_…`），无真实密钥；清单要求的人工抽查 ≥5 篇（含最长篇）未做。
- L-13 中国大陆网络实测：需目标网络实测首页/长文/搜索的 TTFB/LCP 并拍板。
- L-14 部署通知与失败行为：需在 Vercel 确认失败通知与「失败保留上一版本」。
- G-03 冒烟路线完整执行：除 10 万字长文与部署后线上核对外的步骤已自动覆盖；完整路线需发布时人工执行。
- G-04 定向回归：本轮为发布前验收，按映射表的分类型回归需在后续发布流程执行。
- G-05 部署后线上验证：需在 Vercel 部署完成后抽查（含 `/admin` 门禁与缓存头）。
- G-06 发布记录归档：待发布时按附录模板归档。
- G-07 异常处置预案：构建失败/内容回退流程需在首次发布时演练确认。

## 5. 阻塞项汇总

- **已失败（阻塞）**：A-02 对比度 4.35:1（面包屑链接、目录标题两处）。
- **待人工确认（阻塞，17 项）**：F-15、F-20、R-10、P-02、P-03、P-04、A-07、L-01、L-05、L-06、L-07、L-08、L-10、L-11、G-03、G-04、G-05。
- 非阻塞失败：R-09（触控目标）；附加 LINT-01。
- 备注：B-01 的「Vercel 同命令构建」与「Node 22 LTS」子项未本地复验，随 L-10/L-06 一并人工确认；B-01 本地干净构建已通过。

## 6. 关键观测与风险备注

1. **环境偏差**：本地 Node 为 v24.18.0，`engines` 声明 22.x；本次构建通过，但未在 Node 22 下复验，Vercel 侧需按 22.x 确认。
2. **SITE_URL 缺省**：构建未设置 `SITE_URL`，canonical 与 sitemap 使用回退值 `http://localhost:3000`；上线前必须配置生产域名（否则 SEO 地址错误），对应 L-09。
3. **剪贴板换行**：Windows 剪贴板会把 LF 规范化为 CRLF（F-09 测试 322 → 342 字符），粘贴到编辑器后语义一致；如要求严格 LF 需在产品层处理。
4. **搜索相关性边界**：Pagefind 无词干/同义词；「管理员登录」等查询会命中正文含相关字的文章（无 URL 泄露、无 draft 命中），属架构已声明的能力边界。
5. **lint 产物污染**：`public/pagefind/**` 为构建产物（`.gitignore` 已忽略）但 ESLint 未忽略，导致 19/21 errors 来自生成文件；建议在 `eslint.config.mjs` 增加 `globalIgnores(["public/pagefind/**"])`。
6. **长文样本缺失**：约 50 篇、单篇最长 10 万字的真实内容尚未迁移进仓库；本轮长文相关性能项只能判定为「需人工确认」。
7. **Admin 冒烟边界**：全程使用仓库自带 mock（`mock-github-server.mjs` + `smoke-admin.mjs`），未接触真实 token；真实 GitHub/Vercel 链路的列表、保存与部署时延需上线联调（L-06/L-10/G-05）。

## 7. 执行记录（关键命令与结果）

```
# 仓库对齐
git fetch origin → master...origin/master（同步，HEAD 2761c8b）

# 构建与静态检查
npm run build      → exit 0（20:08:36 → 20:08:47，约 11 s）
  check:content    → 文章 11 / 系列 1 / 章节 2（草稿 1 未发布）；2 条 promptVariables 告警
  check:serialize  → 15 篇内容文件往返逐字节一致
  next build       → 31 个静态页；内容页 12 + 系列 + 2 章节
  build:search     → 扫描 21 个页面，索引 14 个内容页
  check:search     → Pagefind 1.6.0，zh-cn，14 页，623.2 KB
npm run typecheck  → exit 0
npm run lint       → exit 1（21 errors / 721 warnings，见 §3.3）

# 运行时（生产构建）
node scripts/mock-github-server.mjs 4010
AUTH_SECRET=… ADMIN_PASSWORD=… GITHUB_TOKEN=mock-token … npx next start -p 3100
node scripts/smoke-admin.mjs http://127.0.0.1:3100 http://127.0.0.1:4010
  → 通过 26 项，失败 0 项

# 浏览器（CDP）
Chrome 158 headless：5 个视口 × 首页/文章页；汉堡/Esc/导航收起；
  字号 16→18→14(禁用)、衬线切换；scroll-spy 两处复测；进度条 0.58→0.99；
  Pagefind 直查 4 组中文/英文词 + draft 负例；空载 0 索引请求；
  First Load JS 146.9 KB；CLS 0；LCP 468/528 ms（节流近似）；
  对比度抽样、Tab 焦点链、reduced-motion。
Edge 158 headless：首页/文章页 390/1440 无横向滚动、菜单断点与搜索命中通过。

# 干净复验
npm ci && npm run build → exit 0（20:19:06 → 20:19:58，含依赖重装；npm 报 EBADENGINE 警告：engines 要求 22.x，当前 v24.18.0）
  复验输出与首次一致：草稿 1 未发布、序列化 15 篇逐字节一致、Pagefind 14 页 / zh-cn / 623.2 KB
```

> 说明：浏览器与爬取脚本为本次验收的临时脚本（位于本机临时目录，未入库）；不触碰真实 token/凭据。报告如需复现 A-02/R-09/LINT，请按 §3 中的 DevTools/命令操作。

## 8. 结论与交接

1. 本轮自动化覆盖了清单中所有可本地执行的构建、内容、路由、搜索、管理 mock、响应式与基础可访问性检查；核心链路（构建、SSG、Pagefind、draft 隔离、`/admin` 保存）均通过。
2. **阻塞上线的问题**：A-02 对比度不达标（token `--ink-3` 导致）；另有 17 项阻塞条目需人工确认（部署侧、真机/浏览器侧、长文样本）。
3. **交回修复（不改代码，建议对应 Bot 处理）**：
   - 样式/前端 Bot：A-02（`--ink-3` 对比度）、R-09（触控目标尺寸）。
   - 前端/配置 Bot：LINT-01（`public/pagefind/**` 忽略 + 两处 react-hooks 规则错误）。
4. 修复与人工确认完成后，建议按同一清单执行轮次 2 验收；长文性能项需在迁移 10 万字样本后补测。

---

# 轮次 2 复验记录（定向：A-02 / R-09 / LINT-01 / 自动化门槛）

- 验收时间：2026-12-12 20:57–21:05；生产构建 `next start` 于 `127.0.0.1:3100`，mock GitHub 于 `127.0.0.1:4010`。
- 验收基准 commit：**`a720554`**（`fix(a11y): 调整 insights 强调色满足 WCAG AA（#8c6017）`）。`git fetch` 后 `HEAD = origin/master = a720554`，领先/落后 = 0/0，工作区干净，无需快进。
- 轮次 1 以来的修复提交：`791ef92`（A-02 辅助色）、`4688371`（R-09 触控目标）、`22dcb94`（LINT-01）、`a720554`（insights 强调色）。
- 环境同轮次 1：Windows 10.0.26300 / Node v24.18.0（engines 要求 22.x，EBADENGINE 警告仍在）/ npm 11.16.0 / Chrome 158 headless（CDP）/ axe-core 4.10.2。
- 业务代码未改动；本记录仅追加报告文件。来函将 axe 检查称为 A-06；按清单，axe/Lighthouse 门槛为 **A-07**，A-06 为动效减弱。本轮两者均已覆盖。

## 2-1. 分组结果（本轮定向项）

| 分组 | 条目 | 结果摘要 |
| --- | --- | --- |
| 通过 | R-09 | 390px 下全部目标控件 ≥44×44，移动目录条目高 44px |
| 通过 | LINT-01 | `npm run lint` exit 0（0 errors / 2 warnings） |
| 通过 | A-06 | `prefers-reduced-motion: reduce` 下过渡/动画 = 1e-05s，`scroll-behavior: auto` |
| 通过 | 关键门禁回归 | build / Pagefind / sitemap / robots / draft 隔离 / `/admin` mock 冒烟 26/26 |
| **失败** | **A-02（收窄为代码高亮子项）** | UI 文字全通过；代码高亮 token 有 3 种颜色 4.13–4.34 < 4.5，7 页 25 个节点 |
| **失败** | **A-07（自动化门槛）** | 文章页 axe 2 serious：代码高亮 color-contrast + `.table-wrap` scrollable-region-focusable；Lighthouse 未安装未跑 |

按 85 项清单口径更新：通过 58 / 失败 2（A-02、A-07）/ 需人工确认 25（含 16 项原阻塞待办）。

## 2-2. 失败项（复现命令与关键输出）

### 失败 1：A-02 代码高亮 token 对比度不达标（阻塞，axe 全量扫描新暴露）

文章页 `color-contrast` serious 9 个节点，均为 Shiki `github-light` 主题内联色，在代码底 `#f7f3ea` 上：

| token 颜色 | 用途 | 对比度 | 字号 |
| --- | --- | --- | --- |
| `#6a737d` | 注释 | **4.34** | 13.5px |
| `#d73a49` | 关键字（`const`/`import`/`from`） | **4.13** | 13.5px |
| `#22863a` | 字符串 | **4.17** | 13.5px |

全站 14 个内容页扫描：7 页共 **25 个节点**命中——`/pitfalls/nextjs-window-not-defined` 9、`/pitfalls/react-18-upgrade/01-concurrent-rendering` 5、`/pitfalls/nextjs-16-cache-components` 3、`/techniques/git-worktree` 3、`/techniques/pnpm-patch` 2（#22863a）、`/tools/fzf` 2、`/pitfalls/react-18-upgrade/02-suspense-and-server-components` 1；其余 7 页 0。

清单 A-02 明确要求「代码高亮（github-light）文字对比度同样达标」，故 A-02 仍判失败（面包屑/目录等 UI 文字部分已通过，见 2-3）。

复现：生产构建后打开文章页，注入 axe-core 4.10.2 执行：

```js
await axe.run(document, { resultTypes: ["violations"] })
// → color-contrast [serious] 9 nodes
//   #6a737d on #f7f3ea = 4.34；#d73a49 on #f7f3ea = 4.13
```

修复建议（交内容渲染/前端 Bot）：把 `lib/content/render.ts:205` 的 `rehypePrettyCode` 主题从 `github-light` 换成 `github-light-high-contrast`，或对注释/关键字/字符串三类 token 加深色值后重跑 axe。

### 失败 2：A-07 axe serious ≠ 0（阻塞）

- `scrollable-region-focusable` serious 1 个节点：`.table-wrap`。表格包裹层 `overflow-x: auto`、无可聚焦内容，且 `content-visibility: auto` 使 axe 测得 `clientHeight=0 / scrollHeight=388`；1024 与 390 两个宽度各跑 2 次全部复现。修复建议：`lib/content/render.ts:172` 给包裹层加 `tabindex="0"`（可加 `role="group"` 与 `aria-label`），或对表格取消 `content-visibility`。
- 文章页 axe 汇总：2 serious（color-contrast 9 nodes + scrollable 1 node）；首页、`/pitfalls`、`/insights`、`/search` 均 **0 violations**（passes 41/38/38/41）。
- A-07 的「Lighthouse Accessibility ≥ 95」子项：本机未安装 Lighthouse（`npx --no-install lighthouse` 提示需安装 `lighthouse@13.8.0`），本轮未执行，转人工/安装后补测。

复现：

```js
// 文章页注入 axe-core 4.10.2 后
await axe.run(document, { resultTypes: ["violations"] })
// → scrollable-region-focusable [serious] 1 node: .table-wrap
//   文档内 .table-wrap：overflow-x:auto, tabindex=null, 无可聚焦子元素
```

## 2-3. 通过项（关键证据）

### A-02 主诉（--ink-3 与 insights 强调色）已通过

`--ink-3: #6e665a`（`app/globals.css:15`）；`--cat: #8c6017`（insights）。实测（Chrome CDP，`CSS.forcePseudoState` 强制 hover/visited）：

| 节点 / 组合 | 字号 | 对比度 |
| --- | --- | --- |
| 面包屑「首页」/「踩坑记录」 | 13px | 5.33（hover 5.54，visited 5.33） |
| 目录标题「本页目录」 | 12px | 5.33 |
| 目录条目（非激活） | 13–13.5px | 5.33 / 8.65（激活项 14.00） |
| 文章 meta（发布于/字数/时长） | 13px | 5.57 |
| 页脚链接（默认 / hover） | 13.5px | 8.00 / 5.12 |
| 行内代码 `#9c4a2e` | 14.08px | 5.19 |
| `--ink-3` on paper / card / paper-2 / code-bg / code-inline-bg | — | 5.33 / 5.57 / 4.93 / 5.11 / 4.80 |
| insights `#8c6017` on paper / card / cat-soft pill | — | 5.21 / 5.44 / 4.83 |

axe 全量扫描中 **没有任何 `#8c6017` 相关节点触发** color-contrast（`/insights`、首页均 0 violations）。

### R-09 触控目标（390×844）全部达标

| 控件 | 实测 | 判定 |
| --- | --- | --- |
| 菜单按钮 | 44×44 | ✓ |
| 搜索入口 | 44×44 | ✓ |
| 黑体 / 衬线切换 | 53×44 / 53×44 | ✓ |
| A− / A＋ | 44×44 / 44×44 | ✓ |
| 复制本文链接 | 44×44 | ✓ |
| 代码复制（prompts 文章页 `[data-copy-code]`） | 50×44 | ✓ |
| 移动端目录条目 | 10 条均高 44（宽 324） | ✓ |

页面 `scrollWidth = clientWidth = 390`，无横向滚动。

### LINT-01 通过

`npm run lint` → **exit 0，0 errors / 2 warnings**：`scripts/smoke-admin.mjs:149` `newSha` 未使用；`types/pagefind.d.ts:43` 无效 `eslint-disable`。`public/pagefind/**` 已加入 ignores；两处 react-hooks 错误已消除（编辑页渲染移出 try/catch；草稿读取改用 `useSyncExternalStore`）。

### 构建与关键门禁（回归）

```text
npm run build → exit 0
  check:content   → 文章 11 / 系列 1 / 章节 2（草稿 1 未发布）；2 条 promptVariables 告警
  check:serialize → 15 篇内容文件逐字节一致
  build:search    → 扫描 21 页，索引 14 个内容页
  check:search    → Pagefind 1.6.0，zh-cn，14 页，623.2 KB
```

- sitemap：20 条（1 + 5 + 14），公式一致。
- robots：仅 `Disallow: /admin`、`/admin/`、`/api/`。
- Pagefind 中文命中：水合 7、缓存 2；草稿短语「没做完的 Node 版本迁移」0 命中，无 `node-version-migration` URL。
- `/admin` mock 冒烟 26/26 通过（307 门禁、409 冲突、1MB 上限、逐字节往返、token 失效等；admin 源码改动后回归正常）。
- A-06：reduce 下 `a`/`button`/`article` 的 transition/animation 均为 1e-05s，`scroll-behavior: auto`。

## 2-4. 需人工确认（不变项）

- A-07 的 Lighthouse Accessibility ≥95 子项（未安装 Lighthouse，未执行）。
- 轮次 1 遗留人工阻塞 16 项：F-15、F-20、R-10、P-02、P-03、P-04、L-01、L-05、L-06、L-07、L-08、L-10、L-11、G-03、G-04、G-05。
- 搜索面板 Web Components 的 axe 覆盖不足，仍以 F-11/F-15 人工键盘测试兜底（清单原口径）。

## 2-5. 阻塞项汇总（更新）

- 已清除：R-09（非阻塞）、LINT-01（附加）。
- 仍阻塞：**A-02**（收窄为代码高亮 token 颜色）、**A-07**（`.table-wrap` 键盘可滚动 + Lighthouse 未测），以及上述 16 项人工确认。
- **轮次 2 结论：阻塞未清零，暂不建议上线。** 交回：
  - 内容渲染/前端 Bot：Shiki 主题改用 `github-light-high-contrast`（或加深注释/关键字/字符串三色）→ 重跑文章页 axe。
  - 前端 Bot：`.table-wrap` 加 `tabindex="0"`（或等效键盘可滚动方案）→ 重跑 axe。

---

# 轮次 3 复验记录（定向：A-02 代码高亮 / A-07 表格与可访问名称 / 门禁回归）

- 验收时间：2026-12-15 20:39–20:46；生产构建 `next start` 于 `127.0.0.1:3100`，mock GitHub 于 `127.0.0.1:4010`。
- 验收基准 commit：**`d81ed38`**（`fix(a11y): 字号按钮可访问名称包含可见文本（label-content-name-mismatch）`）。`git fetch` 后 `HEAD = origin/master = d81ed38`，领先/落后 = 0/0，工作区干净，无需快进。
- 本轮核对的 3 个修复提交（均仅改 1 个源文件）：
  - `ccef184`（A-02）：`lib/content/render.ts` 用 Shiki `colorReplacements` 将 github-light 的 `#6a737d→#586069`、`#d73a49→#b31d28`、`#22863a→#116329`、`#e36209→#9a4a06`。
  - `b7e152e`（A-07）：`lib/content/render.ts` 为 `.table-wrap` 增加 `tabindex="0"`、`role="group"`、`aria-label="表格，可横向滚动"`。
  - `d81ed38`：`components/article/reading-controls.tsx` 字号按钮 `aria-label` 改为「减小字号 A−」「增大字号 A＋」。
- 环境同轮次 1/2：Windows 10.0.26300 / Node v24.18.0（engines 22.x，EBADENGINE 警告仍在）/ npm 11.16.0 / Chrome 158 headless（CDP）/ axe-core 4.10.2。
- 业务代码未改动；本记录仅追加报告文件。来函「A-06/A-07」中 axe/Lighthouse 门槛按清单为 **A-07**；A-06（动效减弱）本轮一并抽检。

## 3-1. 分组结果（本轮定向项）

| 分组 | 条目 | 结果摘要 |
| --- | --- | --- |
| 通过 | A-02 | 代码高亮 67 个带色 span、7 种颜色最低 **5.68**；旧色 0 残留；UI 抽检无回归；全站 14 内容页 axe color-contrast = 0 |
| 通过 | A-07（axe 部分） | 22 个页面全量 axe **0 violations**（首页 / 5 栏目页 / 搜索页 / 管理登录页 / 14 内容页）；color-contrast、scrollable-region-focusable、label-content-name-mismatch 均 0；`.table-wrap` 键盘 Tab 可聚焦且焦点可见；字号按钮 AX 名称含可见文本 |
| 通过 | 门禁回归 | lint / build / sitemap / robots / Pagefind / draft 隔离 / `/admin` mock 冒烟 26/26；A-06、R-09 抽检无回归 |
| 需人工确认 | A-07（Lighthouse 子项） | Lighthouse 仍未安装 → Accessibility ≥95 保持人工 |

**85 项总口径更新：通过 59 / 失败 0 / 需人工确认 26（其中阻塞 17：A-07 + 16 项；非阻塞 9）。自动化可验证范围内无失败项。**

## 3-2. A-02 复测（代码高亮 + 无回归）

文章页 `/pitfalls/nextjs-window-not-defined` 全量 token（`#article-body pre code span` 带内联 color，共 67 个 span、7 色；背景 `--code-bg #f7f3ea`）：

| 颜色 | 角色（示例） | 节点数 | 对比度 |
| --- | --- | --- | --- |
| `#005cc5` | 命令/函数（`-rn`/`--include=`） | 8 | 5.68 |
| `#586069` | 注释（替换原 `#6a737d`） | 1 | 5.76 |
| `#6f42c1` | 命令（`grep`/`head`） | 7 | 5.88 |
| `#b31d28` | 关键字/操作符（替换原 `#d73a49`） | 20 | 6.07 |
| `#116329` | 标签/字符串（替换原 `#22863a`） | 2 | 6.68 |
| `#032f62` | 字符串 | 7 | 11.95 |
| `#24292e` | 标识符 | 22 | 13.25 |

- 旧色 `#6a737d`、`#d73a49`、`#22863a`、`#e36209` 页面内 0 处残留；最低 5.68 ≥ 4.5。
- 全站 14 内容页 axe 全量扫描：color-contrast = **0**（轮次 2 为 7 页 25 节点，本轮清零）。
- UI 抽检（无回归）：面包屑「首页」5.33、目录标题「本页目录」5.33、目录条目 14.00 / 8.65 / 5.33、meta 5.57；`--ink-3 #6e665a` on paper / card 5.33 / 5.57；insights `#8c6017` on paper / card / cat-soft = 5.21 / 5.44 / 4.83。

## 3-3. A-07 axe 与可访问性验证

- 全量 axe-core 4.10.2（`axe.run(document, { resultTypes: ["violations"] })`）覆盖 **22 个页面**：`/`、`/pitfalls`、`/techniques`、`/prompts`、`/tools`、`/insights`、`/search`、`/admin/login`、14 个内容页（文章 11 + 系列总览 1 + 章节 2）。结果：**全部 0 violations**（合计 893 项 pass，单页 38–47）；critical / serious / moderate / minor 均为 0（无豁免项）。
- 重点规则：color-contrast 0；scrollable-region-focusable 0；label-content-name-mismatch 0。
- 文章页 390×844 复跑：0 violations；`scrollWidth = clientWidth = 390`。
- `.table-wrap`（文章页 1 处）：`tabindex="0"`、`role="group"`、`aria-label="表格，可横向滚动"`、`overflow-x: auto`。键盘实测：焦点置于上一焦点（代码块 `PRE`）后按 Tab → `document.activeElement` 为 `.table-wrap`，`:focus-visible` 命中，outline `2px solid rgb(53, 89, 216)`、offset 2px（命中 `app/globals.css:163` 的 `:focus-visible` 规则）。
- 字号按钮：可见文本「A−」「A＋」；`aria-label`「减小字号 A−」「增大字号 A＋」均包含可见文本；CDP 无障碍树 role=button、name 同上（所在 group 名「字号」）。
- label-content-name-mismatch 单独 runOnly：violations 0；passes 3 个节点（`.uHr_TW_trigger`、`button[aria-label="减小字号 A−"]`、`button[aria-label="增大字号 A＋"]`）。
- Lighthouse Accessibility ≥95：本机仍未安装（`npx --no-install lighthouse` 提示需安装 `lighthouse@13.8.0`），保持人工 / 安装后补测。

复现：

```js
// 任意页面注入 axe-core 4.10.2 后
await axe.run(document, { resultTypes: ["violations"] })
// → []（22 个页面全部为空；文章页重点规则单独复跑亦为 0）
await axe.run(document, { runOnly: { type: "rule", values: ["label-content-name-mismatch"] }, resultTypes: ["violations", "passes"] })
// → violations: []；passes 含字号按钮 2 个 + 页面搜索触发按钮 1 个
// .table-wrap 键盘验证：聚焦上一焦点后 Input.dispatchKeyEvent Tab
// → activeElement === .table-wrap；matches(':focus-visible') === true；outline: 2px solid rgb(53,89,216)
```

## 3-4. 关键门禁回归（通过）

```text
npm run lint → exit 0（0 errors / 2 warnings：scripts/smoke-admin.mjs:149 newSha 未使用；types/pagefind.d.ts:43 无效 eslint-disable）
npm run build → exit 0
  check:content   → 独立文章 11 / 系列 1 / 章节 2（14 个可索引页面，草稿 1 未发布）；2 条 promptVariables 告警
  check:serialize → 15 篇内容文件逐字节一致
  build:search    → 扫描 21 页，索引 14 个内容页
  check:search    → Pagefind 1.6.0，zh-cn，14 页，623.2 KB
```

- sitemap：20 条（1 + 5 + 14）。
- robots：仅 `Disallow: /admin`、`/admin/`、`/api/`。
- Pagefind 中文命中：水合 7、缓存 2；草稿短语「没做完的 Node 版本迁移」0 命中，无 `node-version-migration` URL。
- `/admin` mock 冒烟：**26/26 通过**（门禁 307、登录 401/200、409 冲突、1MB 上限、逐字节往返、token 失效等）。
- A-06 抽检：`prefers-reduced-motion: reduce` 下 `a`/`button`/`article` 的 transition / animation = 1e-05s。
- R-09 抽检（390px）：菜单 44×44、搜索 44×44、A−/A＋ 44×44、复制本文链接 44×44、黑体/衬线 53×44，无回归。

## 3-5. 需人工确认（26 项）

- 阻塞（17）：A-07 的 Lighthouse Accessibility ≥95 子项（未安装）；F-15、F-20、R-10、P-02、P-03、P-04、L-01、L-05、L-06、L-07、L-08、L-10、L-11、G-03、G-04、G-05。
- 非阻塞（9）：R-08、P-05、P-06、P-10、L-09、L-13、L-14、G-06、G-07。
- 搜索面板 Web Components 的 axe 覆盖不足，仍以 F-11/F-15 人工键盘测试兜底。

## 3-6. 阻塞项汇总（更新）

- 自动化失败项：**0**（轮次 2 的 A-02 代码高亮、`.table-wrap` 可聚焦均已修复；R-09、LINT-01 已于轮次 2 清除）。
- 仍阻塞上线：**17 项需人工确认**（A-07 的 Lighthouse 子项 + 16 项部署 / 真机 / 长文性能人工项）。
- **轮次 3 结论：自动化可验证范围内无阻塞项，暂无代码侧待修项；上线前需完成 17 项人工确认。**
