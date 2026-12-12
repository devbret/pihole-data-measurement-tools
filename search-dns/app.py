import os

from processing.config import CSV_FILE, JSON_FILE, OUTPUT_FILE
from processing.index import build_index
from processing.loader import read_rows
from processing.search import group_matching_rows, sort_by_tld
from processing.writer import write_json, write_results


def build_search_index():
    try:
        data = build_index(read_rows(CSV_FILE))
    except Exception as e:
        print(f"Error building the search index: {e}")
        return False

    try:
        write_json(data, JSON_FILE)
    except Exception as e:
        print(f"Error writing the search index: {e}")
        return False

    meta = data['meta']
    print(
        f"Indexed {meta['total']:,} queries across {meta['unique_domains']:,} domains "
        f"and {meta['unique_clients']:,} clients ({meta['skipped_rows']:,} skipped)."
    )
    print(f"Search index saved to '{JSON_FILE}'.")
    return True


def export_keyword(keyword):
    try:
        unique_domains = group_matching_rows(read_rows(CSV_FILE), keyword)
    except Exception as e:
        print(f"Error reading the file: {e}")
        return

    sorted_domains = sort_by_tld(unique_domains)

    try:
        write_results(sorted_domains, OUTPUT_FILE)
        print(f"{len(sorted_domains):,} matching domains saved to '{OUTPUT_FILE}'.")
    except Exception as e:
        print(f"Error writing to the file: {e}")


def main():
    if not os.path.exists(CSV_FILE):
        print(f"The file '{CSV_FILE}' does not exist.")
        return

    if not build_search_index():
        return

    keyword = input("Enter a keyword to also export matching rows as text (leave blank to skip): ").strip().lower()
    if keyword:
        export_keyword(keyword)


if __name__ == "__main__":
    main()
