from .config import DROP_ARPA, DROP_REVERSE

def normalize_domain(d: str) -> str:
    if not isinstance(d, str):
        return ""
    d = d.strip().lower()
    if d.endswith("."):
        d = d[:-1]
    return d

def is_noise_domain(d: str) -> bool:
    if not d:
        return True
    if DROP_ARPA and d.endswith(".arpa"):
        return True
    if DROP_REVERSE and ("in-addr.arpa" in d or "ip6.arpa" in d):
        return True
    return False
