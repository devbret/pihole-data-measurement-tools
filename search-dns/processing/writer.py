import json


def write_results(sorted_domains, output_file):
    with open(output_file, mode='w') as file:
        for domain, rows in sorted_domains:
            first_row = rows[0]
            file.write(','.join(first_row.values()) + '\n')


def write_json(data, json_file):
    with open(json_file, mode='w') as file:
        json.dump(data, file, separators=(',', ':'))
