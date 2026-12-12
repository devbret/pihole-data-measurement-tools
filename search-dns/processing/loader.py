import csv

def read_rows(csv_file):
    with open(csv_file, mode='r') as file:
        yield from csv.DictReader(file)
