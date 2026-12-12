from collections import Counter, defaultdict

from .config import (
    BLOCKED_STATUSES, CACHED_STATUSES, FORWARDED_STATUSES, OUTCOMES,
    QUERY_TYPES, REPLY_TYPES, TOP_CLIENTS,
)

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

def to_float(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None

class Accumulator:
    def __init__(self):
        self.count = 0
        self.outcomes = [0] * len(OUTCOMES)
        self.clients = Counter()
        self.types = Counter()
        self.replies = Counter()
        self.upstream = []
        self.first = None
        self.last = None
        self.daily = defaultdict(lambda: [0] * len(OUTCOMES))
        self.hourly = [0] * 24

    def add(self, query):
        self.count += 1
        self.outcomes[query['outcome']] += 1
        self.clients[query['client']] += 1
        self.types[query['type']] += 1
        self.replies[query['reply']] += 1
        if query['upstream'] is not None:
            self.upstream.append(query['upstream'])
        timestamp = query['timestamp']
        if timestamp is not None:
            self.first = timestamp if self.first is None else min(self.first, timestamp)
            self.last = timestamp if self.last is None else max(self.last, timestamp)
            self.daily[query['day']][query['outcome']] += 1
            self.hourly[query['hour']] += 1

def quantile(ordered, q):
    position = (len(ordered) - 1) * q
    lower = int(position)
    upper = min(lower + 1, len(ordered) - 1)
    weight = position - lower
    return ordered[lower] * (1 - weight) + ordered[upper] * weight

def describe_times(values):
    if not values:
        return None
    ordered = sorted(values)
    return {
        'n': len(ordered),
        'mean': round(sum(ordered) / len(ordered), 6),
        'median': round(quantile(ordered, 0.5), 6),
        'p95': round(quantile(ordered, 0.95), 6),
        'max': round(ordered[-1], 6),
    }

def label_counts(counter, names):
    labelled = Counter()
    for code, n in counter.items():
        labelled[names.get(code, f"Type {code}")] += n
    return dict(labelled.most_common())

def summarize(acc, day_index):
    return {
        'n': acc.count,
        'outcomes': acc.outcomes,
        'clients': len(acc.clients),
        'topClients': acc.clients.most_common(TOP_CLIENTS),
        'types': label_counts(acc.types, QUERY_TYPES),
        'replies': label_counts(acc.replies, REPLY_TYPES),
        'upstream': describe_times(acc.upstream),
        'first': acc.first,
        'last': acc.last,
        'activeDays': len(acc.daily),
        'daily': [[day_index[day], *counts] for day, counts in sorted(acc.daily.items())],
        'hourly': acc.hourly,
    }
