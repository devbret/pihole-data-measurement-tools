import json

def write_report_json(report, json_file):
    with open(json_file, 'w') as file:
        json.dump(report, file, separators=(',', ':'))
