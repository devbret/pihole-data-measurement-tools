from processing.config import CSV_FILE, OUTPUT_FILE
from processing.loader import load_queries
from processing.metrics import prepare_queries, summarize_by_hour, summarize_overall
from processing.writer import write_json

def main():
    df = prepare_queries(load_queries(CSV_FILE))
    hours = summarize_by_hour(df)
    write_json({"meta": summarize_overall(df), "hours": hours}, OUTPUT_FILE)
    print(f"Hourly metrics JSON file '{OUTPUT_FILE}' created with {len(hours)} records.")

if __name__ == "__main__":
    main()
