# This directory stores trained model artifacts:
#   lgbm_model.pkl     – trained LightGBM classifier
#   scaler.pkl         – StandardScaler fitted on training data
#   feature_names.json – ordered list of feature column names
#
# Run training via:
#   POST http://localhost:5000/api/train
# or directly:
#   cd backend && python -m services.trainer
