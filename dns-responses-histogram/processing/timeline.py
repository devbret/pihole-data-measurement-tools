from .stats import describe_groups

def timeline(df, key):
    rows = describe_groups(df[df['source'] == 'forwarded'], key)
    totals = df.groupby(key).size()
    cache = df[df['source'] == 'cache'].groupby(key).size()
    by_key = {row['key']: row for row in rows}
    out = []
    for name, total in totals.sort_index().items():
        row = by_key.get(name, {})
        cached = int(cache.get(name, 0))
        forwarded = int(row.get('total', 0))
        out.append({
            'key': int(name) if key == 'hour' else str(name),
            'queries': int(total),
            'forwarded': forwarded,
            'cache_hit': round(cached / (cached + forwarded), 4) if cached + forwarded else None,
            'mean': row.get('mean'),
            'p50': row.get('p50'),
            'p90': row.get('p90'),
            'p99': row.get('p99'),
            'max': row.get('max'),
        })
    return out

def build_timelines(df):
    return {'hour': timeline(df, 'hour'), 'date': timeline(df, 'date')}
