from datetime import datetime

import pandas as pd

from .config import QUERY_TYPES, REPLY_TYPES, STATUSES, TOP_N

def add_time_columns(df):
    start = int(df['timestamp'].min()) // 3600 * 3600
    end = int(df['timestamp'].max()) // 3600 * 3600 + 3600
    hours = pd.Series(range(start, end + 1, 3600))
    offsets = pd.Series(
        [datetime.fromtimestamp(h).astimezone().utcoffset().total_seconds() for h in hours],
        index=hours,
    )
    bucket = (df['timestamp'] // 3600 * 3600).astype('int64')
    local = pd.to_datetime(df['timestamp'] + bucket.map(offsets).to_numpy(), unit='s')
    df['hour'] = local.dt.hour
    df['weekday'] = local.dt.weekday
    df['date'] = local.dt.strftime('%Y-%m-%d')
    return df

def counts_by(df, keys):
    table = df.groupby(keys + ['status']).size().unstack(fill_value=0)
    table.columns = [str(c) for c in table.columns]
    return table

def as_count_dict(row):
    return {code: int(value) for code, value in row.items() if value}

def top_values(series, limit=TOP_N, names=None):
    counts = series.dropna().value_counts().head(limit)
    return [
        {'name': names.get(int(key), str(key)) if names else str(key), 'count': int(value)}
        for key, value in counts.items()
    ]

def reply_summary(series):
    values = pd.to_numeric(series, errors='coerce').dropna()
    if values.empty:
        return None
    return {
        'n': int(values.size),
        'mean': float(values.mean()),
        'median': float(values.median()),
        'p95': float(values.quantile(0.95)),
    }

def describe_status(code, group):
    label, kind, description = STATUSES.get(code, (f'Status {code}', 'other', 'Not a documented Pi-hole status'))
    return {
        'code': str(code),
        'label': label,
        'group': kind,
        'description': description,
        'count': int(len(group)),
        'domains': int(group['domain'].nunique()),
        'clients': int(group['client'].nunique()),
        'first': float(group['timestamp'].min()),
        'last': float(group['timestamp'].max()),
        'reply_time': reply_summary(group['reply_time']),
        'top_domains': top_values(group['domain']),
        'top_clients': top_values(group['client']),
        'top_upstreams': top_values(group['forward']),
        'query_types': top_values(group['type'], names=QUERY_TYPES),
        'reply_types': top_values(group['reply_type'], names=REPLY_TYPES),
    }

def build_report(df):
    df = add_time_columns(df)

    hourly = counts_by(df, ['hour']).reindex(range(24), fill_value=0)
    daily = counts_by(df, ['date'])
    weekday_hour = counts_by(df, ['weekday', 'hour'])
    weekday_hour = weekday_hour.reindex(
        pd.MultiIndex.from_product([range(7), range(24)], names=['weekday', 'hour']), fill_value=0
    )
    weekday_days = pd.to_datetime(pd.Series(daily.index)).dt.weekday.value_counts()

    statuses = [describe_status(code, group) for code, group in df.groupby('status')]
    statuses.sort(key=lambda s: s['count'], reverse=True)

    return {
        'generated': datetime.now().isoformat(timespec='seconds'),
        'source': {
            'rows': int(len(df)),
            'start': float(df['timestamp'].min()),
            'end': float(df['timestamp'].max()),
            'days': int(daily.index.size),
            'clients': int(df['client'].nunique()),
            'domains': int(df['domain'].nunique()),
        },
        'statuses': statuses,
        'hourly': [{'hour': int(h), 'counts': as_count_dict(row)} for h, row in hourly.iterrows()],
        'daily': [{'date': d, 'counts': as_count_dict(row)} for d, row in daily.iterrows()],
        'weekday_days': [int(weekday_days.get(w, 0)) for w in range(7)],
        'weekday_hour': [
            {'weekday': int(w), 'hour': int(h), 'counts': as_count_dict(row)}
            for (w, h), row in weekday_hour.iterrows()
        ],
    }
