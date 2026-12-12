from .config import SLOW_DOMAIN_MIN_QUERIES, STATUS_LABELS, TOP_DOMAINS, TOP_SLOW_QUERIES
from .stats import describe_groups, round_ms

def slow_domains(df):
    forwarded = df[(df['source'] == 'forwarded') & df['domain'].notna()]
    rows = [r for r in describe_groups(forwarded, 'domain') if r['count'] >= SLOW_DOMAIN_MIN_QUERIES]
    rows.sort(key=lambda r: r['p90'], reverse=True)
    return [
        {k: r[k] for k in ('key', 'count', 'mean', 'p50', 'p90', 'p99', 'max')}
        for r in rows[:TOP_DOMAINS]
    ]

def slowest_queries(df):
    top = df.dropna(subset=['reply_ms']).nlargest(TOP_SLOW_QUERIES, 'reply_ms')
    return [
        {
            'timestamp': float(row.timestamp),
            'domain': row.domain if isinstance(row.domain, str) else None,
            'client': row.client if isinstance(row.client, str) else None,
            'upstream': row.upstream if isinstance(row.upstream, str) else None,
            'status': STATUS_LABELS.get(row.status, f'Status {row.status}'),
            'source': row.source,
            'ms': round_ms(row.reply_ms),
        }
        for row in top.itertuples()
    ]

def build_outliers(df):
    return {'slow_domains': slow_domains(df), 'slowest_queries': slowest_queries(df)}
