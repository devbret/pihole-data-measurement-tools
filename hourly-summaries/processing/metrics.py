from datetime import datetime

import numpy as np
import pandas as pd

from .config import (
    BLOCKED_STATUSES, CACHED_STATUSES, FAILED_REPLY_TYPES, FORWARDED_STATUSES,
    HOURLY_TYPES, NXDOMAIN_REPLY_TYPE, QUERY_TYPES, REPLY_TYPES, TOP_N,
)


def prepare_queries(df):
    df = df.dropna(subset=["timestamp"]).copy()
    df["hour"] = (df["timestamp"].astype(float) // 3600 * 3600).astype("int64")
    status = pd.to_numeric(df["status"], errors="coerce")
    df["outcome"] = np.select(
        [status.isin(BLOCKED_STATUSES), status.isin(FORWARDED_STATUSES), status.isin(CACHED_STATUSES)],
        ["blocked", "forwarded", "cached"],
        default="other",
    )
    reply_type = pd.to_numeric(df["reply_type"], errors="coerce")
    df["failed"] = reply_type.isin(FAILED_REPLY_TYPES).astype(int)
    df["nxdomain"] = (reply_type == NXDOMAIN_REPLY_TYPE).astype(int)
    df["reply_label"] = reply_type.map(REPLY_TYPES).fillna("Unknown")
    df["qtype"] = pd.to_numeric(df["type"], errors="coerce").map(QUERY_TYPES).fillna("OTHER")
    reply = pd.to_numeric(df["reply_time"], errors="coerce")
    df["reply_ms"] = reply.where(reply >= 0) * 1000
    df["upstream_ms"] = df["reply_ms"].where(df["outcome"] == "forwarded")
    return df


def _ms(value):
    return None if value is None or pd.isna(value) else round(float(value), 3)


def _p95(series):
    return series.quantile(0.95)


def _top_per_hour(df, column):
    counts = df.groupby(["hour", column]).size().rename("n").reset_index()
    counts = counts.sort_values(["hour", "n"], ascending=[True, False]).drop_duplicates("hour")
    return counts.set_index("hour")


def _ranked(series):
    counts = series.value_counts().head(TOP_N)
    return [[str(k), int(v)] for k, v in counts.items()]


def summarize_by_hour(df):
    grouped = df.groupby("hour")
    base = grouped.agg(
        queries=("id", "size"),
        clients=("client", "nunique"),
        domains=("domain", "nunique"),
        failed=("failed", "sum"),
        nxdomain=("nxdomain", "sum"),
        reply_avg_ms=("reply_ms", "mean"),
        reply_median_ms=("reply_ms", "median"),
        reply_p95_ms=("reply_ms", _p95),
        reply_max_ms=("reply_ms", "max"),
        upstream_avg_ms=("upstream_ms", "mean"),
        upstream_median_ms=("upstream_ms", "median"),
        upstream_p95_ms=("upstream_ms", _p95),
    )
    outcomes = pd.crosstab(df["hour"], df["outcome"]).reindex(
        columns=["blocked", "forwarded", "cached", "other"], fill_value=0
    )
    types = pd.crosstab(df["hour"], df["qtype"])
    top_domain = _top_per_hour(df, "domain")
    top_client = _top_per_hour(df, "client")

    records = []
    for hour, row in base.iterrows():
        type_row = types.loc[hour]
        typed = {t: int(type_row.get(t, 0)) for t in HOURLY_TYPES}
        typed["other"] = int(type_row.sum()) - sum(typed.values())
        out = outcomes.loc[hour]
        record = {
            "t": int(hour),
            "queries": int(row["queries"]),
            "blocked": int(out["blocked"]),
            "forwarded": int(out["forwarded"]),
            "cached": int(out["cached"]),
            "other": int(out["other"]),
            "clients": int(row["clients"]),
            "domains": int(row["domains"]),
            "failed": int(row["failed"]),
            "nxdomain": int(row["nxdomain"]),
            "types": typed,
            "top_domain": [str(top_domain.loc[hour, "domain"]), int(top_domain.loc[hour, "n"])] if hour in top_domain.index else None,
            "top_client": [str(top_client.loc[hour, "client"]), int(top_client.loc[hour, "n"])] if hour in top_client.index else None,
        }
        for key in (
            "reply_avg_ms", "reply_median_ms", "reply_p95_ms", "reply_max_ms",
            "upstream_avg_ms", "upstream_median_ms", "upstream_p95_ms",
        ):
            record[key] = _ms(row[key])
        records.append(record)
    return records


def summarize_overall(df):
    total = len(df)
    outcomes = df["outcome"].value_counts()
    return {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "first_timestamp": float(df["timestamp"].min()),
        "last_timestamp": float(df["timestamp"].max()),
        "total": total,
        "outcomes": {k: int(outcomes.get(k, 0)) for k in ("blocked", "forwarded", "cached", "other")},
        "unique_clients": int(df["client"].nunique()),
        "unique_domains": int(df["domain"].nunique()),
        "failed": int(df["failed"].sum()),
        "nxdomain": int(df["nxdomain"].sum()),
        "reply_median_ms": _ms(df["reply_ms"].median()),
        "upstream_median_ms": _ms(df["upstream_ms"].median()),
        "upstream_p95_ms": _ms(df["upstream_ms"].quantile(0.95)),
        "top_domains": _ranked(df["domain"]),
        "top_blocked_domains": _ranked(df.loc[df["outcome"] == "blocked", "domain"]),
        "top_clients": _ranked(df["client"]),
        "query_types": _ranked(df["qtype"]),
        "reply_types": _ranked(df["reply_label"]),
    }
