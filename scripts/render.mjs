import { doiHref } from "./papers.mjs";

const escapeMap = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const longDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
export const AFFILIATION = "Yachiyo University";

export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => escapeMap[character]);
}

export function paperPath(id) {
  return `papers/${id}/`;
}

function pdfPath(id) {
  return `assets/pdf/${id}.pdf`;
}

function searchHref(root, query) {
  return `${root}?${new URLSearchParams({ q: query })}`;
}

function renderLayout({ title, canonical, root = "./", main, script = "" }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | lunarXiv</title>
  ${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}">` : ""}
  <link rel="icon" href="${root}assets/image/lunarxiv-logo.png" type="image/png">
  <link rel="stylesheet" href="${root}css/style.css">
</head>
<body>
  <header>
    <div class="header-top">
      <div class="header-top-left">
        <img src="${root}assets/image/university-logo.png" alt="" class="header-crest">
        <span class="header-school-name">${AFFILIATION}</span>
      </div>
      <span class="header-top-right">We gratefully acknowledge support from the Asahi Foundation.</span>
    </div>
    <div class="header-bottom">
      <a href="${root}" class="logo" aria-label="lunarXiv">
        <span class="logo-brand" aria-hidden="true">
          <span class="logo-word">lunar</span>
          <img src="${root}assets/image/lunarxiv-logo.png" alt="" class="logo-img">
          <span class="logo-word">iv</span>
        </span>
      </a>
      <span class="header-divider" aria-hidden="true"></span>
      <div class="header-university">
        <img src="${root}assets/image/university-logo.png" alt="" class="header-crest-inline">
        <span class="header-university-name">${AFFILIATION}</span>
      </div>
      <form class="header-search-box" action="${root}" role="search">
        <input type="search" name="q" placeholder="Search..." aria-label="Search papers">
        <button type="submit">Search</button>
      </form>
    </div>
  </header>

  ${main}

  <footer>
    <div class="footer-content">
      <div class="footer-col"><ul>
        <li><a href="#disclaimer" data-modal="about">About</a></li>
        <li><a href="#disclaimer" data-modal="copyright">Copyright</a></li>
      </ul></div>
      <div class="footer-col"><ul>
        <li><a href="mailto:lzh310@outlook.com" data-modal="contact">Contact</a></li>
        <li><span class="icon-mock" aria-hidden="true">➤</span><a href="mailto:lzh310@outlook.com" data-modal="post">Post</a></li>
      </ul></div>
    </div>
    <p class="site-disclaimer" id="disclaimer">
      <strong>Disclaimer / 虚构内容声明</strong>
      本站为 ameato9ei 的粉丝作品。站内论文、数据和结论均为虚构，与现实中的学术机构、政府、企业或研究组织无关。
    </p>
  </footer>

  <div id="footer-modal" class="footer-modal" aria-hidden="true">
    <div class="footer-modal-overlay"></div>
    <div class="footer-modal-box">
      <button type="button" class="footer-modal-close" aria-label="Close">&times;</button>
      <div class="footer-modal-body"></div>
    </div>
  </div>
  <script src="${root}js/footer.js" defer></script>
  ${script}
</body>
</html>
`;
}

function renderAuthors(authors, root) {
  return authors.map((author) =>
    `<a href="${searchHref(root, author)}" class="author-name">${escapeHtml(author)}</a>`,
  ).join(", ");
}

function renderResult({ metadata, preview: { abstractText } }, withPdf) {
  const { id, title, authors, keywords, date } = metadata;
  const detail = paperPath(id);
  const tags = keywords.slice(0, 3).map((keyword, index) =>
    `<span class="tag${index === 0 ? "" : " secondary"}">${escapeHtml(keyword)}</span>`,
  ).join("");
  const excerpt = abstractText.length > 450 ? abstractText.slice(0, 450).trimEnd() + "…" : abstractText;
  const submitted = new Date(date);

  return `<li class="result-item" data-paper-id="${id}">
  <div class="list-identifier">
    <a href="${detail}" class="arxiv-id-link">${id}</a>
    ${withPdf ? `<span class="format-links">[<a href="${pdfPath(id)}">pdf</a>]</span>` : ""}
    ${tags ? `<div class="tag-container">${tags}</div>` : ""}
  </div>
  <div class="list-title">${escapeHtml(title)}</div>
  <div class="list-authors"><span class="meta-label">Authors:</span> ${renderAuthors(authors, "./")}</div>
  <p class="abstract"><span class="abstract-prefix">Abstract:</span> ${escapeHtml(excerpt)}
    <a href="${detail}">▽ More</a>
  </p>
  <div class="submission-history">
    <span class="meta-label">Submitted</span> <time datetime="${date}">${longDate.format(submitted)}</time>.
    <span class="meta-label">Originally announced</span> ${monthYear.format(submitted)}.
  </div>
</li>`;
}

export function renderHome(papers, siteUrl, withPdf) {
  return renderLayout({
    title: "Search",
    canonical: siteUrl.href,
    main: `<main class="main-container">
    <h1 class="page-title" aria-live="polite">Showing <span id="result-count">${papers.length}</span> results</h1>
    <p class="search-message" id="search-message" role="status" hidden></p>
    <ol class="results-list" id="paper-list">
      ${papers.map((paper) => renderResult(paper, withPdf)).join("\n")}
    </ol>
  </main>`,
    script: '<script src="./js/search.js" defer></script>',
  });
}

export function renderPaper({ metadata, preview: { abstractHtml, bodyHtml, referencesHtml } }, siteUrl, withPdf) {
  const { id, title, authors, keywords, subjects, date, doi, status } = metadata;
  const root = "../../";

  return renderLayout({
    title,
    root,
    canonical: new URL(paperPath(id), siteUrl).href,
    main: `<main class="content-wrapper">
    <article class="main-column">
      <nav class="header-breadcrumbs" aria-label="Breadcrumb"><a href="${root}">Home</a><span> &gt; </span>${id}</nav>
      <h1 class="paper-title">${escapeHtml(title)}</h1>
      <div class="detail-authors">${renderAuthors(authors, root)}</div>
      <section class="abstract-block">
        <h2 class="abstract-prefix">摘要</h2>
        ${abstractHtml}
      </section>
      <table class="metatable">
        <tbody>
          <tr><th scope="row" class="table-label">Keywords:</th><td>${keywords.map(escapeHtml).join("；")}</td></tr>
          ${subjects?.length ? `<tr><th scope="row" class="table-label">Subjects:</th><td>${subjects.map(escapeHtml).join("；")}</td></tr>` : ""}
          ${status ? `<tr><th scope="row" class="table-label">Status:</th><td>${escapeHtml(status)}</td></tr>` : ""}
          <tr><th scope="row" class="table-label">Cite as:</th><td>${id}</td></tr>
          <tr><th scope="row" class="table-label">DOI:</th><td><a href="${escapeHtml(doiHref(doi))}">${escapeHtml(doi)}</a></td></tr>
        </tbody>
      </table>
      <section class="submission-history-block">
        <h2>Submission history</h2>
        <p>From: ${escapeHtml(authors[0])}<br>
          <strong>[v1]</strong> <time datetime="${date}">${longDate.format(new Date(date))}</time>
        </p>
      </section>
      <div class="paper-body">${bodyHtml}${referencesHtml ? `<h2>参考文献</h2>\n${referencesHtml}` : ""}</div>
    </article>
    ${withPdf ? `<aside class="sidebar">
      <div class="sidebar-box">
        <h2 class="sidebar-header">Access Paper</h2>
        <a href="${root}${pdfPath(id)}" class="download-btn" download>Download PDF</a>
      </div>
    </aside>` : ""}
  </main>`,
  });
}

export function renderLegacyDetail(papers) {
  const ids = JSON.stringify(papers.map(({ metadata }) => metadata.id));
  return renderLayout({
    title: "Paper archive",
    main: `<main class="main-container">
      <h1>Paper archive</h1>
      <p>Find the paper in the <a href="./">paper list</a>.</p>
    </main>`,
    script: `<script>
  const id = new URLSearchParams(location.search).get("id")?.trim();
  if (${ids}.includes(id)) location.replace("./papers/" + id + "/");
  </script>`,
  });
}

export function renderSitemap(papers, siteUrl) {
  const urls = papers.map(({ metadata }) => `  <url>
    <loc>${escapeHtml(new URL(paperPath(metadata.id), siteUrl).href)}</loc>
  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${escapeHtml(siteUrl.href)}</loc></url>
${urls.join("\n")}
</urlset>
`;
}
