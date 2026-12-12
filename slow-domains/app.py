from processing.config import CSV_FILE, JSON_FILE
from processing.loader import read_rows
from processing.reply_times import calculate_average_reply_times
from processing.writer import write_tlds_to_json

def process_csv_to_json(csv_file, json_file):
    report = calculate_average_reply_times(read_rows(csv_file))
    write_tlds_to_json(report, json_file)

if __name__ == '__main__':
    process_csv_to_json(CSV_FILE, JSON_FILE)
