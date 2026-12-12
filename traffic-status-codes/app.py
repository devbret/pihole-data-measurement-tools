from processing.config import CSV_FILE, JSON_FILE
from processing.loader import load_queries
from processing.status_counts import build_report
from processing.writer import write_report_json

def main():
    report = build_report(load_queries(CSV_FILE))
    write_report_json(report, JSON_FILE)
    print(f"Wrote {report['source']['rows']:,} queries across {len(report['statuses'])} statuses to {JSON_FILE}")

if __name__ == '__main__':
    main()
