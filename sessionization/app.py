from processing.config import CSV_PATH, OUT_DIR
from processing.filters import clean_queries, keep_top_domains_per_client
from processing.loader import load_queries
from processing.sessions import build_sessions
from processing.transitions import aggregate_transitions, build_client_transitions, build_transition_graph
from processing.writer import write_json

def main():
    OUT_DIR.mkdir(exist_ok=True)

    df = keep_top_domains_per_client(clean_queries(load_queries(CSV_PATH)))

    all_sessions = build_sessions(df)
    global_edges, client_edges = aggregate_transitions(all_sessions)

    sessions_path = OUT_DIR / "sessions.json"
    write_json(all_sessions, sessions_path)

    transitions_path = OUT_DIR / "transitions.json"
    write_json(build_transition_graph(df["domain"], global_edges), transitions_path)

    client_transitions_path = OUT_DIR / "transitions_by_client.json"
    write_json(build_client_transitions(client_edges), client_transitions_path)

    print("Wrote:")
    print(" -", sessions_path)
    print(" -", transitions_path)
    print(" -", client_transitions_path)

if __name__ == "__main__":
    main()
