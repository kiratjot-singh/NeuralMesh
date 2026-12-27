import json
import tempfile
import time
from pathlib import Path

from rag_store import RagStore

# Synthetic multi-section corpus with facts placed at different depths (including deep inside long docs)
FILLER = (
    "General operational guidelines apply across all regional deployments. "
    "Teams should review service health dashboards during scheduled maintenance windows "
    "and keep firmware updated according to the quarterly release calendar. "
) * 18

CORPUS = [
    {
        "name": "01-architecture-overview.md",
        "content": (
            "NeuralMesh is an enterprise LLM gateway with a two-tier semantic cache. "
            "L1 is an in-memory LRU cache for exact or recent hits. "
            "L2 uses FAISS vector search paired with SQLite metadata storage to match semantically similar prompts. "
            + FILLER
            + "The Express gateway streams responses over Server-Sent Events (SSE) with per-request telemetry."
        ),
    },
    {
        "name": "02-product-catalog.md",
        "content": (
            "Product Catalog Index: Alpha A1, Beacon B7, Gateway G3, Sensor S9.\n\n"
            + FILLER
            + "Beacon B7 specifications: Beacon B7 supports up to 40 compatible devices in an unobstructed indoor environment. "
            "It operates on dual-band wireless with a rated battery life of 24 months."
        ),
    },
    {
        "name": "03-router-policy.md",
        "content": (
            "The ML router classifies every incoming prompt into FAST, BALANCED, or PREMIUM tiers "
            "based on prompt length, code presence, system design keywords, and embedding features. "
            + FILLER
            + "Adaptive rate limiting protects upstream NVIDIA NIM endpoints using a token bucket and sliding window."
        ),
    },
]

EVAL_CASES = [
    {
        "query": "How many compatible devices does Beacon B7 support?",
        "expected_phrase": "40 compatible devices",
        "expected_doc": "02-product-catalog.md",
    },
    {
        "query": "What is the battery life of Beacon B7?",
        "expected_phrase": "24 months",
        "expected_doc": "02-product-catalog.md",
    },
    {
        "query": "What does the L2 semantic cache use?",
        "expected_phrase": "FAISS vector search",
        "expected_doc": "01-architecture-overview.md",
    },
    {
        "query": "How does the Express gateway stream responses?",
        "expected_phrase": "Server-Sent Events",
        "expected_doc": "01-architecture-overview.md",
    },
    {
        "query": "Which tiers does the ML router classify prompts into?",
        "expected_phrase": "FAST, BALANCED, or PREMIUM",
        "expected_doc": "03-router-policy.md",
    },
    {
        "query": "How does adaptive rate limiting protect upstream endpoints?",
        "expected_phrase": "token bucket and sliding window",
        "expected_doc": "03-router-policy.md",
    },
]


def run_eval() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        store = RagStore(db_path=Path(tmp) / "eval_rag.db")
        for doc in CORPUS:
            store.add_document(doc["name"], doc["content"])

        k_values = [1, 3, 5]
        recall_hits = {k: 0 for k in k_values}
        precision_sums = {k: 0.0 for k in k_values}
        rr_sum = 0.0
        latencies_ms = []
        case_results = []

        for case in EVAL_CASES:
            t0 = time.perf_counter()
            results = store.search(case["query"], top_k=5)
            lat_ms = (time.perf_counter() - t0) * 1000.0
            latencies_ms.append(lat_ms)

            phrase = case["expected_phrase"].lower()
            flags = [phrase in r["text"].lower() for r in results]

            first_rank = next((i + 1 for i, hit in enumerate(flags) if hit), None)
            rr = 1.0 / first_rank if first_rank else 0.0
            rr_sum += rr

            for k in k_values:
                top_flags = flags[:k]
                if any(top_flags):
                    recall_hits[k] += 1
                precision_sums[k] += sum(top_flags) / k

            case_results.append({
                "query": case["query"],
                "expectedDoc": case["expected_doc"],
                "firstRelevantRank": first_rank,
                "reciprocalRank": round(rr, 4),
                "latencyMs": round(lat_ms, 2),
                "topResultDoc": results[0]["docName"] if results else None,
            })

        n = len(EVAL_CASES)
        report = {
            "numDocs": len(CORPUS),
            "numQueries": n,
            "mrr": round(rr_sum / n, 4),
            "avgLatencyMs": round(sum(latencies_ms) / n, 2),
            "metricsByK": {
                f"@{k}": {
                    "recall": round(recall_hits[k] / n, 4),
                    "precision": round(precision_sums[k] / n, 4),
                }
                for k in k_values
            },
            "cases": case_results,
        }

        out_path = Path(__file__).resolve().parents[1] / "benchmark" / "results" / "rag_eval_report.json"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

        print("=== NeuralMesh RAG Retrieval Eval ===")
        print(f"Docs: {report['numDocs']} | Queries: {report['numQueries']}")
        print(f"MRR: {report['mrr']:.4f} | Avg Latency: {report['avgLatencyMs']:.2f} ms")
        for k in k_values:
            m = report["metricsByK"][f"@{k}"]
            print(f"  Recall@{k}: {m['recall']*100:.1f}% | Precision@{k}: {m['precision']*100:.1f}%")
        print(f"Saved report -> {out_path}")


if __name__ == "__main__":
    run_eval()
