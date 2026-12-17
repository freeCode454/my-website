# 个人学习知识站 · 验收检查清单

- 版本：v0.1（修订版·云部署口径）
- 日期：2026-12-17（初版 2026-12-10；2026-12-17 部署口径修订）
- 状态：已定稿执行版（2026-12-10 拍板，架构定稿 88,693 字节已核对）——读者鉴权、性能口径、图片上传、变量校验四项结论已落地；部署口径于 2026-12-17 修订为**阿里云服务器自建**（Vercel 转为备选），见 0.3-1、0.3-6
- 决策状态：全站公开（读者侧无鉴权，仅 `/admin` 保留作者鉴权）；性能目标冻结；`/admin` 图片上传推迟 v1.1；`{{变量}}` 校验仅提示不阻断；部署＝阿里云服务器自建（Caddy 自动 HTTPS + systemd 常驻 + GitHub webhook / 定时轮询自动重建），Vercel 转备选；访问统计首版不启用（L-05 记 N/A）
- 目标读者：站主（验收执行人）、平台开发
- 关联文档：`docs/content-spec-v0.1.md`（内容口径，生效中，唯一事实来源）；`docs/architecture-v0.1.md`（平台口径，已定稿；§6 含 2026-12-15 部署口径更新，只读引用）；`docs/deploy-guide-cloud.md`（云服务器部署口径，当前主方案）与 `deploy/`（Caddyfile、systemd unit、deploy.sh、webhook 监听器、env 模板）；`docs/deploy-guide.md`（Vercel 部署，备选方案）；`mockups/`（首页/文章页视觉与交互参考：index.html、article.html、style.css）
- 适用范围：首版上线前的完整验收 + 每次发布前的最小回归；不含像素级视觉走查与文章内容质量评审
- 修订方式：阈值为冻结值，调整须修订本文并记入修订记录；条目编号仅在增删时重排

## 修订记录

| 版本 | 日期 | 说明 |
| --- | --- | --- |
| v0.1（草案） | 2026-12-10 | 初稿：7 区块 91 条，含读者鉴权条件组 |
| v0.1（修订） | 2026-12-10 | 拍板后修订：移除读者侧鉴权（删 6 条、清理全部内联条件口径）；F 组重编号为 25 条，总条目 85；性能阈值冻结；`{{变量}}` 校验定稿；图片上传保留为 v1.1 条件项 |
| v0.1（修订·定稿复核） | 2026-12-10 | 按架构定稿（88,693 字节）复核交叉引用：0.3-1/0.3-4 更新为已核对结论；B-09、L-03、G-05 计数口径统一为「非 draft」；A-03 登录页表述修正；L-06/L-07 文字对齐；编号与条目数不变（85） |
| v0.1（修订·云部署口径） | 2026-12-17 | 部署方案由 Vercel 改为阿里云服务器自建（主方案，Vercel 转备选），按 `docs/deploy-guide-cloud.md` 与 `deploy/` 改写 0.3-1、B-01、F-22、P-07/P-10/P-11、L-01/L-05～L-10/L-13/L-14、G-03～G-07、附录 A，新增 0.3-6（统计首版不启用）；新增 L-15～L-19（自动更新链路、反向代理、进程守护/健康检查/日志、安全组与主机安全、备份）；L 组 14→19，总条目 85→90 |

## 0. 使用说明与口径

### 0.1 执行规则

1. 每轮验收复制本清单到发布记录（issue 或 `docs/releases/`），逐项勾选并记录实测值与证据（截图/日志/命令输出）；不凭印象勾选。
2. 通过标准分三级：
   - **（阻塞）**：未通过不得上线；
   - 无标记项：未通过需登记原因与计划，可由站主豁免；
   - **（条件·v1.1）**：已拍板推迟到 v1.1 的功能；v1 验收只执行其「v1 分支」判据。
3. 判据就低执行：清单与上游文档冲突时，先解决冲突再验收；冻结后以本清单为准。
4. 任何条目标记 N/A 时必须写明原因（如尚无 slug 变更、栏目暂无内容）。
5. 视觉细节以 `mockups/` 为参考；明显偏离（书页风、左侧目录布局、字体切换等）应记入发布记录的遗留项，不占本清单条目。

### 0.2 标记说明

| 标记 | 含义 |
| --- | --- |
| （阻塞） | 不通过 = 不得发布 |
| （条件·v1.1） | 已拍板推迟到 v1.1；v1 只验「不提供入口」分支 |
| （记录） | 需记录实测数值/结论，不设硬门槛 |

### 0.3 已拍板口径（2026-12-10 冻结；2026-12-17 部署口径修订）

1. **部署口径（2026-12-17 修订，替代原 Vercel 口径）**：GitHub 主仓库（`git@github.com:freeCode454/my-website.git`，生产分支 `master`）仍是唯一事实源；生产部署改为**阿里云服务器（Ubuntu 22.04/24.04 LTS）自建**——Caddy 自动 HTTPS 反向代理 → `next start`（systemd 常驻，仅监听 `127.0.0.1:3000`）；`/admin` 保存或本地 push 后由 GitHub webhook（推荐方案 A，`/hooks/deploy` + HMAC 校验）或 systemd timer 每 3 分钟轮询（方案 B）触发 `/usr/local/sbin/my-website-deploy` 拉取、构建、重启并健康检查，约 1–3 分钟上线。步骤与配套文件以 `docs/deploy-guide-cloud.md` 与 `deploy/` 为准；架构文档 §6 已注明该口径更新，Vercel 内容保留为备选方案。原 Vercel 口径下的环境变量清单（7 项）、`npm run build`（含 Pagefind `postbuild`）与「Git 提交后自动重建上线」要求不变。本清单已按新口径更新 L 组、G 组、B-01、F-22、P 组与附录 A（新增 L-15～L-19，L 组 14→19、总条目 85→90）。
2. **读者侧鉴权：不做（已定稿）**。全站公开，与内容规范 §10「全部笔记公开」一致；读者登录/登出路由与读者密码变量已从实现范围移除。仅 `/admin` 保留作者鉴权：`ADMIN_PASSWORD` + `kb_admin` Cookie（12 小时，AES-256-GCM，`AUTH_SECRET` 加密）。本清单已删除相关 6 条验收条目（原 F-03、F-17～F-21，编号已重排）。
3. **`/admin` 图片上传：推迟到 v1.1（已定稿）**。v1 只验收「不提供上传入口 + 文案提示图片走本地 Git」；F-25 为唯一保留的条件项。v1.1 实现后再补充上传落盘、ASCII 文件名、格式与体积校验的验收条目。
4. **`{{变量}}` 一致性校验：已定稿**。按内容规范 §10 执行：仅提示、不阻断构建与保存；架构定稿 2.8/5.6 仍保留「保存前校验」表述，与本口径不一致处以内容规范与本清单为准，架构下次修订时对齐。
5. **性能目标：已定稿冻结**：LCP ≤ 2.5s、CLS ≤ 0.1、INP ≤ 200ms、TTFB ≤ 800ms（4G 真机中位）；10 万字长文可交互 ≤ 3.5s、目录跳转 ≤ 300ms、Long Task（>50ms）≤ 10、JS heap ≤ 100 MB（峰值 ≤ 150 MB）；单图 ≤ 300 KB；首屏 First Load JS ≤ 150 KB（gzip）；搜索索引总体积 ≤ 5 MB（打开首屏 ≤ 300 KB）；构建 ≤ 5 分钟（Pagefind 步骤 ≤ 60s）。放宽或收紧须修订本文并记入修订记录。
6. **访问统计：首版不启用（2026-12-17 随部署口径修订）**。原 `@vercel/analytics` 仅在 `VERCEL_ENV === 'production'` 渲染，云服务器自建下不注入、不生效；首版不接入任何第三方统计，L-05 记 N/A（写明原因）。如后续接入替代统计（Umami / Plausible / GA 等，改 `app/layout.tsx` 一处），须仅生产注入、不阻塞首屏、隐私合规，并补齐验收记录。

## 1. 构建与静态检查

> 目标：任何构建或内容问题都在上线前被拦截；链接、锚点、资源 0 残留。

- [ ] **B-01（阻塞）干净环境构建成功**：`git clean -xdf` 后执行 `npm ci && npm run build`，退出码 0；云服务器上以同一命令（`sudo /usr/local/sbin/my-website-deploy --rebuild` 或直接 `npm run build`）构建成功一次，构建环境 Node.js 22 LTS，部署日志确认 `postbuild` 的 Pagefind 生成与校验执行。
- [ ] **B-02（阻塞）TypeScript 类型检查 0 错误**：`npx tsc --noEmit` 通过；`next.config.ts` 中未开启 `typescript.ignoreBuildErrors`。
- [ ] **B-03（阻塞）内容规范机器校验通过**：`npm run check:content` 退出码 0，覆盖全部约 50 篇：slug 唯一性与保留名 `index`、`column`/`series` 与目录一致、`seriesOrder` 与文件名 `NN-` 序号一致且连续、必填字段与枚举合法。未知字段按告警输出（不阻断，清单逐条登记）；提示词变量一致性仅提示、不阻断（见 0.3-4）。
- [ ] **B-04（阻塞）站内链接 0 死链**：全库站内链接均为根路径、无 `.md` 后缀、无相对路径（内容规范 6.2）；每条链接目标存在（栏目页/文章/系列/章节/系统路由）；脚本或爬虫扫描结果 0 失效。
- [ ] **B-05 外链可达性**：全部 `https://` 外链经脚本批量检测，0 个 4xx/5xx；因反爬返回 403/429 的写入允许清单并人工确认；不使用短链（内容规范 6.2.6）。
- [ ] **B-06（阻塞）锚点有效性**：每篇文章 TOC 锚点、站内跨文章 `#锚点` 链接逐条校验：目标 id 存在，生成规则与 `github-slugger` 一致；同一篇内标题文本不重名（内容规范 6.3）；失效数 0。
- [ ] **B-07（阻塞）图片引用完整**：正文引用的图片全部存在于 `public/images/<column>/<slug>/`；`alt` 全部非空；重要图片已本地化、不依赖外链（内容规范 6.2.5）；文件名符合 ASCII `NN-描述.png` 形式。
- [ ] **B-08（阻塞）draft 不发布**：在测试分支将任一篇标记 `draft: true` 后构建：该篇公开 URL 404、不出现在首页/栏目页列表、不在 sitemap 与搜索索引中；恢复 `draft: false` 后重新出现。
- [ ] **B-09（阻塞）Pagefind 索引页数一致**：构建日志中 Pagefind 索引页数 = 非 draft 文章 + 系列总览 + 章节的数量（不含首页、栏目页、搜索页、管理页）；不一致视为构建失败（架构 3.6）。
- [ ] **B-10 aliases 跳转正确**：如本次存在 slug 变更：旧路径 301/308 到新地址，且别名不与保留路由或其他内容 URL 冲突。尚无变更记录时记 N/A。
- [ ] **B-11（记录）长文构建预算**：逐篇记录最长文（约 10 万字）构建后 HTML 体积；超过未压缩 1 MB 或 Brotli 后 250 KB 时写入构建日志告警，并在发布记录登记是否触发拆系列评估（架构 2.7）。

**本块通过标准**：B-01～B-09 全部通过（B-10 视变更、B-11 记录数值）。

## 2. 功能验收

> 目标：首版功能全部可用且与内容规范/架构定稿口径一致。全站公开（读者侧无鉴权）；仅 F-25 为 v1.1 条件项。

### 2.1 首页

- [ ] **F-01（阻塞）栏目聚合**：首页展示 5 个栏目入口，顺序固定为 踩坑记录 → 工具与技巧 → 提示词库 → 常用工具 → 学习心得；每个入口链接到对应 `/pitfalls` 等栏目页，均返回 200。
- [ ] **F-02（阻塞）最新内容时间线**：跨栏目最新非 draft 文章按 `date` 倒序展示 10–20 篇；每条含标题、所属栏目、日期，点击可达正确文章；若保留 mockup 的栏目筛选 pill，筛选结果与该栏目一致且不影响主列表。

### 2.2 栏目页

- [ ] **F-03（阻塞）5 个栏目页正确**：`/pitfalls` `/techniques` `/prompts` `/tools` `/insights` 均 200；列表仅含非 draft 条目；系列显示章节数；排序规则（`date` 或 `seriesOrder`）在同类内容内一致；栏目为空时有明确空态文案而非报错。

### 2.3 文章页

- [ ] **F-04（阻塞）三种内容形态渲染**：独立文章、系列总览、系列章节均可打开；标题、日期/更新时间（`updated` 存在时显示）、栏目、标签、正文正确；系列总览含章节清单与阅读顺序，不重复章节正文。
- [ ] **F-05（阻塞）左侧目录**：目录只收 `##` / `###` 两级，条目文本与正文标题一致；点击每条跳转到正确锚点；锚点 URL 可直接分享并定位。
- [ ] **F-06 目录联动与阅读进度**：滚动正文时当前小节在目录中高亮（scroll-spy），与视口所在章节一致（±1 节）；页面显示阅读进度且随滚动更新（与 mockups/article.html 对齐）。
- [ ] **F-07 字号切换**：`A−` / `A＋` 按档位调整正文字号，当前字号数值同步显示；到达最大/最小档时按钮不再生效且无报错；数值变化带 `aria-live` 播报。跨页记忆为增强项，首版不要求（mockup 未实现）。
- [ ] **F-08 衬线/黑体切换**：黑体/衬线两态即时切换正文（含正文内代码块周边排版不破版）；刷新后回到默认态可接受，跨页记忆首版不要求。
- [ ] **F-09（阻塞）提示词一键复制**：`prompts` 栏目每个 `text` 代码块提供复制按钮；复制内容与代码块文本逐字一致（含 `{{变量}}`、换行、空行）；复制成功有可视或可读反馈；其他栏目不出现该按钮或明确不启用。
- [ ] **F-10 系列章节导航**：系列章节页按 `seriesOrder` 生成上一篇/下一篇，首尾章不显示可跳转的越界链接；公开系列页的章节清单、上下篇只基于非 draft 章节。

### 2.4 站内搜索

- [ ] **F-11（阻塞）搜索入口可用**：头部搜索入口可打开 Pagefind 搜索面板并正常输入；`/` 快捷键在非输入态聚焦搜索（mockup 行为）；若保留首页 hero 搜索框，提交后打开搜索并带入关键词；若实现独立 `/search` 页则一并验证。
- [ ] **F-12（阻塞）中文查询验收集**：按架构 3.6 验收集执行：单概念（分布式/虚拟内存/水合/提示词）、多词（Raft 选举、Next.js 水合、代码审查 提示词）、系列名（React 18 升级、Suspense）、英文（Suspense、Server Components、GitHub）。判据：每条常见查询前 3 条结果含目标页；样本词若与迁移后实际内容不符，以站内真实高频词替换并记录（类型必须覆盖：单概念/多词/英文）。
- [ ] **F-13（阻塞）搜索负例**：`/admin` 页面、栏目页标题、首页内容不出现在结果中；draft 文章不出现在结果中（可造一条 draft 验证）。
- [ ] **F-14（阻塞）索引懒加载**：首屏及搜索框未打开前，Network 面板无 `/pagefind/` 索引分片请求；打开搜索后才加载索引；组件 UI JS 允许懒加载但不阻塞 LCP。
- [ ] **F-15（阻塞）搜索结果与移动端**：点击结果跳转到正确页面与锚点；搜索结果高亮片段可读；390px 宽度下搜索面板可用（触控、键盘弹出不遮挡输入、结果可滚动）。

### 2.5 `/admin` 在线编辑

- [ ] **F-16（阻塞）管理区门禁**：未登录访问 `/admin` 及子页 302/307 到 `/admin/login`（登录页本身除外）；未登录 `POST /api/admin/save` 返回 401 JSON；管理页 meta/`X-Robots-Tag` 为 noindex。
- [ ] **F-17（阻塞）内容文件列表**：登录后按栏目/系列分组展示仓库 `content/` 下全部 `.md`；数量与仓库一致；系列显示 `index.md` 与章节。
- [ ] **F-18（阻塞）编辑表单完整**：覆盖全部通用字段 + 当前栏目专属字段；枚举为下拉、日期为日期选择器、数组为可增删行；既有文章 slug 只读；正文为等宽 `textarea`（或增强编辑器）；加载含未知字段的文件时原样保留并显示告警（内容规范 4.4-7）。
- [ ] **F-19（阻塞）保存提交与格式一致**：保存后 GitHub 出现一次提交（信息形如 `content: update <slug>`）；保存文件与内容规范 4.4 一致：字段固定顺序、数组块状写法、日期不加引号、必要引号规则正确。往返测试：对已按规范迁移的文章不做修改直接保存，git diff 应为空（逐字节一致）。
- [ ] **F-20（阻塞）并发冲突**：两个标签页编辑同一文件，A 先保存后 B 保存返回 409 并提示「文件已被其他修改」；B 的草稿保留（localStorage + 内存）；「加载最新版本」可用；「以我的版本覆盖」需二次确认后才重新提交；系统不做自动合并。
- [ ] **F-21（阻塞）新建独立文章**：选栏目 + slug 可新建 `content/<column>/<slug>.md`，字段校验与构建期同 schema；路径已存在时返回 422 并提示「换 slug 或编辑既有文件」；新建系列/章节不在首版范围（界面不提供或明确提示走本地 Git）。
- [ ] **F-22（阻塞）保存 ≠ 上线提示**：保存成功后 UI 明确提示「已提交到 GitHub，Vercel 将在约 1–3 分钟内自动部署」（当前实现文案沿用架构口径，语义为「已提交，部署中」，不显示「已发布」）；云服务器方案下由 GitHub webhook 或 timer 触发重建，部署完成后线上内容才更新（配合 L-15、G-05 验证一次）；若后续文案改为「云服务器」表述，按同一判据验收。
- [ ] **F-23（阻塞）正文大小上限**：正文 > 1 MB 时保存被拒绝并提示走本地 Git（422/413 带可读信息）；用最长文（约 10 万字 ≈ 300 KB）实际编辑并保存成功一次。
- [ ] **F-24 GitHub Token 失效处理**：在本地或临时环境模拟 token 缺失/失效，`/admin` 列表与保存显示可读错误（提示需更新 `GITHUB_TOKEN`）而非 500 白屏；恢复后功能正常，公开站不受影响。
- [ ] **F-25（条件·v1.1）图片上传**：已拍板推迟到 v1.1。v1 验收判据：`/admin` 不提供上传入口，界面文案明确说明图片走本地 Git（落到 `public/images/<column>/<slug>/`）；v1.1 实现后再补充上传落盘、ASCII 文件名、格式与体积校验的验收条目。

**本块通过标准**：F-01～F-05、F-09、F-11～F-24 全部通过；F-25 按 v1 分支（不提供入口 + 文案）判定；F-06～F-08、F-10 未通过需登记。

## 3. 响应式与兼容

> 目标：4 个指定断点布局完整（任务口径 390/768/1024/1440；mockup 内部断点为 1024/920/760/480，布局行为以 mockup 为准）。

- [ ] **R-01（阻塞）1440px**：1440×900 下首页、栏目页、文章页无横向滚动（`scrollWidth == clientWidth`）；左侧目录与正文双栏正常，sticky 目录不遮挡正文。
- [ ] **R-02（阻塞）1024px**：1024×768 下布局完整、无重叠；导航形态与断点规则一致（>920px 完整导航）；目录保持桌面形态。
- [ ] **R-03（阻塞）768px**：768×1024 下出现汉堡导航；文章目录折叠为顶部「展开目录」入口；正文单栏无溢出。
- [ ] **R-04（阻塞）390px**：390×844 下所有页面无横向滚动；内容不截断；目录折叠、汉堡导航可用；代码块允许自身横向滚动。
- [ ] **R-05 320px 极限宽度**：320px 或 200% 缩放下等效宽度下无横向滚动、无功能丢失；表格可横向滚动（内容规范 7.2-5 的移动端降级）。
- [ ] **R-06（阻塞）汉堡菜单**：点击开合正常；`aria-expanded` 与状态同步；点击导航项跳转后菜单收起；焦点不丢失（开合后回按钮或进入菜单首项）。
- [ ] **R-07（阻塞）移动端目录折叠**：`details` 默认收起；summary 显示「展开目录 · N 个标题」，N 与正文 `##`/`###` 实际数量一致；展开后点击条目正确跳转。
- [ ] **R-08 桌面目录 sticky**：滚动至文末时目录仍可见；阅读进度与实际位置一致（±1 节）。
- [ ] **R-09 触控目标**：汉堡按钮、`A−`/`A＋`、衬线切换、复制按钮、搜索入口的触控区域 ≥44×44 CSS px（或等效间隔）；移动端目录条目可准确点按。
- [ ] **R-10（阻塞）浏览器矩阵**：Chrome、Edge、Firefox、macOS Safari、iOS Safari 各测最近两个大版本（真实设备或 BrowserStack）；重点：iOS Safari 上 Pagefind Web Components 搜索可用、`<details>` 目录可用、scroll-spy 正常；桌面与移动各跑一遍冒烟页（首页/文章/搜索）。

**本块通过标准**：R-01～R-04、R-06、R-07、R-10 全部通过；其余未通过需登记。

## 4. 性能基线

> 目标：公开页以静态文本为主，基线必须显著优于交互型站点；长文是最大风险项。以下阈值为 2026-12-10 拍板冻结的定稿值（见 0.3-5），执行时不得放宽；确需调整时先修订本文并记入修订记录。

- [ ] **P-01（记录）测量口径先行**：统一用 Chrome Lighthouse 移动预设（Moto G 级 4× CPU 节流 + 4G 节流）取 3 次中位数；另用真机（中端 Android，4GB RAM 级，家庭宽带 Wi-Fi 与 4G 各一次）复核。页面样本：首页、常规文章页（< 1 万字）、10 万字长文、栏目页。记录 Lighthouse 版本、日期、设备。
- [ ] **P-02（阻塞）首页指标**：真机 4G 中位数 LCP ≤ 2.5s、CLS ≤ 0.1、INP ≤ 200ms、TTFB ≤ 800ms；Lighthouse 移动 Performance 分数（记录）。
- [ ] **P-03（阻塞）常规文章页指标**：同 P-02 阈值（LCP ≤ 2.5s、CLS ≤ 0.1、INP ≤ 200ms、TTFB ≤ 800ms）。
- [ ] **P-04（阻塞）10 万字长文指标**：LCP ≤ 2.5s；首次可交互 ≤ 3.5s（4G 真机）；点击目录到目标章节可见 ≤ 300ms（无网络延迟下）。
- [ ] **P-05 长文滚动表现**：以约 500px/s 连续滚动全文（脚本或人工）60s，Chrome Performance 记录中 > 50ms Long Task 总数 ≤ 10，无 > 1s 的可感知白屏/停顿；确认 `pre`、`figure`、宽表格应用 `content-visibility: auto`（computed style 检查）。
- [ ] **P-06 长文内存表现**：长文页加载完成后 JS heap ≤ 100 MB；全文滚动两遍峰值 ≤ 150 MB，静置 30s 后回落至初始值 110% 以内（无持续增长）。
- [ ] **P-07（阻塞）图片优化**：全部正文图片 `loading="lazy"`（首屏首图可 eager）且 `decoding="async"`；均有 `width/height` 或固定宽高比（CLS 贡献为 0）；单图 ≤ 300 KB（超限需压缩或记录豁免）；无依赖外链的重要图片；未启用会消耗额度的图片变换（`public/images` 原样静态托管，静态图直出）。
- [ ] **P-08（阻塞）首屏资源预算**：`next build` 输出中首页/文章页 First Load JS ≤ 150 KB（gzip）；首屏无 Shiki 运行时、无搜索索引请求、无中文 Web Font 文件请求（字体为系统 CJK 栈）。
- [ ] **P-09 搜索索引体积**：`public/pagefind/` 总体积 ≤ 5 MB；打开搜索首屏加载 ≤ 300 KB；搜索关闭状态额外请求为 0；记录构建日志中索引页数与体积。
- [ ] **P-10 缓存命中**：`/_next/static` 资源 `Cache-Control` 含 `immutable` 与一年期 max-age；HTML 页面按实际记录缓存策略与命中表现（`next start` 自托管响应头，或前置 CDN 的 `X-Cache`/`Age` 等命中头）；二次请求 TTFB ≤ 200ms（宽带桌面）。
- [ ] **P-11（记录）构建时长**：云服务器一次生产构建（含 Pagefind，参考规格 2 vCPU / 2 GiB）≤ 5 分钟；Pagefind 步骤 ≤ 60s；记录实际构建用时（`/var/log/my-website-deploy.log` 的「构建完成，用时 N 秒」）；超限时记录并分析（部署脚本 `flock` 保证同一时间仅一个构建，webhook/timer/手动并发时其余跳过；依赖变更需 `npm ci` 的一次构建另计并注明）。

**本块通过标准**：P-02、P-03、P-04、P-07、P-08 全部通过；其余记录数值，P-05/P-06 明显不达标时须评估拆系列或优化后再发布。

## 5. 可访问性基础

> 目标：达到 WCAG 2.1 AA 的基础水位，覆盖键盘、对比度、语义化三件套。

- [ ] **A-01（阻塞）键盘全流程**：仅用键盘完成：首页 → `/` 聚焦搜索 → 输入查询 → 打开文章 → 目录跳转 → 字号/衬线切换 → 返回栏目；全程焦点可见（focus-visible 样式存在且对比清晰）、无焦点陷阱、无丢失焦点；回退键行为正常；如实现「跳到正文」跳转链接则验证之。
- [ ] **A-02（阻塞）文本对比度 AA**：正文、标题、次要文字、链接、按钮文字在书页风背景上 ≥ 4.5:1；大号文本（≥ 24px 或 ≥ 18.66px 加粗）≥ 3:1；axe 对比度类 violation 为 0；代码高亮（github-light）文字对比度同样达标。
- [ ] **A-03（阻塞）语义化结构**：每页仅一个 `h1`，标题层级不跳级；`header`/`nav`/`main`/`aside`（目录）/`footer` 地标齐全；`<html lang="zh-CN">` 覆盖全部页面（含搜索页、管理登录页——Pagefind 中文分词的前提）；列表/表格使用语义标签，表格含 `th`。
- [ ] **A-04 控件名称与状态**：所有表单控件有关联 `label`；图标按钮有 `aria-label`（如「打开菜单」「减小字号」）；汉堡按钮 `aria-expanded`/`aria-controls` 随状态更新；字号数值 `aria-live="polite"`；目录 `nav` 有 `aria-label`；复制按钮反馈可被读屏感知。
- [ ] **A-05 图片替代文本**：正文图片 `alt` 非空且描述图片内容；纯装饰图 `alt=""`；不出现「图片」「截图」等无信息 alt（内容规范 6.2.4）。
- [ ] **A-06 动效减弱**：`prefers-reduced-motion: reduce` 下过渡/动画关闭或 ≤100ms，无自动播放动画；滚动行为不强制 smooth。
- [ ] **A-07（阻塞）自动化门槛**：Lighthouse Accessibility ≥ 95（首页、文章页、栏目页各一次）；axe-core 扫描 0 critical/serious；moderate/minor 记录并在发布记录说明豁免理由。搜索面板的 Web Components 不被 axe 完整覆盖，以 F-11/F-15 的人工键盘测试兜底。

**本块通过标准**：A-01、A-02、A-03、A-07 全部通过；其余未通过需登记。

## 6. 上线前清单

> 目标：一次性完成生产环境配置与风险兜底；本块多数为上线前置条件，发布后按 G-05 复核。

- [ ] **L-01（阻塞）HTTPS 与安全传输**：生产域名证书有效（浏览器无警告），由 Caddy 自动签发并自动续期——记录证书到期时间，确认 `journalctl -u caddy` 无证书申请/续期错误且 Caddy 正常运行（无需手工续期）；http → https 自动跳转（301/308）；页面无混合内容报错（Console 0 mixed content）；生产环境管理员 Cookie（`kb_admin`）带 `Secure`（`HttpOnly; Secure; SameSite=Lax`）。若改用 Nginx 等替代 Caddy，须提供等效的自动续期（如 certbot timer）并按同一判据验收。
- [ ] **L-02（阻塞）404 页**：未知路径与未知内容 slug 返回 HTTP 404 且渲染自定义 `not-found` 页（含回首页/栏目链接）；`/images/...` 等静态路径不被内容路由捕获（直接返回资源或 404，而非文章页）；404 页不出现内部报错信息与堆栈。
- [ ] **L-03（阻塞）sitemap**：`/sitemap.xml` 返回 200；条目数 = 首页 1 + 栏目页 5 + 非 draft 文章/系列/章节数；不含 `/admin` `/api` `/search` 与 draft 内容；`lastModified` 取 `updated ?? date`；抽样 ≥ 10 条 URL 均 200。
- [ ] **L-04（阻塞）robots**：`/robots.txt` 返回 200；允许 `/`；`Disallow: /admin/ /api/`；声明完整 sitemap 地址；与页面级 noindex 不冲突。
- [ ] **L-05（阻塞）统计脚本**：自建方案下首版不启用访问统计（见 0.3-6）——原 `@vercel/analytics` 仅在 `VERCEL_ENV === 'production'` 渲染，云服务器上不注入：生产页面 HTML 无 `_vercel/insights` 引用、Network 无 analytics 脚本请求、Console 无相关报错 → 记 N/A 并写明原因「首版不启用统计」；若后续接入替代统计（Umami / Plausible / GA 等），须仅生产注入、不阻塞首屏、无隐私合规问题，并记录脚本 200 与 24h 后有数据。
- [ ] **L-06（阻塞）环境变量核对**：在服务器 `/etc/my-website.env`（root 所有、`chmod 600`，格式 `KEY=值` 不加引号/不留空格/不带行尾注释）逐项核对并记录（只记变量名与校验结果，不打印/不截图真实值）——`SITE_URL`（真实域名 `https://…`、无尾斜杠；构建期写入 sitemap/canonical/robots，修改后须 `--rebuild`）、`AUTH_SECRET`（≥ 32 字节随机，用于管理员会话 Cookie 加密）、`ADMIN_PASSWORD`（仅作者使用，≥ 20 位随机）、`GITHUB_TOKEN`（fine-grained，仅 `freeCode454/my-website`，Contents: Read and write，有效期不短于 90 天并有到期提醒）、`GITHUB_OWNER=freeCode454`、`GITHUB_REPO=my-website`、`GITHUB_BRANCH=master`；全部为服务端变量，无任何敏感值使用 `NEXT_PUBLIC_` 前缀；不配置 `GITHUB_API_BASE`（仅本地 mock 联调用）。webhook 专用变量（`DEPLOY_WEBHOOK_SECRET`、`DEPLOY_REPO`、`DEPLOY_BRANCH` 等）只存于 `/etc/my-website-webhook.env`（root 600），不混入应用 env、不进仓库/聊天/日志。修改任意变量后执行 `sudo /usr/local/sbin/my-website-deploy --rebuild` 使其生效并复核。
- [ ] **L-07（阻塞）仓库可见性与历史安全**：仓库可见性已拍板并记录在案（全站公开后无 Private 硬性要求；架构建议保持 Private，避免 `draft` 源文件与提交历史提前公开；若选 Private，已在 GitHub 仓库 Deploy keys 添加服务器只读 deploy key（`/var/lib/mywebsite/.ssh/id_ed25519.pub`，不勾选 Allow write access），服务器 `known_hosts` 已写入 github.com 主机指纹且权限 600）；确认任何历史提交中都不含 token、密钥、内网地址等敏感信息（如有，仅能通过重写历史或重建仓库解决，必须上线前处理）；服务器密钥文件（`/etc/my-website.env`、`/etc/my-website-webhook.env`）均不在仓库内，`.gitignore` 覆盖 `.env*`。
- [ ] **L-08（阻塞）回滚方案演练**：演练一次并记录（`/var/log/my-website-deploy.log` 保留证据）——① 紧急回滚：`sudo /usr/local/sbin/my-website-deploy --ref=<上一正常 commit>` → 构建、重启、健康检查通过，线上恢复旧版本（记录 commit 与耗时，≤ 5 分钟）；② 恢复：`sudo /usr/local/sbin/my-website-deploy`（切回 `master` 并 fast-forward 到最新）；明确 `--ref` 只是临时止损（服务器处于 detached HEAD，不回写 Git 历史），内容错误必须 `git revert <bad-commit>` 后 push，由 webhook/timer 自动重建；③ 构建失败行为：脚本非 0 退出且不重启服务，线上保持上一成功版本；步骤写入发布记录模板。
- [ ] **L-09 域名与 canonical**：域名已完成实名认证，DNS A 记录（`@` 及可选 `www`）指向服务器公网 IP 并生效（`ping`/`nslookup` 返回该 IP，记录解析结果）；中国大陆地域服务器已完成 ICP 备案（香港/海外地域免备案，记录地域与备案状态）；Caddy 站点块使用该域名并成功签发证书；`SITE_URL`（`https://域名`，无尾斜杠）、页面 canonical、sitemap/robots 中域名三者一致（抽首页/文章页/栏目页各 1 页核对）；改域名或 `SITE_URL` 后已执行 `--rebuild` 重建并复核。
- [ ] **L-10（阻塞）云服务器运行环境与构建口径**：服务器为 Ubuntu 22.04/24.04 LTS（64 位，2 vCPU / 2 GiB 起；1 GiB 需自建 2 GB swap 并记录）；Node.js 22.x（`node -v` 记录）；专用无登录系统用户 `mywebsite` 运行站点，代码目录 `/opt/my-website`（`/var/lib/mywebsite` 存只读 deploy key）；部署脚本与 webhook 监听器以 root 所有安装到 `/usr/local/sbin/my-website-deploy`、`/usr/local/sbin/my-website-webhook.mjs`（应用用户不可改），systemd unit 已从 `deploy/` 复制到 `/etc/systemd/system/` 并 `systemctl daemon-reload`；生产分支 `master`；构建命令 `npm run build`（`/var/log/my-website-deploy.log` 确认 `check:content`、`check:serialize`、`next build`、`postbuild` 的 Pagefind 生成与 `check:search` 执行）；`.gitignore` 含 `node_modules/`、`.next/`、`.vercel/`、`public/pagefind/`、`.env*`；首次 `sudo /usr/local/sbin/my-website-deploy --rebuild` 输出「✓ 部署完成」；日常拉取仅 `git merge --ff-only`（脚本不做 force/reset，服务器有本地改动或分叉会中止并报错——记录一次排查路径）。
- [ ] **L-11（阻塞）内容敏感信息排查**：全库扫描无密钥、token、私钥、内网地址、他人隐私信息；截图已打码；人工抽查 ≥ 10% 文章（≥ 5 篇，必须含最长篇）复核（内容规范 8.3 与附录 A 第 3、7 条）。
- [ ] **L-12（阻塞）生产环境搜索复跑**：在生产构建产物上重跑 F-12 验收集（`npm run dev` 无索引属预期，不作为验收环境）；确认索引页数与非 draft 内容页一致、结果可跳转。
- [ ] **L-13（记录）中国大陆网络实测**：在目标网络（家庭宽带、4G/5G）实测线上首页、10 万字长文、搜索的 TTFB/LCP 并记录（注明服务器地域与带宽规格）；由站主按架构第 7 节第 8 项（访问速度）拍板是否接受；不可接受则调整服务器地域/带宽（如大陆 ⇄ 香港地域）后复测，仍不可接受则暂停上线并回到架构决策。
- [ ] **L-14 部署失败行为与告警**：部署脚本任一步失败（拉取/构建/重启/健康检查）均非 0 退出且不把坏版本推上线——构建失败不重启服务、线上保持上一成功版本；健康检查失败会输出 `journalctl -u my-website` 最近日志；失败可见性已约定并记录：`/var/log/my-website-deploy.log`、`journalctl -u my-website-webhook` / `-u my-website-deploy`、GitHub Webhook Recent Deliveries（可选接告警，首版记录人工查看约定即可）；可选的失败注入演练（非生产时段）结果记录在发布记录。
- [ ] **L-15（阻塞）自动更新链路（GitHub webhook 方案 A / systemd timer 方案 B）**：二者至少启用其一并记录所选方案（可并用，`flock` 防并发）——**方案 A（推荐）**：GitHub 仓库 Settings → Webhooks 已配置 Payload URL `https://<域名>/hooks/deploy`、Content type `application/json`、Secret 与 `/etc/my-website-webhook.env` 的 `DEPLOY_WEBHOOK_SECRET` 一致（≥ 32 位随机，仅存该文件（root 600）与 GitHub 设置，不进仓库/聊天/日志）、SSL verification 开启、事件为 Just the push event；`my-website-webhook.service` active；`ss -ltnp` 确认监听器仅绑定 `127.0.0.1:9000`（安全组不放行 9000）；Caddyfile 的 `handle /hooks/deploy` 反代已取消注释并 reload；Recent Deliveries 中 ping 返回 200（`{"ok":true,"pong":true}`）、push 返回 202（`{"accepted":true}`），签名错误返回 401 且不触发部署，非 master / 非本仓库 push 被忽略（202 ignored）。**方案 B（备选）**：`my-website-deploy.timer` 已 enable 且 `systemctl list-timers` 显示 3 分钟周期，无公网 webhook 入口。**实际链路**：`/admin` 保存一次文章（或 push 一个提交）→ 观察 webhook/timer 日志与 `/var/log/my-website-deploy.log` → 1–3 分钟内自动拉取、构建、重启、首页健康检查通过且线上内容更新（记录 commit、触发方式与耗时）；`deploy/` 文件更新后已重新 `install` root 副本并重启对应服务（记录）。
- [ ] **L-16（阻塞）反向代理与安全响应头（Caddy，或等效 Nginx）**：`/etc/caddy/Caddyfile` 按 `deploy/Caddyfile.example` 配置真实域名单站点块（`encode zstd gzip`；`reverse_proxy 127.0.0.1:3000`；仅方案 A 启用 `/hooks/deploy` 反代）；`sudo caddy validate --config /etc/caddy/Caddyfile` 通过，`systemctl reload caddy` 后 `journalctl -u caddy -n 30` 无错误；`curl -I https://<域名>/` 返回 200 且响应头含 `X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、无 `Server` 头；除 80/443（及方案 A 的 `/hooks/deploy`）外无多余暴露路径。若改用 Nginx 等替代，须等效完成 TLS 终结、80→443 跳转、反向代理与安全响应头，并按同一判据验收。
- [ ] **L-17（阻塞）进程守护、健康检查与日志**：`my-website.service` 已 enable 且 active（`systemctl status my-website`），以 `User=mywebsite` 运行、`EnvironmentFile=/etc/my-website.env`、`Restart=always`；`ExecStart` 为 `npm start -- -H 127.0.0.1 -p 3000`，`ss -ltnp` 确认 3000 仅监听本机回环、未对公网开放；部署脚本健康检查生效（`curl -fsS --max-time 3 http://127.0.0.1:3000/` 返回 200、日志出现「✓ 部署完成：线上提交 <sha>，首页健康检查通过」）；四类日志可查并抽查：`journalctl -u my-website`、`journalctl -u my-website-webhook`、`journalctl -u my-website-deploy`、`journalctl -u caddy` 与 `/var/log/my-website-deploy.log`；日志中不出现任何密钥值（发现即按 L-18 轮换）；记录 `df -h` 磁盘余量，部署日志变大时有清理/轮转约定。
- [ ] **L-18（阻塞）防火墙/安全组与主机安全基线（含密钥泄露应急）**：阿里云安全组/防火墙入方向仅放行 22（建议限制来源 IP）、80、443，出方向默认；3000 与 9000 未加入任何公网放行规则；SSH 优先密钥登录并限制来源；`/etc/my-website.env`、`/etc/my-website-webhook.env` 为 root 所有 600；系统与 Node 22 安全更新有定期执行约定（`apt update && apt upgrade`）；`/admin` 依赖密码 + 12 小时会话 + 进程内限流（每分钟 5 次/IP），可按需加 fail2ban 封禁，未在安全组暴露管理入口；webhook 监听器安全语义已核对（先验 HMAC 再解析、请求体上限 5 MB、只接受 push 到 master 且仓库匹配、只触发 root 所有的固定脚本）；泄露应急步骤已记录并演练确认：改 `ADMIN_PASSWORD` + `AUTH_SECRET` → `--rebuild`（全部会话失效）；`GITHUB_TOKEN` 泄露到 GitHub 吊销并更新 `/etc/my-website.env` → `--rebuild`；webhook secret 泄露重新生成并同步更新 GitHub Webhook。
- [ ] **L-19（阻塞）备份与恢复**：服务器配置已备份并存放于加密位置/密码管理器（不放仓库、公共网盘、聊天）——`/etc/my-website.env`、`/etc/my-website-webhook.env`、`/etc/caddy/Caddyfile`、`/etc/systemd/system/my-website*.service|timer`、`/usr/local/sbin/my-website-deploy`、`/usr/local/sbin/my-website-webhook.mjs`、`/var/lib/mywebsite/.ssh/`（deploy key）；内容与代码以 GitHub 仓库为天然备份并本地保留一份 clone；可选阿里云快照/镜像已开启或记录不做理由；记录最近一次备份时间与恢复路径（重装服务器时可据此重建）。

**本块通过标准**：L-01～L-08、L-10～L-12、L-15～L-19 全部通过（L-05 首版按 0.3-6 记 N/A 并写明原因），且 L-13 有明确拍板结论；其余记录。

## 7. 每次发布前的回归流程

> 目标：把「每次发布」压缩成 30 分钟内可执行、可留痕的固定动作；全量清单只在首版验收与架构级变更时跑。

- [ ] **G-01 变更清单与风险标注**：从 `git log` / `git diff` 列出本次变更，分类为内容（.md/图片）、代码、依赖升级、配置；标注是否触碰：frontmatter schema、路由、Next.js/Pagefind 版本、样式断点、环境变量；产出一句话风险说明。
- [ ] **G-02（阻塞）本地全量构建**：`npm run build` 通过（含 `check:content`、类型检查、postbuild Pagefind）；记录构建时长与索引页数；确认无新增长文预算告警（B-11）。
- [ ] **G-03（阻塞）冒烟路线（≤ 15 分钟）**：首页 → 5 个栏目页 → 每栏目抽 1 篇代表文章（5 篇，含 prompts 的复制按钮）→ 1 个系列总览 + 1 个章节（验证上下篇）→ 10 万字长文（目录跳转 + 连续滚动 30s）→ 搜索 3 条（单概念/多词/英文各 1）→（若本次涉及 `/admin`）在线编辑保存 1 篇，按 F-22/L-15 等待 webhook 或 timer 触发部署后核对线上。
- [ ] **G-04（阻塞）定向回归按映射表执行**：

  | 变更类型 | 必跑条目 |
  | --- | --- |
  | 内容新增/修改（.md/图片） | B-04、B-05、B-06、B-07、F-04～F-10、L-03 抽样 |
  | frontmatter / schema / 加载器 | B-03、B-08、B-09、F-04～F-10、F-18～F-20 |
  | Next.js / 依赖升级 | B-01、B-02、B-09、F-11～F-15、P-02～P-09、R-10（Pagefind 依赖 `.next/server/app`，升级后搜索必回归） |
  | 样式 / 断点调整 | R-01～R-09、A-02、A-07 |
  | 鉴权 / 管理区门禁 | F-16、F-24、L-06、L-07 |
  | `/admin` 与保存 API | F-16～F-25、L-15 |
  | 部署配置 / 域名 / 环境变量 | L-01～L-10、L-14～L-19、G-05 |
  | `deploy/` 脚本 / systemd unit / Caddyfile 变更 | L-08、L-10、L-15～L-19、G-05（变更后须重新 install root 副本并重启对应服务） |

- [ ] **G-05（阻塞）部署后线上验证**：`/var/log/my-website-deploy.log` 出现对应 commit 的「✓ 部署完成」且首页健康检查通过，`systemctl is-active my-website` 为 active；线上 `https://<域名>/` 首页、栏目页、文章页各抽查 1 页返回 200 且内容为新版（`curl -I https://<域名>/` 记录状态与响应头）；搜索 1 条可用；sitemap 条目数 = 首页 1 + 栏目页 5 + 非 draft 内容页数（文章 + 系列总览 + 章节），域名与 `SITE_URL` 一致且不含 `/admin`；`/_next/static` 资源缓存头含 immutable 与一年期 max-age（HTML 命中按 P-10 记录）；管理区门禁抽查 1 个路径（未登录访问 `/admin` 跳转 `/admin/login`）；页面无 analytics 脚本请求（L-05 首版 N/A）。
- [ ] **G-06 发布记录归档**：按附录 A 模板记录：日期、变更提交 SHA 与线上 commit SHA（部署日志确认）、自动更新方式（webhook/timer/手动）、变更摘要、执行的块与条目、未通过项与豁免理由、回滚点；归档到 `docs/releases/` 或 issue（站主任选其一，保持固定位置）。
- [ ] **G-07 异常处置预案**：构建失败 → 看 `/var/log/my-website-deploy.log` 定位，修复后重推或 `sudo /usr/local/sbin/my-website-deploy` 重跑，线上保持旧版（紧急按 L-08 回滚）；线上内容错误 → `git revert` → push → 等待 webhook/timer 自动重建 → 按 G-05 复验；反代/证书异常 → `caddy validate` + `journalctl -u caddy` 后 reload；服务异常 → `systemctl status my-website` / `journalctl -u my-website`；密钥泄露 → 按 L-18 应急步骤轮换并 `--rebuild`；紧急修复不跳过 G-02/G-03；事故在 24h 内补全发布记录。

**本块通过标准**：G-01～G-05 全部完成并有记录；G-06 在发布当天归档。

## 附录 A：发布记录模板

```
轮次：2026-XX-XX 发布
清单版本：acceptance-checklist-v0.1
执行人：
变更范围与 commit SHA：
线上 commit SHA（/var/log/my-website-deploy.log 确认）：
自动更新方式：GitHub webhook（方案 A） / systemd timer（方案 B） / 手动脚本
执行结果：B __/11，F __/25，R __/10，P __/11，A __/7，L __/19，G __/7
未通过项与处置（含豁免理由）：
长文与性能实测数值（LCP/CLS/INP/索引体积/构建时长）：
回滚点：上一成功 commit（--ref 回滚目标）
```
