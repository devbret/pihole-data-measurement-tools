CSV_FILE = '../data/my_dns_queries.csv'
JSON_FILE = 'status_counts_by_hour.json'

TOP_N = 10

STATUSES = {
    0: ('Unknown', 'other', 'No answer was recorded for this query'),
    1: ('Blocked (gravity)', 'blocked', 'Domain is on a subscribed blocklist'),
    2: ('Forwarded', 'allowed', 'Sent to an upstream resolver'),
    3: ('Cached', 'allowed', 'Answered from the local cache'),
    4: ('Blocked (regex)', 'blocked', 'Matched a regex deny rule'),
    5: ('Blocked (exact)', 'blocked', 'Matched an exact deny rule'),
    6: ('Blocked upstream (IP)', 'blocked', 'Upstream returned a known blocking IP'),
    7: ('Blocked upstream (null)', 'blocked', 'Upstream returned 0.0.0.0 or ::'),
    8: ('Blocked upstream (NXDOMAIN)', 'blocked', 'Upstream answered NXDOMAIN with the RA bit unset'),
    9: ('Blocked (gravity, CNAME)', 'blocked', 'A CNAME target is on a blocklist'),
    10: ('Blocked (regex, CNAME)', 'blocked', 'A CNAME target matched a regex deny rule'),
    11: ('Blocked (exact, CNAME)', 'blocked', 'A CNAME target matched an exact deny rule'),
    12: ('Retried', 'other', 'Query was retried by the client'),
    13: ('Retried (DNSSEC)', 'other', 'Retry ignored while DNSSEC validation was pending'),
    14: ('Already forwarded', 'other', 'Duplicate of a query already in flight upstream'),
    15: ('Blocked (database busy)', 'blocked', 'Dropped because the gravity database was busy'),
    16: ('Blocked (special domain)', 'blocked', 'Special domain such as a Mozilla canary or iCloud Private Relay'),
    17: ('Cached (stale)', 'allowed', 'Served an expired cache entry while refreshing it'),
}

QUERY_TYPES = {
    1: 'A', 2: 'AAAA', 3: 'ANY', 4: 'SRV', 5: 'SOA', 6: 'PTR', 7: 'TXT', 8: 'NAPTR',
    9: 'MX', 10: 'DS', 11: 'RRSIG', 12: 'DNSKEY', 13: 'NS', 14: 'OTHER', 15: 'SVCB', 16: 'HTTPS',
}

REPLY_TYPES = {
    0: 'Unknown', 1: 'NODATA', 2: 'NXDOMAIN', 3: 'CNAME', 4: 'IP', 5: 'Domain', 6: 'RRNAME',
    7: 'SERVFAIL', 8: 'REFUSED', 9: 'NOTIMP', 10: 'Other', 11: 'DNSSEC', 12: 'None', 13: 'Blob',
}
