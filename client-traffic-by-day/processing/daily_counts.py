import pandas as pd

DAILY_COLUMNS = ['count', 'blocked', 'cached', 'unique_domains']

def date_index(df):
    return pd.date_range(df['day'].min(), df['day'].max(), freq='D')

def daily_by_client(df, dates):
    grouped = df.groupby(['client', 'day'])
    frame = pd.DataFrame({
        'count': grouped.size(),
        'blocked': grouped['is_blocked'].sum(),
        'cached': grouped['is_cached'].sum(),
        'unique_domains': grouped['domain'].nunique(),
    })
    clients = frame.index.get_level_values('client').unique()
    full = pd.MultiIndex.from_product([clients, dates], names=['client', 'day'])
    return frame.reindex(full, fill_value=0).astype(int)

def client_series(daily, client):
    rows = daily.xs(client, level='client')
    return {column: rows[column].tolist() for column in DAILY_COLUMNS}

def overall_unique_domains(df, dates):
    return df.groupby('day')['domain'].nunique().reindex(dates, fill_value=0).astype(int).tolist()
