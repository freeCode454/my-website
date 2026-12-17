# 个人学习知识站 · 平台架构设计

- 版本：v0.1（草案）
- 日期：2026-12-10
- 状态：待第 7 节问题拍板后进入实现
- 目标受众：站主、平台开发、后续维护者
- 主仓库：GitHub `git@github.com:freeCode454/my-website.git`（账号 `freeCode454`，仓库 `my-website`）
- 生产分支：`master`（远端实际默认分支；Vercel Production Branch 与 `GITHUB_BRANCH` 都按 `master` 配置）
- 部署：GitHub 单一主仓库 + Vercel 原生 Git 集成；push 自动构建部署
- 关联文档：`docs/content-spec-v0.1.md`（内容模型与写作规范的基础；其中 `visibility` 与私有内容章节已被本次决策覆盖，待 v0.2 同步）
- 适用范围：Next.js 平台侧架构；不含视觉设计、具体文章内容与域名采购

> 与内容规范的关系：本文采用 `content-spec-v0.1.md` 已定义的 5 个栏目、目录结构、frontmatter 字段、系列/章节模型、URL 与文件路径一一对应、`aliases` 跳转和图片目录。本次已决：不做私有内容，全站公开，`draft: true` 是唯一发布开关；内容规范中的 `visibility` 字段与私有区章节待 v0.2 同步移除，实施以本文为准。`/admin` 图片上传是否纳入首版仍在第 7 节登记。

---

## 0. 摘要

### 0.1 约束回顾

- 技术栈：Next.js（App Router）+ React + TypeScript，部署在 Vercel 免费版（Hobby）。
- 内容：GitHub 仓库中的 Markdown + frontmatter，GitHub 是唯一内容源与主仓库。
- 首版功能：首页、文章页、栏目页、站内搜索（静态索引）、`/admin` 在线编辑（仅作者可登录；GitHub API 提交并触发 Vercel 自动部署）、Vercel Analytics。
- 规模：约 50 篇，单篇最长约 10 万字；免登录阅读，全站公开；`draft: true` 是唯一发布开关。
- 不做：评论、RSS、多用户、暗色模式、数据库。
- 两种写作方式：本地 Markdown 提交到 GitHub；`/admin` 在线编辑。两者必须产出同构文件。

### 0.2 结论速览

| 领域 | 推荐结论 | 一句话理由 |
| --- | --- | --- |
| 渲染与托管 | 内容页 SSG，管理页动态渲染；Vercel | 内容走 CDN，`/admin` 鉴权与保存需要服务端能力，不能 `output: 'export'` |
| 内容解析 | `gray-matter` + Zod + `unified/remark/rehype` + Shiki | 构建期一次性解析，零客户端解析成本，类型和字段可校验 |
| MDX | 首版不启用 | 在线编辑 MDX 等于允许执行任意 JS，构建环境含密钥；Markdown 已覆盖需求 |
| 搜索 | **Pagefind 1.5 + Component UI** | 构建期静态索引、按片懒加载、中文分词开箱可用、可白名单排除非内容页 |
| 管理入口鉴权 | `ADMIN_PASSWORD` + AES-256-GCM 加密 Cookie + `proxy.ts` 门禁 + 页面/API 二次校验 | 只有作者需要登录；读者免登录，无数据库、无多用户 |
| 在线编辑 | 自建 `/admin` + GitHub Contents API + `sha` 乐观锁；fine-grained token 仅存 Vercel 环境变量 | 复用 GitHub 历史与 Vercel 自动部署，避免引入 CMS/数据库 |
| 统计 | Vercel Analytics（页面浏览量） | 零依赖、无 Cookie 横幅；Hobby 每月 5 万事件、30 天留存 |
| 发布链路 | `git push` 或 `/admin` 提交 → GitHub → Vercel 自动构建 + Pagefind 重建 → 上线 | 单一 GitHub 主仓库 + Vercel 原生集成；保存后约 1–3 分钟生效 |

### 0.3 非目标与首版边界

- 不做评论、RSS、多用户/注册、暗色模式、站内消息。
- 不做数据库、对象存储、独立搜索服务（Algolia/Typesense 等）。
- 不做私有内容、读者登录、按文章授权；全站公开，`draft: true` 是唯一发布开关。
- GitHub 是唯一主仓库，Vercel 直接连接它，不做任何双仓或同步中转。
- 不做图片 CDN 与自动压缩流水线；图片路径按内容规范放在 `public/images/`（是否支持 `/admin` 上传见第 7 节）。
- 不做定时发布、草稿预览部署、版本对比 UI；草稿只通过 `draft: true` 控制是否发布。
- 不做多语言站点；页面语言固定 `zh-CN`。

### 0.4 关键风险（先看结论）

1. **全站公开是既定口径**：任何非 `draft` 内容都会进入公开构建，不要在其中写敏感信息；仓库建议保持 Private，避免草稿源文件提前公开。
2. **管理鉴权不能只靠 `proxy.ts`**：Next.js 历史上有中间件绕过漏洞；`/admin` 页面与所有管理 API 必须在服务端再校验一次会话。
3. **搜索索引依赖 Next.js 构建目录**：Pagefind 索引 `.next/server/app` 是社区通行做法（Nextra 等采用），不是 Next.js 官方稳定 API；升级 Next.js 后必须回归验证。
4. **每次 `/admin` 保存都会触发一次生产构建**：提交到 GitHub 后由 Vercel 自动部署，约 1–3 分钟生效；Hobby 同时只允许 1 个构建，频繁保存会排队并消耗构建分钟。
5. **Vercel 在中国大陆访问速度一般**：这是待实测确认的风险，不是代码能解决的问题。上线前需在目标网络（家庭宽带/手机 4G/5G）实测首屏、长文、管理页与搜索；若不可接受，只能考虑国内静态托管（需备案，且会失去管理鉴权与在线编辑）或整体更换方案。
6. **首次推送依赖本机 GitHub SSH 授权**：若本机没有可用密钥或未添加到 GitHub，首次 push 会失败；这属于用户本机环境待办，不是架构问题。
7. **中文搜索能力有边界**：Pagefind 对中文做分词但不做词干/同义词；上线前需用真实查询验收。

---

## 1. 路由与页面结构

### 1.1 URL 规则

内容规范已把 URL 与文件路径绑定。平台侧不另做映射，只在其上增加系统路由；所有内容直接挂在公开路径下。

栏目固定 5 个，顺序即导航顺序：

| 栏目 | 路径前缀 | `column` 值 |
| --- | --- | --- |
| 踩坑记录 | `/pitfalls` | `pitfalls` |
| 工具与技巧 | `/techniques` | `techniques` |
| 提示词库 | `/prompts` | `prompts` |
| 常用工具 | `/tools` | `tools` |
| 学习心得 | `/insights` | `insights` |

内容 URL（全站公开，非 `draft` 才生成）：

| 内容形态 | 文件位置 | URL |
| --- | --- | --- |
| 独立文章 | `content/<column>/<slug>.md` | `/<column>/<slug>` |
| 系列总览 | `content/<column>/<series>/index.md` | `/<column>/<series>` |
| 系列章节 | `content/<column>/<series>/<NN-chapter>.md` | `/<column>/<series>/<NN-chapter>` |

约定：

- `slug`、`series`、`chapter` 均为小写 ASCII + 连字符，规则以内容规范 6.1 为准；发布后冻结，变更通过 `aliases` 做 301/308 跳转。
- 顶层路由是白名单：5 个栏目使用显式路由目录（`app/(columns)/pitfalls` 等），不使用顶层 `[column]` 通配段；这样 `/images`、`/search` 等静态路径不会被动态段捕获，未知顶层路径也会自然 404。
- 系统保留的顶层路径：`/search`、`/admin`、`/api`、`/sitemap.xml`、`/robots.txt`、`/_next`、`/images`。
- 所有内容直接使用公开路径；未发布内容仅由 `draft: true` 控制，不进入构建与部署。
- 全站 `<html lang="zh-CN">`。这不仅是无障碍要求，也是 Pagefind 中文分词的触发条件。

### 1.2 路由总表

| 路径 | 页面 | 渲染方式 | 访问控制 | 搜索/索引 |
| --- | --- | --- | --- | --- |
| `/` | 首页：各栏目入口 + 最新文章 | SSG | 公开 | 不索引 |
| `/pitfalls` 等 5 个 | 栏目页：该栏目内容列表 | SSG | 公开 | 不索引 |
| `/<column>/<slug>` | 文章或系列总览（非 `draft`） | SSG | 公开 | 索引 |
| `/<column>/<series>/<chapter>` | 系列章节（非 `draft`） | SSG | 公开 | 索引 |
| `/search` | 搜索页（Pagefind 组件） | 静态壳 | 公开 | — |
| `/admin/login` | 管理员登录 | 静态壳 | 公开 | `noindex` |
| `/admin` | 管理首页：内容文件列表 | 动态 | 管理员会话 | 不索引 |
| `/admin/new` | 新建独立文章 | 动态 | 管理员会话 | 不索引 |
| `/admin/edit/[...path]` | 编辑既有内容 | 动态 | 管理员会话 | 不索引 |
| `/sitemap.xml` | 站点地图 | 构建期生成 | 公开 | — |
| `/robots.txt` | 爬虫规则 | 构建期生成 | 公开 | — |
| `/api/auth/admin/login` 等 | 管理员登录/登出 | Route Handler | 公开 | — |
| `/api/admin/save` | 保存内容到 GitHub | Route Handler | 管理员会话 | — |

说明：

- 首页、栏目页、搜索页故意**不进入** Pagefind 索引，搜索只返回内容页，避免列表页与文章页重复命中。
- 全站内容公开，读者无需登录；`draft: true` 的内容不生成路由，直接 404。
- 管理区页面返回 `X-Robots-Tag`/meta `noindex`，但真正的保护是管理员鉴权，`noindex` 只是防御性措施。
- `/admin/edit/[...path]` 的 path 是相对 `content/` 的内容路径（省略 `.md`），例如 `/admin/edit/pitfalls/foo`、`/admin/edit/pitfalls/react-18-upgrade/index`；服务端拼接为 `content/<path>.md` 并做白名单校验。

### 1.3 App Router 目录结构

```
app/
├── layout.tsx                       # 根布局：<html lang="zh-CN">、导航、搜索入口、Analytics
├── page.tsx                         # /
├── globals.css
├── (columns)/                       # 路由组，不影响 URL；5 个栏目同构，共享页面组件
│   ├── pitfalls/
│   │   ├── page.tsx                 # /pitfalls 栏目页
│   │   ├── [slug]/
│   │   │   └── page.tsx             # /pitfalls/<slug>（文章或系列总览）
│   │   └── [series]/
│   │       └── [chapter]/
│   │           └── page.tsx         # /pitfalls/<series>/<chapter>（章节）
│   ├── techniques/
│   ├── prompts/
│   ├── tools/
│   └── insights/
├── search/
│   └── page.tsx
├── admin/
│   ├── login/
│   │   └── page.tsx
│   └── (protected)/
│       ├── layout.tsx               # requireAdmin()
│       ├── page.tsx                 # 文件列表
│       ├── new/
│       │   └── page.tsx
│       └── edit/
│           └── [...path]/
│               └── page.tsx
├── api/
│   ├── auth/
│   │   ├── admin/login/route.ts
│   │   └── admin/logout/route.ts
│   └── admin/
│       └── save/route.ts
├── sitemap.ts
├── robots.ts
├── not-found.tsx
└── error.tsx

proxy.ts                             # Next.js 16：原 middleware，Node runtime
lib/
├── content/
│   ├── columns.ts                   # 5 栏目常量（id/title/description/order）
│   ├── schema.ts                    # frontmatter Zod schema
│   ├── load.ts                      # 文件扫描、索引、校验、缓存
│   ├── render.ts                    # Markdown → HTML + TOC
│   └── serialize.ts                 # 后台保存时的 frontmatter 固定格式序列化
├── auth/
│   ├── session.ts                   # AES-GCM 封/解会话 Cookie
│   ├── password.ts                  # 常数时间比较、登录限速
│   └── guards.ts                    # requireAdmin / isAdmin
├── github/
│   └── client.ts                    # listTree / getFile / putFile（GitHub Contents API）
└── site.ts                          # SITE_URL、导航等
components/
├── search/                          # Pagefind 组件入口
├── article/toc.tsx                  # 目录与 scroll-spy
├── article/prompt-copy.tsx           # 提示词代码块复制按钮（仅 prompts 栏目）
└── admin/editor.tsx                 # 客户端编辑表单
content/                             # 内容规范定义的目录，见 2.1
public/
├── images/                          # 图片目录（内容规范 8.2）
└── pagefind/                        # 构建后生成，加入 .gitignore
scripts/
└── check-content.ts                 # 内容规范机器校验
docs/
├── content-spec-v0.1.md
└── architecture-v0.1.md
```

### 1.4 渲染策略

| 页面 | 策略 | 关键实现 |
| --- | --- | --- |
| 首页、栏目页 | SSG | 首页默认静态；5 个栏目是显式路由，不依赖动态参数 |
| 文章/系列总览 | SSG | 每个栏目目录下 `generateStaticParams` 仅返回非 `draft` 的节点；`dynamicParams = false` |
| 系列章节 | SSG | 同上，仅返回非 `draft` 章节 |
| 管理页面 | 动态 | 管理员会话校验；内容源是 GitHub Contents API |
| 搜索页 | 静态壳 | Pagefind 在浏览器里加载静态索引 |

为什么不做 `output: 'export'`：`/admin` 的管理员密码校验、加密 Cookie、保存 API 都需要服务端运行时；一旦静态导出，后台只能变成客户端校验，无法安全提交。因此内容页全部 SSG + 管理页动态是底线组合。

栏目路由的实现细节（以 `pitfalls` 为例，其余 4 个栏目同构，页面逻辑抽到共享组件）：

```ts
// app/(columns)/pitfalls/[slug]/page.tsx
import { notFound } from 'next/navigation';
import { getPublishedNode, getPublishedNodes } from '@/lib/content/load';

export const dynamicParams = false;

export function generateStaticParams() {
  return getPublishedNodes('pitfalls').map(({ slug }) => ({ slug }));
}

export default async function PitfallsContentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const node = getPublishedNode('pitfalls', slug);
  if (!node) notFound();
  // 共享 <ContentPage node={node} />：按 node.kind 渲染文章或系列总览
}
```

为什么用 5 个显式目录而不是顶层 `[column]`：

- 内容规范把栏目固定为 5 个，显式目录与本模型一一对应，新增/删除栏目时只改目录与 `COLUMNS` 常量。
- 顶层动态段有捕获 `/images/...` 等静态路径的风险；显式目录让静态资源、系统路由与内容路由互不干扰。
- 15 个路由文件都是薄包装，真正的页面逻辑在共享组件里，不构成重复代码。

栏目内的 `[slug]` 同时承载“独立文章”和“系列总览”，由内容索引判断节点类型；两者同名视为内容错误，构建直接失败。`[series]/[chapter]` 只承载章节，`generateStaticParams` 同样只返回非 `draft` 章节。内容路由都使用 `dynamicParams = false`，未知路径直接 404。

`aliases` 跳转：在 `next.config.ts` 的 `redirects()` 中读取内容的 `aliases`，生成永久跳转；`draft` 内容不注册别名。别名与保留路由冲突视为构建错误。

### 1.5 页面职责要点

- 首页：栏目入口、最新文章（跨栏目按 `date` 倒序，取 10–20 篇）、站点简介。
- 栏目页：该栏目文章/系列列表；系列显示章节数；按 `date` 或 `seriesOrder` 排序。
- 文章页：标题、日期/更新时间、栏目、标签、摘要、正文、目录、上下篇（系列章节按 `seriesOrder` 自动生成导航）。
- 系列总览：系列目标、适合谁读、章节清单（按 `seriesOrder`）、阅读顺序；不重复章节正文。
- 管理区：文件列表（按栏目/系列分组）、编辑器、新建文章；不展示公开站点的导航广告位。

### 1.6 SEO 与索引策略

- `app/sitemap.ts`：收录首页、5 个栏目页、全部非 `draft` 的文章、系列总览与章节；`lastModified` 取 `updated ?? date`。`draft` 永不出现。
- `app/robots.ts`：允许 `/`，禁止 `/admin/`、`/api/`，声明 sitemap。
- 管理页在 `generateMetadata` 中设置 `robots: { index: false, follow: false }`。
- 内容页设置 canonical 为 `SITE_URL + 当前路径`；不生成 OG 动态图片（首版省额度）。
- 内容页的 `<article>` 增加 `data-pagefind-body`（见第 3 节）；管理页不添加。

---

## 2. 内容管线

### 2.1 内容目录与索引模型

目录结构完全采用内容规范第 3 节：`content/<column>/<slug>.md`、`content/<column>/<series>/index.md`、`content/<column>/<series>/<NN-chapter>.md`；图片在 `public/images/<column>/<slug>/`。平台侧只读不写这棵目录（写入由本地 Git 或 `/admin` 完成）。

内存索引模型：

```ts
export type Column = 'pitfalls' | 'techniques' | 'prompts' | 'tools' | 'insights';

export type ContentNode = {
  kind: 'article' | 'series' | 'chapter';
  column: Column;
  slug: string;          // URL 最后一段；章节含 NN- 前缀
  filePath: string;      // 相对仓库根，如 content/pitfalls/foo.md
  meta: PostMeta;
  body: string;
  series?: string;       // 章节所属系列
  chapters?: ContentNode[]; // 系列总览专用
};
```

加载规则：

1. 扫描 5 个固定栏目目录，不递归其他一级目录。
2. 栏目目录下的 `*.md` 是独立文章；子目录视为系列，必须有 `index.md`，其余 `*.md` 为章节；系列目录内不再嵌套目录。
3. 系列章节按 `seriesOrder` 排序，且文件名 `NN-` 前缀必须与 `seriesOrder` 一致；不连续、重号、跳号均构建失败。
4. 同一栏目下“文章 slug”和“系列 slug”不能同名；跨栏目的 slug 可重复，但 URL 完整路径仍唯一。
5. `column` 字段必须与所在目录一致；`series` 字段必须与系列目录名一致。
6. `draft: true` 是唯一发布开关，任何环境都不构建、不生成路由；非 `draft` 内容全部公开。
7. 所有路径、slug、fields 校验失败时输出“文件路径 + 字段 + 原因”，让本地 `git push` 和 `/admin` 保存都能定位问题。

构建期缓存：内容在模块级缓存一次（构建进程内），50 篇的扫描/解析成本可以忽略；开发环境禁用缓存以便热更新。管理页不读本地 `content/`，内容源始终是 GitHub API，因此不需要请求期缓存。

### 2.2 Frontmatter 规范与校验

字段以内容规范 4.1–4.3 为基础；按本次已决，本文移除 `visibility`，只保留 `draft` 作为唯一发布开关，内容规范 v0.2 需同步删除该字段与私有区章节。核心 schema 如下（节选，完整实现放入 `lib/content/schema.ts`）：

```ts
import { z } from 'zod';

const COLUMN = z.enum(['pitfalls', 'techniques', 'prompts', 'tools', 'insights']);
const SLUG = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const DATE = z.coerce.date();

export const postMetaSchema = z
  .object({
    title: z.string().min(4).max(50),
    date: DATE,
    updated: DATE.optional(),
    column: COLUMN,
    series: SLUG.optional(),
    seriesOrder: z.number().int().min(0).max(99).optional(),
    summary: z.string().min(1).max(120),
    tags: z.array(z.string().min(1).max(20)).min(1).max(6),
    draft: z.boolean().default(false),
    cover: z.string().regex(/^\/images\//).optional(),
    aliases: z.array(z.string().startsWith('/')).optional(),

    // prompts 栏目
    promptModels: z.array(z.string()).min(1).max(3).optional(),
    promptScenes: z.array(z.string()).min(1).max(3).optional(),
    promptVariables: z.array(z.string()).optional(),
    promptVersion: z.string().regex(/^\d+\.\d+$/).optional(),

    // tools 栏目
    toolUrl: z.string().url().refine((url) => url.startsWith('https://')).optional(),
    toolPlatforms: z
      .array(z.enum(['Web', 'Windows', 'macOS', 'Linux', 'iOS', 'Android', 'CLI', '插件']))
      .min(1)
      .max(4)
      .optional(),
    toolPricing: z.enum(['free', 'freemium', 'paid']).optional(),
    toolOpenSource: z.boolean().optional(),
  })
  .passthrough() // 未知字段先保留并告警，见内容规范 4.4 第 7 条
  .superRefine((meta, ctx) => {
    if ('visibility' in meta) {
      ctx.addIssue({
        code: 'custom',
        message: 'visibility 已废弃：全站公开，请删除该字段，仅用 draft 控制发布',
      });
    }
    if (meta.updated && meta.updated < meta.date) {
      ctx.addIssue({ code: 'custom', message: 'updated 不能早于 date' });
    }
    if (meta.series && meta.seriesOrder === undefined) {
      ctx.addIssue({ code: 'custom', message: '系列文章必须填写 seriesOrder' });
    }
    if (!meta.series && meta.seriesOrder !== undefined) {
      ctx.addIssue({ code: 'custom', message: '非系列文章不应填写 seriesOrder' });
    }
    if (meta.column === 'prompts') {
      if (!meta.promptModels || !meta.promptScenes || !meta.promptVersion) {
        ctx.addIssue({ code: 'custom', message: 'prompts 栏目缺少必填字段' });
      }
    }
    if (meta.column === 'tools') {
      if (!meta.toolUrl || !meta.toolPlatforms || !meta.toolPricing) {
        ctx.addIssue({ code: 'custom', message: 'tools 栏目缺少必填字段' });
      }
    }
  });
```

路径相关的校验（column 与目录一致、series 与目录名一致、index 的 `seriesOrder = 0`、章节序号与文件名一致）放在加载器里，因为 schema 看不到文件路径。未知字段在 v0.1 做**告警**而不是失败：内容规范要求后台原样保留历史未知字段，构建期若直接拒绝会阻断迁移；`scripts/check-content.ts` 会列出告警清单，后续可升级为严格失败。

`visibility` 是唯一例外：它不再是可保留的未知字段，schema 会直接报错，避免作者误以为它仍能控制发布；迁移时从旧文件删除该字段即可。

补充：内容规范 3.2 提到系列超过 99 章改用三位序号；当前 schema 的 `seriesOrder` 上限为 99，若真的出现超长系列，需同步放宽上限与文件名校验。

### 2.3 加载与校验流程

```ts
// lib/content/load.ts（结构示意）
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { COLUMNS } from './columns';
import { postMetaSchema } from './schema';

const CONTENT_DIR = path.join(process.cwd(), 'content');

function parseFile(filePath: string, column: Column) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const { data, content } = matter(raw);
  const parsed = postMetaSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`${path.relative(process.cwd(), filePath)}: ${parsed.error.message}`);
  }
  if (parsed.data.column !== column) {
    throw new Error(`${filePath}: column 字段与目录不一致`);
  }
  return { meta: parsed.data, body: content };
}

export function loadContentIndex() {
  // 1. 遍历 COLUMNS
  // 2. 栏目下 *.md → article
  // 3. 子目录 → series（读 index.md），其余 *.md → chapter
  // 4. 校验系列顺序、slug 冲突、series 字段、draft
  // 5. 返回 { articles, series, chapters, byUrl }
}
```

对外只暴露少量查询函数：`getPublishedNodes(column?)`、`getPublishedNode(column, slug)`、`getPublishedChapter(column, series, chapter)`、`getSeriesChapters(column, series)`。路由、sitemap、Pagefind 索引都从同一份非 `draft` 索引派生，避免“页面显示了但 sitemap 没收录”这类分叉。

### 2.4 Markdown → HTML 渲染

统一管线（所有内容页在构建期执行；管理页只编辑源文件，不渲染 Markdown）：

```ts
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import rehypePrettyCode from 'rehype-pretty-code';
import rehypeStringify from 'rehype-stringify';

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype) // 不开启 allowDangerousHtml：正文原始 HTML 直接丢弃
  .use(rehypeSlug)
  .use(rehypeAutolinkHeadings, { behavior: 'wrap' })
  .use(rehypePrettyCode, {
    theme: 'github-light', // 只保留一套主题，减少构建时间与 CSS
    keepBackground: false,
  })
  .use(rehypeStringify);
```

约定：

- **不启用原始 HTML**：`remark-rehype` 默认不传递 HTML 节点，避免正文中的脚本/内联事件进入页面；如后续需要嵌入组件，用受控指令（如 `remark-directive`）映射到固定 React 组件，而不是放开任意 HTML。
- 代码高亮使用 Shiki（`rehype-pretty-code`），只在服务端执行，不向客户端发送高亮运行时。
- `prompts` 栏目的正文代码块需要“一键复制”：在文章页挂一个很小的客户端组件，挂载后扫描 `article pre` 并追加复制按钮，不给整篇正文做 hydration。
- 表格、任务列表、自动链接由 `remark-gfm` 提供；站内链接由内容规范约束为根路径，渲染侧不改写（`aliases` 由 HTTP 跳转处理）。
- 图片输出 `loading="lazy"`、`decoding="async"`，并带 `width/height`（构建期可从文件读取尺寸，或要求作者在图片目录中提供尺寸元数据；首版可用 CSS 约束比例，避免布局抖动）。

### 2.5 目录（TOC）生成

TOC 在构建/请求时从同一棵 Markdown AST 提取，锚点 id 与 `rehype-slug` 使用同一算法（`github-slugger`）：

```ts
import GithubSlugger from 'github-slugger';
import { visit } from 'unist-util-visit';
import { toString } from 'mdast-util-to-string';
import type { Root } from 'mdast';

export function collectToc(tree: Root) {
  const slugger = new GithubSlugger();
  const items: Array<{ depth: 2 | 3; id: string; text: string }> = [];

  visit(tree, 'heading', (node) => {
    if (node.depth !== 2 && node.depth !== 3) return;
    const text = toString(node);
    items.push({ depth: node.depth, id: slugger.slug(text), text });
  });

  return items;
}
```

- 只收 `##` / `###` 两级，`####` 不进目录（内容规范允许到 `####`）。
- 桌面端侧栏 sticky；移动端折叠到正文顶部。
- scroll-spy 用 `IntersectionObserver` 的客户端小组件，不监听 `scroll` 事件，不为每个标题创建独立 React 状态。
- 内容规范 7.2 要求正文不手写目录，由这里统一生成。

### 2.6 MDX 取舍：首版不启用

结论：**首版只用 Markdown（GFM），不支持 MDX**。

理由：

1. **安全边界**：MDX 允许 JSX/ESM。`/admin` 一旦支持 MDX，等于允许在构建/渲染环境执行任意 JavaScript；而 Vercel 构建环境通常持有 GitHub token 等密钥。即便作者可信，管理员账号被盗后的影响也远大于 Markdown。
2. **两种录入方式同构**：本地写 MDX 与后台在线编辑 MDX 的表单/校验体验差异大，容易产生“只有本地才支持”的写法，违反内容规范“两种录入等价”。
3. **性能**：10 万字级 MDX 编译比 Markdown 慢，且会产生更多构建不确定性。
4. **需求覆盖**：学习笔记、提示词、工具卡用 GFM 已足够；需要提示框/折叠等组件时，用受控指令 + 固定组件白名单实现，不引入任意代码执行。

若未来确需 MDX：只允许本地文件、禁止 `/admin` 写入 MDX；或使用固定组件白名单并做严格 schema 校验。此项列入第 7 节。

### 2.7 长文性能（单篇 10 万字）

内容规范建议超过 6 万字拆分为系列（其待确认事项 2），但首版必须能承载“单篇 10 万字”这一硬约束。策略如下：

**预算与测量**

- 正文 10 万中文字符 ≈ 300 KB UTF-8 文本；含 HTML 标签后约 400–600 KB，代码块多时可能接近 1 MB。设定构建期告警阈值：单页 HTML > 1 MB（未压缩）或 Brotli 后 > 250 KB，记录到构建日志，便于决定是否拆系列。
- 页面 LCP 目标 < 2.5s（4G 普通手机），首屏不加载搜索索引、不加载 Shiki 运行时。

**渲染策略**

- 正文完全服务端渲染，正文容器是 Server Component，零 hydration；交互只有目录 scroll-spy 和提示词复制按钮。
- `pre`、`figure`、长表格加 `content-visibility: auto; contain-intrinsic-size: auto 240px;`，让浏览器跳过视口外代码块的布局/绘制；注意不要给正文所有子元素加，避免 margin 折叠和锚点跳转异常。
- 代码高亮只在构建期做；若单篇代码极多，可在构建日志中提示作者拆系列，或对超长代码块（如 > 300 行）降级为纯文本，避免 HTML 节点数爆炸。
- 使用系统 CJK 字体栈（`-apple-system, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`），**不下载中文 Web Font**；一个中文字体子集动辄数 MB，是长文首屏最大的隐性成本。
- 图片懒加载、固定尺寸；首图可在首屏内正常加载，其余 `loading="lazy"`。
- 目录数据很小（几十项），可以作为 props 传给客户端组件；不要把全文 HTML 或 Markdown 再塞进客户端 JSON。

**其他**

- 所有长文均为 SSG，无函数冷启动、无请求期 Shiki 编译；成本转移到构建时间，50 篇规模可接受。
- Pagefind 对长文按标题切分片段，搜索结果只加载命中的片段，不会一次下载整篇长文；索引体积可控。
- 若后续把 10 万字拆成系列，路由、目录、上一篇/下一篇都已按 `seriesOrder` 支持，不需要改架构。

### 2.8 内容一致性检查

`scripts/check-content.ts` 在 `build` 前执行（或通过 `prebuild`），复用 `loadContentIndex()`，额外检查：

- slug 唯一性（同栏目内文章/系列不重名）、保留名 `index`。
- `column`/`series` 与目录一致；`seriesOrder` 与文件名序号一致。
- `aliases` 不与保留路由、其他内容 URL 冲突；只注册非 `draft` 内容的别名。
- 图片引用存在于 `public/images/`；提示词 `{{变量}}` 与 `promptVariables` 一致。
- 未知字段清单、长文预算告警。
- `draft` 统计（输出已发布/草稿数量）；`draft` 是唯一发布开关。
- 系列发布一致性：`draft` 章节不得出现在系列页章节清单、上一章/下一章与栏目计数中；`aliases` 的目标必须是非 `draft` 内容。

本地 `git push` 与 `/admin` 保存都经过同一套 schema；前者由 `check-content` 在构建期兜底，后者在 API 层即时拒绝。

---

## 3. 搜索方案选型

### 3.1 需求

- 纯静态、无外部搜索服务、无服务端函数；索引随站点部署。
- 约 50 篇、最长 10 万字；中文为主，混合英文技术词。
- 内容页可搜；首页、栏目页、搜索页、管理页不可搜；`draft` 不生成 HTML，因此不会进入索引。
- 有一点筛选能力更好（栏目），但不是首版硬需求。
- 结果要有标题、摘要/命中片段、可点击跳转；移动端可用。

### 3.2 候选对比

| 方案 | 索引位置 | 中文分词 | 首屏/带宽 | UI 与维护 | 结论 |
| --- | --- | --- | --- | --- | --- |
| **Pagefind 1.5** | 构建期 Rust 生成静态索引，浏览器 WASM 查询 | 扩展版支持中文分词（按 `lang="zh-CN"`），无词干/同义词 | 索引按片段懒加载，搜索框打开后才加载 | 官方 Component UI（Web Components），自带键盘/无障碍；需构建后步骤 | **推荐** |
| FlexSearch | 构建期或浏览器内生成 JS 索引 | `Charset.CJK` 可用；分词策略需自己调 | 需要自己控制索引 JSON 体积与加载时机，10 万字级需分片 | 只有搜索引擎，无 UI/摘要/高亮，全部自建 | 备选/降级 |
| Orama | 浏览器内 JS 索引 | 中文支持需自定义 tokenizer/语言包 | 同 FlexSearch，需自管体积 | 功能强但集成面更大 | 备选 |
| Lunr | 浏览器内 JS 索引 | 无内置中文，需自定义 tokenizer | 小站点友好，大文档索引大 | 维护活跃度低 | 不推荐 |
| Fuse.js | 浏览器内模糊匹配 | 按字符/子串匹配，无真正分词与排序 | 需把全文或摘要送进客户端 | 长文相关性差 | 不推荐 |
| Algolia/Meilisearch/Typesense | 外部/自建服务 | 强 | 需网络与服务端 | 额外成本/运维；内容离开站点 | 不推荐（首版） |

### 3.3 中文分词要点（选型关键）

Pagefind 官方文档明确：

- 对 `zh` / `zh-cn` / `zh-tw` 页面做**词级切分**（例如“每個月都”切出“每個 / 月 / 都”），前提是页面 `<html lang="zh-CN">`，且使用 **extended release**（`npx pagefind` 默认就是 extended）。
- 浏览器查询侧优先用 `Intl.Segmenter` 分词；旧浏览器退化为逐字符，仍可命中。
- 不支持中文词干（stemming）与同义词；搜“分布式”不会自动匹配“分布式系统”之外的变体。对个人学习站，这通常够用。

因此：

1. 全站 `<html lang="zh-CN">`，搜索页也必须是 `zh-CN`，否则浏览器会加载错误的语言索引。
2. 构建环境必须使用带中文分词的 Pagefind 版本；`package.json` 固定 `pagefind@^1.6.0`，并在 CI 日志确认索引页数。
3. 搜索质量用真实查询验收（见 3.6），不靠“看起来能用”。

FlexSearch 的 `Charset.CJK` 也支持 CJK 词切分，但需要自己生成索引、控制体积、实现摘要/高亮/键盘导航；只有在 Pagefind 中文效果不达标时才切换。

### 3.4 推荐结论

**采用 Pagefind 1.6（extended）+ Component UI。**

理由：

- **零服务端**：索引与查询都在静态资源里，符合 Vercel 免费版与“无外部服务”的约束。
- **长文友好**：Pagefind 把页面切成片段，搜索时才加载命中片段；比“把 50 篇全文塞进一个 JSON 给 FlexSearch”更适合 10 万字文章。
- **中文开箱可用**：extended release 的分词由官方实现，不需要自己维护 jieba/词典。
- **排除机制正好匹配需求**：给内容页加 `data-pagefind-body`，Pagefind 只索引带该属性的页面；首页、栏目页、搜索页、管理页天然不进索引。
- **UI 与无障碍成本低**：Component UI 自带 modal/searchbox、键盘导航、中文翻译；首版不用写搜索 UI。
- **运维最低**：唯一新增步骤是 `postbuild` 跑一次 Pagefind；50 篇规模构建成本可忽略。

代价与边界（如实标注）：

- 排名/分词策略可调空间小；不支持同义词、拼音搜索、错别字纠正。
- 每次部署全量重建索引；50 篇没问题，上千篇再评估。
- `.next/server/app` 是 Next.js 内部构建目录，属于社区通行做法而非官方稳定契约。
- Pagefind 1.6 的 Component UI 较新，升级前要回归；旧教程里的 `PagefindUI` 是 legacy Default UI。

### 3.5 集成方式

`package.json`：

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "npm run check:content && next build",
    "postbuild": "npm run build:search && npm run check:search",
    "build:search": "tsx scripts/build-search-index.ts",
    "check:content": "tsx scripts/check-content.ts",
    "check:search": "tsx scripts/check-search-index.ts"
  },
  "devDependencies": {
    "pagefind": "^1.6.0",
    "tsx": "^4.0.0"
  },
  "dependencies": {
    "@pagefind/component-ui": "^1.6.0"
  }
}
```

说明：

- npm 生命周期会在 `build` 后自动执行 `postbuild`；Vercel 使用 `npm run build` 时同样生效。索引输出到 `public/pagefind`，URL 为 `/pagefind/...`。
- **索引用 Pagefind 的 Node API（`scripts/build-search-index.ts`），不用 `pagefind --site` CLI**：CLI 从 `.next/server/app` 的文件路径推导结果 URL，会带上 `.html`（`/tools/raycast.html`），而 `next start` 只响应无后缀路由，搜索结果点击即 404。脚本逐个文件显式给出干净 URL，并只把 HTML 中确实带 `data-pagefind-body` 的页面送进索引（白名单不依赖 Pagefind 的全站推断），随后由 `check:search` 校验页数与语言。
- `public/pagefind/` 加入 `.gitignore`，不入库。
- Component UI 的 bundle 路径默认回退到 `/pagefind/`，与输出目录一致；如以后改目录，用 `<pagefind-config bundle-path="...">`。
- 页面模板只给内容页的正文容器加 `data-pagefind-body`：

```tsx
// 文章/系列总览/章节共用内容布局
<article data-pagefind-body>
  <h1>{meta.title}</h1>
  <div dangerouslySetInnerHTML={{ __html: html }} />
</article>
```

> Pagefind 会自动识别 `<h1>`/页面标题与摘要；如后续需要给结果附加栏目等元数据或做筛选，再按 Pagefind 文档添加 `data-pagefind-meta` / `data-pagefind-filter`，首版不必。关键是 `data-pagefind-body` 一旦出现在站内，**没有该属性的页面都不会被索引**——这正是我们要的白名单行为。

搜索入口（根布局或头部）：

```tsx
'use client';
import { useEffect } from 'react';

export function SearchModal() {
  useEffect(() => {
    // 只在浏览器加载 Web Components，避免 SSR 阶段访问 customElements
    void import('@pagefind/component-ui');
  }, []);

  return (
    <>
      <pagefind-modal-trigger placeholder="搜索文章" />
      <pagefind-modal />
    </>
  );
}
```

- `app/layout.tsx` 中引入 `@pagefind/component-ui/css`（全局样式只在根布局引入）。
- 需要给 TSX 增加自定义元素声明（`pagefind-modal` 等），或使用官方类型包；不加声明时 TypeScript 会报未知标签。
- `/search` 页面可用 `<pagefind-searchbox>` 或 `<pagefind-input>` + `<pagefind-results>` 组合；首版头部 modal 已满足入口需求，独立搜索页是增强。
- 开发环境没有索引（Pagefind 只在 build 后生成），搜索无结果属于预期；用 `npm run build && npm start` 验证真实搜索。

### 3.6 搜索范围与验收

**索引范围**：

- Pagefind 只扫描 `.next/server/app` 下构建出的 HTML。`draft` 内容不生成路由/HTML，因此不会进入索引。
- 内容页（文章、系列总览、章节）使用 `data-pagefind-body` 白名单；首页、栏目页、搜索页、`/admin/**` 即使出现在构建产物中也不加该属性，不会被索引。
- 管理页再加 `data-pagefind-ignore="all"` 作为防御性措施，防止未来布局改动误加正文属性。
- 构建后检查 Pagefind 日志的索引页数，与“非 `draft` 文章 + 系列总览 + 章节”的数量比对；不一致视为构建失败（脚本比对）。
- `sitemap.ts` 与搜索索引都从同一份 `getPublishedNodes()` 派生，避免“搜索没有但 sitemap 有”或反向的不一致。

**中文搜索验收集（上线前人工过一遍）**：

- 单概念：`分布式`、`虚拟内存`、`水合`、`提示词`。
- 多词：`Raft 选举`、`Next.js 水合`、`代码审查 提示词`。
- 系列名/章节名：`React 18 升级`、`Suspense`。
- 英文技术词：`Suspense`、`Server Components`、`GitHub`。
- 不应命中：`/admin` 页面、栏目页标题、首页标题。

验收标准：常见查询前 3 条有目标页；点击结果能正确跳到页面与锚点；移动端键盘/触控可用；搜索框打开前不加载索引。

### 3.7 降级方案

若 Pagefind 中文效果不达标：

1. 构建期用 FlexSearch 生成索引（`encoder: Charset.CJK`），输出分片 JSON；查询页懒加载。
2. 摘要/高亮需要自己实现：为每篇内容预生成纯文本摘要，按命中词截取；或用 `Intl.Segmenter` 做前端分词。
3. 预计额外 1–2 天开发量；届时仍可保留 Pagefind 作为兜底（两套索引成本高，不建议长期并存）。

风险：Pagefind 的 `.next/server/app` 路径、Component UI 版本、extended 二进制都可能在依赖升级时变化；锁版本 + 构建后验收脚本是最低成本的防护。

---

## 4. 管理入口鉴权（仅作者）

> 已决：首版不支持私有内容，全站公开，读者无需登录。`/admin` 仍需鉴权，防止他人进入后台修改内容或调用保存 API；本节只描述管理员登录，与读者无关。

### 4.1 保护对象与边界

需要鉴权保护的对象是 `/admin` 下的管理页（`/admin/login` 除外）与 `/api/admin/**`：

- 管理页：文件列表、编辑器、新建文章。
- 管理 API：保存内容到 GitHub 等；登出接口删除 Cookie。

需要防：

- 未登录者打开管理页或调用保存 API。
- 密码爆破、Cookie 伪造/篡改。
- `proxy.ts` 被绕过或 matcher 配错导致管理页裸奔。
- 管理员 Cookie 被 CSRF/XSS 利用。

不承诺：多用户、角色权限、审计日志、按文章授权。单作者站点不需要。全站公开意味着鉴权不承担“隐藏文章”的职责；未发布内容由 `draft: true` 控制，不进入构建。

### 4.2 方案对比

| 方案 | 结论 | 原因 |
| --- | --- | --- |
| Vercel Password Protection | 不采用 | 主要是 Pro/企业能力；保护整个部署而不是只保护 `/admin`，与站内登出/过期集成也差 |
| HTTP Basic Auth | 不采用 | 每次请求带明文密码、无法优雅登出/过期、移动端体验差 |
| Auth.js/NextAuth + 数据库 | 不采用 | 单作者、无数据库需求，引入复杂度 |
| `ADMIN_PASSWORD` + 加密 Cookie + `proxy.ts` + 页面/API 二次校验 | **采用** | 零外部依赖，满足服务端校验与加密 Cookie，代码量小 |

### 4.3 会话设计

单角色、单密码、单 Cookie：

| 角色 | 密码环境变量 | Cookie | TTL | 权限 |
| --- | --- | --- | --- | --- |
| 管理员/作者 | `ADMIN_PASSWORD` | `kb_admin` | 12 小时 | `/admin/**` + `/api/admin/**`；不授予额外内容权限 |

- Cookie 属性：`HttpOnly; Secure（生产）; SameSite=Lax; Path=/`。
- 密码只存在 Vercel 环境变量；页面/客户端永不接触密码或 GitHub token。
- 会话载荷：`{ role: 'admin', exp: number }`，AES-256-GCM 加密；篡改或过期一律视为未登录。
- 全站读者无需登录，不需要任何 Cookie。

### 4.4 Cookie 加密实现

`proxy.ts` 在 Next.js 16 运行于 Node runtime（不再是 Edge），可以使用 `Buffer` 与 Web Crypto；AES-GCM 同时提供机密性与完整性。

```ts
// lib/auth/session.ts
import 'server-only';

export type Session = { role: 'admin'; exp: number };

export const ADMIN_COOKIE = 'kb_admin';

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64u = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');

async function getKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET 缺失或过短');
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(secret));
  return crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function seal(session: Session): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await getKey(),
    enc.encode(JSON.stringify(session)),
  );
  return `v1.${b64u(iv)}.${b64u(new Uint8Array(cipher))}`;
}

export async function unseal(token?: string): Promise<Session | null> {
  if (!token) return null;
  const [version, ivPart, cipherPart] = token.split('.');
  if (version !== 'v1' || !ivPart || !cipherPart) return null;

  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: Buffer.from(ivPart, 'base64url') },
      await getKey(),
      Buffer.from(cipherPart, 'base64url'),
    );
    const session = JSON.parse(dec.decode(plain)) as Session;
    if (session.role !== 'admin') return null;
    if (!Number.isFinite(session.exp) || session.exp < Date.now()) return null;
    return session;
  } catch {
    return null; // 解密失败/篡改/密钥轮换
  }
}
```

注意：

- 该实现依赖 Node runtime（`Buffer`）。若未来迁回 Edge runtime，要改用 `btoa/atob` 等 Web API；Next.js 16 的 `proxy.ts` 不支持 Edge，正好保持 Node。
- 修改 `AUTH_SECRET` 会让所有管理员会话失效；密码或密钥泄露时，同时修改 `ADMIN_PASSWORD` 与 `AUTH_SECRET` 是应急手段。
- Cookie 里不放密码、邮箱、GitHub token；只放角色和过期时间。

### 4.5 登录接口与防爆破

```ts
// app/api/auth/admin/login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { seal, ADMIN_COOKIE } from '@/lib/auth/session';
import { checkRateLimit } from '@/lib/auth/password';

function constantTimeEqual(input: string, expected: string) {
  const a = createHash('sha256').update(input).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: '尝试过于频繁' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const password = typeof body?.password === 'string' ? body.password : '';
  const expected = process.env.ADMIN_PASSWORD;

  if (!expected || !constantTimeEqual(password, expected)) {
    await new Promise((resolve) => setTimeout(resolve, 300)); // 简单的减速带
    return NextResponse.json({ error: '密码错误' }, { status: 401 });
  }

  const exp = Date.now() + 12 * 3600 * 1000;
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, await seal({ role: 'admin', exp }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 12 * 3600,
  });
  return res;
}
```

- `checkRateLimit` 是进程内令牌桶（如每个 IP 每分钟 5 次）。**必须如实说明**：Vercel 函数多实例时不具备全局一致性，它只是减速带，不是可靠的安全边界。Hobby 没有自定义 WAF 规则；真正的防线是 20 位以上随机密码 + 常数时间比较 + 登录延迟。若担心爆破，可接 Upstash Redis 做全局限流（额外服务，列入第 7 节）。
- 登录页的 `next` 参数只允许以 `/admin` 开头的站内路径，防止开放重定向。
- 登出接口删除对应 Cookie；不维护服务端会话表，因此无法单个撤销（只能改密码/密钥或等过期）。

### 4.6 门禁与二次校验

`proxy.ts` 只负责“未登录时跳转到登录页”的 UX，不作为唯一安全边界：

```ts
// proxy.ts（项目根目录）
import { NextRequest, NextResponse } from 'next/server';
import { unseal, ADMIN_COOKIE } from '@/lib/auth/session';

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname === '/admin' ||
    (pathname.startsWith('/admin/') && pathname !== '/admin/login')
  ) {
    const admin = await unseal(req.cookies.get(ADMIN_COOKIE)?.value);
    if (admin?.role !== 'admin') {
      const url = new URL('/admin/login', req.url);
      url.searchParams.set('next', pathname + req.nextUrl.search);
      return NextResponse.redirect(url);
    }
    const res = NextResponse.next();
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
```

页面/布局再校验一次（防中间件绕过、matcher 配置错误）：

```ts
// lib/auth/guards.ts
import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { unseal, ADMIN_COOKIE } from './session';

export async function isAdmin() {
  const store = await cookies();
  const admin = await unseal(store.get(ADMIN_COOKIE)?.value);
  return admin?.role === 'admin' ? admin : null;
}

export async function requireAdmin() {
  const admin = await isAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}
```

API Route Handler 不依赖 `proxy.ts` 的重定向（对 `fetch` 不友好），而是在 `route.ts` 里直接 `isAdmin()`/返回 401：

```ts
// app/api/admin/save/route.ts 开头
import { isAdmin } from '@/lib/auth/guards';

const admin = await isAdmin();
if (!admin) {
  return NextResponse.json({ error: '未登录' }, { status: 401 });
}
```

同时校验 `Origin`/`Host` 同源，防 CSRF（Cookie 本身 `SameSite=Lax` 已挡住跨站 POST，这是第二道）：

```ts
const origin = req.headers.get('origin');
const host = req.headers.get('host');
if (origin && host && new URL(origin).host !== host) {
  return NextResponse.json({ error: '非法来源' }, { status: 403 });
}
```

### 4.7 管理入口检查清单

| 通道 | 处理 |
| --- | --- |
| 页面 | `proxy.ts` 未登录跳转 `/admin/login`；`/admin/(protected)/layout.tsx` 再 `requireAdmin()` |
| API | `/api/admin/save` 等直接 `isAdmin()`，未登录 401，不依赖跳转 |
| 登录 | `POST /api/auth/admin/login`；常数时间比较 + 300ms 延迟 + 进程内限流 |
| Cookie | AES-256-GCM、HttpOnly、Secure、SameSite=Lax、12 小时；无服务端会话表 |
| CSRF | SameSite=Lax + Origin/Host 同源校验 |
| 缓存 | 管理页/API 响应 `Cache-Control: no-store` |
| 索引 | robots 禁止 `/admin/`、`/api/`；管理页 `noindex`；不加 `data-pagefind-body` |
| 预览 | 首版关闭 Preview；若开启，管理页仍走同一鉴权，且 Preview 不配可写 GitHub token |
| 源文件 | GitHub 仓库建议 Private，避免 `draft` 源文件提前公开；站点内容本身全公开 |
| 日志 | 不记录密码、Cookie、正文；错误信息不回显密码 |

### 4.8 风险与接受度

- **中间件绕过**：Next.js 曾有 middleware 鉴权绕过漏洞（如 CVE-2025-29927）。页面/API 的二次校验是必需的；保持 Next.js 小版本更新。
- **单密码共享**：无法按人撤销、无法审计；泄露后改 `ADMIN_PASSWORD` 与 `AUTH_SECRET`，让所有会话失效。单作者站点可接受。
- **爆破**：Hobby 无自定义 WAF；进程内限流不全局可靠。用长随机密码，必要时加 Upstash。
- **预览部署**：首版关闭；若开启，不要假设 Preview URL 默认安全，管理页仍走登录，且 Preview 不配可写 GitHub token。
- **XSS/CSRF**：正文不启用原始 HTML；管理页不渲染用户提供的 HTML；Cookie 用 SameSite + Origin 校验。
- **公开内容**：全站公开是既定口径，不要在其中写敏感信息；`draft` 只阻止发布，不改变仓库可见性，所以仓库建议 Private。

---

## 5. `/admin` 在线编辑流程

### 5.1 首版范围

| 能力 | 首版 | 说明 |
| --- | --- | --- |
| 登录 | 是 | 管理员密码 + 加密 Cookie（仅作者） |
| 文件列表 | 是 | 从 GitHub API 读取内容树，按栏目/系列分组 |
| 编辑既有文章/系列总览/章节 | 是 | 全部通用字段 + 栏目专属字段 + 正文 |
| 新建独立文章 | 是 | 选栏目、slug、标题等；写入 `content/<column>/<slug>.md` |
| 新建系列/章节 | 否（建议 v1.1） | 涉及 index.md、顺序与目录结构，先走本地 Git |
| 删除/重命名 | 否 | 走 GitHub 网页或本地 Git，避免误操作 |
| 图片上传 | 待拍板 | 内容规范 8.2 要求；首版任务未列，见第 7 节 |
| 实时预览 | 否（建议 v1.1） | 保存后约 1–3 分钟自动上线；可加只读预览接口 |
| 草稿 | 是 | `draft: true`；保存即提交到 GitHub，但构建不发布 |

### 5.2 登录与权限

- `/admin/login` 表单提交到 `/api/auth/admin/login`，校验 `ADMIN_PASSWORD`，写入 `kb_admin`（12 小时）。
- `/admin/(protected)/layout.tsx` 调 `requireAdmin()`；所有管理 API 再校验一次。
- `robots`/meta 禁止索引；管理页不出现在公开导航。
- 全站读者无需登录；管理员 Cookie 只用于管理区，不改变任何内容的公开状态。

### 5.3 数据流

```
本地写作：编辑器 → git commit/push → GitHub → Vercel 自动构建 → 上线

在线编辑：/admin → GitHub API 读取最新文件 → 表单编辑
        → 保存 → /api/admin/save（校验会话/字段/路径）
        → GitHub Contents API 提交（带 sha）
        → GitHub webhook → Vercel 自动构建 → 上线
```

关键点：

- **`/admin` 读的是 GitHub 上的最新内容，不是 Vercel 构建快照。** 否则保存后、部署完成前，后台看到的还是旧版本，容易重复编辑或误判冲突。
- **保存成功 ≠ 已上线。** 保存只完成 GitHub 提交；Vercel 自动构建约 1–3 分钟。后台必须提示“已提交，正在部署/稍后生效”，不要显示“已发布”。
- 保存后的内容同样要等 Vercel 部署完成才对外可见；部署完成前，公开站点仍是旧版本。

### 5.4 GitHub API 读写

使用 GitHub fine-grained personal access token：

- 权限：仅选中仓库 `freeCode454/my-website` 的 **Contents: Read and write**；Metadata 只读（默认）；不需要 Actions、Pages、Webhooks。
- 有效期：建议 90 天–1 年，设到期提醒；失效时后台报 401，不影响公开站点。
- 存放：Vercel 环境变量 `GITHUB_TOKEN`，仅服务端读取；绝不下发浏览器。配套变量：`GITHUB_OWNER=freeCode454`、`GITHUB_REPO=my-website`、`GITHUB_BRANCH`（与生产分支一致，见 6.1）。
- 认证：请求头 `Authorization: Bearer <token>`；不要拼进 URL/query。
- 频率：认证请求 5,000 次/小时，个人使用足够；文件列表用 Git Trees API 一次拿全量路径，不要逐篇拉全文。
- 文档中不出现任何真实令牌；新增或轮换后更新 Vercel 环境变量并重新部署。

读取文件与提交：

```ts
// lib/github/client.ts（示意）
const API = 'https://api.github.com';
const owner = process.env.GITHUB_OWNER!;
const repo = process.env.GITHUB_REPO!;
const branch = process.env.GITHUB_BRANCH ?? 'master';

function headers() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN 未配置');
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
}

export async function getFile(filePath: string) {
  const url = `${API}/repos/${owner}/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, { headers: headers(), cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return {
    sha: data.sha as string,
    text: Buffer.from(data.content, 'base64').toString('utf8'),
  };
}

export async function putFile(
  filePath: string,
  text: string,
  message: string,
  sha?: string,
) {
  const url = `${API}/repos/${owner}/${repo}/contents/${filePath}`;
  const res = await fetch(url, {
    method: 'PUT', // 新建与更新都用 PUT；更新必须带 sha
    headers: headers(),
    body: JSON.stringify({
      message,
      content: Buffer.from(text, 'utf8').toString('base64'),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${await res.text()}`);
  return res.json();
}
```

文件列表：用 Git Trees API 一次拿全量路径：

```ts
// GET /repos/{owner}/{repo}/git/trees/{branch}?recursive=1
// 过滤 content/ 下、以 .md 结尾的路径，再按栏目/系列分组
// 若当前 GitHub API 不接受分支名，先解析 branch 的 commit sha 作为 tree_sha
```

保存接口（核心逻辑）：

```ts
// app/api/admin/save/route.ts（核心逻辑）
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { postMetaSchema } from '@/lib/content/schema';
import { serializeContentFile } from '@/lib/content/serialize';
import { putFile } from '@/lib/github/client';
import { isAdmin } from '@/lib/auth/guards';

const SaveBody = z.object({
  path: z.string().regex(
    /^content\/(pitfalls|techniques|prompts|tools|insights)\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/){0,2}(?:index|[a-z0-9]+(?:-[a-z0-9]+)*)\.md$/,
  ),
  sha: z.string().optional(),
  meta: postMetaSchema,
  body: z.string().min(1).max(1_000_000),
  message: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  // 1) Origin/Host 同源校验（见 4.6）
  if (!(await isAdmin())) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  const parsed = SaveBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: '内容校验失败', detail: parsed.error.flatten() },
      { status: 422 },
    );
  }

  const { path, sha, meta, body, message } = parsed.data;
  const fileText = serializeContentFile(meta, body); // 固定字段顺序/数组块状/日期不加引号

  try {
    const data = await putFile(
      path,
      fileText,
      message ?? `content: update ${path.split('/').pop()?.replace(/\.md$/, '')}`,
      sha,
    );
    return NextResponse.json({
      ok: true,
      commit: data.commit?.sha,
      url: data.commit?.html_url,
      message: '已提交到 GitHub，Vercel 将在约 1–3 分钟内自动部署',
    });
  } catch (error) {
    const text = error instanceof Error ? error.message : '';
    if (/\b409\b|conflict/i.test(text)) {
      return NextResponse.json(
        { error: 'conflict', hint: '文件已被其他修改，请加载最新版本后重试' },
        { status: 409 },
      );
    }
    if (/\b422\b/.test(text)) {
      return NextResponse.json(
        { error: 'exists_or_invalid', hint: '新建时路径可能已存在；请换 slug 或编辑既有文件' },
        { status: 422 },
      );
    }
    return NextResponse.json({ error: 'github_error', detail: text }, { status: 502 });
  }
}
```

实现要点：

- **路径白名单**：只允许 `content/<5 栏目>/...` 的 `.md`，层级最多“栏目/系列/章节”，杜绝路径穿越。
- **路径级校验**：schema 只校验字段本身；保存前还要调用与构建期相同的 `validatePlacement(path, meta)`（栏目与路径一致、series 与目录一致、`index.md` 的 `seriesOrder = 0`、章节序号与文件名一致），否则会出现“后台能存、构建失败”的脏提交。
- **同一 schema**：后台保存与构建期校验共用 `postMetaSchema`，不会出现“后台能存、构建时炸”。
- **格式一致**：内容规范 4.4 要求固定字段顺序、数组块状写法、日期不加引号、未知字段原样保留。`gray-matter` 的默认 dump 不保证顺序与引号风格，因此单独实现 `serializeContentFile()`，并用内容规范里的示例做 golden tests（保存后与手写样例逐字节比对）。
- **大小限制**：正文 ≤ 1 MB（10 万中文字符约 300 KB），远低于 Vercel 函数 4.5 MB 请求体上限。GitHub 对大于 1 MB 的文件不在 Contents API 中内联返回 base64，读取要改走 raw；首版统一限制 1 MB，避免维护两套读取路径，超过时走本地 Git。
- **提交信息**：按内容规范建议 `content: update <slug>`；新建可用 `content: create <slug>`。
- **自动部署**：提交到生产分支后，GitHub webhook 触发 Vercel 构建；无需额外部署命令，但约 1–3 分钟才生效。

### 5.5 冲突处理

机制：GitHub Contents API 的 `sha` 就是乐观锁。

1. 编辑页打开时拿到文件当前 `sha`。
2. 保存时带上 `sha`；GitHub 发现远端已变（另一个标签页、本地 `git push`、手机编辑）返回 409。
3. 服务端把 409 映射为冲突；前端提示“文件已被其他修改”。
4. 前端保留用户草稿（localStorage + 内存），提供两个动作：
   - **加载最新版本**：重新 GET 文件，用户对比后手动重新应用自己的修改（推荐，安全）。
   - **以我的版本覆盖**：重新 GET 最新 `sha`，再次提交（明确告知会覆盖对方修改，仅限确认后）。
5. 不做自动合并：Markdown 文本合并容易产生重复段落和 YAML 破坏，人工确认更可靠。

其他冲突/失败：

- 新建文件时路径已存在：GitHub 返回 422；前端提示换 slug 或去编辑既有文件。
- 网络超时：提交可能已成功也可能没有；先重新 GET 判断 `sha` 与内容，再决定是否重试，避免重复提交。
- Token 失效/权限不足：401/403 显示“GitHub token 需要更新”，公开站点不受影响；更新 Vercel 环境变量后重新部署。
- GitHub 的 sha 校验在服务端原子执行，不需要额外的“预检 + 写入”窗口；比自行模拟乐观锁更可靠。

### 5.6 编辑器与格式化

- 表单字段：通用字段 + 当前栏目专属字段；枚举下拉、日期选择器、数组可增删行；`slug` 发布后只读。
- 正文编辑：首版用等宽 `textarea`（10 万字时可接受），可加 CodeMirror 6 作为增强；不做“所见即所得”，避免格式偏离内容规范。
- 草稿：每 2 秒写 localStorage；离开页面提醒；保存按钮才触发 GitHub 提交，不做“自动保存到 GitHub”。
- 未知字段：加载时保留原始 frontmatter 对象，保存时按内容规范 4.4 第 7 条原样带回，并显示告警。
- `visibility` 例外：它已废弃，不回填、不保留；加载到旧字段时提示作者删除，保存校验会拒绝，避免误以为它仍能控制发布。
- 提示词/工具专属字段：根据 `column` 动态渲染；`promptVariables` 与正文 `{{变量}}` 的一致性在保存前校验。

### 5.7 安全与风险

- **令牌泄露面**：GitHub fine-grained token 只出现在服务端环境变量与 GitHub API 调用中；日志不打印请求头；不放进 `NEXT_PUBLIC_*`；不拼进 URL。
- **令牌权限**：只授予目标仓库的 `Contents: Read and write`（Metadata 自动只读），不授予 Actions、Administration、Secrets 等无关权限；设置过期时间并记录轮换日期。
- **CSRF/XSS**：SameSite Cookie + Origin 校验；正文不启用原始 HTML；管理页不渲染用户提供的 HTML。
- **保存即触发部署**：保存写入 GitHub 后，Vercel 通过原生集成自动构建上线，通常 1–3 分钟。保存成功提示必须写清“已提交，部署中，约 1–3 分钟生效”，避免误以为秒级上线。
- **每次保存都是一次部署**：GitHub 每次 commit 触发一次 Vercel 构建（含 Pagefind 重建）；Hobby 每天 100 次部署、同时 1 个构建。不要做自动保存/每 10 秒提交；连续保存会排队。
- **构建分钟**：每次 1–3 分钟，个人写作频率远低于额度；真正需要注意的是“高频保存导致排队”，而不是额度耗尽。
- **单点依赖**：GitHub API 故障/限流、Vercel 构建失败都会让在线编辑或发布不可用；本地 Git + `git push` 始终是兜底路径。
- **API 限流**：认证请求 5,000 次/小时（GitHub 官方）；保存/列表都是低频操作，个人使用足够。文件列表用 Git Trees 一次取全量路径，不逐篇拉全文，也不轮询。
- **文件大小**：正文限制 1 MB；超过 1 MB 的文件 GitHub 不再通过 Contents API 内联返回 base64，需要改走 raw 读取，首版不实现；超过时走本地 Git。图片等二进制不走 `/admin`（见第 7 节）。
- **冲突语义**：GitHub Contents API 对过期 `sha` 返回 409、新建已存在路径返回 422；服务端按状态码映射，不靠错误文案猜测。
- **图片上传**：若首版支持，需另行处理二进制、压缩、体积与路径规则；未拍板前不实现。

---

## 6. 部署流程与 Vercel 免费额度

> 仓库与部署：GitHub 是唯一主仓库；Vercel 通过原生 Git 集成连接 GitHub，push 到生产分支即自动构建部署。没有第二仓库，也没有外部流水线。
>
> **部署口径更新（2026-12-15）**：站主已决定改用**阿里云服务器 + 自购域名自建部署**，生产部署步骤与配套文件以 [`docs/deploy-guide-cloud.md`](deploy-guide-cloud.md) 和仓库 `deploy/` 为准（Caddy 自动 HTTPS + systemd 常驻 + GitHub webhook / 定时器触发重建）。本章 Vercel 相关内容保留作为**备选方案与技术参考**；其中 `master` 分支、环境变量清单（6.3）、`npm run build` 构建口径（含 Pagefind `postbuild`）与「Git 提交后自动重建上线」的要求同样适用于自建方案。

### 6.1 GitHub 主仓库与首次推送（含用户待办）

仓库地址：`git@github.com:freeCode454/my-website.git`，账号 `freeCode454`，仓库 `my-website`。站点内容全站公开，但仓库建议设为 **Private**：`draft: true` 的草稿源文件不应提前公开；若仓库改为 Public，所有草稿与提交历史也会公开。

首次初始化与推送（先创建 `.gitignore`，内容见下方；在项目根目录执行）。**仓库已完成初始化并推送在 `master` 分支上，以下命令仅作为重建时的参考**：

```bash
cd D:/AIProject/my-website

git init
git add .
git commit -m "docs: add content spec and architecture v0.1"
git branch -M master

git remote add origin git@github.com:freeCode454/my-website.git

# 先验证 SSH 授权，再推送
ssh -T git@github.com
git push -u origin master
```

注意事项：

- **分支名（已按实际收口）**：远端默认分支是 **`master`**，不是 `main`；不改名、不重建分支。Vercel 的 Production Branch 与 `GITHUB_BRANCH` 都必须同为 `master`。
- **空仓库优先**：在 GitHub 新建仓库时不要勾选初始化 README / .gitignore，避免首次 push 需要先 pull/rebase。若已有 README，先 `git pull --rebase origin master`。
- **SSH 授权是用户本机环境**：`ssh -T git@github.com` 返回 `Hi freeCode454! You've successfully authenticated...` 才继续 push。若返回 `Permission denied (publickey)`，说明本机没有可用密钥或公钥未加到 GitHub；这是正常阻塞，处理方式见下方待办，**不要把私钥发到聊天里，也不要用别人的账号/共享凭据绕路**。
- **本架构文档的交付不包含实际 push**：文档写入本地 `docs/` 即可；首次推送需在你本机 SSH 就绪后执行。

`.gitignore` 至少包含：

```gitignore
node_modules/
.next/
.vercel/
public/pagefind/
.env
.env.local
.env.*.local
```

**待办（需用户操作）**

1. 在 GitHub 创建/确认 `freeCode454/my-website` 仓库，可见性设为 Private，不初始化 README。
2. 本机生成或导入 SSH 密钥，并把**公钥**添加到 GitHub（Settings → SSH and GPG keys）；用 `ssh -T git@github.com` 验证。没有可用密钥时，首次 push 暂停在此，不影响文档评审。
3. 首次 `git push -u origin master`，确认 GitHub 默认分支为 `master`（已完成：`origin/master` 现有 6 个 commit）。
4. 在 Vercel 导入该仓库（6.2），安装/授权 Vercel GitHub App 时只授予 `my-website` 仓库访问权。
5. 配置 6.3 的环境变量，触发一次部署，验证首页、文章页、`/admin`、搜索索引。
6. 在目标网络实测 Vercel 访问速度（见 6.7），确认是否可接受。

### 6.2 Vercel 项目（原生 Git 集成）

Vercel 原生支持 GitHub，push 即部署，不需要本地部署工具。步骤：

1. Vercel Dashboard → Add New → Project → Import Git Repository。首次使用需安装并授权 Vercel GitHub App；只勾选 `freeCode454/my-website`，不要授予全部仓库。
2. Framework Preset 自动识别 Next.js；Root Directory 保持 `./`。
3. Build Command 显式设为 `npm run build`（确保 npm 生命周期触发 `postbuild` 的 Pagefind；不要只写 `next build`）。Install Command 默认 `npm install`，Output Directory 默认 `.next`。
4. Settings → General → Node.js Version：22.x LTS。
5. Settings → Git → Production Branch：`master`；Automatic Deployments 保持开启（push 到生产分支即部署）。
6. 首版建议关闭 Preview Deployments（Settings → Git → Preview Deployments）。理由：个人站只有一条主线，减少部署次数，也避免 Preview 环境出现额外可写入口；需要分支预览时再开。
7. 在 Settings → Environment Variables 配置 6.3，Production 与 Preview 分开；保存后需重新部署才生效。
8. 点击 Deploy，或在本地 push 一次触发首个生产部署。

要点：

- 部署完全由 Vercel 的 Git 集成负责，不需要本地部署工具或项目关联文件；若本地出现 `.vercel/`，应加入 `.gitignore`。
- Vercel GitHub App 需要读取仓库内容并接收 push 事件；授权范围以安装页面为准，但不要把无关仓库全部授权。
- 若仓库是 Private，必须确保 App 已被授予该仓库，否则 Vercel 看不到仓库或收不到 push。
- 不要配置 “Ignored Build Step” 跳过内容提交；v1 每次 push 都构建，行为可预期。
- 框架自动检测失败时手动选择 Next.js；构建输出保持默认，不要改成静态导出（会失去服务端鉴权与 `/admin`）。

### 6.3 环境变量

**应用运行时（Vercel 项目环境变量）**

| 变量 | 用途 | 示例/要求 | 环境 |
| --- | --- | --- | --- |
| `SITE_URL` | canonical/sitemap 的站点根地址 | `https://your-domain.com`，无尾斜杠 | Production（Preview 可指向 Preview URL） |
| `AUTH_SECRET` | 管理员 Cookie 加密密钥 | ≥ 32 字节随机串；`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` | Production + Preview（建议两者不同） |
| `ADMIN_PASSWORD` | 管理员登录密码（仅作者使用） | 20 位以上随机密码；与读者无关，全站读者免登录 | Production；Preview 可单独设置 |
| `GITHUB_TOKEN` | 读写内容仓库 | GitHub fine-grained PAT，仅 `Contents: Read and write`；只显示一次 | 仅 Production（Preview 不配） |
| `GITHUB_OWNER` | 仓库所有者 | `freeCode454` | Production |
| `GITHUB_REPO` | 仓库名 | `my-website` | Production |
| `GITHUB_BRANCH` | 内容分支 | `master`，与 Vercel Production Branch 一致 | Production |

**GitHub token 创建方式（不记录真实值）**

1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token。
2. Resource owner 选 `freeCode454`；Repository access 选 **Only select repositories** → `my-website`。
3. Repository permissions：**Contents: Read and write**（Metadata 会自动只读）；不勾选 Actions、Administration、Secrets、Webhooks 等无关权限。
4. 设置有效期（如 90 天或 1 年），在日历中记录轮换日期；生成后立即粘贴到 Vercel 环境变量，不要把 token 写进仓库、`.env` 示例、聊天或日志。

规则：

- `GITHUB_TOKEN` 只存 Vercel 的 Production 环境变量；Preview 不配置可写令牌。Preview 部署默认关闭（6.2），即使开启也无法在线保存。
- 部署授权由 Vercel 的 GitHub App 连接管理，应用运行时不需要任何部署凭据。
- 轮换流程：GitHub 重新生成 token → 更新 Vercel 环境变量 → 重新部署；改 `ADMIN_PASSWORD` 不会让已签发 Cookie 失效，要强制所有管理员重新登录需同时改 `AUTH_SECRET`。
- 环境变量修改后需要重新部署才生效。

### 6.4 从提交到上线（自动部署）

```
本地写作：编辑 content → git commit → git push origin master
        → GitHub 仓库更新
        → Vercel 收到 push → npm run build（next build + Pagefind）→ 上线

在线编辑：/admin 保存 → GitHub Contents API 创建 commit
        → 同一个 push 事件 → Vercel 自动构建 → 上线
```

- 两条写作路径最终都落到 GitHub 的同一个分支，触发方式完全一致；没有单独的“部署命令”，也没有额外的中转环节。
- 部署状态：Vercel → Deployments 看构建日志与当前生产版本；GitHub commit 旁也会显示部署检查状态。
- 典型耗时 1–3 分钟（依赖安装、Next.js 构建、Pagefind 索引）；首次构建或依赖缓存为空时可能更久。
- Hobby 同时只跑 1 个构建：连续保存会排队，`/admin` 提示应写“已提交，部署排队/构建中”，而不是“已上线”。
- push 没有触发部署时：先检查 Vercel 项目的 Git 集成是否仍连接、GitHub App 是否仍有该仓库权限；修复后在 Vercel 控制台点 **Redeploy**，不需要本地操作。
- 构建失败：Vercel 保留上一个成功的生产部署，线上不会变成半成品；修复提交后重新 push。首版关闭 Preview，风险较大的改动建议先在本地 `npm run build` 验证。
- 环境变量变更后，用 Vercel 控制台的 Redeploy 让新值生效；内容变更仍应走 Git，保证提交历史是唯一事实源。
- `content/` 必须入库；`public/pagefind` 由构建生成，已在 `.gitignore` 中排除，不要提交索引产物。

### 6.5 构建产物与缓存

- 公开页面：构建期生成 HTML，走 Vercel CDN；不消耗函数调用。
- 管理页/API：动态函数；每次访问计入函数调用；管理响应不缓存（`no-store`）。
- Pagefind 索引：`public/pagefind` 静态文件；Component UI 只在用户打开搜索时加载索引分片，不在首屏加载。
- 图片：`public/images` 原样静态托管。若使用 `next/image` 优化，会计入 Hobby 每月 5,000 次图片变换额度；首版建议直接使用已压缩的静态图片。
- 无 ISR：内容变更通过 GitHub 提交触发重新部署生效，不需要 `revalidate`。
- 部署失败不会产生新版本；线上仍是上一次成功部署。Git 集成会在每个 commit 上记录部署状态，最终以 Vercel Deployments 的当前生产版本为准。

### 6.6 Vercel Hobby 额度与影响

以下为 2026-12 查询到的 Hobby 主要额度（以 Vercel 官方控制台为准，平台可能调整）：

| 项目 | Hobby 额度 | 对本项目的影响 |
| --- | --- | --- |
| Fast Data Transfer | 100 GB/月 | 长文和搜索索引是主要流量；个人站通常远低于上限 |
| CDN 请求 | 约 100 万/月 | 静态公开页；正常访问无压力 |
| 函数调用 | 100 万/月 | 只有管理页、管理员登录/保存 API 消耗；个人使用极少 |
| Active CPU | 4 CPU 小时/月 | 管理页会话解密与保存逻辑；量小 |
| Provisioned Memory | 360 GB-小时/月 | 同上 |
| 部署次数 | 100 次/天 | 每次 push 或 `/admin` 保存产生一次 commit、一次自动部署；个人写作足够，不要脚本化批量提交 |
| 并发构建 | 1 | 连续保存会排队；`/admin` 提示“构建中/排队中” |
| 构建分钟 | 约 6,000 分钟/月（第三方汇总；官方 Hobby 页面未显式列出） | 每次构建约 1–3 分钟；100 次/月约 100–300 分钟，余量充足 |
| Web Analytics | 5 万事件/月，30 天数据留存 | 个人站足够；超出不额外计费但停止收集 |
| Speed Insights | 1 万事件/30 天（团队共享） | 首版可不启用 |
| 图片优化 | 5,000 次变换/月 | 用静态图片可完全绕开 |
| 函数限制 | 最长 300s、2 GB/1 vCPU、请求体 4.5 MB | `/admin` 保存 1 MB 正文以内安全 |
| 用途限制 | 仅个人、非商业 | 若未来接广告/赞助/商业内容，需升级或迁移 |

另外注意：

- **Vercel 在中国大陆访问速度一般**：这是待实测风险（见 0.4 与 6.7），不是额度问题；升级 Pro 也不会改变网络路径。
- 每次 `/admin` 保存都是一次 GitHub commit + 一次 Vercel 部署；不要在编辑器里做“每 10 秒自动保存到仓库”。
- 超出 Vercel 额度通常不能按量付费，超限后多数功能需要等待 30 天重置或站点被暂停（以官方说明为准）。

粗略容量估算：按平均每页 50–150 KB 压缩后流量，100 GB 约对应 70 万–200 万 PV 量级；10 万字长文单页可能 150–250 KB 压缩后大小，按长文占比折算。个人学习站通常远达不到。

### 6.7 监控、回滚、备份与访问速度

- **部署确认**：Vercel → Deployments 查看最新生产部署与构建日志；GitHub commit 上也有部署检查状态。首次接入、改环境变量或修 Git 集成后，用控制台 Redeploy。部署完成后主动打开站点抽查。
- **构建后检查**：Pagefind 索引页数 = 非 `draft` 内容页数；sitemap 包含全部非 `draft` 内容且不含 `/admin`；未登录访问 `/admin` 跳转 `/admin/login`；内容页 `data-pagefind-body` 存在。
- **Analytics**：`@vercel/analytics/next` 的 `<Analytics />` 放在根布局；仅在 `VERCEL_ENV === 'production'` 渲染，避免 Preview 流量污染数据。启用后仍需在 Vercel 项目设置中打开 Web Analytics。
- **回滚**：Vercel 控制台可即时回滚到历史部署；但在 Git 集成下，下一次 push 会重新部署最新提交。若内容本身有问题，应在 GitHub `git revert` 后 push，让仓库与线上一致；Instant Rollback 只用于构建/依赖突发故障的临时止损。
- **备份**：GitHub 仓库本身即备份；建议本地保留一份 clone。无需数据库备份。
- **国内访问速度实测**：上线前用目标网络测首页、10 万字长文、管理页、搜索；记录 TTFB/LCP。若不可接受，Vercel 侧没有低成本解法；只能考虑国内静态托管（备案、失去管理鉴权与在线编辑）或整体更换架构，详见 6.8 与第 7 节。

### 6.8 备选与不推荐方案（简要）

- **国内静态托管 / 对象存储 + CDN**：需要 `output: 'export'`，会失去管理员密码校验、加密 Cookie、`/admin` 保存 API 与在线编辑；国内自定义域名通常还要求 ICP 备案。**不推荐**作为本项目方案，仅作提示。
- **其他支持 Git 的 PaaS（Netlify / Cloudflare Pages 等）**：可能支持 Next.js，但 `proxy.ts` 的 Node runtime、Vercel Functions 限制与管理页动态行为都需要逐项验证；不是无成本平移。只有 Vercel 国内速度不可接受时才值得评估。
- **自建服务器 / 容器**：可控性最高，也能选国内节点，但要把系统更新、TLS、备份、限流、防爆破全部自己承担；对个人知识站是明显的运维负担，不纳入 v1。（2026-12-15 口径更新：站主已选择自建云服务器方案，落地步骤见 `docs/deploy-guide-cloud.md`、配套文件见 `deploy/`，上述运维项由该清单承接。）
- 不展开其他托管方案；如果 Vercel 国内速度不可接受，应把它当作架构级取舍重新评估，而不是微调。

### 6.9 何时需要升级/换方案

- 带宽 > 100 GB/月、函数调用接近 100 万/月、构建分钟不够 → 升级 Pro 或重新选托管。
- 需要自定义 WAF/全局限流、团队协作、Vercel 部署预览链接的访问保护（与站点读者无关，站点本身仍全站公开） → Vercel Pro 或外部服务。
- 文章数 > 300–500 篇、构建时间明显变长 → 重新评估 Pagefind 全量索引与 SSG 构建策略（增量构建/ISR/外置搜索）。
- 需要图片上传/处理流水线 → 引入 Vercel Blob/R2 + 图片处理，或继续走 Git + 本地压缩。
- 需要多作者协作、角色权限 → 放弃“单密码 + Cookie”，改用 Auth.js + 数据库。

---

## 7. 需要你拍板的关键问题

以下问题会改变实现范围或架构，请逐项确认。原第 2、8、9 项涉及私有区与读者密码，已决：不做私有内容，全站公开，相关条目已删除。每项给出推荐项；若全部按推荐执行，v0.1 可以直接开工。

| # | 决策点 | 推荐 | 备选与影响 |
| --- | --- | --- | --- |
| 1 | **GitHub 内容仓库是否保持 Private** | **建议是**（非内容保密硬性） | 站点内容全站公开，但仓库 Public 会提前暴露 `draft` 草稿源文件与提交历史；若接受草稿公开，可改为 Public |
| 2 | **`/admin` 是否首版支持图片上传** | **建议 v1.1**（首版只编辑文本；图片走本地 Git） | 内容规范 8.2 要求“上传自动落到 `public/images/...`”；若首版必须有，需增加客户端压缩、GitHub 二进制提交、大小/格式校验，约 1–2 天开发量 |
| 3 | **是否为 `prompts` 代码块提供“一键复制”** | **是**（内容规范 5.3 明确要求） | 一个小型客户端组件即可；不做会影响提示词库的核心体验 |
| 4 | **MDX 是否支持** | **否，首版仅 Markdown + GFM** | 若需要交互组件，用受控指令 + 固定组件白名单；直接放开 MDX 会带来构建期代码执行风险，且与 `/admin` 在线编辑冲突 |
| 5 | **单篇 10 万字如何承载** | 首版支持单文件（性能措施见 2.7）；若按内容规范 7.1，> 6 万字优先拆系列 | 单文件实现简单、保真；拆系列阅读与在线编辑体验更好，但需要重组内容。这是内容规范待确认事项 2，必须定一个迁移策略 |
| 6 | **`/admin` 的创建范围** | 首版：可编辑全部既有内容 + 新建独立文章；系列/章节新建走本地 Git | 若需要在线新建系列，需要额外处理 `index.md`、`seriesOrder`、目录创建与校验，工作量增加 |
| 7 | **`/admin` 每次保存都触发一次自动部署，是否接受** | **接受**（显式点击保存才提交；提示 1–3 分钟部署窗口） | 若希望攒多次修改再上线，需要草稿/暂存分支与手动合并，复杂度明显上升；v1 不建议 |
| 8 | **是否接受 Vercel 在中国大陆的访问速度** | **上线前实测后再定**（首页、长文、管理页、搜索） | 这是架构级风险：Vercel 无中国大陆节点，升级 Pro 也不改变；若不可接受，只能考虑国内静态托管（备案、失去管理鉴权与在线编辑）或整体换方案 |
| 9 | **搜索验收与降级容忍度** | 上线前用 3.6 的查询集验收；不达标再切 FlexSearch（+1–2 天） | 若要求拼音搜索、同义词、错别字纠正，Pagefind 不满足，需要外置搜索服务 |
| 10 | **访问统计的深度** | 首版只接 Vercel Analytics（5 万事件/月、30 天留存） | 若需要长期趋势、文章级报表、事件埋点，需 Plausible/Umami 等（额外成本/运维） |
| 11 | **管理登录防爆破强度** | 长随机密码 + 常数时间比较 + 进程内限流 + 300ms 延迟 | 若担心管理密码被暴力破解，接 Upstash Redis 做全局限流（新增外部依赖与免费额度限制） |
| 12 | **未来规模** | 按 50–100 篇设计；超过 300–500 篇再评估构建/搜索 | 若一年内会到数百篇，建议提前把长文拆系列并关注构建时间/索引体积 |

另外两项不需要单独拍板、但需要知情的取舍：

- **Next.js 16 的 `proxy.ts` 运行在 Node runtime，不再是 Edge**；本文的 `Buffer` + Web Crypto 实现依赖这一点。若你希望锁 Next.js 15（`middleware.ts`），代码需要小改，架构不变。
- **Pagefind 索引依赖 `.next/server/app`**，升级 Next.js 后要回归搜索；这是当前最“脆”的一环，已列入风险登记。

---

## 附录 A：依赖清单（建议）

| 包 | 用途 | 备注 |
| --- | --- | --- |
| `next@16.x` / `react@19.x` / `react-dom@19.x` | 框架 | 锁大版本；Node 22 LTS |
| `typescript` | 类型 | 严格模式 |
| `zod` | frontmatter/API 校验 | 前后台共用 schema |
| `gray-matter` | 解析 frontmatter | 仅解析；保存用自定义序列化 |
| `unified` / `remark-parse` / `remark-gfm` / `remark-rehype` | Markdown 管线 | 不开启原始 HTML |
| `rehype-slug` / `rehype-autolink-headings` / `rehype-stringify` | 标题锚点与输出 | |
| `rehype-pretty-code` / `shiki` | 构建期代码高亮 | 单主题 |
| `github-slugger` / `unist-util-visit` / `mdast-util-to-string` | TOC | 与 rehype-slug 同算法 |
| `pagefind@^1.6`（dev） | 静态索引（Node API） | postbuild；显式指定干净 URL |
| `@pagefind/component-ui@^1.6` | 搜索 UI Web Components | 版本与索引器对齐 |
| `@vercel/analytics` | 访问统计 | 根布局 `<Analytics />` |
| `tsx`（dev） | 运行内容检查脚本 | |
| `yaml` 或 `js-yaml` | 自定义 frontmatter 序列化 | 需 golden tests |

不引入：数据库、ORM、Auth 框架、CSS-in-JS 运行时、搜索 SaaS、图片处理 SDK（首版）。

## 附录 B：风险登记

| 风险 | 概率/影响 | 缓解 |
| --- | --- | --- |
| GitHub 仓库公开导致草稿源文件提前可见 | 中/中 | 仓库建议 Private；若改 Public，需接受 `draft` 源文件与提交历史公开 |
| 内容误将 `draft` 设为 false 导致提前发布 | 中/中 | 发布前检查 frontmatter；`check-content` 输出草稿/已发布统计；重要内容先在本地构建预览 |
| 全站公开内容写入敏感信息 | 中/高 | 内容规范明确禁止密钥/隐私；发布前人工检查；GitHub token 只存 Vercel |
| 管理中间件绕过或 matcher 配错 | 低/高 | 页面与 API 二次校验；Next.js 保持补丁版本；上线前用未登录请求测试 `/admin` 与保存 API |
| 管理员密码爆破 | 中/中 | 长随机密码、常数时间比较、登录延迟、进程内限流；必要时 Upstash |
| 管理员 Cookie 密钥泄露 | 低/高 | 仅存 Vercel 环境变量；轮换 `AUTH_SECRET` 强制重新登录；不在日志中出现 |
| Pagefind 中文效果不达预期 | 中/中 | 3.6 验收集；不达标切 FlexSearch；保留查询回归清单 |
| `.next/server/app` 路径变化（Next 升级） | 中/高 | 锁版本；构建后校验索引页数；升级时先跑搜索回归 |
| `/admin` 保存成功但 Vercel 构建失败，线上仍旧 | 中/中 | 保存提示“部署中”；以 Deployments 状态为准；构建失败保留上一版本；修复后重新 push/Redeploy |
| 每次保存触发部署，密集保存排队 | 中/低 | 仅显式保存；提示排队；不做自动保存；必要时合并修改后一次提交 |
| GitHub fine-grained token 过期/泄露 | 中/中 | 仅 Contents RW + 单仓库；仅 Production；设有效期并轮换；日志不打印请求头 |
| GitHub API 限流/故障或 409 冲突 | 中/中 | 低频调用；sha 乐观锁；409 不自动合并；401/403 提示更新 token；失败保留草稿 |
| 首次 push 的 SSH 授权未就绪 | 中/中 | 按 6.1 待办配置公钥并 `ssh -T` 验证；未就绪时暂停 push，不绕路 |
| Vercel GitHub App 权限/连接失效，push 不部署 | 低/中 | 检查 App 仓库授权与 Git 集成；控制台 Redeploy；重新连接 |
| **Vercel 中国大陆访问慢/不稳定** | **中/高** | 目标网络实测；不达标则评估国内静态托管（备案、失去管理鉴权与在线编辑）或换架构 |
| sha 冲突/覆盖他人修改 | 中/中 | sha 乐观锁；冲突时不自动合并；覆盖需二次确认；本地草稿保留 |
| 单篇 10 万字首屏/编辑性能 | 中/中 | 2.7 的预算与措施；超阈值拆系列；构建期 HTML 体积告警 |
| Vercel Hobby 额度超限/非商业条款 | 低/高 | 监控 Analytics/带宽/构建分钟；个人非商业使用；超限前升级 |
| Vercel 构建失败导致内容未上线 | 中/低 | 构建前 `check-content`；表单同 schema 校验；失败保留上一部署；及时修 commit |
| 预览部署暴露管理入口 | 低/中 | 首版关闭 Preview；开启时管理页仍走同一鉴权且不配可写 GitHub token |

## 附录 C：参考资料

- Next.js 16 `proxy.ts`（middleware 更名、Node runtime）：<https://nextjs.org/docs/app/api-reference/file-conventions/proxy>
- Next.js 16 升级指南（middleware → proxy）：<https://nextjs.org/docs/app/guides/upgrading/version-16>
- Next.js `cookies()` API：<https://nextjs.org/docs/app/api-reference/functions/cookies>
- Pagefind 索引内容控制（`data-pagefind-body` 白名单）：<https://pagefind.app/docs/indexing/>
- Pagefind 多语言与中文分词（extended release、`zh-CN`）：<https://pagefind.app/docs/multilingual/>
- Pagefind Component UI（1.5）：<https://pagefind.app/docs/component-ui/>
- Pagefind + Next.js 构建目录集成（Nextra 文档，社区通行做法）：<https://nextra.site/docs/guide/search>
- Vercel Hobby 计划与限额：<https://vercel.com/docs/plans/hobby>、<https://vercel.com/pricing>
- Vercel Web Analytics 限额：<https://vercel.com/docs/analytics/limits-and-pricing>
- Vercel Functions 限制：<https://vercel.com/docs/functions/limitations>
- Vercel Git 集成（连接 GitHub、push 自动部署）：<https://vercel.com/docs/deployments/git>
- Vercel for GitHub（GitHub App 授权）：<https://vercel.com/docs/deployments/git/vercel-for-github>
- Vercel 部署管理与回滚：<https://vercel.com/docs/deployments/managing-deployments>
- GitHub REST API：仓库内容（Contents）：<https://docs.github.com/en/rest/repos/contents>
- GitHub REST API：Git Trees（目录列表）：<https://docs.github.com/en/rest/git/trees>
- GitHub fine-grained personal access token：<https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens>
- GitHub SSH 连接与公钥配置：<https://docs.github.com/en/authentication/connecting-to-github-with-ssh>

> 额度与版本信息按 2026-12-10 查询结果整理；GitHub API 参数、Vercel 限额与 Git 集成行为上线前需再核对官方页面。
