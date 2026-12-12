import { escapeHtml } from "./format.js";

function escapeRegex(text) {
  return text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

function globToRegex(term) {
  return new RegExp(term.split("*").map(escapeRegex).join(".*"), "i");
}

function parseTerms(text) {
  const include = [];
  const exclude = [];
  for (const raw of text.toLowerCase().split(/[\s,]+/)) {
    if (!raw) continue;
    if (raw.startsWith("-") && raw.length > 1) exclude.push(raw.slice(1));
    else if (raw !== "-") include.push(raw);
  }
  return { include, exclude };
}

function termMatcher(term, mode) {
  if (mode === "exact") return (name) => name === term;
  if (mode === "suffix") {
    const clean = term.replace(/^\*?\.+/, "");
    return (name) => name === clean || name.endsWith(`.${clean}`);
  }
  if (term.includes("*")) {
    const re = globToRegex(term);
    return (name) => re.test(name);
  }
  return (name) => name.includes(term);
}

function highlighter(regexes) {
  return (name) => {
    const ranges = [];
    for (const re of regexes) {
      const global = new RegExp(re.source, "gi");
      let m;
      while ((m = global.exec(name)) !== null) {
        if (m[0].length === 0) {
          global.lastIndex++;
          continue;
        }
        ranges.push([m.index, m.index + m[0].length]);
      }
    }
    if (!ranges.length) return escapeHtml(name);
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [ranges[0].slice()];
    for (const [s, e] of ranges.slice(1)) {
      const last = merged[merged.length - 1];
      if (s <= last[1]) last[1] = Math.max(last[1], e);
      else merged.push([s, e]);
    }
    let out = "";
    let pos = 0;
    for (const [s, e] of merged) {
      out += escapeHtml(name.slice(pos, s)) + `<mark>${escapeHtml(name.slice(s, e))}</mark>`;
      pos = e;
    }
    return out + escapeHtml(name.slice(pos));
  };
}

function highlightRegex(term, mode) {
  if (mode === "exact") return new RegExp(`^${escapeRegex(term)}$`, "i");
  if (mode === "suffix") {
    const clean = term.replace(/^\*?\.+/, "");
    return new RegExp(`(?<=^|\\.)${escapeRegex(clean)}$`, "i");
  }
  if (term.includes("*")) return globToRegex(term);
  return new RegExp(escapeRegex(term), "i");
}

export function compileQuery(text, mode) {
  const trimmed = text.trim();
  if (!trimmed) {
    return { empty: true, test: () => true, highlight: escapeHtml, error: null, summary: "All domains" };
  }

  if (mode === "regex") {
    try {
      const re = new RegExp(trimmed, "i");
      return {
        empty: false,
        test: (name) => re.test(name),
        highlight: highlighter([re]),
        error: null,
        summary: `/${trimmed}/`,
      };
    } catch (err) {
      return { empty: false, test: () => false, highlight: escapeHtml, error: err.message, summary: "Invalid pattern" };
    }
  }

  const { include, exclude } = parseTerms(trimmed);
  const inc = include.map((t) => termMatcher(t, mode));
  const exc = exclude.map((t) => termMatcher(t, mode));
  const parts = [];
  if (include.length) parts.push(include.map((t) => `“${t}”`).join(" or "));
  if (exclude.length) parts.push(`excluding ${exclude.map((t) => `“${t}”`).join(", ")}`);

  return {
    empty: !include.length && !exclude.length,
    test: (name) => (!inc.length || inc.some((f) => f(name))) && !exc.some((f) => f(name)),
    highlight: highlighter(include.map((t) => highlightRegex(t, mode))),
    error: null,
    summary: parts.join(" ") || "All domains",
  };
}
