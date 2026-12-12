import numpy as np

from .config import (
    LINEAR_MAX_MS, LINEAR_STEP_MS, LOG_BINS_PER_DECADE, LOG_MAX_EXP,
    LOG_MIN_EXP, SOURCE_ORDER,
)
from .stats import round_ms

def log_edges():
    steps = np.arange(LOG_MIN_EXP * LOG_BINS_PER_DECADE, LOG_MAX_EXP * LOG_BINS_PER_DECADE + 1)
    return 10.0 ** (steps / LOG_BINS_PER_DECADE)

def log_histogram(df):
    edges = log_edges()
    timed = df.dropna(subset=['reply_ms'])
    counts = {}
    for source in SOURCE_ORDER:
        values = timed.loc[timed['source'] == source, 'reply_ms'].to_numpy()
        values = np.clip(values, edges[0], edges[-1] * 0.999999)
        counts[source] = np.histogram(values, bins=edges)[0]

    total = sum(counts.values())
    used = np.nonzero(total)[0]
    if used.size == 0:
        return {'edges': [], 'counts': {s: [] for s in SOURCE_ORDER}}
    first, last = used[0], used[-1] + 1
    return {
        'edges': [round_ms(e) for e in edges[first:last + 1]],
        'counts': {s: counts[s][first:last].tolist() for s in SOURCE_ORDER},
    }

def linear_histogram(df):
    edges = np.arange(0, LINEAR_MAX_MS + LINEAR_STEP_MS, LINEAR_STEP_MS)
    values = df.loc[df['source'] == 'forwarded', 'reply_ms'].dropna().to_numpy()
    counts = np.histogram(values, bins=edges)[0]
    return {
        'edges': edges.tolist(),
        'counts': counts.tolist(),
        'above': int((values >= LINEAR_MAX_MS).sum()),
        'total': int(values.size),
    }
