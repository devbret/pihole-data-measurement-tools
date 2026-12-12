def extract_tld_and_subdomain(domain):
    parts = domain.split('.')
    tld = parts[-1]
    subdomain = '.'.join(parts[:-1])
    return tld, subdomain
