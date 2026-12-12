import math

import pandas as pd

def round_ms(value):
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    value = float(value)
    if value == 0:
        return 0.0
    digits = max(2, 3 - int(math.floor(math.log10(abs(value)))))
    return round(value, digits)

def describe_series(values):
    if values.empty:
        return {'count': 0, 'mean': None, 'p50': None, 'p90': None, 'p99': None, 'max': None}
    q = values.quantile([0.5, 0.9, 0.99])
    return {
        'count': int(values.size),
        'mean': round_ms(values.mean()),
        'p50': round_ms(q[0.5]),
        'p90': round_ms(q[0.9]),
        'p99': round_ms(q[0.99]),
        'max': round_ms(values.max()),
    }

def describe_groups(df, key):
    timed = df.dropna(subset=['reply_ms'])
    grouped = timed.groupby(key, observed=True)['reply_ms']
    base = grouped.agg(['count', 'mean', 'max'])
    quantiles = grouped.quantile([0.5, 0.9, 0.99]).unstack()
    quantiles.columns = ['p50', 'p90', 'p99']
    sources = pd.crosstab(df[key], df['source'])
    totals = df.groupby(key, observed=True).size()

    rows = []
    for name, row in base.join(quantiles).iterrows():
        total = int(totals.get(name, 0))
        mix = sources.loc[name] if name in sources.index else {}
        rows.append({
            'key': name,
            'total': total,
            'count': int(row['count']),
            'mean': round_ms(row['mean']),
            'p50': round_ms(row['p50']),
            'p90': round_ms(row['p90']),
            'p99': round_ms(row['p99']),
            'max': round_ms(row['max']),
            'cache': int(mix.get('cache', 0)),
            'forwarded': int(mix.get('forwarded', 0)),
            'blocked': int(mix.get('blocked', 0)),
        })
    rows.sort(key=lambda r: r['total'], reverse=True)
    return rows
