from collections import Counter, defaultdict
from datetime import datetime

from .config import BLOCKED_STATUSES, DAYS, RESOLUTIONS, TOP_DOMAINS


class Bucket:
    __slots__ = ('count', 'blocked', 'reply_sum', 'reply_n', 'clients', 'domains')

    def __init__(self):
        self.count = 0
        self.blocked = 0
        self.reply_sum = 0.0
        self.reply_n = 0
        self.clients = set()
        self.domains = Counter()

    def add(self, is_blocked, reply_ms, client, domain):
        self.count += 1
        if is_blocked:
            self.blocked += 1
        if reply_ms is not None:
            self.reply_sum += reply_ms
            self.reply_n += 1
        if client:
            self.clients.add(client)
        if domain:
            self.domains[domain] += 1

    def summary(self):
        return {
            'count': self.count,
            'blocked': self.blocked,
            'clients': len(self.clients),
            'domains': len(self.domains),
            'avg_reply_ms': round(self.reply_sum / self.reply_n, 2) if self.reply_n else None,
            'top_domains': [[d, c] for d, c in self.domains.most_common(TOP_DOMAINS)],
        }


def parse_reply_ms(value):
    try:
        seconds = float(value)
    except (TypeError, ValueError):
        return None
    return seconds * 1000 if seconds >= 0 else None


class HeatmapAggregator:
    def __init__(self):
        self.total = Bucket()
        self.cells = {res: defaultdict(Bucket) for res in RESOLUTIONS}
        self.slots = {res: defaultdict(Bucket) for res in RESOLUTIONS}
        self.days = defaultdict(Bucket)
        self.dates = defaultdict(set)
        self.first_ts = None
        self.last_ts = None
        self.skipped = 0

    def add_row(self, row):
        try:
            ts = float(row['timestamp'])
        except (ValueError, KeyError, TypeError):
            self.skipped += 1
            return

        dt = datetime.fromtimestamp(ts)
        day = dt.strftime('%A')
        minute_of_day = dt.hour * 60 + dt.minute
        args = (
            row.get('status') in BLOCKED_STATUSES,
            parse_reply_ms(row.get('reply_time')),
            row.get('client'),
            row.get('domain'),
        )

        self.first_ts = ts if self.first_ts is None else min(self.first_ts, ts)
        self.last_ts = ts if self.last_ts is None else max(self.last_ts, ts)
        self.dates[day].add(dt.date())

        self.total.add(*args)
        self.days[day].add(*args)
        for res in RESOLUTIONS:
            slot = minute_of_day // res
            self.cells[res][(day, slot)].add(*args)
            self.slots[res][slot].add(*args)

    def build(self):
        total = self.total.summary()
        return {
            'meta': {
                'generated_at': datetime.now().isoformat(timespec='seconds'),
                'first_timestamp': self.first_ts,
                'last_timestamp': self.last_ts,
                'total': total['count'],
                'blocked': total['blocked'],
                'unique_clients': total['clients'],
                'unique_domains': total['domains'],
                'avg_reply_ms': total['avg_reply_ms'],
                'top_domains': total['top_domains'],
                'skipped_rows': self.skipped,
                'day_occurrences': {day: len(self.dates.get(day, ())) for day in DAYS},
                'resolutions': list(RESOLUTIONS),
            },
            'days': [
                {'day': day, **self.days[day].summary()}
                for day in DAYS if day in self.days
            ],
            'resolutions': {
                str(res): {
                    'cells': [
                        {'day': day, 'time_slot': slot, **bucket.summary()}
                        for (day, slot), bucket in sorted(
                            self.cells[res].items(),
                            key=lambda item: (DAYS.index(item[0][0]), item[0][1]),
                        )
                    ],
                    'slots': [
                        {'time_slot': slot, **bucket.summary()}
                        for slot, bucket in sorted(self.slots[res].items())
                    ],
                }
                for res in RESOLUTIONS
            },
        }


def build_heatmap_data(rows):
    aggregator = HeatmapAggregator()
    for row in rows:
        aggregator.add_row(row)
    return aggregator.build()
