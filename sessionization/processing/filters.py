import pandas as pd

from .config import (
    DROP_EMPTY_DOMAINS,
    DROP_LOCALHOST,
    KEEP_STATUS,
    ONLY_BLOCKED,
    TOP_DOMAINS_PER_CLIENT,
)
from .domains import is_noise_domain, normalize_domain

def clean_queries(df: pd.DataFrame) -> pd.DataFrame:
    df["dt"] = pd.to_datetime(df["timestamp"], unit="s", utc=True)

    df["domain"] = df["domain"].apply(normalize_domain)

    if DROP_EMPTY_DOMAINS:
        df = df[df["domain"].astype(bool)]

    if KEEP_STATUS is not None:
        df = df[df["status"].isin(KEEP_STATUS)]

    if ONLY_BLOCKED:
        df = df[df["status"] == 1]

    if DROP_LOCALHOST:
        df = df[df["client"] != "127.0.0.1"]

    df = df[~df["domain"].apply(is_noise_domain)]

    return df.sort_values(["client", "dt"]).reset_index(drop=True)

def keep_top_domains_per_client(df: pd.DataFrame) -> pd.DataFrame:
    if TOP_DOMAINS_PER_CLIENT is None:
        return df

    filtered = []
    for client, g in df.groupby("client"):
        top = g["domain"].value_counts().head(TOP_DOMAINS_PER_CLIENT).index
        filtered.append(g[g["domain"].isin(top)])
    return pd.concat(filtered).sort_values(["client", "dt"]).reset_index(drop=True)
