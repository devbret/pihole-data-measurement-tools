import pandas as pd

from .config import MIN_SESSION_LEN, SESSION_GAP_MINUTES

def sessionize(df_client: pd.DataFrame, gap_minutes: int):
    gap = pd.Timedelta(minutes=gap_minutes)
    time_diffs = df_client["dt"].diff()
    new_session = (time_diffs.isna()) | (time_diffs > gap)
    session_ids = new_session.cumsum()
    return [g for _, g in df_client.groupby(session_ids)]

def compress_repeats(domains):
    compressed = [domains[0]]
    for d in domains[1:]:
        if d != compressed[-1]:
            compressed.append(d)
    return compressed

def build_sessions(df: pd.DataFrame):
    all_sessions = []

    for client, g in df.groupby("client"):
        sessions = sessionize(g, SESSION_GAP_MINUTES)

        for s_idx, s in enumerate(sessions):
            compressed = compress_repeats(s["domain"].tolist())

            if len(compressed) < MIN_SESSION_LEN:
                continue

            all_sessions.append({
                "client": client,
                "session_index": s_idx,
                "start": s["dt"].iloc[0].isoformat(),
                "end": s["dt"].iloc[-1].isoformat(),
                "duration_sec": (s["dt"].iloc[-1] - s["dt"].iloc[0]).total_seconds(),
                "domains": compressed,
                "query_count": len(s)
            })

    return all_sessions
