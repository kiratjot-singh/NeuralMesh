"""Run every prompt on every tier (no cache, no fallback) and score the answers.

Resumable: run again to continue after an error.
"""
import json
import os
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT), str(ROOT / "inference-service")]
os.environ["NIM_FALLBACK_MODEL"] = "none"

from nim_client import chat  # noqa: E402
from ml_router.models.registry import MODELS  # noqa: E402

JUDGE = os.getenv("NIM_JUDGE_MODEL", "nvidia/nemotron-3.5-super-vl-120b-a12b")
OUT = ROOT / "benchmark" / "results" / "real_runs.jsonl"
PAUSE = 2.0  # seconds between calls, to stay under free-tier rate limits


def ask(model, content, system=None):
    messages = [{"role": "system", "content": system}] if system else []
    messages.append({"role": "user", "content": content})
    time.sleep(PAUSE)
    start = time.perf_counter()
    response = chat(model, messages)
    return response, (time.perf_counter() - start) * 1000


def judge(prompt, answer):
    question = (
        "Score the answer from 1 to 10 for correctness and completeness. "
        f"Reply with the number only.\n\nQUESTION:\n{prompt}\n\nANSWER:\n{answer}"
    )
    text = ask(JUDGE, question, "detailed thinking off")[0]["message"]["content"]
    match = re.search(r"\b(10|[1-9])\b", text)
    return int(match.group(1)) if match else None


def grade(answer, expected):
    """10 if the final answer is exactly right, otherwise 1. No AI judge involved."""
    found = re.findall(r"ANSWER:\W*(-?[\d,]+)", answer, re.IGNORECASE)
    return 10 if found and found[-1].replace(",", "") == str(expected) else 1


def main():
    hard = (ROOT / "benchmark" / "hard_prompts.jsonl").read_text(encoding="utf-8")
    prompts = [json.loads(line) for line in hard.splitlines()]
    OUT.parent.mkdir(exist_ok=True)
    done = set()
    if OUT.exists():
        for line in OUT.read_text(encoding="utf-8").splitlines():
            row = json.loads(line)
            done.add((row["prompt"], row["tier"]))

    with OUT.open("a", encoding="utf-8") as out:
        for i, item in enumerate(prompts, 1):
            prompt = item["prompt"]
            for tier, config in MODELS.items():
                if (prompt, tier) in done:
                    continue
                try:
                    response, latency = ask(config["name"], prompt)
                    answer = response["message"]["content"]
                    quality = grade(answer, item["answer"]) if answer else None
                except Exception as error:
                    print(f"[{i}] {tier} failed: {error}")
                    continue
                if quality is None:
                    print(f"[{i}] {tier}: no usable answer or score")
                    continue
                out.write(json.dumps({
                    "prompt": prompt, "tier": tier, "model": config["name"],
                    "latencyMs": round(latency, 1), "quality": quality,
                    "outputTokens": response["eval_count"], "answer": answer,
                }) + "\n")
                out.flush()
                print(f"[{i}/{len(prompts)}] {tier}: {quality}/10, {latency:.0f} ms")


if __name__ == "__main__":
    main()
