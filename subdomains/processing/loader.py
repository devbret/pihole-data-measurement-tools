import csv

def read_rows(csv_file):
    with open(csv_file, newline='') as csvfile:
        yield from csv.DictReader(csvfile)
