import { ALL_CLIENTS, SESSION_LIMIT } from "./config.js";
import { fmtDateTime, fmtDuration, fmtInt, fmtTime } from "./format.js";

const CONTEXT = 3;
const MAX_EXPANDED = 400;

export function findSessions(domainToSessions, domain, client) {
  let sList = domainToSessions.get(domain) || [];
  if (client !== ALL_CLIENTS) sList = sList.filter((s) => s.client === client);

  const seen = new Set();
  return sList.filter((s) => {
    const key = s._uid ?? `${s.client}|${s.start}|${s.end}|${s.domains?.length}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function scoreSessions(sList, domain) {
  return sList
    .map((s) => {
      const idxs = [];
      s.domains.forEach((dd, i) => {
        if (dd === domain) idxs.push(i);
      });
      const occurrences = idxs.length;
      const span = occurrences > 1 ? idxs[idxs.length - 1] - idxs[0] + 1 : 1;
      const compactness = occurrences / span;
      const score = occurrences * 2 + compactness + Math.log(1 + s.domains.length);
      return { s, occurrences, compactness, score, idxs };
    })
    .sort((a, b) => b.score - a.score);
}

function windows(idxs, n) {
  const ranges = [];
  idxs.forEach((i) => {
    const lo = Math.max(0, i - CONTEXT);
    const hi = Math.min(n - 1, i + CONTEXT);
    const last = ranges[ranges.length - 1];
    if (last && lo <= last[1] + 1) last[1] = Math.max(last[1], hi);
    else ranges.push([lo, hi]);
  });
  return ranges;
}

function stepItem(dom, i, domain, onDomainClick) {
  const li = document.createElement("li");
  li.value = i + 1;
  li.textContent = dom;
  li.title = dom;
  if (dom === domain) li.classList.add("hl");
  else li.addEventListener("click", () => onDomainClick(dom));
  return li;
}

function gapItem(count) {
  const li = document.createElement("li");
  li.className = "gap";
  li.textContent = `… ${count} more step${count === 1 ? "" : "s"}`;
  return li;
}

function fillSteps(ol, s, idxs, domain, onDomainClick, expanded) {
  ol.innerHTML = "";
  const n = s.domains.length;
  if (expanded) {
    const shown = Math.min(n, MAX_EXPANDED);
    for (let i = 0; i < shown; i++) ol.appendChild(stepItem(s.domains[i], i, domain, onDomainClick));
    if (n > shown) ol.appendChild(gapItem(n - shown));
    return;
  }
  const ranges = windows(idxs.slice(0, 6), n);
  let cursor = 0;
  ranges.forEach(([lo, hi]) => {
    if (lo > cursor) ol.appendChild(gapItem(lo - cursor));
    for (let i = lo; i <= hi; i++) ol.appendChild(stepItem(s.domains[i], i, domain, onDomainClick));
    cursor = hi + 1;
  });
  if (cursor < n) ol.appendChild(gapItem(n - cursor));
}

function strip(s, idxs) {
  const el = document.createElement("div");
  el.className = "strip";
  const n = s.domains.length;
  idxs.forEach((i) => {
    const tick = document.createElement("span");
    tick.style.left = `${n > 1 ? (i / (n - 1)) * 100 : 0}%`;
    el.appendChild(tick);
  });
  el.title = `Where this domain appears within the session (${idxs.length} of ${n} steps)`;
  return el;
}

function sessionCard({ s, occurrences, idxs }, domain, onDomainClick) {
  const card = document.createElement("div");
  card.className = "session-card";

  const head = document.createElement("div");
  head.className = "sc-head";
  const sameDay = s._start.toDateString() === s._end.toDateString();
  head.innerHTML = `
    <span class="tag mono"></span>
    <span class="sc-time">${fmtDateTime(s._start)} → ${sameDay ? fmtTime(s._end) : fmtDateTime(s._end)}</span>`;
  head.querySelector(".tag").textContent = s.client;

  const stats = document.createElement("div");
  stats.className = "sc-stats";
  stats.innerHTML = `
    <span><b>${fmtDuration(s.duration_sec)}</b> long</span>
    <span><b>${fmtInt(s.domains.length)}</b> steps</span>
    <span><b>${fmtInt(s.query_count)}</b> queries</span>
    <span><b>${occurrences}</b> hit${occurrences === 1 ? "" : "s"}</span>
    <span><b>${fmtInt(new Set(s.domains).size)}</b> unique</span>`;

  const ol = document.createElement("ol");
  let expanded = s.domains.length <= CONTEXT * 2 + 3;
  fillSteps(ol, s, idxs, domain, onDomainClick, expanded);

  card.append(head, stats, strip(s, idxs), ol);

  if (!expanded) {
    const btn = document.createElement("button");
    btn.className = "btn small ghost sc-toggle";
    const fullLabel =
      s.domains.length > MAX_EXPANDED
        ? `Show first ${MAX_EXPANDED} of ${s.domains.length.toLocaleString()} steps`
        : `Show all ${s.domains.length} steps`;
    btn.textContent = fullLabel;
    btn.addEventListener("click", () => {
      expanded = !expanded;
      fillSteps(ol, s, idxs, domain, onDomainClick, expanded);
      btn.textContent = expanded ? "Show context only" : fullLabel;
    });
    card.appendChild(btn);
  }
  return card;
}

export function renderSessionCards(listEl, limitLabelEl, totalEl, scored, domain, onDomainClick) {
  const limit = Math.min(SESSION_LIMIT, scored.length);
  limitLabelEl.textContent = limit;
  totalEl.textContent = scored.length.toLocaleString();
  listEl.innerHTML = "";
  if (!scored.length) {
    listEl.innerHTML = `<div class="empty">No sessions in this scope.</div>`;
    return;
  }
  scored.slice(0, limit).forEach((row) => listEl.appendChild(sessionCard(row, domain, onDomainClick)));
}
