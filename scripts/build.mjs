import { renameSync, rmSync } from "node:fs";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { MIN_FULL_TEXT_CHARACTERS, ROOT, loadPapers } from "./papers.mjs";
import { paperPath, renderHome, renderLegacyDetail, renderPaper, renderSitemap } from "./render.mjs";

const dist = join(ROOT, "dist");
const defaultSiteUrl = "https://takko9ei.github.io/lunarXiv/";

function getSiteUrl() {
  const url = new URL(process.env.SITE_URL || defaultSiteUrl);
  if (!["http:", "https:"].includes(url.protocol) || url.search || url.hash || url.username || url.password) {
    throw new Error("SITE_URL 必须是无凭据、查询参数或片段的 HTTP(S) 站点 URL");
  }
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url;
}

async function build(papers, withPdf) {
  const siteUrl = getSiteUrl();
  const workspace = await mkdtemp(join(ROOT, ".lunarxiv-build-"));
  const stage = join(workspace, "site");
  try {
    await mkdir(stage);
    for (const directory of ["assets", "css", "js"]) {
      await cp(join(ROOT, directory), join(stage, directory), { recursive: true });
    }

    for (const paper of papers) {
      const directory = join(stage, paperPath(paper.metadata.id));
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, "index.html"), renderPaper(paper, siteUrl, withPdf));
    }

    await writeFile(join(stage, "index.html"), renderHome(papers, siteUrl, withPdf));
    await writeFile(join(stage, "detail.html"), renderLegacyDetail(papers));
    await writeFile(join(stage, "papers-index.json"), JSON.stringify(papers.map(({ metadata }) => metadata), null, 2) + "\n");
    await writeFile(join(stage, "sitemap.xml"), renderSitemap(papers, siteUrl));

    if (withPdf) {
      const { generatePdfs } = await import("./pdf.mjs");
      await generatePdfs(stage, papers, workspace);
    }

    const report = {
      pdfEnabled: withPdf,
      minFullTextCharacters: MIN_FULL_TEXT_CHARACTERS,
      papers: papers.map(({ metadata: { id }, fullText, warning }) => ({
        id,
        pdfSource: fullText ? "full.md" : "index.md",
        fullTextCharacters: fullText?.characters ?? null,
        warnings: warning ? [warning] : [],
      })),
    };
    await writeFile(join(stage, "build-report.json"), JSON.stringify(report, null, 2) + "\n");

    // 发布前先完成全部产物，以便校验或 PDF 生成失败时保留上一次的站点。
    rmSync(dist, { recursive: true, force: true });
    renameSync(stage, dist);
  } finally {
    await rm(workspace, { recursive: true, force: true, maxRetries: 3 });
  }
}

try {
  const { values } = parseArgs({ options: { validate: { type: "boolean" }, "skip-pdf": { type: "boolean" } } });
  const papers = await loadPapers();
  const warnings = papers.flatMap(({ warning }) => warning ? [warning] : []);
  for (const { file, message } of warnings) console.warn(`警告 ${file} — ${message}`);
  console.log(`校验通过：${papers.length} 篇论文，${warnings.length} 条全文警告。`);
  if (!values.validate) {
    const withPdf = !values["skip-pdf"];
    await build(papers, withPdf);
    console.log(`构建完成：dist/ 含 ${papers.length} 个详情页${withPdf ? `和 ${papers.length} 份 PDF` : "（跳过 PDF）"}。`);
    console.log("构建报告：dist/build-report.json");
  }
} catch (error) {
  console.error(`lunarXiv 构建失败\n${error.message}`);
  process.exitCode = 1;
}
