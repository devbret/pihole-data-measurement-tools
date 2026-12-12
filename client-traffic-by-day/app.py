from processing.config import CSV_FILE, JSON_FILE
from processing.enrich import enrich
from processing.loader import load_queries
from processing.report import build_report
from processing.writer import write_json

def main():
    df = enrich(load_queries(CSV_FILE))
    report = build_report(df, CSV_FILE)
    write_json(report, JSON_FILE)
    print(f"JSON file '{JSON_FILE}' has been created successfully!")
    print(f"{len(report['clients'])} clients across {len(report['dates'])} days, {report['overall']['total']:,} queries.")

if __name__ == '__main__':
    main()
