from datetime import datetime

from .config import (
    LINEAR_MAX_MS, LOG_BINS_PER_DECADE, PERCENTILES, SLOW_DOMAIN_MIN_QUERIES,
    SOURCE_ORDER, THRESHOLDS_MS,
)
from .stats import describe_series, round_ms

def percentile_key(q):
    return 'p' + f'{q * 100:g}'.replace('.', '_')

def build_summary(df):
    timed = df['reply_ms'].dropna()
    quantiles = timed.quantile(list(PERCENTILES)) if not timed.empty else {}
    return {
        'meta': {
            'generated_at': datetime.now().isoformat(timespec='seconds'),
            'first_timestamp': float(df['timestamp'].min()),
            'last_timestamp': float(df['timestamp'].max()),
            'days': int(df['date'].nunique()),
            'total': int(len(df)),
            'timed': int(timed.size),
            'missing': int(len(df) - timed.size),
            'unique_domains': int(df['domain'].nunique()),
            'unique_clients': int(df['client'].nunique()),
            'bins_per_decade': LOG_BINS_PER_DECADE,
            'linear_max_ms': LINEAR_MAX_MS,
            'slow_domain_min_queries': SLOW_DOMAIN_MIN_QUERIES,
        },
        'overall': {
            **describe_series(timed),
            'std': round_ms(timed.std()) if timed.size > 1 else None,
            'min': round_ms(timed.min()) if not timed.empty else None,
            'percentiles': {percentile_key(q): round_ms(quantiles[q]) for q in PERCENTILES} if not timed.empty else {},
        },
        'by_source': {
            source: describe_series(df.loc[df['source'] == source, 'reply_ms'].dropna())
            for source in SOURCE_ORDER
        },
        'thresholds': [
            {
                'ms': t,
                'count': int((timed < t).sum()),
                'pct': round(float((timed < t).mean() * 100), 3) if not timed.empty else 0,
            }
            for t in THRESHOLDS_MS
        ],
    }
