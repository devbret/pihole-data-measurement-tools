from datetime import datetime

from .matching import labels_below, matches
from .stats import Accumulator, classify, summarize, to_float, to_int

def new_node(name, fqdn):
    return {'name': name, 'fqdn': fqdn, 'acc': Accumulator(), 'own': 0, 'children': {}}

def parse_query(row):
    status = to_int(row.get('status'))
    outcome = classify(status)
    timestamp = to_float(row.get('timestamp'))
    reply_time = to_float(row.get('reply_time'))
    moment = datetime.fromtimestamp(timestamp) if timestamp is not None else None
    return {
        'outcome': outcome,
        'client': row.get('client') or 'unknown',
        'type': to_int(row.get('type')),
        'reply': to_int(row.get('reply_type')),
        'upstream': reply_time if outcome == 1 and reply_time is not None and reply_time >= 0 else None,
        'timestamp': timestamp,
        'day': moment.strftime('%Y-%m-%d') if moment else None,
        'hour': moment.hour if moment else 0,
    }

def collect_tree(rows, selected_domain):
    root = new_node(selected_domain, selected_domain)
    totals = {'rows': 0, 'matched': 0}
    days = set()

    for row in rows:
        totals['rows'] += 1
        domain = (row.get('domain') or '').lower()
        if not matches(domain, selected_domain):
            continue
        totals['matched'] += 1
        query = parse_query(row)
        if query['day']:
            days.add(query['day'])

        node = root
        node['acc'].add(query)
        for label in labels_below(domain, selected_domain):
            child = node['children'].get(label)
            if child is None:
                child = new_node(label, f"{label}.{node['fqdn']}")
                node['children'][label] = child
            node = child
            node['acc'].add(query)
        node['own'] += 1

    return root, totals, sorted(days)

def finalize(node, day_index):
    children = [finalize(child, day_index) for child in node['children'].values()]
    children.sort(key=lambda c: c['stats']['n'], reverse=True)
    hosts = (1 if node['own'] else 0) + sum(c['hosts'] for c in children)
    return {
        'name': node['name'],
        'fqdn': node['fqdn'],
        'own': node['own'],
        'hosts': hosts,
        'stats': summarize(node['acc'], day_index),
        'children': children,
    }

def build_report(rows, selected_domain):
    root, totals, days = collect_tree(rows, selected_domain)
    if not totals['matched']:
        return None
    day_index = {day: i for i, day in enumerate(days)}
    return {
        'domain': selected_domain,
        'generated': datetime.now().isoformat(timespec='seconds'),
        'source': totals,
        'days': days,
        'tree': finalize(root, day_index),
    }
