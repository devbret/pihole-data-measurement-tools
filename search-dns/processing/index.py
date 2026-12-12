from collections import Counter
from datetime import date, datetime

from .config import (
    BLOCKED_STATUSES, CACHED_STATUSES, FORWARDED_STATUSES, OUTCOMES,
    QUERY_TYPES, REPLY_TYPES,
)


class Interner:
    def __init__(self):
        self.index = {}
        self.values = []

    def __call__(self, value):
        idx = self.index.get(value)
        if idx is None:
            idx = len(self.values)
            self.index[value] = idx
            self.values.append(value)
        return idx


class PairStats:
    __slots__ = (
        "count", "outcomes", "first", "last", "types", "replies",
        "hours", "days", "upstreams", "reply_sum", "reply_n",
    )

    def __init__(self, ts):
        self.count = 0
        self.outcomes = [0, 0, 0, 0]
        self.first = ts
        self.last = ts
        self.types = Counter()
        self.replies = Counter()
        self.hours = Counter()
        self.days = {}
        self.upstreams = Counter()
        self.reply_sum = 0.0
        self.reply_n = 0


def classify(status):
    if status in CACHED_STATUSES:
        return 0
    if status in FORWARDED_STATUSES:
        return 1
    if status in BLOCKED_STATUSES:
        return 2
    return 3


def to_int(value, default=-1):
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def build_index(rows):
    domains = Interner()
    clients = Interner()
    upstreams = Interner()
    pairs = {}
    totals = [0, 0, 0, 0]
    total = 0
    skipped = 0
    first_ts = None
    last_ts = None

    for row in rows:
        domain = (row.get("domain") or "").strip().lower()
        try:
            ts = float(row["timestamp"])
        except (KeyError, TypeError, ValueError):
            skipped += 1
            continue
        if not domain:
            skipped += 1
            continue

        key = (domains(domain), clients((row.get("client") or "").strip() or "unknown"))
        stats = pairs.get(key)
        if stats is None:
            stats = pairs[key] = PairStats(ts)

        when = datetime.fromtimestamp(ts)
        outcome = classify(to_int(row.get("status")))

        stats.count += 1
        stats.outcomes[outcome] += 1
        stats.first = min(stats.first, ts)
        stats.last = max(stats.last, ts)
        stats.types[to_int(row.get("type"))] += 1
        stats.replies[to_int(row.get("reply_type"))] += 1
        stats.hours[when.hour] += 1
        day_key = when.date().toordinal()
        day = stats.days.get(day_key)
        if day is None:
            day = stats.days[day_key] = [0, 0, 0, 0]
        day[outcome] += 1

        forward = (row.get("forward") or "").strip()
        if forward:
            stats.upstreams[upstreams(forward)] += 1

        if outcome == 1:
            try:
                reply = float(row.get("reply_time") or "")
            except ValueError:
                reply = None
            if reply is not None and reply >= 0:
                stats.reply_sum += reply * 1000
                stats.reply_n += 1

        totals[outcome] += 1
        total += 1
        first_ts = ts if first_ts is None else min(first_ts, ts)
        last_ts = ts if last_ts is None else max(last_ts, ts)

    if total == 0:
        raise ValueError("No usable rows were found in the CSV file.")

    day0 = datetime.fromtimestamp(first_ts).date().toordinal()
    day_count = datetime.fromtimestamp(last_ts).date().toordinal() - day0 + 1

    type_codes = sorted({code for s in pairs.values() for code in s.types})
    type_pos = {code: i for i, code in enumerate(type_codes)}
    reply_codes = sorted({code for s in pairs.values() for code in s.replies})
    reply_pos = {code: i for i, code in enumerate(reply_codes)}

    def sparse(counter, remap=None):
        out = {}
        for k, v in counter.items():
            out[str(remap[k] if remap else k)] = v
        return out

    records = []
    for (domain_idx, client_idx), s in pairs.items():
        records.append([
            domain_idx,
            client_idx,
            s.count,
            s.outcomes,
            round(s.first, 3),
            round(s.last, 3),
            sparse(s.types, type_pos),
            sparse(s.replies, reply_pos),
            sparse(s.hours),
            {str(k - day0): v for k, v in s.days.items()},
            sparse(s.upstreams),
            round(s.reply_sum, 3),
            s.reply_n,
        ])
    records.sort(key=lambda r: -r[2])

    return {
        "meta": {
            "total": total,
            "skipped_rows": skipped,
            "first_timestamp": first_ts,
            "last_timestamp": last_ts,
            "first_day": date.fromordinal(day0).isoformat(),
            "day_count": day_count,
            "outcome_totals": dict(zip(OUTCOMES, totals)),
            "unique_domains": len(domains.values),
            "unique_clients": len(clients.values),
            "generated_at": datetime.now().isoformat(timespec="seconds"),
        },
        "outcomes": list(OUTCOMES),
        "domains": domains.values,
        "clients": clients.values,
        "upstreams": upstreams.values,
        "types": [QUERY_TYPES.get(c, f"TYPE{c}") for c in type_codes],
        "reply_types": [REPLY_TYPES.get(c, f"CODE{c}") for c in reply_codes],
        "fields": [
            "domain", "client", "count", "outcomes", "first", "last", "types",
            "reply_types", "hours", "days", "upstreams", "reply_sum_ms", "reply_n",
        ],
        "pairs": records,
    }
