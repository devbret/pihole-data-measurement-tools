from .config import QUERY_TYPES, REPLY_TYPES, SOURCE_ORDER, STATUS_LABELS, TOP_CLIENTS
from .stats import describe_groups

def labelled(rows, labels, fallback):
    for row in rows:
        key = row['key']
        row['label'] = labels.get(key, f'{fallback} {key}')
        row['key'] = str(key)
    return rows

def plain(rows):
    for row in rows:
        row['key'] = str(row['key'])
        row['label'] = row['key']
    return rows

def build_breakdowns(df):
    sources = plain(describe_groups(df, 'source'))
    sources.sort(key=lambda r: SOURCE_ORDER.index(r['key']) if r['key'] in SOURCE_ORDER else 99)
    forwarded = df[df['source'] == 'forwarded']
    return {
        'source': sources,
        'status': labelled(describe_groups(df, 'status'), STATUS_LABELS, 'Status'),
        'upstream': plain(describe_groups(forwarded.dropna(subset=['upstream']), 'upstream')),
        'query_type': labelled(describe_groups(df, 'type'), QUERY_TYPES, 'Type'),
        'reply_type': labelled(describe_groups(df, 'reply_type'), REPLY_TYPES, 'Reply'),
        'client': plain(describe_groups(df.dropna(subset=['client']), 'client')[:TOP_CLIENTS]),
    }
