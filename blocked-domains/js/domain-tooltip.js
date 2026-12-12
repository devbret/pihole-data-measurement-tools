import { escapeHtml, formatCount, formatShare } from "./format.js";
import { rows } from "./tooltip.js";

export function domainTooltip(d) {
  return rows(escapeHtml(d.domain), [
    ["Rank", `#${formatCount(d.rank)}`],
    ["Blocked", formatCount(d.count)],
    ["Share of blocks", formatShare(d.share)],
    ["Cumulative", formatShare(d.cumulative)],
  ]);
}
