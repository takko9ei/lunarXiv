(async function () {
  const form = document.querySelector(".header-search-box");
  const list = document.getElementById("paper-list");
  const count = document.getElementById("result-count");
  const message = document.getElementById("search-message");
  const query = new URLSearchParams(location.search).get("q") || "";
  form.elements.q.value = query;
  const normalize = (text) => text.normalize("NFKC").toLowerCase();
  const terms = normalize(query.trim()).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return;

  try {
    const response = await fetch("papers-index.json");
    if (!response.ok) throw new Error("Could not load search index");
    const papers = await response.json();
    const matchingIds = new Set();
    for (const { id, title, authors, date, keywords, subjects = [], doi, status = "" } of papers) {
      const searchable = normalize([id, title, ...authors, date, ...keywords, ...subjects, doi, status].join("\n"));
      if (terms.every((term) => searchable.includes(term))) matchingIds.add(id);
    }

    for (const row of list.children) {
      row.hidden = !matchingIds.has(row.dataset.paperId);
    }
    count.textContent = String(matchingIds.size);
    if (matchingIds.size === 0) {
      message.textContent = "No papers match this search.";
      message.hidden = false;
    }
  } catch {
    message.textContent = "Search is unavailable. You can still browse all papers below.";
    message.hidden = false;
  }
})();
