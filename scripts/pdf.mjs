import { createReadStream, createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { pathToFileURL } from "node:url";
import { createBrotliDecompress } from "node:zlib";
import puppeteer from "puppeteer-core";
import { paperPath } from "./render.mjs";

async function launchBrowser(workspace) {
  const customBrowser = process.env.LUNARXIV_CHROMIUM_PATH;
  const args = ["--disable-gpu", "--host-resolver-rules=MAP * ~NOTFOUND"];
  if (process.platform === "linux") args.push("--no-sandbox");
  const options = { pipe: true, userDataDir: join(workspace, "chromium-profile") };
  if (customBrowser) {
    return puppeteer.launch({ ...options, executablePath: customBrowser, headless: true, args });
  }
  if (process.platform !== "linux" || process.arch !== "x64") {
    throw new Error("内置 Chromium 适用于 Linux x64。请将 LUNARXIV_CHROMIUM_PATH 指向本机 Chrome 或 Chromium。");
  }
  // 将 npm 包中的 headless shell 解压到本次构建目录，避免共享 /tmp/chromium。
  const archive = new URL("../bin/chromium.br", import.meta.resolve("@sparticuz/chromium"));
  const executablePath = join(workspace, "chromium");
  await pipeline(
    createReadStream(archive),
    createBrotliDecompress(),
    createWriteStream(executablePath, { mode: 0o700 }),
  );
  return puppeteer.launch({
    ...options,
    executablePath,
    headless: "shell",
    args: [...args, "--no-zygote"],
  });
}

export async function generatePdfs(stage, papers, workspace) {
  const pdfDir = join(stage, "assets", "pdf");
  await mkdir(pdfDir, { recursive: true });
  const localRoot = pathToFileURL(stage + sep).href;

  const browser = await launchBrowser(workspace);
  try {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const url = request.url();
      return url.startsWith(localRoot) || url.startsWith("data:") ? request.continue() : request.abort();
    });
    await page.emulateMediaType("print");
    for (const { metadata: { id } } of papers) {
      const html = pathToFileURL(join(stage, paperPath(id), "index.html"));
      try {
        await page.goto(html.href, { waitUntil: "load" });
        await page.pdf({
          path: join(pdfDir, id + ".pdf"),
          preferCSSPageSize: true,
          waitForFonts: true,
        });
      } catch (error) {
        throw new Error(`论文 ${id} 的 PDF 生成失败：${error.message}`, { cause: error });
      }
    }
  } finally {
    await browser.close();
  }
}
