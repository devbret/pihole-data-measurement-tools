from processing.breakdowns import build_breakdowns
from processing.config import CSV_FILE, JSON_FILE
from processing.histogram import linear_histogram, log_histogram
from processing.loader import load_queries
from processing.outliers import build_outliers
from processing.prepare import prepare
from processing.summary import build_summary
from processing.timeline import build_timelines
from processing.writer import write_json

def main():
    df = prepare(load_queries(CSV_FILE))
    data = {
        **build_summary(df),
        'histogram': {'log': log_histogram(df), 'linear': linear_histogram(df)},
        'breakdowns': build_breakdowns(df),
        'timeline': build_timelines(df),
        **build_outliers(df),
    }
    write_json(data, JSON_FILE)
    meta = data['meta']
    print(f"Processed {meta['total']:,} queries ({meta['timed']:,} with a reply time)")
    print(f"Distribution data saved to {JSON_FILE}")

if __name__ == '__main__':
    main()
