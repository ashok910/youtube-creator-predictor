"""
Channel predictor: wraps the trained LightGBM model.
Falls back to a heuristic predictor when no model is saved yet.
"""
import os
import json
import math
import numpy as np

try:
    import joblib
    HAS_JOBLIB = True
except ImportError:
    HAS_JOBLIB = False


MODEL_DIR = os.path.join(os.path.dirname(__file__), "..", "models")


class ChannelPredictor:
    def __init__(self):
        self._model   = None
        self._scaler  = None
        self._features = None
        self._load()

    def _load(self):
        mp = os.path.join(MODEL_DIR, "lgbm_model.pkl")
        sp = os.path.join(MODEL_DIR, "scaler.pkl")
        fp = os.path.join(MODEL_DIR, "feature_names.json")
        if HAS_JOBLIB and os.path.exists(mp):
            self._model   = joblib.load(mp)
            self._scaler  = joblib.load(sp)
            with open(fp) as f:
                self._features = json.load(f)

    def predict(self, features: dict) -> dict:
        if self._model is None:
            return self._heuristic(features)

        x = np.array([[features.get(k, 0) for k in self._features]])
        x = self._scaler.transform(x)
        prob = float(self._model.predict_proba(x)[0][1])
        label = prob >= 0.5
        return {
            "will_reach_100k": bool(label),
            "probability":     round(prob, 4),
            "confidence":      self._confidence_label(prob),
            "estimated_months": self._estimate_months(features, prob),
            "risk_factors":    self._risk_factors(features),
            "growth_drivers":  self._growth_drivers(features),
        }

    # ── heuristic fallback ────────────────────────────────────────────────────
    def _heuristic(self, f: dict) -> dict:
        subs    = f.get("subscribers", 0)
        freq    = f.get("upload_frequency", 0)
        eng     = f.get("engagement_rate", 0)
        growth  = f.get("subscriber_growth_rate", 0)
        cb      = f.get("clickbait_score", 0)
        sent    = f.get("title_sentiment_score", 0)
        consist = f.get("upload_consistency", 0)
        age     = f.get("age_months", 12)

        # weighted score → sigmoid
        score = (
            0.30 * min(subs / 100_000, 1.0) +
            0.20 * min(growth / 5_000, 1.0) +
            0.15 * min(eng * 20, 1.0) +
            0.15 * min(freq / 4, 1.0) +
            0.10 * consist +
            0.05 * (cb * 0.6 + 0.4) +
            0.05 * ((sent + 1) / 2)
        )
        prob = float(1 / (1 + math.exp(-10 * (score - 0.5))))

        # add some deterministic noise based on features so results vary
        noise = ((subs % 1000) / 1000 - 0.5) * 0.05
        prob  = float(np.clip(prob + noise, 0.02, 0.98))

        return {
            "will_reach_100k": prob >= 0.5,
            "probability":     round(prob, 4),
            "confidence":      self._confidence_label(prob),
            "estimated_months": self._estimate_months(f, prob),
            "risk_factors":    self._risk_factors(f),
            "growth_drivers":  self._growth_drivers(f),
        }

    @staticmethod
    def _confidence_label(p: float) -> str:
        if p >= 0.85: return "Very High"
        if p >= 0.70: return "High"
        if p >= 0.55: return "Moderate"
        if p >= 0.40: return "Low"
        return "Very Low"

    @staticmethod
    def _estimate_months(f: dict, prob: float) -> float | None:
        subs   = f.get("subscribers", 0)
        growth = f.get("subscriber_growth_rate", 100)
        if subs >= 100_000:
            return 0
        if growth <= 0 or prob < 0.3:
            return None
        remaining = 100_000 - subs
        months    = remaining / growth
        return round(min(months, 24), 1)

    @staticmethod
    def _risk_factors(f: dict) -> list[str]:
        risks = []
        if f.get("upload_frequency", 0) < 0.5:
            risks.append("Very infrequent uploads (< 2/month)")
        if f.get("engagement_rate", 0) < 0.01:
            risks.append("Low engagement rate")
        if f.get("upload_consistency", 0) < 0.4:
            risks.append("Inconsistent upload schedule")
        if f.get("days_since_last_upload", 0) > 60:
            risks.append("Channel appears inactive (60+ days)")
        if f.get("subscribers", 0) < 1000:
            risks.append("Very early stage channel")
        if f.get("comment_view_ratio", 0) < 0.001:
            risks.append("Community engagement lacking")
        return risks[:4]

    @staticmethod
    def _growth_drivers(f: dict) -> list[str]:
        drivers = []
        if f.get("upload_frequency", 0) >= 2:
            drivers.append("Strong upload cadence")
        if f.get("engagement_rate", 0) >= 0.04:
            drivers.append("High audience engagement")
        if f.get("clickbait_score", 0) >= 0.5:
            drivers.append("Compelling thumbnail/title strategy")
        if f.get("title_sentiment_score", 0) > 0.2:
            drivers.append("Positive, energetic content tone")
        if f.get("upload_consistency", 0) >= 0.7:
            drivers.append("Very consistent publishing schedule")
        if f.get("subscriber_growth_rate", 0) >= 2000:
            drivers.append("Accelerating subscriber momentum")
        return drivers[:4]
