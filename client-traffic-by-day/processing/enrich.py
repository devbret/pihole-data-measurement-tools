from datetime import datetime

import pandas as pd

from .config import BLOCKED_STATUSES, CACHED_STATUSES, FORWARDED_STATUSES, QUERY_TYPES, RETRIED_STATUSES

def status_category(status):
    if status in BLOCKED_STATUSES:
        return 'blocked'
    if status in CACHED_STATUSES:
        return 'cached'
    if status in FORWARDED_STATUSES:
        return 'forwarded'
    if status in RETRIED_STATUSES:
        return 'retried'
    return 'other'

def add_time_columns(df):
    local = pd.to_datetime(df['timestamp'].map(datetime.fromtimestamp))
    df['day'] = local.dt.normalize()
    df['weekday'] = local.dt.weekday
    df['hour'] = local.dt.hour
    return df

def add_categories(df):
    categories = {status: status_category(status) for status in df['status'].unique()}
    df['category'] = df['status'].map(categories)
    names = {code: QUERY_TYPES.get(code, f'TYPE{code}') for code in df['type'].unique()}
    df['type_name'] = df['type'].map(names)
    df['is_blocked'] = df['category'].eq('blocked')
    df['is_cached'] = df['category'].eq('cached')
    return df

def enrich(df):
    df['client'] = df['client'].astype(str)
    df['domain'] = df['domain'].fillna('').astype(str)
    return add_categories(add_time_columns(df))
