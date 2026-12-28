import sys
import time
from pathlib import Path

import psutil

# Add workspace root to sys.path
sys.path.append(str(Path(__file__).resolve().parents[1]))

from nim_client import chat
from ml_router.models.registry import MODELS
from ml_router.cache.cache_manager import CacheManager
from ml_router.cache.l1_cache import L1Cache


# Initialize caches once when the service starts
cache = CacheManager()
l1_cache = L1Cache()

# The dashboard sends: question + marker + instructions, history and documents
CONTEXT_MARK = "\n\n<<CONTEXT>>\n"


def build_messages(question, context):
    system = [{"role": "system", "content": context}] if context else []
    return system + [{"role": "user", "content": question}]


_predictor = None

def get_predictor():
    global _predictor
    if _predictor is None:
        from ml_router.router.predictor import Predictor
        _predictor = Predictor()
    return _predictor

def run_inference(prompt: str, tier: str = "AUTO"):
    total_start = time.perf_counter()
    # Cache and router see only the question; answers that used context are not cached
    prompt, _, context = prompt.partition(CONTEXT_MARK)
    # Pre-generate embedding ONCE to share across cache search and ML router
    embed_start = time.perf_counter()
    embedding = cache.embedder.generate(prompt)
    embedding_time_ms = round((time.perf_counter() - embed_start) * 1000, 2)

    # Always generate router prediction metadata so confidence/probabilities are populated
    router_start = time.perf_counter()
    predictor = get_predictor()
    router_prediction = predictor.predict(prompt, precomputed_embedding=embedding)
    router_time_ms = round((time.perf_counter() - router_start) * 1000, 2)

    if tier == "AUTO" or tier not in MODELS:
        tier = router_prediction["tier"]

    model_name = MODELS[tier]["name"]

    process = psutil.Process()

    # ---------------------------
    # L1 Exact Cache Lookup
    # ---------------------------
    l1_start = time.perf_counter()
    l1_hit = None if context else l1_cache.get(f"{model_name}\n{prompt}")
    l1_latency = round(
        (time.perf_counter() - l1_start) * 1000,
        2
    )

    if l1_hit is not None:
        memory = process.memory_info().rss / (1024 * 1024)
        res = {
            "success": True,
            "tier": tier,
            "model": l1_hit["model"],
            "answer": l1_hit["answer"],
            "cacheHit": True,
            "cacheLevel": "L1",
            "similarity": 1.0,
            "inputTokens": 0,
            "outputTokens": 0,
            "latencyMs": l1_latency,
            "memoryBeforeMb": round(memory, 2),
            "memoryAfterMb": round(memory, 2),
            "memoryDeltaMb": 0.0
        }
        if router_prediction is not None:
            res["routerPrediction"] = router_prediction
        return res

    # ---------------------------
    # L2 Semantic Cache Lookup (CacheManager) - Reuse embedding!
    # ---------------------------
    l2_start = time.perf_counter()
    cached = None if context else cache.search(prompt, embedding=embedding, model=model_name)
    l2_latency = round(
        (time.perf_counter() - l2_start) * 1000,
        2
    )

    if cached is not None:
        memory = process.memory_info().rss / (1024 * 1024)

        # Promote result into L1 cache
        l1_cache.put(f"{model_name}\n{prompt}", {
            "answer": cached["answer"],
            "model": cached["model"],
            "tier": tier,
            "created_at": cached.get("created_at")
        })

        res = {
            "success": True,
            "tier": tier,
            "model": cached["model"],
            "answer": cached["answer"],
            "cacheHit": True,
            "cacheLevel": "L2",
            "similarity": round(cached["similarity"], 4),
            "inputTokens": 0,
            "outputTokens": 0,
            "latencyMs": l2_latency,
            "memoryBeforeMb": round(memory, 2),
            "memoryAfterMb": round(memory, 2),
            "memoryDeltaMb": 0.0
        }
        if router_prediction is not None:
            res["routerPrediction"] = router_prediction
        return res

    # ---------------------------
    # NVIDIA NIM Inference
    # ---------------------------
    memory_before = process.memory_info().rss / (1024 * 1024)

    inference_start = time.perf_counter()

    response = chat(
        model=model_name,
        messages=build_messages(prompt, context)
    )

    latency = round(
        (time.perf_counter() - inference_start) * 1000,
        2
    )

    answer = response["message"]["content"]
    model_name = response["model"]  # differs if a fallback was used

    memory_after = process.memory_info().rss / (1024 * 1024)

    prompt_tokens = response.get("prompt_eval_count", 0)
    completion_tokens = response.get("eval_count", 0)

    # ---------------------------
    # Save to both caches (L1 and L2)
    # ---------------------------
    # Insert to L2 (Semantic Cache)
    context or cache.insert(
        prompt,
        answer,
        model_name
    )

    # Insert to L1 (Exact Cache)
    context or l1_cache.put(f"{model_name}\n{prompt}", {
        "answer": answer,
        "model": model_name,
        "tier": tier
    })

    res = {
        "success": True,
        "tier": tier,
        "model": model_name,
        "answer": answer,
        "cacheHit": False,
        "cacheLevel": None,
        "similarity": None,
        "inputTokens": prompt_tokens,
        "outputTokens": completion_tokens,
        "latencyMs": round((time.perf_counter() - total_start) * 1000, 2),
        "generationTimeMs": latency,
        "routerDecisionTimeMs": router_time_ms,
        "embeddingTimeMs": embedding_time_ms,
        "vectorSearchTimeMs": l2_latency,
        "sqliteLookupTimeMs": l1_latency,
        "queueTimeMs": 0.0,
        "memoryBeforeMb": round(memory_before, 2),
        "memoryAfterMb": round(memory_after, 2),
        "memoryDeltaMb": round(
            memory_after - memory_before,
            2
        )
    }
    if router_prediction is not None:
        res["routerPrediction"] = router_prediction
    return res


def run_inference_stream(prompt: str, tier: str = "AUTO"):
    total_start = time.perf_counter()
    prompt, _, context = prompt.partition(CONTEXT_MARK)
    # Pre-generate embedding ONCE to share across cache search and ML router
    embed_start = time.perf_counter()
    embedding = cache.embedder.generate(prompt)
    embedding_time_ms = round((time.perf_counter() - embed_start) * 1000, 2)

    # Always generate router prediction metadata so confidence/probabilities are populated
    router_start = time.perf_counter()
    predictor = get_predictor()
    router_prediction = predictor.predict(prompt, precomputed_embedding=embedding)
    router_time_ms = round((time.perf_counter() - router_start) * 1000, 2)

    if tier == "AUTO" or tier not in MODELS:
        tier = router_prediction["tier"]

    model_name = MODELS[tier]["name"]
    process = psutil.Process()

    # ---------------------------
    # L1 Exact Cache Lookup
    # ---------------------------
    l1_start = time.perf_counter()
    l1_hit = None if context else l1_cache.get(f"{model_name}\n{prompt}")
    l1_latency = round(
        (time.perf_counter() - l1_start) * 1000,
        2
    )

    if l1_hit is not None:
        memory = process.memory_info().rss / (1024 * 1024)
        yield {
            "token": l1_hit["answer"],
            "done": False
        }
        final_res = {
            "done": True,
            "success": True,
            "tier": tier,
            "model": l1_hit["model"],
            "answer": l1_hit["answer"],
            "cacheHit": True,
            "cacheLevel": "L1",
            "similarity": 1.0,
            "inputTokens": 0,
            "outputTokens": 0,
            "latencyMs": l1_latency,
            "memoryBeforeMb": round(memory, 2),
            "memoryAfterMb": round(memory, 2),
            "memoryDeltaMb": 0.0
        }
        if router_prediction is not None:
            final_res["routerPrediction"] = router_prediction
        yield final_res
        return

    # ---------------------------
    # L2 Semantic Cache Lookup (CacheManager) - Reuse embedding!
    # ---------------------------
    l2_start = time.perf_counter()
    cached = None if context else cache.search(prompt, embedding=embedding, model=model_name)
    l2_latency = round(
        (time.perf_counter() - l2_start) * 1000,
        2
    )

    if cached is not None:
        memory = process.memory_info().rss / (1024 * 1024)

        # Promote result into L1 cache
        l1_cache.put(f"{model_name}\n{prompt}", {
            "answer": cached["answer"],
            "model": cached["model"],
            "tier": tier,
            "created_at": cached.get("created_at")
        })

        yield {
            "token": cached["answer"],
            "done": False
        }
        final_res = {
            "done": True,
            "success": True,
            "tier": tier,
            "model": cached["model"],
            "answer": cached["answer"],
            "cacheHit": True,
            "cacheLevel": "L2",
            "similarity": round(cached["similarity"], 4),
            "inputTokens": 0,
            "outputTokens": 0,
            "latencyMs": l2_latency,
            "memoryBeforeMb": round(memory, 2),
            "memoryAfterMb": round(memory, 2),
            "memoryDeltaMb": 0.0
        }
        if router_prediction is not None:
            final_res["routerPrediction"] = router_prediction
        yield final_res
        return

    # ---------------------------
    # NVIDIA NIM Inference (Streaming)
    # ---------------------------
    memory_before = process.memory_info().rss / (1024 * 1024)
    inference_start = time.perf_counter()

    response_stream = chat(
        model=model_name,
        messages=build_messages(prompt, context),
        stream=True
    )

    answer = ""
    for chunk in response_stream:
        token = chunk["message"]["content"]
        model_name = chunk["model"]
        answer += token
        yield {
            "token": token,
            "done": False
        }

    latency = round(
        (time.perf_counter() - inference_start) * 1000,
        2
    )

    memory_after = process.memory_info().rss / (1024 * 1024)
    prompt_tokens = len(prompt.split()) * 2
    completion_tokens = len(answer.split()) * 2

    # ---------------------------
    # Save to both caches (L1 and L2)
    # ---------------------------
    # Insert to L2 (Semantic Cache)
    context or cache.insert(
        prompt,
        answer,
        model_name
    )

    # Insert to L1 (Exact Cache)
    context or l1_cache.put(f"{model_name}\n{prompt}", {
        "answer": answer,
        "model": model_name,
        "tier": tier
    })

    final_res = {
        "done": True,
        "success": True,
        "tier": tier,
        "model": model_name,
        "answer": answer,
        "cacheHit": False,
        "cacheLevel": None,
        "similarity": None,
        "inputTokens": prompt_tokens,
        "outputTokens": completion_tokens,
        "latencyMs": round((time.perf_counter() - total_start) * 1000, 2),
        "generationTimeMs": latency,
        "routerDecisionTimeMs": router_time_ms,
        "embeddingTimeMs": embedding_time_ms,
        "vectorSearchTimeMs": l2_latency,
        "sqliteLookupTimeMs": l1_latency,
        "queueTimeMs": 0.0,
        "memoryBeforeMb": round(memory_before, 2),
        "memoryAfterMb": round(memory_after, 2),
        "memoryDeltaMb": round(
            memory_after - memory_before,
            2
        )
    }
    if router_prediction is not None:
        final_res["routerPrediction"] = router_prediction
    yield final_res