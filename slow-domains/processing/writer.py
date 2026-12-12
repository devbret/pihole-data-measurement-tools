import json

def write_tlds_to_json(report, json_file):
    with open(json_file, mode='w') as file:
        json.dump(report, file, separators=(',', ':'))
