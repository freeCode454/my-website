export const COLUMN_IDS = [
  "pitfalls",
  "techniques",
  "prompts",
  "tools",
  "insights",
] as const;

export type Column = (typeof COLUMN_IDS)[number];

export interface ColumnInfo {
  id: Column;
  name: string;
  /** 栏目单字标识，用于目录卡片与徽标 */
  char: string;
  tagline: string;
  description: string;
}

/** 栏目顺序即全站导航顺序，不得随意调整 */
export const COLUMNS: ColumnInfo[] = [
  {
    id: "pitfalls",
    name: "踩坑记录",
    char: "坑",
    tagline: "构建挂了、线上炸了、缓存背锅，都记在这。",
    description:
      "记录学习过程中的难点、报错与解决办法。每篇要求能复现、有解法、有结论。",
  },
  {
    id: "techniques",
    name: "工具与技巧",
    char: "技",
    tagline: "让日常开发少一点摩擦的小方法。",
    description:
      "工具的使用方法、组合工作流与操作技巧，偏向「怎么做」，配命令与配置。",
  },
  {
    id: "prompts",
    name: "提示词库",
    char: "词",
    tagline: "调过、验证过、可以直接抄的 Prompt。",
    description:
      "可复用的提示词条目，含占位变量、适用模型、场景与版本记录。",
  },
  {
    id: "tools",
    name: "常用工具",
    char: "具",
    tagline: "常年躺在 dotfiles 里的趁手家伙。",
    description:
      "单个工具的档案卡：定位、平台、价格、开源情况与优缺点。",
  },
  {
    id: "insights",
    name: "学习心得",
    char: "学",
    tagline: "怎么学、怎么记、怎么复盘。",
    description: "方法论、复盘与认知类文章，观点先行，允许没有标准答案。",
  },
];

export const COLUMN_MAP: Record<Column, ColumnInfo> = COLUMNS.reduce(
  (acc, column) => {
    acc[column.id] = column;
    return acc;
  },
  {} as Record<Column, ColumnInfo>,
);

export function isColumn(value: string): value is Column {
  return (COLUMN_IDS as readonly string[]).includes(value);
}

export function getColumn(value: string): ColumnInfo | undefined {
  return isColumn(value) ? COLUMN_MAP[value] : undefined;
}
