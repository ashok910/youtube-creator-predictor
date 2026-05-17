import axios from 'axios';

const BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const api = axios.create({ baseURL: BASE, timeout: 30000 });

export const analyzeChannel   = (channel_id) => api.post('/api/analyze-channel', { channel_id });
export const searchChannels   = (q, category, max = 12) => api.get('/api/search-channels', { params: { q, category, max } });
export const batchPredict     = (channel_ids) => api.post('/api/batch-predict', { channel_ids });
export const getDashboardStats = () => api.get('/api/dashboard-stats');
export const trainModel       = () => api.post('/api/train');
export const healthCheck      = () => api.get('/api/health');

export default api;
