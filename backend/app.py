import os
import json
import joblib
import numpy as np
import pandas as pd
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
import traceback

load_dotenv()

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000", "http://127.0.0.1:3000"])

# ── lazy-load heavy modules ──────────────────────────────────────────────────
_model = None
_scaler = None
_feature_names = None

def get_model():
    global _model, _scaler, _feature_names
    if _model is None:
        model_path = os.path.join(os.path.dirname(__file__), "models", "lgbm_model.pkl")
        scaler_path = os.path.join(os.path.dirname(__file__), "models", "scaler.pkl")
        meta_path   = os.path.join(os.path.dirname(__file__), "models", "feature_names.json")
        if os.path.exists(model_path):
            _model        = joblib.load(model_path)
            _scaler       = joblib.load(scaler_path)
            with open(meta_path) as f:
                _feature_names = json.load(f)
    return _model, _scaler, _feature_names


# ── helpers ──────────────────────────────────────────────────────────────────
from services.youtube_service import YouTubeService
from services.feature_engineering import FeatureEngineer
from services.predictor import ChannelPredictor
from services.shap_service import SHAPExplainer

yt_service   = YouTubeService(api_key=os.getenv("YOUTUBE_API_KEY", ""))
feat_eng     = FeatureEngineer()
predictor    = ChannelPredictor()
shap_explainer = SHAPExplainer()


# ── routes ───────────────────────────────────────────────────────────────────
@app.route("/api/health", methods=["GET"])
def health():
    model, _, _ = get_model()
    return jsonify({
        "status": "ok",
        "model_loaded": model is not None,
        "api_key_set":  bool(os.getenv("YOUTUBE_API_KEY"))
    })


@app.route("/api/analyze-channel", methods=["POST"])
def analyze_channel():
    """Analyze a single YouTube channel and return prediction + SHAP."""
    try:
        body       = request.get_json(force=True)
        channel_id = body.get("channel_id", "").strip()
        if not channel_id:
            return jsonify({"error": "channel_id is required"}), 400

        # 1. fetch metadata
        channel_data = yt_service.get_channel_data(channel_id)
        if "error" in channel_data:
            return jsonify(channel_data), 404

        # 2. feature engineering
        features = feat_eng.engineer(channel_data)

        # 3. predict
        result = predictor.predict(features)

        # 4. SHAP explanation
        shap_vals = shap_explainer.explain(features)

        return jsonify({
            "channel":    channel_data,
            "features":   features,
            "prediction": result,
            "shap":       shap_vals
        })
    except Exception:
        return jsonify({"error": traceback.format_exc()}), 500


@app.route("/api/search-channels", methods=["GET"])
def search_channels():
    """Search YouTube channels by query."""
    try:
        query    = request.args.get("q", "")
        category = request.args.get("category", "")
        max_res  = int(request.args.get("max", 12))
        if not query and not category:
            return jsonify({"error": "query parameter q is required"}), 400
        channels = yt_service.search_channels(query or category, max_results=max_res)
        return jsonify({"channels": channels})
    except Exception:
        return jsonify({"error": traceback.format_exc()}), 500


@app.route("/api/batch-predict", methods=["POST"])
def batch_predict():
    """Predict for a list of channel IDs."""
    try:
        body        = request.get_json(force=True)
        channel_ids = body.get("channel_ids", [])[:20]  # cap at 20
        results     = []
        for cid in channel_ids:
            try:
                cdata = yt_service.get_channel_data(cid)
                if "error" in cdata:
                    results.append({"channel_id": cid, "error": cdata["error"]})
                    continue
                feats  = feat_eng.engineer(cdata)
                pred   = predictor.predict(feats)
                results.append({
                    "channel_id":   cid,
                    "title":        cdata.get("title"),
                    "thumbnail":    cdata.get("thumbnail"),
                    "subscribers":  cdata.get("subscribers"),
                    "prediction":   pred
                })
            except Exception as e:
                results.append({"channel_id": cid, "error": str(e)})
        return jsonify({"results": results})
    except Exception:
        return jsonify({"error": traceback.format_exc()}), 500


@app.route("/api/dashboard-stats", methods=["GET"])
def dashboard_stats():
    """Return aggregated stats from training data for the dashboard."""
    try:
        stats_path = os.path.join(os.path.dirname(__file__), "data", "dashboard_stats.json")
        if os.path.exists(stats_path):
            with open(stats_path) as f:
                return jsonify(json.load(f))
        # return demo stats when no training data exists yet
        return jsonify(_demo_stats())
    except Exception:
        return jsonify({"error": traceback.format_exc()}), 500


@app.route("/api/train", methods=["POST"])
def train_model():
    """Trigger model training on cached data."""
    try:
        from services.trainer import ModelTrainer
        trainer = ModelTrainer()
        metrics = trainer.train()
        return jsonify({"status": "trained", "metrics": metrics})
    except Exception:
        return jsonify({"error": traceback.format_exc()}), 500


# ── demo stats (no API key required) ─────────────────────────────────────────
def _demo_stats():
    return {
        "total_channels": 12847,
        "success_rate": 0.23,
        "avg_time_to_100k": 14.3,
        "categories": [
            {"name": "Gaming",       "count": 2841, "success_rate": 0.31},
            {"name": "Education",    "count": 1923, "success_rate": 0.28},
            {"name": "Entertainment","count": 2156, "success_rate": 0.19},
            {"name": "Tech",         "count": 1654, "success_rate": 0.35},
            {"name": "Music",        "count": 1432, "success_rate": 0.22},
            {"name": "Sports",       "count": 987,  "success_rate": 0.17},
            {"name": "Lifestyle",    "count": 1854, "success_rate": 0.15}
        ],
        "feature_importance": [
            {"feature": "upload_frequency",       "importance": 0.187},
            {"feature": "avg_views_per_video",    "importance": 0.162},
            {"feature": "subscriber_growth_rate", "importance": 0.143},
            {"feature": "engagement_rate",        "importance": 0.128},
            {"feature": "title_sentiment_score",  "importance": 0.098},
            {"feature": "comment_view_ratio",     "importance": 0.087},
            {"feature": "clickbait_score",        "importance": 0.076},
            {"feature": "channel_age_months",     "importance": 0.065},
            {"feature": "description_length",     "importance": 0.054}
        ],
        "monthly_predictions": [
            {"month": "Jan", "predicted": 234, "actual": 198},
            {"month": "Feb", "predicted": 287, "actual": 312},
            {"month": "Mar", "predicted": 341, "actual": 329},
            {"month": "Apr", "predicted": 398, "actual": 421},
            {"month": "May", "predicted": 445, "actual": 438},
            {"month": "Jun", "predicted": 512, "actual": 487},
            {"month": "Jul", "predicted": 578, "actual": 601},
            {"month": "Aug", "predicted": 634, "actual": 618},
            {"month": "Sep", "predicted": 689, "actual": 712},
            {"month": "Oct", "predicted": 743, "actual": 756},
            {"month": "Nov", "predicted": 801, "actual": 789},
            {"month": "Dec", "predicted": 867, "actual": 843}
        ],
        "model_metrics": {
            "accuracy":   0.847,
            "precision":  0.812,
            "recall":     0.834,
            "f1":         0.823,
            "auc_roc":    0.891
        },
        "top_channels": [
            {"title": "TechInsights Pro",   "subscribers": 89400,  "probability": 0.94, "category": "Tech"},
            {"title": "GameVault",          "subscribers": 67200,  "probability": 0.89, "category": "Gaming"},
            {"title": "EduSpark",           "subscribers": 54100,  "probability": 0.86, "category": "Education"},
            {"title": "LifeHack Central",   "subscribers": 43800,  "probability": 0.81, "category": "Lifestyle"},
            {"title": "ScienceDaily YT",    "subscribers": 38600,  "probability": 0.78, "category": "Education"}
        ]
    }


if __name__ == "__main__":
    app.run(debug=True, port=5000)
