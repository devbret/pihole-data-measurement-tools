from collections import Counter, defaultdict

def build_transitions(domains):
    edges = Counter()
    for a, b in zip(domains, domains[1:]):
        if a == b:
            continue
        edges[(a, b)] += 1
    return edges

def aggregate_transitions(sessions):
    global_edges = Counter()
    client_edges = defaultdict(Counter)

    for session in sessions:
        edges = build_transitions(session["domains"])
        global_edges.update(edges)
        client_edges[session["client"]].update(edges)

    return global_edges, client_edges

def build_transition_graph(domains, global_edges):
    domain_counts = Counter(domains)
    domains_sorted = [d for d, _ in domain_counts.most_common()]

    domain_to_id = {d: i for i, d in enumerate(domains_sorted)}

    nodes = [
        {"id": domain_to_id[d], "domain": d, "count": domain_counts[d]}
        for d in domains_sorted
    ]

    links = [
        {
            "source": domain_to_id[a],
            "target": domain_to_id[b],
            "value": w
        }
        for (a, b), w in global_edges.items()
    ]

    return {"nodes": nodes, "links": links}

def build_client_transitions(client_edges):
    client_transitions = {}
    for client, edges in client_edges.items():
        client_transitions[client] = [
            {"source": a, "target": b, "value": w}
            for (a, b), w in edges.items()
        ]
    return client_transitions
