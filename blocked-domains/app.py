from processing.blocked_counts import count_blocked_tlds
from processing.config import CSV_FILE, JSON_FILE
from processing.loader import read_rows
from processing.writer import write_tlds_to_json

def process_csv_to_json(csv_file, json_file):
    tld_blocks = count_blocked_tlds(read_rows(csv_file))
    write_tlds_to_json(tld_blocks, json_file)

if __name__ == '__main__':
    process_csv_to_json(CSV_FILE, JSON_FILE)
