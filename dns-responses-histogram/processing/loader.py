import pandas as pd

from .config import COLUMNS

def load_queries(csv_file):
    return pd.read_csv(
        csv_file,
        usecols=COLUMNS,
        dtype={'domain': 'string', 'client': 'string', 'forward': 'string'},
    )
