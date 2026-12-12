import { SORTS } from "./config.js";
import { emptyAggregate, merge } from "./data.js";

export function runSearch(data, state, query) {
  const source = state.client === "all" ? data.domains : data.byClient[+state.client] || [];
  const typeIdx = state.type === "any" ? null : +state.type;

  const rows = source.filter((r) => {
    if (!query.test(r.name)) return false;
    if (state.outcome === "blocked" && r.outcomes[2] === 0) return false;
    if (state.outcome === "allowed" && r.outcomes[2] > 0) return false;
    if (state.outcome === "fully-blocked" && r.outcomes[2] !== r.count) return false;
    if (typeIdx != null && !r.types[typeIdx]) return false;
    return true;
  });

  const sort = SORTS.find((s) => s.key === state.sort) || SORTS[0];
  const dir = state.dir === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    const va = sort.value(a);
    const vb = sort.value(b);
    if (va < vb) return -dir;
    if (va > vb) return dir;
    return b.count - a.count;
  });

  const totals = emptyAggregate();
  const bases = new Map();
  const tlds = new Map();
  for (const r of rows) {
    merge(totals, r);
    bases.set(r.base, (bases.get(r.base) || 0) + r.count);
    tlds.set(r.tld, (tlds.get(r.tld) || 0) + r.count);
  }
  totals.domainCount = rows.length;
  totals.bases = [...bases].sort((a, b) => b[1] - a[1]);
  totals.tlds = [...tlds].sort((a, b) => b[1] - a[1]);
  totals.avgReply = totals.replyN ? totals.replySum / totals.replyN : null;

  const scopeTotal = state.client === "all" ? data.meta.total : data.clientTotals.find((c) => c.id === +state.client)?.count || 0;

  return { rows, totals, scopeTotal };
}
