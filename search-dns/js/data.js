const SECOND_LEVEL = new Set(["co", "com", "net", "org", "gov", "edu", "ac", "or", "ne", "go"]);

export function baseDomain(name) {
  const labels = name.split(".");
  if (labels.length <= 2) return name;
  const tld = labels[labels.length - 1];
  const sld = labels[labels.length - 2];
  const take = tld.length === 2 && SECOND_LEVEL.has(sld) ? 3 : 2;
  return labels.slice(-take).join(".");
}

export function emptyAggregate() {
  return {
    count: 0,
    outcomes: [0, 0, 0, 0],
    first: Infinity,
    last: -Infinity,
    types: {},
    replies: {},
    hours: new Array(24).fill(0),
    days: {},
    upstreams: {},
    clients: {},
    replySum: 0,
    replyN: 0,
  };
}

function addCounts(target, source) {
  for (const key in source) target[key] = (target[key] || 0) + source[key];
}

function addDays(target, source) {
  for (const key in source) {
    const row = target[key] || (target[key] = [0, 0, 0, 0]);
    const add = source[key];
    for (let i = 0; i < 4; i++) row[i] += add[i];
  }
}

export function merge(target, source) {
  target.count += source.count;
  for (let i = 0; i < 4; i++) target.outcomes[i] += source.outcomes[i];
  if (source.first < target.first) target.first = source.first;
  if (source.last > target.last) target.last = source.last;
  addCounts(target.types, source.types);
  addCounts(target.replies, source.replies);
  addCounts(target.upstreams, source.upstreams);
  addCounts(target.clients, source.clients);
  addDays(target.days, source.days);
  for (let h = 0; h < 24; h++) target.hours[h] += source.hours[h];
  target.replySum += source.replySum;
  target.replyN += source.replyN;
  return target;
}

function hoursArray(sparse) {
  const hours = new Array(24).fill(0);
  for (const key in sparse) hours[+key] = sparse[key];
  return hours;
}

function decorate(entry) {
  const total = entry.count || 1;
  entry.blockedPct = (entry.outcomes[2] / total) * 100;
  entry.cachedPct = (entry.outcomes[0] / total) * 100;
  entry.clientCount = Object.keys(entry.clients).length;
  entry.activeDays = Object.keys(entry.days).length;
  entry.avgReply = entry.replyN ? entry.replySum / entry.replyN : null;
  let topType = null;
  let topCount = -1;
  for (const key in entry.types) {
    if (entry.types[key] > topCount) {
      topCount = entry.types[key];
      topType = +key;
    }
  }
  entry.topType = topType;
  return entry;
}

export async function loadIndex(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status}). Run python app.py first.`);
  return prepare(await response.json());
}

function prepare(raw) {
  const [y, m, d] = raw.meta.first_day.split("-").map(Number);
  const dayDates = d3.range(raw.meta.day_count).map((i) => new Date(y, m - 1, d + i));

  const domains = raw.domains.map((name, id) => {
    const labels = name.split(".");
    return Object.assign(emptyAggregate(), {
      id,
      name,
      base: baseDomain(name),
      tld: labels[labels.length - 1],
      depth: labels.length,
      sortName: labels.slice().reverse().join("."),
      pairs: [],
    });
  });

  const byClient = raw.clients.map(() => []);
  const clientTotals = raw.clients.map((ip, id) => ({ id, ip, count: 0, domains: 0, blocked: 0 }));

  for (const p of raw.pairs) {
    const domain = domains[p[0]];
    const pair = {
      domainRef: domain,
      id: domain.id,
      name: domain.name,
      base: domain.base,
      tld: domain.tld,
      depth: domain.depth,
      sortName: domain.sortName,
      client: p[1],
      count: p[2],
      outcomes: p[3],
      first: p[4],
      last: p[5],
      types: p[6],
      replies: p[7],
      hours: hoursArray(p[8]),
      days: p[9],
      upstreams: p[10],
      replySum: p[11],
      replyN: p[12],
      clients: { [p[1]]: p[2] },
    };
    decorate(pair);
    merge(domain, pair);
    domain.pairs.push(pair);
    byClient[p[1]].push(pair);
    const c = clientTotals[p[1]];
    c.count += pair.count;
    c.domains += 1;
    c.blocked += pair.outcomes[2];
  }

  domains.forEach((domain) => {
    decorate(domain);
    domain.domainRef = domain;
    domain.pairs.sort((a, b) => b.count - a.count);
  });

  const bases = d3.rollups(domains, (v) => d3.sum(v, (dd) => dd.count), (dd) => dd.base).sort((a, b) => b[1] - a[1]);

  return {
    meta: raw.meta,
    dayDates,
    domains,
    byName: new Map(domains.map((dd) => [dd.name, dd])),
    byClient,
    clients: raw.clients,
    clientTotals: clientTotals.sort((a, b) => b.count - a.count),
    upstreams: raw.upstreams,
    types: raw.types,
    replyTypes: raw.reply_types,
    bases,
  };
}
