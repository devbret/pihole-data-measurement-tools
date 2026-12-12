CSV_FILE = "../data/my_dns_queries.csv"
OUTPUT_FILE = "hourly_metrics.json"

BLOCKED_STATUSES = {1, 4, 5, 6, 7, 8, 9, 10, 11, 15, 16, 18}
FORWARDED_STATUSES = {2, 12, 13}
CACHED_STATUSES = {3, 17}

FAILED_REPLY_TYPES = {7, 8, 9}
NXDOMAIN_REPLY_TYPE = 2

QUERY_TYPES = {
    1: "A", 2: "AAAA", 3: "ANY", 4: "SRV", 5: "SOA", 6: "PTR", 7: "TXT",
    8: "NAPTR", 9: "MX", 10: "DS", 11: "RRSIG", 12: "DNSKEY", 13: "NS",
    14: "OTHER", 15: "SVCB", 16: "HTTPS",
}
HOURLY_TYPES = ("A", "AAAA", "HTTPS", "PTR")

REPLY_TYPES = {
    0: "Unknown", 1: "NODATA", 2: "NXDOMAIN", 3: "CNAME", 4: "IP", 5: "DOMAIN",
    6: "RRNAME", 7: "SERVFAIL", 8: "REFUSED", 9: "NOTIMP", 10: "OTHER",
    11: "DNSSEC", 12: "NONE", 13: "BLOB",
}

TOP_N = 10
