from bisect import bisect_left

from .config import BUCKET_EDGES

def quantile(sorted_values, q):
    if not sorted_values:
        return None
    position = (len(sorted_values) - 1) * q
    lower = int(position)
    upper = min(lower + 1, len(sorted_values) - 1)
    weight = position - lower
    return sorted_values[lower] * (1 - weight) + sorted_values[upper] * weight

def histogram(values):
    counts = [0] * (len(BUCKET_EDGES) + 1)
    for value in values:
        counts[bisect_left(BUCKET_EDGES, value)] += 1
    return counts

def rounded(value):
    return None if value is None else round(value, 7)

def describe(values, detailed=False):
    if not values:
        return None
    ordered = sorted(values)
    total = sum(ordered)
    stats = {
        'n': len(ordered),
        'mean': rounded(total / len(ordered)),
        'median': rounded(quantile(ordered, 0.5)),
        'p95': rounded(quantile(ordered, 0.95)),
        'max': rounded(ordered[-1]),
        'total': rounded(total),
        'hist': histogram(ordered),
    }
    if detailed:
        stats['min'] = rounded(ordered[0])
        stats['p90'] = rounded(quantile(ordered, 0.9))
        stats['p99'] = rounded(quantile(ordered, 0.99))
    return stats
