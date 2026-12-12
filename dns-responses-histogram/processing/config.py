CSV_FILE = '../data/my_dns_queries.csv'
JSON_FILE = 'reply_time_distribution.json'

COLUMNS = ['timestamp', 'type', 'status', 'domain', 'client', 'forward', 'reply_type', 'reply_time']

LOG_MIN_EXP = -3
LOG_MAX_EXP = 5
LOG_BINS_PER_DECADE = 8

LINEAR_MAX_MS = 250
LINEAR_STEP_MS = 5

PERCENTILES = (0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 0.999)
THRESHOLDS_MS = (1, 10, 50, 100, 250, 1000)

TOP_CLIENTS = 12
TOP_DOMAINS = 15
SLOW_DOMAIN_MIN_QUERIES = 20
TOP_SLOW_QUERIES = 20

SOURCE_ORDER = ('cache', 'forwarded', 'blocked', 'other')

STATUS_SOURCES = {
    1: 'blocked', 2: 'forwarded', 3: 'cache', 4: 'blocked', 5: 'blocked',
    6: 'blocked', 7: 'blocked', 8: 'blocked', 9: 'blocked', 10: 'blocked',
    11: 'blocked', 12: 'forwarded', 13: 'forwarded', 15: 'blocked',
    16: 'blocked', 17: 'cache', 18: 'blocked',
}

STATUS_LABELS = {
    0: 'Unknown', 1: 'Blocked (gravity)', 2: 'Forwarded', 3: 'Cached',
    4: 'Blocked (regex)', 5: 'Blocked (denylist)', 6: 'Blocked upstream (IP)',
    7: 'Blocked upstream (NULL)', 8: 'Blocked upstream (NXDOMAIN)',
    9: 'Blocked (gravity CNAME)', 10: 'Blocked (regex CNAME)',
    11: 'Blocked (denylist CNAME)', 12: 'Retried', 13: 'Retried (DNSSEC)',
    14: 'Already forwarded', 15: 'Blocked (database busy)',
    16: 'Blocked (special domain)', 17: 'Cached (stale)',
    18: 'Blocked upstream (EDE 15)',
}

QUERY_TYPES = {
    1: 'A', 2: 'AAAA', 3: 'ANY', 4: 'SRV', 5: 'SOA', 6: 'PTR', 7: 'TXT',
    8: 'NAPTR', 9: 'MX', 10: 'DS', 11: 'RRSIG', 12: 'DNSKEY', 13: 'NS',
    14: 'OTHER', 15: 'SVCB', 16: 'HTTPS',
}

REPLY_TYPES = {
    0: 'Unknown', 1: 'NODATA', 2: 'NXDOMAIN', 3: 'CNAME', 4: 'IP',
    5: 'DOMAIN', 6: 'RRNAME', 7: 'SERVFAIL', 8: 'REFUSED', 9: 'NOTIMP',
    10: 'OTHER', 11: 'DNSSEC', 12: 'NONE', 13: 'BLOB',
}
