import { DATA_FILE, MODE_HINTS, MODES, SORTS, SUGGESTION_COUNT } from "./js/config.js";
import { loadIndex } from "./js/data.js";
import { renderBreakdowns } from "./js/breakdowns.js";
import { outcomeLegend, renderHours, renderTimeline } from "./js/charts.js";
import { renderDetail } from "./js/detail.js";
import { downloadCsv } from "./js/export.js";
import { escapeHtml, fmt, formatDateTime } from "./js/format.js";
import { compileQuery } from "./js/query.js";
import { renderResults } from "./js/results.js";
import { runSearch } from "./js/search.js";
import { readState, writeState } from "./js/state.js";
import { datasetSubtitle, renderStats } from "./js/stats.js";
import { initTheme } from "./js/theme.js";
import { createTooltip } from "./js/tooltip.js";

const $ = (id) => document.getElementById(id);

const els = {
  subtitle: $("subtitle"),
  input: $("search-input"),
  form: $("search-form"),
  clear: $("clear-button"),
  exportBtn: $("export-button"),
  hint: $("query-hint"),
  error: $("query-error"),
  mode: $("mode-control"),
  outcome: $("outcome-control"),
  client: $("client-select"),
  type: $("type-select"),
  suggestions: $("suggestions"),
  summary: $("result-summary"),
  stats: $("stats"),
  timeline: $("timeline"),
  timelineLegend: $("timeline-legend"),
  hours: $("hours"),
  results: $("results"),
  pager: $("pager"),
  breakdowns: $("breakdowns"),
  footer: $("footer"),
  drawer: $("drawer"),
  backdrop: $("drawer-backdrop"),
  toast: $("toast"),
};

const tooltip = createTooltip($("tooltip"));
let data = null;
let state = readState();
let result = null;
let query = null;
let lastFocus = null;

initTheme($("theme-toggle"));

function setSegmented(container, value) {
  container.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === value)));
}

function buildControls() {
  els.mode.innerHTML = MODES.map((m) => `<button type="button" data-value="${m.value}">${m.label}</button>`).join("");

  els.client.innerHTML =
    `<option value="all">All clients (${data.clientTotals.length})</option>` +
    data.clientTotals.map((c) => `<option value="${c.id}">${escapeHtml(c.ip)} · ${fmt.compact(c.count)} queries · ${fmt.int(c.domains)} domains</option>`).join("");

  const typeCounts = data.types.map((label, i) => ({ label, i, n: 0 }));
  for (const d of data.domains) for (const k in d.types) typeCounts[+k].n += 1;
  els.type.innerHTML =
    `<option value="any">Any type</option>` +
    typeCounts
      .sort((a, b) => b.n - a.n)
      .map((t) => `<option value="${t.i}">${escapeHtml(t.label)} · ${fmt.int(t.n)} domains</option>`)
      .join("");

  els.suggestions.innerHTML = data.bases
    .slice(0, SUGGESTION_COUNT)
    .map(([name, count]) => `<button type="button" class="chip" data-action="suffix" data-value="${escapeHtml(name)}">${escapeHtml(name)} <span class="muted">${fmt.compact(count)}</span></button>`)
    .join("");
}

function syncControls() {
  if (els.input.value !== state.q) els.input.value = state.q;
  setSegmented(els.mode, state.mode);
  setSegmented(els.outcome, state.outcome);
  els.client.value = [...els.client.options].some((o) => o.value === state.client) ? state.client : "all";
  els.type.value = [...els.type.options].some((o) => o.value === state.type) ? state.type : "any";
  state.client = els.client.value;
  state.type = els.type.value;
  els.hint.textContent = MODE_HINTS[state.mode] || "";
}

function describeScope() {
  const parts = [];
  if (state.client !== "all") parts.push(`from ${data.clients[+state.client]}`);
  if (state.type !== "any") parts.push(`with ${data.types[+state.type]} lookups`);
  const blocking = { blocked: "that were blocked at least once", "fully-blocked": "that were always blocked", allowed: "that were never blocked" }[state.outcome];
  if (blocking) parts.push(blocking);
  return parts.join(", ");
}

function renderSummary() {
  const scope = describeScope();
  if (query.error) {
    els.summary.innerHTML = "";
    return;
  }
  const what = query.empty ? "All domains" : `Domains matching ${escapeHtml(query.summary)}`;
  els.summary.innerHTML = `<strong>${what}</strong>${scope ? ` ${escapeHtml(scope)}` : ""} · ${fmt.int(result.rows.length)} domains · ${fmt.int(result.totals.count)} queries`;
}

function renderCharts() {
  if (!result) return;
  renderTimeline(els.timeline, result.totals.days, data.dayDates, tooltip);
  renderHours(els.hours, result.totals.hours, tooltip, { fill: true });
}

function renderTable() {
  const page = renderResults(els.results, els.pager, result, state, { data, query, selected: state.domain });
  state.page = page;
}

function update({ resetPage = false } = {}) {
  if (resetPage) state.page = 1;
  query = compileQuery(state.q, state.mode);
  els.error.hidden = !query.error;
  els.error.textContent = query.error ? `Invalid regular expression: ${query.error}` : "";
  result = runSearch(data, state, query);

  syncControls();
  renderSummary();
  renderStats(els.stats, result, data);
  els.timelineLegend.innerHTML = outcomeLegend(result.totals.outcomes);
  renderCharts();
  renderTable();
  renderBreakdowns(els.breakdowns, result, data);
  els.exportBtn.disabled = !result.rows.length;
  writeState(state);
}

function openDrawer(name, { focus = true } = {}) {
  const domain = data.byName.get(name);
  if (!domain) return closeDrawer();
  if (focus && els.drawer.hidden) lastFocus = document.activeElement;
  state.domain = name;
  els.drawer.hidden = false;
  els.backdrop.hidden = false;
  document.body.classList.add("drawer-open");
  renderDetail(els.drawer, domain, data, state, tooltip);
  els.drawer.scrollTop = 0;
  els.results.querySelectorAll(".result-row").forEach((r) => r.classList.toggle("is-selected", r.dataset.domain === name));
  if (focus) els.drawer.querySelector('[data-action="close"]').focus();
  writeState(state);
}

function closeDrawer() {
  state.domain = "";
  els.drawer.hidden = true;
  els.backdrop.hidden = true;
  document.body.classList.remove("drawer-open");
  els.results.querySelectorAll(".is-selected").forEach((r) => r.classList.remove("is-selected"));
  tooltip.hide();
  writeState(state);
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  lastFocus = null;
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("is-visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => els.toast.classList.remove("is-visible"), 1800);
}

function handleAction(button) {
  const { action, value } = button.dataset;
  if (action === "suffix") {
    state.q = value;
    state.mode = "suffix";
    closeDrawer();
    update({ resetPage: true });
    els.input.focus();
  } else if (action === "client") {
    state.client = value;
    closeDrawer();
    update({ resetPage: true });
  } else if (action === "open") {
    openDrawer(value, { focus: false });
  } else if (action === "close") {
    closeDrawer();
  } else if (action === "copy") {
    navigator.clipboard?.writeText(value).then(
      () => toast(`Copied ${value}`),
      () => toast("Copy failed"),
    );
  }
}

function bindEvents() {
  let timer = null;
  els.input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = els.input.value;
      update({ resetPage: true });
    }, 160);
  });
  els.form.addEventListener("submit", (e) => e.preventDefault());

  els.clear.addEventListener("click", () => {
    Object.assign(state, { q: "", mode: "contains", client: "all", outcome: "all", type: "any", sort: "count", dir: "desc", page: 1 });
    update();
    els.input.focus();
  });

  els.mode.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-value]");
    if (!b) return;
    state.mode = b.dataset.value;
    update({ resetPage: true });
  });

  els.outcome.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-value]");
    if (!b) return;
    state.outcome = b.dataset.value;
    update({ resetPage: true });
  });

  els.client.addEventListener("change", () => {
    state.client = els.client.value;
    update({ resetPage: true });
  });

  els.type.addEventListener("change", () => {
    state.type = els.type.value;
    update({ resetPage: true });
  });

  els.results.addEventListener("click", (e) => {
    const sortBtn = e.target.closest("[data-sort]");
    if (sortBtn) {
      const key = sortBtn.dataset.sort;
      if (state.sort === key) state.dir = state.dir === "asc" ? "desc" : "asc";
      else {
        state.sort = key;
        state.dir = SORTS.find((s) => s.key === key).dir;
      }
      state.page = 1;
      update();
      return;
    }
    const rowEl = e.target.closest(".result-row");
    if (rowEl) openDrawer(rowEl.dataset.domain);
  });

  els.results.addEventListener("keydown", (e) => {
    const rowEl = e.target.closest(".result-row");
    if (!rowEl) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openDrawer(rowEl.dataset.domain);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = e.key === "ArrowDown" ? rowEl.nextElementSibling : rowEl.previousElementSibling;
      next?.focus();
    }
  });

  els.pager.addEventListener("click", (e) => {
    const b = e.target.closest("[data-page]");
    if (!b || b.disabled) return;
    state.page = +b.dataset.page;
    renderTable();
    writeState(state);
    els.results.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-action]");
    if (b) handleAction(b);
  });

  els.backdrop.addEventListener("click", closeDrawer);
  els.exportBtn.addEventListener("click", () => {
    const slug = state.q.trim().replace(/[^a-z0-9.-]+/gi, "_").slice(0, 40) || "all";
    downloadCsv(result.rows, data, `dns-search-${slug}.csv`);
    toast(`Exported ${fmt.int(result.rows.length)} domains`);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.drawer.hidden) closeDrawer();
    else if (e.key === "/" && document.activeElement !== els.input && !/input|select|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      els.input.focus();
      els.input.select();
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      renderCharts();
      if (!els.drawer.hidden && state.domain) openDrawer(state.domain, { focus: false });
    }, 150);
  });

  window.addEventListener("hashchange", () => {
    state = readState();
    update();
    if (state.domain) openDrawer(state.domain, { focus: false });
    else if (!els.drawer.hidden) closeDrawer();
  });
}

loadIndex(DATA_FILE)
  .then((loaded) => {
    data = loaded;
    els.subtitle.textContent = datasetSubtitle(data);
    els.footer.textContent = `Index built ${formatDateTime(Date.parse(data.meta.generated_at) / 1000)} from ${fmt.int(data.meta.total)} queries${data.meta.skipped_rows ? `, ${fmt.int(data.meta.skipped_rows)} rows skipped` : ""}. Run python app.py again after a new export.`;
    buildControls();
    bindEvents();
    update();
    if (state.domain) openDrawer(state.domain, { focus: false });
  })
  .catch((err) => {
    console.error(err);
    els.subtitle.textContent = "Could not load the search index.";
    els.stats.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
  });
