import json

def write_tlds_to_json(tld_blocks, json_file):
    sorted_tlds = sorted(tld_blocks.items(), key=lambda x: x[1], reverse=True)
    with open(json_file, mode='w') as file:
        json.dump(dict(sorted_tlds), file, indent=4)
