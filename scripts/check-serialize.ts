/**
 * frontmatter 序列化往返校验（验收 F-19）。
 *
 * 对 content/ 下每个 .md：解析 → 重新序列化 → 与原文件逐字节比较。
 * 不一致说明后台「不做修改直接保存」会产生 diff，或既有文件本身不符合
 * 内容规范 4.4 的格式约定。
 *
 * 默认只告警（手写文件的引号风格不该拦住构建）；加 `--strict` 时任何不一致都失败。
 */
import fs from "node:fs";
import path from "node:path";
import { parseContentFile, serializeContentFile } from "@/lib/content/serialize";
import { postMetaSchema } from "@/lib/content/schema";

const CONTENT_DIR = path.join(process.cwd(), "content");
const STRICT = process.argv.includes("--strict");

function listMarkdownFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listMarkdownFiles(abs));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".md")) out.push(abs);
  }
  return out;
}

function firstDifference(a: string, b: string): string {
  const aLines = a.split("\n");
  const bLines = b.split("\n");
  const max = Math.max(aLines.length, bLines.length);
  for (let i = 0; i < max; i += 1) {
    if (aLines[i] !== bLines[i]) {
      return `第 ${i + 1} 行\n      原文：${JSON.stringify(aLines[i] ?? "<无>")}\n      序列化：${JSON.stringify(bLines[i] ?? "<无>")}`;
    }
  }
  return "内容长度不同";
}

function main(): void {
  const files = listMarkdownFiles(CONTENT_DIR).sort();
  const failures: string[] = [];

  for (const abs of files) {
    const rel = path.relative(process.cwd(), abs).split(path.sep).join("/");
    const raw = fs.readFileSync(abs, "utf8");
    const { data, body } = parseContentFile(raw);

    const parsed = postMetaSchema.safeParse(data);
    if (!parsed.success) {
      failures.push(
        `${rel}: frontmatter 不通过 schema —— ${parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "(frontmatter)"}: ${issue.message}`)
          .join("；")}`,
      );
      continue;
    }

    const output = serializeContentFile(parsed.data, body);
    if (output !== raw) {
      failures.push(`${rel}: 往返结果与原文件不一致 —— ${firstDifference(raw, output)}`);
    }
  }

  if (failures.length > 0) {
    const header = `F-19 序列化往返不一致（${failures.length} 篇）`;
    if (STRICT) {
      console.error(`✗ ${header}：`);
      for (const failure of failures) console.error(`  - ${failure}`);
      process.exit(1);
    }
    console.warn(`⚠ ${header}（仅提示，不阻断；加 --strict 可阻断）：`);
    for (const failure of failures) console.warn(`  - ${failure}`);
    return;
  }

  console.log(`✓ F-19 序列化往返一致：${files.length} 篇内容文件逐字节相同`);
}

main();
