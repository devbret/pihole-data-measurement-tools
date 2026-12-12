def extract_tld(domain):
    parts = domain.split('.')
    if len(parts) > 1:
        return '.'.join(parts[-2:])
    return None
