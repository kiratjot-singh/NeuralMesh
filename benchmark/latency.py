"""End-to-end latency: uncached vs exact repeat (L1) vs reworded (L2).

Start the inference service first. This CLEARS the response cache.
Usage: python benchmark/latency.py [number_of_prompts]
"""
import json
import statistics
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:8000"
TIER = "FAST"
HERE = Path(__file__).parent


def post(path, body=None):
    request = urllib.request.Request(
        BASE + path, data=json.dumps(body or {}).encode(), headers={"Content-Type": "application/json"}
    )
    return urllib.request.urlopen(request, timeout=600)


def ask(prompt):
    """Return (milliseconds until the full answer arrived, final event)."""
    while True:
        time.sleep(1)  # stay under rate limits; not counted
        start = time.perf_counter()
        try:
            with post("/inference", {"prompt": prompt, "tier": TIER, "stream": True}) as response:
                for line in response:
                    if line.startswith(b"data: "):
                        event = json.loads(line[6:])
                        if event.get("done"):
                            if event.get("success") is False:
                                raise RuntimeError(event.get("error", "Model call failed"))
                            return (time.perf_counter() - start) * 1000, event
            raise RuntimeError("Stream ended early")
        except urllib.error.HTTPError as error:
            if error.code != 429:
                raise
            time.sleep(5)


def summary(name, times):
    if not times:
        print(f"{name:<14} no samples")
        return None
    ordered = sorted(times)
    result = {
        "samples": len(ordered),
        "medianMs": round(statistics.median(ordered), 1),
        "p95Ms": round(ordered[int(0.95 * (len(ordered) - 1))], 1),
    }
    print(f"{name:<14} n={result['samples']:<4} median {result['medianMs']} ms   p95 {result['p95Ms']} ms")
    return result


def main():
    count = int(sys.argv[1]) if len(sys.argv) > 1 else 50
    lines = (HERE / "latency_prompts.txt").read_text(encoding="utf-8").splitlines()
    prompts = [line for line in lines if line.strip()][:count]
    post("/cache/clear").close()

    groups = {"uncached": [], "L1": [], "L2": []}
    answered = []
    for i, prompt in enumerate(prompts, 1):
        try:
            ms, event = ask(prompt)
        except Exception as error:
            print(f"[{i}] failed: {error}")
            continue
        if not event["cacheHit"]:
            groups["uncached"].append(ms)
            answered.append(prompt)
        print(f"[{i}/{len(prompts)}] {ms:.0f} ms{' (similar prompt hit)' if event['cacheHit'] else ''}")

    reworded_misses = 0
    for prompt in answered:
        try:
            ms, event = ask(prompt)
            if event["cacheLevel"] == "L1":
                groups["L1"].append(ms)
            ms, event = ask("Please tell me: " + prompt)
            if event["cacheLevel"] == "L2":
                groups["L2"].append(ms)
            else:
                reworded_misses += 1
        except Exception as error:
            print(f"repeat failed: {error}")

    print()
    report = {name: summary(name, times) for name, times in groups.items()}
    report.update(tier=TIER, rewordedMisses=reworded_misses)
    out = HERE / "results" / "latency_report.json"
    out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Reworded prompts that missed the cache: {reworded_misses}\nSaved {out}")


if __name__ == "__main__":
    main()
