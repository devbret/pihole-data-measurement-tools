import { TABLE_COLUMNS, TABLE_ROW_LIMIT } from "./config.js";
import { escapeHtml, formatAgo, formatCount, formatDate, formatDuration, formatShare } from "./format.js";

export function createTable({ head, body, status }, model, onSelect) {
  let sort = { key: "n", dir: "desc" };
  let filter = "all";
  let matches = null;
  let selectedId = null;

  head.innerHTML = `<tr>${TABLE_COLUMNS.map(
    (c) => `<th data-sort="${c.key}" class="${c.num ? "num" : ""}" tabindex="0" aria-sort="none">${c.label}</th>`
  ).join("")}</tr>`;

  head.querySelectorAll("th").forEach((th) => {
    const go = () => {
      const column = TABLE_COLUMNS.find((c) => c.key === th.dataset.sort);
      sort = sort.key === column.key ? { key: column.key, dir: sort.dir === "asc" ? "desc" : "asc" } : { key: column.key, dir: column.dir };
      render();
    };
    th.addEventListener("click", go);
    th.addEventListener("keydown", (event) => {
      if (event.key === "Enter") go();
    });
  });

  body.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-id]");
    if (row) onSelect(row.dataset.id);
  });

  function cells(d) {
    const max = model.root.n;
    return `
      <td class="host" title="${escapeHtml(d.id)}">${escapeHtml(d.name)}<span class="host-rest">${d.parent ? escapeHtml(d.id.slice(d.name.length)) : ""}</span>${d.own ? "" : ' <span class="tag">group</span>'}</td>
      <td class="num">${d.depth}</td>
      <td class="num"><span class="cell-bar" style="--w:${(d.n / max) * 100}%"></span>${formatCount(d.n)}</td>
      <td class="num">${d.own ? formatCount(d.own) : "—"}</td>
      <td class="num">${formatCount(d.hosts)}</td>
      <td class="num${d.blockedShare >= 0.5 ? " is-warm" : ""}">${formatShare(d.blockedShare)}</td>
      <td class="num">${formatShare(d.cachedShare)}</td>
      <td class="num">${formatCount(d.clients)}</td>
      <td class="num">${formatDuration(d.median)}</td>
      <td class="num" title="${formatAgo(d.last, model.lastTimestamp)}">${formatDate(d.last)}</td>`;
  }

  function render() {
    const column = TABLE_COLUMNS.find((c) => c.key === sort.key);
    let list = model.nodes;
    if (filter === "hosts") list = list.filter((d) => d.own > 0);
    if (filter === "leaves") list = list.filter((d) => !d.allChildren);
    if (matches) list = list.filter((d) => matches.has(d.id));
    const sign = sort.dir === "asc" ? 1 : -1;
    list = [...list].sort((a, b) => {
      const va = column.value(a);
      const vb = column.value(b);
      if (va < vb) return -sign;
      if (va > vb) return sign;
      return b.n - a.n;
    });

    head.querySelectorAll("th").forEach((th) => {
      const active = th.dataset.sort === sort.key;
      th.classList.toggle("is-sorted", active);
      th.dataset.dir = active ? sort.dir : "";
      th.setAttribute("aria-sort", active ? (sort.dir === "asc" ? "ascending" : "descending") : "none");
    });

    const shown = list.slice(0, TABLE_ROW_LIMIT);
    body.innerHTML = shown.length
      ? shown.map((d) => `<tr data-id="${escapeHtml(d.id)}"${d.id === selectedId ? ' class="is-selected"' : ""}>${cells(d)}</tr>`).join("")
      : `<tr><td colspan="${TABLE_COLUMNS.length}" class="empty">No hostnames match.</td></tr>`;
    status.textContent =
      list.length > shown.length ? `Showing ${formatCount(shown.length)} of ${formatCount(list.length)} · refine the search to see more` : `${formatCount(list.length)} rows`;
  }

  return {
    render,
    setFilter(next) {
      filter = next;
      render();
    },
    setMatches(next) {
      matches = next;
      render();
    },
    setSelected(id) {
      selectedId = id;
      body.querySelectorAll("tr.is-selected").forEach((tr) => tr.classList.remove("is-selected"));
      const row = body.querySelector(`tr[data-id="${CSS.escape(id)}"]`);
      if (row) row.classList.add("is-selected");
    },
  };
}
