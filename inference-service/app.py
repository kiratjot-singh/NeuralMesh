from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
import json
import logging
import time
from pathlib import Path

from inference import run_inference, run_inference_stream
from rate_limiter import AdaptiveRateLimiter
from rag_store import RagStore


app = FastAPI(
    title="NeuralMesh Inference Service",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

limiter = AdaptiveRateLimiter()
rag_store = RagStore()


class RagDocumentRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    content: str = Field(..., min_length=1, max_length=2000000)


class RagSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    top_k: int = Field(default=4, ge=1, le=10)


class InferenceRequest(BaseModel):
    prompt: str = Field(
        ...,
        min_length=1,
        max_length=30000
    )
    tier: str = "FAST"
    stream: bool = False
    client_id: str = "default"


class RouteRequest(BaseModel):
    prompt: str = Field(
        ...,
        min_length=1,
        max_length=5000
    )


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }


@app.get("/rate-limiter/stats")
def get_rate_limiter_stats():
    return limiter.get_stats()


@app.get("/stats")
def get_stats():
    from inference import cache, l1_cache
    results = Path(__file__).resolve().parents[1] / "benchmark" / "results"

    runs = {}
    runs_file = results / "real_runs.jsonl"
    if runs_file.exists():
        for line in runs_file.read_text(encoding="utf-8").splitlines():
            row = json.loads(line)
            runs.setdefault(row["tier"], []).append(row)

    benchmark = []
    for tier, rows in runs.items():
        times = sorted(r["latencyMs"] for r in rows)
        benchmark.append({
            "tier": tier,
            "model": rows[-1]["model"],
            "requests": len(rows),
            "avgLatencyMs": round(sum(times) / len(times)),
            "p95LatencyMs": round(times[int(0.95 * (len(times) - 1))]),
            "avgQuality": round(sum(r["quality"] for r in rows) / len(rows), 2),
        })

    report_file = results / "router_report.json"
    report = json.loads(report_file.read_text(encoding="utf-8")) if report_file.exists() else None
    return {"l1": l1_cache.stats(), "l2": cache.stats(), "benchmark": benchmark, "router": report}


@app.get("/rag/documents")
def list_rag_documents():
    return {"success": True, "documents": rag_store.list_documents()}


@app.post("/rag/documents")
def add_rag_document(request: RagDocumentRequest):
    doc = rag_store.add_document(request.name, request.content)
    return {"success": True, "document": doc}


@app.delete("/rag/documents/{doc_id}")
def delete_rag_document(doc_id: str):
    deleted = rag_store.delete_document(doc_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"success": True, "id": doc_id}


@app.post("/rag/search")
def search_rag_documents(request: RagSearchRequest):
    results = rag_store.search(request.query, top_k=request.top_k)
    return {"success": True, "results": results}


@app.post("/cache/clear")
def clear_cache():
    from inference import cache, l1_cache
    cache.clear()
    l1_cache.clear()
    return {"success": True}


@app.post("/route")
def route(request: RouteRequest):
    from ml_router.router.predictor import Predictor
    predictor = Predictor()
    result = predictor.predict(request.prompt)
    return result


@app.post("/inference")
def inference(request: InferenceRequest):
    # 1. Rate Limiter Intercept
    limiter.metrics.increment_queue()
    decision = limiter.allow(request.client_id)
    limiter.metrics.decrement_queue()

    if not decision["allowed"]:
        raise HTTPException(
            status_code=429,
            detail=decision
        )

    # 2. Execution & Metrics Tracking
    if request.stream:
        def event_generator():
            try:
                for event in run_inference_stream(request.prompt, request.tier):
                    if isinstance(event, dict) and event.get("done"):
                        if event.get("cacheHit"):
                            limiter.metrics.record_cache_hit()
                        else:
                            limiter.metrics.record_cache_miss()
                        limiter.metrics.finish_request(event.get("latencyMs", 0.0))
                    yield f"data: {json.dumps(event)}\n\n"
            except Exception:
                logging.exception("Stream failed")
                error = {"done": True, "success": False, "error": "The model didn't respond. Please try again."}
                yield f"data: {json.dumps(error)}\n\n"

        return StreamingResponse(event_generator(), media_type="text/event-stream")
    else:
        result = run_inference(request.prompt, request.tier)
        if result.get("cacheHit"):
            limiter.metrics.record_cache_hit()
        else:
            limiter.metrics.record_cache_miss()
        limiter.metrics.finish_request(result.get("latencyMs", 0.0))
        return {
            "success": True,
            **result
        }