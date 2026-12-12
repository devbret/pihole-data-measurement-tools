import sys

from processing.config import CSV_FILE, JSON_FILE
from processing.loader import read_rows
from processing.matching import normalize_domain
from processing.tree import build_report
from processing.writer import save_to_json

def process_csv(csv_file, selected_domain):
    report = build_report(read_rows(csv_file), selected_domain)

    if report:
        save_to_json(report, JSON_FILE)
        tree = report['tree']
        print(f"JSON file '{JSON_FILE}' has been created: {tree['stats']['n']:,} queries across {tree['hosts']:,} hostnames.")
    else:
        print(f"No records found for domain {selected_domain} in the CSV file.")

if __name__ == "__main__":
    if len(sys.argv) > 1:
        selected_domain = sys.argv[1]
    else:
        selected_domain = input("Please enter the domain you want to create a tree for: ")
    process_csv(CSV_FILE, normalize_domain(selected_domain))
