"""Train the router on real runs and compare it with simple baselines."""
import json
import sys
from collections import Counter
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import KFold
from sklearn.preprocessing import LabelEncoder, StandardScaler

ROOT = Path(__file__).resolve().parents[2]
sys.path.append(str(ROOT))

from ml_router.router.feature_extractor import FeatureExtractor  # noqa: E402

TIERS = ["FAST", "BALANCED", "PREMIUM"]  # cheapest first
RESULTS = ROOT / "benchmark" / "results"


def load_runs():
    """One entry per unique prompt that has a result for all three tiers."""
    runs = {}
    for line in (RESULTS / "real_runs.jsonl").read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        runs.setdefault(row["prompt"], {})[row["tier"]] = row
    return {p: r for p, r in runs.items() if all(t in r for t in TIERS)}


def best_tier(run):
    """Cheapest tier within 1 point of the best quality."""
    top = max(run[t]["quality"] for t in TIERS)
    return next(t for t in TIERS if run[t]["quality"] >= top - 1)


def report(name, choices, prompts, runs, labels):
    picked = [runs[p][c] for p, c in zip(prompts, choices)]
    accuracy = np.mean([c == y for c, y in zip(choices, labels)])
    print(f"{name:<16} accuracy {accuracy:.2f}  quality {np.mean([r['quality'] for r in picked]):.2f}  "
          f"latency {np.mean([r['latencyMs'] for r in picked]):.0f} ms")


def main():
    runs = load_runs()
    prompts = list(runs)
    if len(prompts) < 30:
        sys.exit(f"Only {len(prompts)} complete prompts. Collect at least 30, ideally a few hundred.")

    labels = [best_tier(runs[p]) for p in prompts]
    print(f"{len(prompts)} prompts, labels: {dict(Counter(labels))}")
    if len(set(labels)) < 2:
        sys.exit("Every prompt has the same best tier, so there is nothing to learn. Add harder prompts.")

    extractor = FeatureExtractor()
    names = extractor.get_feature_names()
    X = np.array([[f[n] for n in names] for f in map(extractor.extract, prompts)])
    encoder = LabelEncoder()
    y = encoder.fit_transform(labels)

    def fit(rows):
        scaler = StandardScaler().fit(X[rows])
        model = RandomForestClassifier(n_estimators=200, random_state=42, class_weight="balanced")
        return scaler, model.fit(scaler.transform(X[rows]), y[rows])

    # Every prompt is predicted by a model that never saw it
    predicted = [None] * len(prompts)
    for train, test in KFold(5, shuffle=True, random_state=42).split(X):
        scaler, model = fit(train)
        for i, value in zip(test, model.predict(scaler.transform(X[test]))):
            predicted[i] = encoder.classes_[value]

    rng = np.random.default_rng(42)
    baselines = {
        "ML router": predicted,
        "always FAST": ["FAST"] * len(prompts),
        "always PREMIUM": ["PREMIUM"] * len(prompts),
        "random": list(rng.choice(TIERS, len(prompts))),
        "length rule": ["FAST" if len(p) < 80 else "BALANCED" if len(p) < 200 else "PREMIUM" for p in prompts],
    }
    for name, choices in baselines.items():
        report(name, choices, prompts, runs, labels)

    RESULTS.mkdir(exist_ok=True)
    (RESULTS / "router_report.json").write_text(json.dumps({
        "accuracy": float(np.mean([p == y for p, y in zip(predicted, labels)])),
        "matrix": [{"actual": a, "predicted": b,
                    "value": sum(1 for p, y in zip(predicted, labels) if y == a and p == b)}
                   for a in TIERS for b in TIERS],
    }), encoding="utf-8")

    scaler, model = fit(np.arange(len(prompts)))
    folder = Path(__file__).parent
    joblib.dump(model, folder / "model.pkl")
    joblib.dump(scaler, folder / "scaler.pkl")
    joblib.dump(encoder, folder / "label_encoder.pkl")

    latency = {t: float(np.mean([runs[p][t]["latencyMs"] for p in prompts])) for t in TIERS}
    (RESULTS / "tier_latency.json").write_text(json.dumps(latency, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
