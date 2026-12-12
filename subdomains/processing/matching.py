def normalize_domain(domain):
    return domain.strip().strip('.').lower()

def matches(domain, selected_domain):
    return domain == selected_domain or domain.endswith('.' + selected_domain)

def labels_below(domain, selected_domain):
    if domain == selected_domain:
        return []
    prefix = domain[: -len(selected_domain) - 1]
    return list(reversed(prefix.split('.')))
