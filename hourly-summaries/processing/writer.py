import json

def write_json(data, output_file):
    with open(output_file, "w") as f:
        json.dump(data, f, separators=(",", ":"))
