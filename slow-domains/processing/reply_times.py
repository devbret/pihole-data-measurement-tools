from collections import defaultdict
from datetime import datetime

from .config import BLOCKED_STATUSES, BUCKET_EDGES, CACHED_STATUSES
from .stats import describe
from .tld import extract_tld

def new_domain():
    return {
        'all': [],
        'upstream': [],
        'cached': 0,
        'blocked': 0,
        'hosts': set(),
        'clients': set(),
    }

def collect_reply_times(rows):
    domains = defaultdict(new_domain)
    daily = defaultdict(list)
    daily_all = defaultdict(int)
    hourly = defaultdict(list)
    upstreams = defaultdict(list)
    totals = {'rows': 0, 'measured': 0, 'cached': 0, 'blocked': 0, 'start': None, 'end': None}
    all_times = []
    upstream_times = []

    for row in rows:
        totals['rows'] += 1
        tld = extract_tld(row['domain'])
        if not tld:
            continue
        try:
            reply_time = float(row['reply_time'])
            timestamp = float(row['timestamp'])
        except ValueError:
            continue

        totals['measured'] += 1
        totals['start'] = timestamp if totals['start'] is None else min(totals['start'], timestamp)
        totals['end'] = timestamp if totals['end'] is None else max(totals['end'], timestamp)
        moment = datetime.fromtimestamp(timestamp)
        day = moment.strftime('%Y-%m-%d')

        entry = domains[tld]
        entry['all'].append(reply_time)
        entry['hosts'].add(row['domain'])
        entry['clients'].add(row['client'])
        all_times.append(reply_time)
        daily_all[day] += 1

        status = row['status']
        if status in CACHED_STATUSES:
            entry['cached'] += 1
            totals['cached'] += 1
        elif status in BLOCKED_STATUSES:
            entry['blocked'] += 1
            totals['blocked'] += 1

        server = row['forward']
        if server:
            entry['upstream'].append(reply_time)
            upstream_times.append(reply_time)
            daily[day].append(reply_time)
            hourly[moment.hour].append(reply_time)
            upstreams[server].append(reply_time)

    return {
        'domains': domains,
        'daily': daily,
        'daily_all': daily_all,
        'hourly': hourly,
        'upstreams': upstreams,
        'totals': totals,
        'all_times': all_times,
        'upstream_times': upstream_times,
    }

def summarize_domain(tld, entry):
    return {
        'domain': tld,
        'hosts': len(entry['hosts']),
        'clients': len(entry['clients']),
        'cached': entry['cached'],
        'blocked': entry['blocked'],
        'all': describe(entry['all']),
        'upstream': describe(entry['upstream']),
    }

def calculate_average_reply_times(rows):
    collected = collect_reply_times(rows)
    totals = collected['totals']

    domains = [summarize_domain(tld, entry) for tld, entry in collected['domains'].items()]
    domains.sort(key=lambda d: d['all']['mean'], reverse=True)

    days = sorted(set(collected['daily_all']) | set(collected['daily']))

    return {
        'generated': datetime.now().isoformat(timespec='seconds'),
        'source': {
            'rows': totals['rows'],
            'measured': totals['measured'],
            'start': totals['start'],
            'end': totals['end'],
        },
        'buckets': BUCKET_EDGES,
        'overall': {
            'all': describe(collected['all_times'], detailed=True),
            'upstream': describe(collected['upstream_times'], detailed=True),
            'cached': totals['cached'],
            'blocked': totals['blocked'],
        },
        'daily': [
            {'date': day, 'queries': collected['daily_all'][day], 'upstream': describe(collected['daily'][day])}
            for day in days
        ],
        'hourly': [
            {'hour': hour, 'upstream': describe(collected['hourly'][hour])}
            for hour in range(24)
        ],
        'upstreams': sorted(
            (
                {'server': server, 'upstream': describe(times, detailed=True)}
                for server, times in collected['upstreams'].items()
            ),
            key=lambda u: u['upstream']['n'],
            reverse=True,
        ),
        'domains': domains,
    }
