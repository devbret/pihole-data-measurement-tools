CSV_FILE = '../data/my_dns_queries.csv'
JSON_FILE = 'client_dns_query_counts.json'

TOP_DOMAINS = 10

BLOCKED_STATUSES = {1, 4, 5, 6, 7, 8, 9, 10, 11, 15, 16, 18}
CACHED_STATUSES = {3, 17}
FORWARDED_STATUSES = {2}
RETRIED_STATUSES = {12, 13}

CATEGORIES = ['forwarded', 'cached', 'blocked', 'retried', 'other']

QUERY_TYPES = {
    1: 'A',
    2: 'AAAA',
    3: 'ANY',
    4: 'SRV',
    5: 'SOA',
    6: 'PTR',
    7: 'TXT',
    8: 'NAPTR',
    9: 'MX',
    10: 'DS',
    11: 'RRSIG',
    12: 'DNSKEY',
    13: 'NS',
    14: 'OTHER',
    15: 'SVCB',
    16: 'HTTPS',
}
