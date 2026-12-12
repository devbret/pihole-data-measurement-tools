from collections import defaultdict

from .config import BLOCKED_STATUSES
from .tld import extract_tld

def count_blocked_tlds(rows):
    tld_blocks = defaultdict(int)
    for row in rows:
        if row['status'] in BLOCKED_STATUSES:
            tld = extract_tld(row['domain'])
            if tld:
                tld_blocks[tld] += 1
    return tld_blocks
