"""Generate hard prompts whose correct answers are computed, not judged."""
import heapq
import json
import random
from pathlib import Path

rng = random.Random(42)


def easy():
    a, b = rng.randint(12, 99), rng.randint(12, 99)
    return f"What is {a} + {b}?", a + b


def arithmetic():
    a, b, c, d = (rng.randint(1000, 9999) for _ in range(4))
    m = rng.randint(101, 997)
    return f"Compute ({a} * {b} + {c} * {d}) mod {m}.", (a * b + c * d) % m


def code_trace():
    n, k, x = rng.randint(12, 30), rng.randint(3, 7), rng.randint(2, 9)
    code = (f"x = {x}\nfor i in range(1, {n}):\n    if i % {k} == 0:\n        x -= i\n"
            f"    elif x % 2 == 0:\n        x = x // 2 + i\n    else:\n        x = x * 3 + 1\nprint(x)")
    for i in range(1, n):
        if i % k == 0:
            x -= i
        elif x % 2 == 0:
            x = x // 2 + i
        else:
            x = x * 3 + 1
    return f"What does this Python program print?\n\n{code}", x


def counting():
    n = rng.randint(2000, 20000)
    a, b, c = rng.sample([3, 4, 5, 6, 7, 9, 11, 13], 3)
    answer = sum(1 for i in range(1, n + 1) if (i % a == 0 or i % b == 0) and i % c != 0)
    return f"How many integers from 1 to {n} are divisible by {a} or {b} but not by {c}?", answer


def shortest_path():
    nodes = "ABCDEFGH"
    edges = {(nodes[i], nodes[i + 1]): rng.randint(4, 20) for i in range(7)}
    while len(edges) < 15:
        i, j = sorted(rng.sample(range(8), 2))
        edges.setdefault((nodes[i], nodes[j]), rng.randint(6, 45))
    best, queue = {"A": 0}, [(0, "A")]
    while queue:
        dist, node = heapq.heappop(queue)
        for (u, v), w in edges.items():
            for here, there in ((u, v), (v, u)):
                if here == node and dist + w < best.get(there, 10**9):
                    best[there] = dist + w
                    heapq.heappush(queue, (dist + w, there))
    listing = ", ".join(f"{u}-{v}:{w}" for (u, v), w in edges.items())
    return f"Undirected graph edges with weights: {listing}. What is the shortest distance from A to H?", best["H"]


def scheduling():
    jobs = [(rng.randint(2, 15), rng.randint(1, 9)) for _ in range(7)]
    listing = "; ".join(f"job {i + 1}: duration {d}, weight {w}" for i, (d, w) in enumerate(jobs))
    time, total = 0, 0
    for d, w in sorted(jobs, key=lambda j: j[0] / j[1]):  # Smith's rule
        time += d
        total += w * time
    return (f"One machine runs these jobs one at a time: {listing}. "
            "What is the minimum possible sum of weight times completion time?"), total


def main():
    rows, seen = [], set()
    for make in (easy, arithmetic, code_trace, counting, shortest_path, scheduling):
        made = 0
        while made < 40:
            prompt, answer = make()
            if prompt not in seen:
                seen.add(prompt)
                made += 1
                rows.append({"prompt": prompt + "\nEnd with a line: ANSWER: <number>",
                             "answer": answer, "kind": make.__name__})
    rng.shuffle(rows)
    out = Path(__file__).with_name("hard_prompts.jsonl")
    out.write_text("".join(json.dumps(r) + "\n" for r in rows), encoding="utf-8")
    print(f"Wrote {len(rows)} prompts to {out}")


if __name__ == "__main__":
    main()
