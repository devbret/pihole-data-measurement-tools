import json

def write_json(data, output_file):
    with open(output_file, 'w') as json_file:
        json.dump(data, json_file, separators=(',', ':'))
