import os
from datetime import datetime

from .daily_counts import client_series, daily_by_client, date_index, overall_unique_domains
from .profile import build_profile

def build_report(df, csv_file):
    dates = date_index(df)
    daily = daily_by_client(df, dates)

    clients = []
    for client, group in df.groupby('client'):
        profile = build_profile(group)
        profile['client'] = client
        profile['daily'] = client_series(daily, client)
        clients.append(profile)
    clients.sort(key=lambda c: (-c['total'], c['client']))

    overall = build_profile(df)
    overall['daily_unique_domains'] = overall_unique_domains(df, dates)

    return {
        'generated_at': datetime.now().isoformat(timespec='seconds'),
        'source': os.path.basename(csv_file),
        'dates': [d.strftime('%Y-%m-%d') for d in dates],
        'overall': overall,
        'clients': clients,
    }
