import { OUTCOMES } from "./config.js";

function csvValue(value) {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function downloadCsv(rows, data, filename) {
  const header = [
    "domain", "parent_domain", "queries", ...OUTCOMES.map((o) => o.key), "blocked_pct", "cached_pct",
    "clients", "query_types", "avg_upstream_ms", "active_days", "first_seen", "last_seen",
  ];
  const lines = [header.join(",")];
  for (const r of rows) {
    const types = Object.entries(r.types)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${data.types[+k]}:${v}`)
      .join(" ");
    lines.push(
      [
        r.name, r.base, r.count, ...r.outcomes, r.blockedPct.toFixed(2), r.cachedPct.toFixed(2),
        Object.keys(r.clients).map((c) => data.clients[+c]).join(" "), types,
        r.avgReply == null ? "" : r.avgReply.toFixed(3), r.activeDays,
        new Date(r.first * 1000).toISOString(), new Date(r.last * 1000).toISOString(),
      ]
        .map(csvValue)
        .join(","),
    );
  }
  const blob = new Blob([lines.join("\n") + "\n"], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
