# 🎯 CreatorIQ – YouTube Creator Success Predictor

A full-stack ML-powered application that predicts whether a YouTube channel will reach **100K subscribers within 6 months**, featuring engineered features, LightGBM classification, SHAP explanations, and a beautiful React dashboard.

---

## 🗂️ Project Structure

```
youtube-predictor/
├── backend/                    # Flask API + ML pipeline
│   ├── app.py                  # Main Flask application (all API routes)
│   ├── wsgi.py                 # Gunicorn entry point
│   ├── requirements.txt        # Python dependencies
│   ├── Dockerfile
│   ├── .env.example
│   ├── models/                 # Saved model artifacts (auto-generated)
│   │   ├── lgbm_model.pkl
│   │   ├── scaler.pkl
│   │   └── feature_names.json
│   ├── data/
│   │   └── dashboard_stats.json
│   └── services/
│       ├── youtube_service.py  # YouTube Data API v3 wrapper
│       ├── feature_engineering.py  # 30+ engineered features
│       ├── predictor.py        # LightGBM inference + heuristic fallback
│       ├── shap_service.py     # SHAP TreeExplainer wrapper
│       └── trainer.py          # Synthetic dataset generator + model trainer
│
├── frontend/                   # React application
│   ├── src/
│   │   ├── App.js              # Router + sidebar layout
│   │   ├── index.css           # Full design system (CSS variables)
│   │   ├── pages/
│   │   │   ├── Dashboard.js    # Analytics overview + model metrics
│   │   │   ├── Predictor.js    # Single-channel analysis + SHAP viz
│   │   │   ├── Explorer.js     # Search & batch predict channels
│   │   │   └── Insights.js     # Deep ML analytics & scatter plots
│   │   └── utils/
│   │       ├── api.js          # Axios API client
│   │       └── format.js       # Number/date formatters
│   ├── public/index.html
│   ├── package.json
│   ├── Dockerfile
│   └── nginx.conf
│
├── docker-compose.yml
├── start.sh                    # One-command Ubuntu launcher
└── .env.example
```

---

## ⚡ Quick Start (Ubuntu)

### Option 1 — One-Command Dev Mode (Recommended)

```bash
cd youtube-predictor
bash start.sh
```

This automatically:
- Creates a Python virtual environment
- Installs all Python & Node dependencies
- Trains the LightGBM model on synthetic data (~30 seconds)
- Starts Flask backend on **port 5000**
- Starts React frontend on **port 3000**
- Opens your browser to http://localhost:3000

**Stop:** Press `Ctrl+C`

---

### Option 2 — Docker (Production-Ready)

```bash
# Install Docker if needed
sudo apt install docker.io docker-compose -y
sudo systemctl start docker

cd youtube-predictor
bash start.sh docker
```

Opens at http://localhost:3000 · API at http://localhost:5000

---

### Option 3 — Manual Step-by-Step

```bash
# ── Backend ─────────────────────────────────────────────
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m textblob.download_corpora

# Copy and configure env
cp .env.example .env
# Optional: add your YOUTUBE_API_KEY to .env

# Train the model (generates lgbm_model.pkl)
python -m services.trainer

# Start Flask API
python app.py
# → runs on http://localhost:5000

# ── Frontend (new terminal) ──────────────────────────────
cd frontend
npm install --legacy-peer-deps
npm start
# → runs on http://localhost:3000
```

---

## 🔑 YouTube API Key (Optional)

The app works fully **without an API key** using demo/synthetic data.

To use real YouTube data:
1. Go to [Google Cloud Console](https://console.developers.google.com)
2. Create a project → Enable **YouTube Data API v3**
3. Create an API Key credential
4. Add to `.env`:
   ```
   YOUTUBE_API_KEY=AIzaSy...your_key_here
   ```

Free tier: **10,000 units/day** (each channel lookup ≈ 3–5 units)

---

## 🧠 ML Pipeline

### Features Engineered (30+)

| Category | Features |
|---|---|
| **Size & Growth** | subscribers, total_views, video_count, age_months, views_per_subscriber, upload_frequency, subscriber_growth_rate |
| **Engagement** | engagement_rate, like_view_ratio, comment_view_ratio, avg_likes/comments per video, engagement_consistency |
| **Content Quality** | clickbait_score, max_clickbait_score, title_sentiment (TextBlob), title_subjectivity, power_word_ratio |
| **Upload Pattern** | upload_consistency, days_since_last_upload, upload_streak |
| **Metadata** | description_length, keyword_count, has_links, has_social_links |

### Model

- **Algorithm:** LightGBM Classifier (gradient boosting)
- **Fallback:** XGBoost-compatible heuristic scorer (works without training)
- **Training Data:** 10,000 synthetic channels (balanced classes)
- **Typical Metrics:** Accuracy ~84%, AUC-ROC ~0.89, F1 ~0.82
- **Explainability:** SHAP TreeExplainer with per-feature contribution bars

### Re-train the Model

```bash
# Via API
curl -X POST http://localhost:5000/api/train

# Or directly
cd backend && python -m services.trainer
```

---

## 📡 API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check + model status |
| POST | `/api/analyze-channel` | Full analysis: features + prediction + SHAP |
| GET | `/api/search-channels?q=<query>` | Search YouTube channels |
| POST | `/api/batch-predict` | Predict for list of channel IDs (max 20) |
| GET | `/api/dashboard-stats` | Aggregated dashboard stats |
| POST | `/api/train` | Trigger model training |

### Example: Analyze a Channel

```bash
curl -X POST http://localhost:5000/api/analyze-channel \
  -H "Content-Type: application/json" \
  -d '{"channel_id": "UCxxxxxx"}'
```

Response:
```json
{
  "channel": { "title": "...", "subscribers": 45000, ... },
  "features": { "upload_frequency": 3.2, "engagement_rate": 0.056, ... },
  "prediction": {
    "will_reach_100k": true,
    "probability": 0.847,
    "confidence": "High",
    "estimated_months": 4.2,
    "risk_factors": [],
    "growth_drivers": ["Strong upload cadence", "High audience engagement"]
  },
  "shap": {
    "base_value": -0.12,
    "shap_values": [
      { "feature": "upload_frequency", "label": "Upload Frequency", "value": 3.2, "shap": 0.143 },
      ...
    ]
  }
}
```

---

## 🎨 Frontend Pages

| Page | Description |
|---|---|
| **Dashboard** | Model metrics, feature importance bar chart, category radar, monthly predictions vs actual, top channels table |
| **Predictor** | Channel ID input, gauge meter, radar chart, SHAP waterfall bars, risk/driver cards, recent videos grid |
| **Explorer** | Channel search with real/demo results, per-card prediction scores, batch predict all button |
| **Insights** | Engagement vs frequency scatter plot, category success matrix, SHAP importance ranking, upload frequency vs success |

---

## 🐛 Troubleshooting

**Port already in use:**
```bash
bash start.sh stop   # kills existing processes
bash start.sh        # restart
```

**LightGBM install fails:**
```bash
sudo apt install libgomp1 -y
pip install lightgbm
```

**Node version issues:**
```bash
# Install nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc
nvm install 20 && nvm use 20
```

**CORS errors in browser:**
Make sure React is on port 3000 and Flask on 5000. The Flask app allows both by default.

---

## 🚀 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Recharts, Framer Motion, Lucide Icons |
| Backend | Flask 3, Flask-CORS |
| ML | LightGBM, XGBoost, Scikit-learn, SHAP |
| Feature Eng. | Pandas, NumPy, TextBlob |
| YouTube Data | Google APIs Python Client |
| DevOps | Docker, docker-compose, Nginx |

---

## 📄 License

MIT — free to use, modify, and distribute.
