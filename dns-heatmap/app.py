from processing.config import CSV_FILE, JSON_FILE
from processing.heatmap import build_heatmap_data
from processing.loader import read_rows
from processing.writer import write_json

def main():
    data = build_heatmap_data(read_rows(CSV_FILE))
    write_json(data, JSON_FILE)
    meta = data['meta']
    print(f"Processed {meta['total']:,} queries ({meta['skipped_rows']:,} skipped)")
    print(f"Heatmap data saved to {JSON_FILE}")

if __name__ == "__main__":
    main()
