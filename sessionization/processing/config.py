from pathlib import Path

CSV_PATH = "../data/my_dns_queries.csv"
OUT_DIR = Path("./out")

SESSION_GAP_MINUTES = 5
MIN_SESSION_LEN = 3
TOP_DOMAINS_PER_CLIENT = 200
DROP_LOCALHOST = True
DROP_ARPA = True
DROP_REVERSE = True
DROP_EMPTY_DOMAINS = True

KEEP_STATUS = None

ONLY_BLOCKED = False
