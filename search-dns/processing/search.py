from collections import defaultdict

from .domains import extract_tld_and_subdomain

def group_matching_rows(rows, keyword):
    unique_domains = defaultdict(list)
    for row in rows:
        row_str = ','.join(row.values()).lower()
        if keyword in row_str:
            domain = row['domain']
            unique_domains[domain].append(row)
    return unique_domains

def sort_by_tld(unique_domains):
    return sorted(
        unique_domains.items(),
        key=lambda x: extract_tld_and_subdomain(x[0])
    )
