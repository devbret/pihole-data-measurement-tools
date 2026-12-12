from datetime import datetime

import pandas as pd

from .config import STATUS_SOURCES

def local_hours(timestamps):
    hour_starts = (timestamps // 3600 * 3600).astype('int64')
    lookup = {ts: datetime.fromtimestamp(ts) for ts in hour_starts.unique()}
    return pd.to_datetime(hour_starts.map(lookup))

def prepare(df):
    df = df.dropna(subset=['timestamp']).copy()
    reply_ms = pd.to_numeric(df['reply_time'], errors='coerce') * 1000
    df['reply_ms'] = reply_ms.where(reply_ms >= 0)
    df['status'] = pd.to_numeric(df['status'], errors='coerce').fillna(0).astype(int)
    df['type'] = pd.to_numeric(df['type'], errors='coerce').fillna(0).astype(int)
    df['reply_type'] = pd.to_numeric(df['reply_type'], errors='coerce').fillna(0).astype(int)
    df['source'] = df['status'].map(STATUS_SOURCES).fillna('other')
    df['upstream'] = df['forward'].str.replace(r'#53$', '', regex=True)
    hours = local_hours(df['timestamp'])
    df['hour'] = hours.dt.hour
    df['date'] = hours.dt.strftime('%Y-%m-%d')
    return df
