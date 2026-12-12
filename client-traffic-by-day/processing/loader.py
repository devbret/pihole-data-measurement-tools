import pandas as pd

COLUMNS = ['timestamp', 'type', 'status', 'domain', 'client', 'reply_time']

def load_queries(csv_file):
    return pd.read_csv(csv_file, usecols=COLUMNS)
