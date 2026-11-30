import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import MarkdownIt from "markdown-it";
import { parse } from "yaml";

export const ROOT = fileURLToPath(new URL("../", import.meta.url));
export const PAPERS_DIR = join(ROOT, "content", "papers");
export const PAPER_ID_PATTERN = /^\d{2}(?:0[1-9]|1[0-2])\.(?!00000)\d{5}$/;
export const MIN_FULL_TEXT_CHARACTERS = 2400;

const requiredFields = ["id", "title", "authors", "date", "keywords", "doi"];
const allowedFields = new Set([...requiredFields, "subjects", "status"]);
const markdown = new MarkdownIt({ html: false });

export function isPaperDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith("0000")) {
    return false;
  }
  const parsed = new Date(date);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function isText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function doiHref(doi) {
  if (/^10\.\d{4,9}\/\S+$/i.test(doi)) {
    return `https://doi.org/${encodeURI(doi)}`;
  }
  if (/^https?:\/\/\S+$/i.test(doi) && URL.canParse(doi)) {
    return doi;
  }
  return null;
}

function validateMetadata(metadata, directory, seenIds) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new Error("front matter 必须是 YAML 映射");
  }
  for (const field of requiredFields) {
    if (!Object.hasOwn(metadata, field)) {
      throw new Error(`缺少必填字段 ${field}`);
    }
  }
  for (const field of Object.keys(metadata)) {
    if (!allowedFields.has(field)) {
      throw new Error(`未知字段 ${field}`);
    }
  }

  const { id, title, authors, date, keywords, subjects, doi, status } = metadata;
  if (typeof id !== "string" || !PAPER_ID_PATTERN.test(id)) {
    throw new Error("id 必须是 YYMM.序号 字符串，其中月份为 01–12，序号为 00001–99999");
  }
  if (seenIds.has(id)) {
    throw new Error(`id ${id} 重复（已用于目录 ${seenIds.get(id)}）`);
  }
  seenIds.set(id, directory);
  if (id !== directory) {
    throw new Error(`id ${id} 与目录名 ${directory} 不一致`);
  }
  if (!isText(title)) {
    throw new Error("title 必须是非空字符串");
  }
  if (!isPaperDate(date)) {
    throw new Error("date 必须是 YYYY-MM-DD 格式的有效日期");
  }
  for (const field of ["authors", "keywords", "subjects"]) {
    if (!Object.hasOwn(metadata, field)) continue;
    const values = metadata[field];
    if (!Array.isArray(values) || !values.every(isText)) {
      throw new Error(`${field} 必须是由非空字符串组成的数组`);
    }
  }
  if (authors.length === 0) {
    throw new Error("authors 至少需要一位作者");
  }
  if (!isText(doi) || !doiHref(doi)) {
    throw new Error("doi 必须是 DOI 编号或 HTTP(S) URL");
  }
  if (Object.hasOwn(metadata, "status") && !isText(status)) {
    throw new Error("status 必须是非空字符串");
  }

  return { id, title, authors, date, keywords, subjects, doi, status };
}

function parseBody(body) {
  const env = {};
  const tokens = markdown.parse(body, env);
  const headings = tokens.flatMap((token, index) =>
    token.type === "heading_open" && token.tag === "h2" && token.level === 0
      ? [{ index, title: tokens[index + 1].content }]
      : [],
  );
  const [abstractHeading, bodyHeading] = headings;
  const referencesHeading = headings.at(-1);
  if (abstractHeading?.index !== 0 || abstractHeading.title !== "摘要") {
    throw new Error("正文必须从 ## 摘要 开始");
  }
  if (headings.length < 3 || referencesHeading.title !== "参考文献") {
    throw new Error("摘要后需要至少一个二级正文小节，最后一个二级标题应为 ## 参考文献");
  }

  const abstract = tokens.slice(3, bodyHeading.index);
  if (abstract.length === 0) {
    throw new Error("## 摘要 需要填写内容");
  }
  const bodyTokens = tokens.slice(bodyHeading.index, referencesHeading.index);
  if (!bodyTokens.some((token) => token.level === 0 && !token.type.startsWith("heading_"))) {
    throw new Error("正文小节需要填写内容");
  }

  const inlineText = (items) => items
    .flatMap((token) => token.children ?? [])
    .map((token) => {
      if (token.type === "softbreak" || token.type === "hardbreak") return " ";
      if (["text", "code_inline", "image"].includes(token.type)) return token.content;
      return "";
    })
    .join("")
    .trim();
  for (const { index, title } of headings.slice(1, -1)) {
    if (title === "致谢") tokens[index].attrJoin("class", "acknowledgment");
  }
  const render = (items) => markdown.renderer.render(items, markdown.options, env);
  const references = tokens.slice(referencesHeading.index);
  const abstractText = inlineText(abstract);
  return {
    abstractText,
    abstractHtml: render(abstract),
    bodyHtml: render(bodyTokens),
    referencesHtml: references.length > 3 ? render(references.slice(3)) : "",
    characters: (abstractText + inlineText(bodyTokens)).match(/[\p{L}\p{N}]/gu)?.length ?? 0,
  };
}

async function loadFullText(path) {
  const file = relative(ROOT, path).replaceAll("\\", "/");
  const warn = (code, message, fullText = null) => ({ fullText, warning: { code, file, message } });
  let source;
  try {
    source = await readFile(path, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return warn("missing-full-text", "缺少全文，PDF 使用 index.md 预览。");
  }

  if (!source.trim()) {
    return warn("short-full-text", `全文为空，建议至少 ${MIN_FULL_TEXT_CHARACTERS} 个字母或数字，PDF 使用 index.md 预览。`);
  }
  let fullText;
  try {
    fullText = parseBody(source.replace(/^\uFEFF/, ""));
  } catch (error) {
    return warn("invalid-full-text", `${error.message}。PDF 使用 index.md 预览。`);
  }
  if (fullText.characters < MIN_FULL_TEXT_CHARACTERS) {
    return warn(
      "short-full-text",
      `全文计 ${fullText.characters} 个字母或数字，低于 ${MIN_FULL_TEXT_CHARACTERS} 的篇幅阈值，PDF 可能不足 2 页。`,
      fullText,
    );
  }
  return { fullText, warning: null };
}

export async function loadPapers() {
  const directories = await readdir(PAPERS_DIR, { withFileTypes: true });
  const papers = [];
  const seenIds = new Map();
  const errors = [];
  for (const directory of directories.filter((entry) => entry.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(PAPERS_DIR, directory.name, "index.md");
    try {
      const source = await readFile(path, "utf8");
      const match = source.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)([\s\S]*)/m);
      if (!match || match.index !== 0) {
        throw new Error("文件开头需要用 --- 包住 YAML front matter");
      }

      const metadata = validateMetadata(parse(match[1]), directory.name, seenIds);
      papers.push({ metadata, preview: parseBody(match[2]) });
    } catch (error) {
      errors.push(`${relative(ROOT, path)} — ${error.message}`);
    }
  }
  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
  if (papers.length === 0) {
    throw new Error("content/papers/ 下没有论文");
  }
  const sorted = papers.sort((a, b) =>
    b.metadata.date.localeCompare(a.metadata.date) || b.metadata.id.localeCompare(a.metadata.id),
  );
  return Promise.all(sorted.map(async (paper) => ({
    ...paper,
    ...await loadFullText(join(PAPERS_DIR, paper.metadata.id, "full.md")),
  })));
}
