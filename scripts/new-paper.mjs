import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";
import { stringify } from "yaml";
import { ROOT, PAPERS_DIR, PAPER_ID_PATTERN, isPaperDate } from "./papers.mjs";

async function nextId(prefix) {
  const entries = await readdir(PAPERS_DIR);
  const sequence = entries.reduce((largest, entry) =>
    entry.startsWith(prefix) && PAPER_ID_PATTERN.test(entry)
      ? Math.max(largest, Number(entry.slice(prefix.length)))
      : largest,
  0) + 1;
  if (sequence > 99999) throw new Error(`${prefix.slice(0, -1)} 的投稿序号已用尽`);
  return prefix + String(sequence).padStart(5, "0");
}

async function createPaper(id, date) {
  const directory = join(PAPERS_DIR, id);
  try {
    await mkdir(directory);
  } catch (error) {
    if (error.code === "EEXIST") throw new Error(`${id} 已存在，请使用其他编号或重试自动编号`);
    throw error;
  }

  const preview = `---
${stringify({ id, title: "", authors: [], date, keywords: [], doi: "" }).trimEnd()}
# subjects: []
# status: submitted
---

## 摘要

## 正文

## 参考文献
`;
  const fullText = `## 摘要

## INTRODUCTION / 引言

## METHODS / 方法

## RESULTS / 结果

## DISCUSSION / 讨论

## CONCLUSION / 结论

## 参考文献
`;
  try {
    await writeFile(join(directory, "index.md"), preview, { flag: "wx" });
    await writeFile(join(directory, "full.md"), fullText, { flag: "wx" });
  } catch (error) {
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
  console.log(`已在 ${relative(ROOT, directory)} 创建 index.md 和 full.md。按 docs/writing-guide.md 填写后运行 npm run validate。`);
}

try {
  const { values } = parseArgs({
    options: { date: { type: "string" }, id: { type: "string" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help) {
    console.log(`npm run new-paper -- [--date YYYY-MM-DD] [--id YYMM.00001]
默认使用 UTC 当天。YYMM 为日期中的两位年份和月份。
同月从 00001 开始，自动取现有最大序号加一，最多 99999。
可指定合法编号，已有目录保留原样。`);
  } else {
    const date = values.date ?? new Date().toISOString().slice(0, 10);
    if (!isPaperDate(date)) throw new Error("--date 必须是 YYYY-MM-DD 格式的有效日期");
    const prefix = date.slice(2, 4) + date.slice(5, 7) + ".";
    const id = values.id ?? await nextId(prefix);
    if (!PAPER_ID_PATTERN.test(id)) throw new Error("--id 必须是 YYMM.序号，月份为 01–12，序号为 00001–99999");
    if (!id.startsWith(prefix)) throw new Error("--id 的 YYMM 必须与论文日期一致，可用 --date 指定日期");
    await createPaper(id, date);
  }
} catch (error) {
  console.error(`创建论文失败：${error.message}`);
  process.exitCode = 1;
}
