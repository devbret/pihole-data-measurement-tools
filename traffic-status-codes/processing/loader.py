import pandas as pd

COLUMNS = ['timestamp', 'type', 'status', 'domain', 'client', 'forward', 'reply_type', 'reply_time']

def load_queries(csv_file):
    df = pd.read_csv(csv_file, usecols=lambda c: c in COLUMNS, low_memory=False)
    df = df.dropna(subset=['timestamp', 'status'])
    df['status'] = df['status'].astype(int)
    return df
