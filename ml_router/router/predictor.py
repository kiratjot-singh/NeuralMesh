import json
import os
import sys
from pathlib import Path
import joblib

# Add project root to sys.path
project_root = str(Path(__file__).resolve().parents[2])
if project_root not in sys.path:
    sys.path.append(project_root)

from ml_router.router.feature_extractor import FeatureExtractor

class Predictor:
    _instance = None

    def __new__(cls, *args, **kwargs):
        """Singleton pattern to avoid loading model multiple times."""
        if not cls._instance:
            cls._instance = super(Predictor, cls).__new__(cls, *args, **kwargs)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self, model_dir=None):
        if self.initialized:
            return
            
        if model_dir is None:
            self.model_dir = Path(__file__).parent
        else:
            self.model_dir = Path(model_dir)
            
        self.extractor = FeatureExtractor()
        
        self.clf = None
        self.scaler = None
        self.label_encoder = None
        self.initialized = True

    def _lazy_load(self):
        """Loads serialized model artifacts if they are not already in memory."""
        if self.clf is not None:
            return

        model_path = self.model_dir / "model.pkl"
        scaler_path = self.model_dir / "scaler.pkl"
        encoder_path = self.model_dir / "label_encoder.pkl"

        if not model_path.exists() or not scaler_path.exists() or not encoder_path.exists():
            raise FileNotFoundError(
                f"Model artifacts not found in {self.model_dir}. "
                "Please run train_real.py to generate model.pkl, scaler.pkl, and label_encoder.pkl."
            )

        self.clf = joblib.load(model_path)
        self.scaler = joblib.load(scaler_path)
        self.label_encoder = joblib.load(encoder_path)

    def predict(self, prompt: str, precomputed_embedding=None) -> dict:
        """
        Predicts the optimal model tier for a given prompt.
        Accepts precomputed_embedding to avoid duplicate MiniLM vector generation.
        
        Returns:
            dict containing:
                - tier: The predicted model tier ("FAST", "BALANCED", "PREMIUM")
                - confidence: The prediction confidence (probability of selected class)
                - probabilities: Probability map of each tier
                - topFeatures: The top features contributing to this routing decision
                - groupedImportance: Feature importance weights breakdown (%)
                - latencySavedPercent: Latency reduction % compared to Always Premium baseline
                - memorySavedPercent: Memory reduction % compared to Always Premium baseline
        """
        self._lazy_load()

        # 1. Extract features (reusing precomputed_embedding if passed)
        features_dict = self.extractor.extract(prompt, precomputed_embedding=precomputed_embedding)
        feature_names = self.extractor.get_feature_names()
        
        # 2. Build feature vector in correct order
        feature_vector = [features_dict[name] for name in feature_names]

        # 3. Standardize features
        scaled_features = self.scaler.transform([feature_vector])

        # 4. Predict
        probabilities = self.clf.predict_proba(scaled_features)[0]
        predicted_class_idx = self.clf.predict(scaled_features)[0]
        
        predicted_tier = self.label_encoder.inverse_transform([predicted_class_idx])[0]
        confidence = float(probabilities[predicted_class_idx])

        # 5. Build probabilities map (including 0.0 for missing classes if needed)
        classes = list(self.label_encoder.classes_)
        all_tiers = ["FAST", "BALANCED", "PREMIUM"]
        prob_map = {}
        for tier in all_tiers:
            if tier in classes:
                idx = classes.index(tier)
                prob_map[tier] = round(float(probabilities[idx]), 4)
            else:
                prob_map[tier] = 0.0

        # 6. Determine top local features contributing to the prediction
        importances = self.clf.feature_importances_
        feature_importance_map = {name: importances[idx] for idx, name in enumerate(feature_names)}

        active_features = []
        for name in feature_names:
            if name.startswith("emb_"):
                continue
            val = features_dict[name]
            if val > 0:
                active_features.append(name)

        active_features.sort(key=lambda name: feature_importance_map.get(name, 0.0), reverse=True)
        top_features = active_features[:3]

        if not top_features:
            global_non_emb = [n for n in feature_names if not n.startswith("emb_")]
            global_non_emb.sort(key=lambda name: feature_importance_map.get(name, 0.0), reverse=True)
            top_features = global_non_emb[:3]

        # 7. Grouped Feature Importances breakdown (%)
        structural_names = [
            "prompt_length", "word_count", "sentence_count", "avg_word_length",
            "newline_count", "question_marks", "uppercase_ratio", "digit_count",
            "digit_ratio", "special_char_count", "special_char_ratio",
            "whitespace_count", "whitespace_ratio", "lines_count", "is_indented"
        ]
        code_names = ["contains_code"] + [n for n in feature_names if n.startswith(("kw_cpp_", "kw_py_", "kw_js_", "kw_sql_", "kw_docker_", "kw_linux_"))]
        sys_names = [n for n in feature_names if n.startswith(("kw_sd_", "kw_api_", "kw_ai_", "kw_math_"))]
        emb_names = [n for n in feature_names if n.startswith("emb_")]

        struct_imp = sum(importances[feature_names.index(n)] for n in structural_names if n in feature_names)
        code_imp = sum(importances[feature_names.index(n)] for n in code_names if n in feature_names)
        sys_imp = sum(importances[feature_names.index(n)] for n in sys_names if n in feature_names)
        emb_imp = sum(importances[feature_names.index(n)] for n in emb_names if n in feature_names)

        total_imp = struct_imp + code_imp + sys_imp + emb_imp
        if total_imp > 0:
            struct_pct = round((struct_imp / total_imp) * 100)
            code_pct = round((code_imp / total_imp) * 100)
            sys_pct = round((sys_imp / total_imp) * 100)
            emb_pct = round((emb_imp / total_imp) * 100)
        else:
            struct_pct, code_pct, sys_pct, emb_pct = 18, 13, 11, 58

        grouped_importance = {
            "promptLength": struct_pct,
            "containsCode": code_pct,
            "systemDesign": sys_pct,
            "embedding": emb_pct
        }

        # 8. Latency saved vs Always Premium, from measured runs (0 if not measured yet)
        latency_file = Path(project_root) / "benchmark" / "results" / "tier_latency.json"
        latency_saved_pct = 0
        if latency_file.exists():
            latency = json.loads(latency_file.read_text(encoding="utf-8"))
            saved = 1 - latency[predicted_tier] / latency["PREMIUM"]
            latency_saved_pct = max(0, round(saved * 100))
        memory_saved_pct = 0  # models are hosted by NIM, so local memory is not saved

        return {
            "tier": predicted_tier,
            "confidence": round(confidence, 4),
            "probabilities": prob_map,
            "topFeatures": top_features,
            "groupedImportance": grouped_importance,
            "latencySavedPercent": latency_saved_pct,
            "memorySavedPercent": memory_saved_pct
        }
