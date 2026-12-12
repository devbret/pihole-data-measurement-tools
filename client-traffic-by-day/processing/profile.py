from .config import CATEGORIES, TOP_DOMAINS

def reply_stats(df):
    times = df.loc[df['category'].eq('forwarded'), 'reply_time'].dropna()
    times = times[times > 0] * 1000
    if times.empty:
        return None
    return {
        'count': int(times.size),
        'mean': round(float(times.mean()), 2),
        'median': round(float(times.median()), 2),
        'p95': round(float(times.quantile(0.95)), 2),
    }

def punchcard(df):
    grid = df.groupby(['weekday', 'hour']).size().unstack(fill_value=0)
    grid = grid.reindex(index=range(7), columns=range(24), fill_value=0)
    return grid.astype(int).values.tolist()

def top_domains(df, limit=TOP_DOMAINS):
    counts = df.loc[df['domain'].ne(''), 'domain'].value_counts().head(limit)
    return [[domain, int(count)] for domain, count in counts.items()]

def build_profile(df):
    categories = df['category'].value_counts()
    types = df['type_name'].value_counts()
    return {
        'total': int(len(df)),
        'categories': {name: int(categories.get(name, 0)) for name in CATEGORIES},
        'types': [[name, int(count)] for name, count in types.items()],
        'unique_domains': int(df['domain'].nunique()),
        'first_seen': float(df['timestamp'].min()),
        'last_seen': float(df['timestamp'].max()),
        'reply_ms': reply_stats(df),
        'punchcard': punchcard(df),
        'top_domains': top_domains(df),
        'top_blocked': top_domains(df[df['is_blocked']]),
    }
