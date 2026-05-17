import React, { useState } from 'react';
import { searchChannels } from '../utils/api';
import { fmt, probColor, catColor } from '../utils/format';
import { Search, Loader, TrendingUp, Users, Play } from 'lucide-react';
import toast from 'react-hot-toast';
import { analyzeChannel } from '../utils/api';

const CATEGORIES = ['', 'Tech', 'Gaming', 'Education', 'Entertainment', 'Music', 'Sports', 'Lifestyle'];

function ChannelCard({ ch, onAnalyze, prediction, analyzing }) {
  const prob = prediction?.probability;

  return (
    <div className="ch-card card">
      <div className="ch-card-top">
        <img
          src={ch.thumbnail || `https://picsum.photos/seed/${ch.channel_id}/60/60`}
          alt={ch.title}
          className="ch-thumb"
        />
        <div className="ch-card-info">
          <div className="ch-card-title">{ch.title}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
            <span className="badge badge-blue" style={{ fontSize: 10 }}>{fmt.num(ch.subscribers)}</span>
            {ch.category && (
              <span className="badge" style={{
                background: catColor(ch.category) + '20', color: catColor(ch.category), fontSize: 10
              }}>{ch.category}</span>
            )}
          </div>
        </div>
      </div>

      <div className="ch-card-stats">
        <div className="ch-stat">
          <Play size={12} /> <span>{fmt.num(ch.video_count)} videos</span>
        </div>
        <div className="ch-stat">
          <Users size={12} /> <span>{fmt.months(ch.age_months)}</span>
        </div>
        <div className="ch-stat">
          <TrendingUp size={12} /> <span>{fmt.num(ch.total_views)} views</span>
        </div>
      </div>

      {prob != null ? (
        <div className="ch-prediction">
          <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--text3)' }}>Reach 100K?</span>
            <span className="mono" style={{ fontSize: 14, color: probColor(prob), fontWeight: 700 }}>
              {fmt.pct(prob)}
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{
              width: fmt.pct(prob),
              background: probColor(prob),
              boxShadow: `0 0 8px ${probColor(prob)}`
            }} />
          </div>
          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>
            {prediction.will_reach_100k ? '🚀 Predicted to reach 100K' : '⚠ Unlikely to reach 100K'}
          </div>
        </div>
      ) : (
        <button
          className="btn btn-secondary"
          style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
          onClick={() => onAnalyze(ch.channel_id)}
          disabled={analyzing === ch.channel_id}
        >
          {analyzing === ch.channel_id
            ? <><div className="spinner" style={{ width: 14, height: 14 }} /> Predicting…</>
            : 'Predict Growth'}
        </button>
      )}
    </div>
  );
}

export default function Explorer() {
  const [query, setQuery]       = useState('');
  const [category, setCategory] = useState('');
  const [channels, setChannels] = useState([]);
  const [loading, setLoading]   = useState(false);
  const [analyzing, setAnalyzing] = useState(null);
  const [predictions, setPredictions] = useState({});

  const handleSearch = () => {
    if (!query && !category) { toast.error('Enter a search query or pick a category'); return; }
    setLoading(true);
    setChannels([]);
    setPredictions({});
    searchChannels(query, category, 12)
      .then(r => setChannels(r.data.channels || []))
      .catch(() => toast.error('Search failed'))
      .finally(() => setLoading(false));
  };

  const handleAnalyze = (channelId) => {
    setAnalyzing(channelId);
    analyzeChannel(channelId)
      .then(r => {
        setPredictions(p => ({ ...p, [channelId]: r.data.prediction }));
        toast.success('Prediction ready!');
      })
      .catch(() => toast.error('Prediction failed'))
      .finally(() => setAnalyzing(null));
  };

  const handleAnalyzeAll = () => {
    const unanalyzed = channels.filter(c => !predictions[c.channel_id]);
    if (!unanalyzed.length) { toast('All channels already analyzed'); return; }
    toast.loading(`Analyzing ${unanalyzed.length} channels…`, { id: 'batch' });
    let done = 0;
    unanalyzed.forEach(ch => {
      analyzeChannel(ch.channel_id)
        .then(r => {
          setPredictions(p => ({ ...p, [ch.channel_id]: r.data.prediction }));
          done++;
          if (done === unanalyzed.length) toast.success('All channels analyzed!', { id: 'batch' });
        })
        .catch(() => { done++; });
    });
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Channel <span className="grd-text-cool">Explorer</span></h1>
          <p style={{ color: 'var(--text3)', marginTop: 4 }}>
            Search YouTube channels and run batch growth predictions
          </p>
        </div>
        {channels.length > 0 && (
          <button className="btn btn-primary" onClick={handleAnalyzeAll}>
            <TrendingUp size={16} /> Predict All
          </button>
        )}
      </div>

      {/* search controls */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="explorer-controls">
          <input
            className="input"
            style={{ flex: 1 }}
            placeholder="Search channels (e.g. python tutorial, minecraft, cooking)…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
          />
          <select
            className="input"
            style={{ width: 180 }}
            value={category}
            onChange={e => setCategory(e.target.value)}
          >
            {CATEGORIES.map(c => <option key={c} value={c}>{c || 'All Categories'}</option>)}
          </select>
          <button className="btn btn-primary" onClick={handleSearch} disabled={loading}>
            {loading ? <Loader size={16} className="spin-icon" /> : <Search size={16} />}
            Search
          </button>
        </div>
      </div>

      {/* results */}
      {loading ? (
        <div className="loading-state">
          <div className="spinner" style={{ width: 36, height: 36, borderWidth: 3 }} />
          <p style={{ color: 'var(--text3)', marginTop: 16 }}>Searching channels…</p>
        </div>
      ) : channels.length > 0 ? (
        <>
          <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 16 }}>
            Found <strong style={{ color: 'var(--text)' }}>{channels.length}</strong> channels
            {Object.keys(predictions).length > 0 && (
              <> · <strong style={{ color: 'var(--green)' }}>{Object.keys(predictions).length}</strong> analyzed</>
            )}
          </div>
          <div className="channels-grid">
            {channels.map(ch => (
              <ChannelCard
                key={ch.channel_id}
                ch={ch}
                onAnalyze={handleAnalyze}
                prediction={predictions[ch.channel_id]}
                analyzing={analyzing}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="empty-state">
          <div style={{ fontSize: 64, marginBottom: 16 }}>🔍</div>
          <h3>Search for YouTube channels</h3>
          <p style={{ color: 'var(--text3)', marginTop: 8 }}>
            Enter keywords above to find channels and predict their growth potential
          </p>
          <div style={{ marginTop: 24, display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {['python tutorial', 'minecraft gaming', 'cooking recipes', 'guitar lessons', 'fitness workout'].map(q => (
              <button key={q} className="btn btn-ghost" style={{ fontSize: 13 }}
                onClick={() => { setQuery(q); setTimeout(handleSearch, 0); }}>
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      <style>{`
        .page { padding: 32px; max-width: 1300px; }
        .page-header {
          display: flex; align-items: flex-start;
          justify-content: space-between;
          margin-bottom: 24px; flex-wrap: wrap; gap: 16px;
        }
        .page-header h1 { font-size: clamp(24px, 3vw, 36px); }
        .explorer-controls {
          display: flex; gap: 12px; flex-wrap: wrap; align-items: center;
        }
        .explorer-controls .input { flex: 1; min-width: 200px; }
        .channels-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 16px;
        }
        .ch-card { padding: 18px; transition: all 0.2s; }
        .ch-card:hover { border-color: var(--border2); transform: translateY(-2px); }
        .ch-card-top { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 12px; }
        .ch-thumb {
          width: 52px; height: 52px;
          border-radius: 50%;
          object-fit: cover;
          flex-shrink: 0;
          border: 2px solid var(--border);
        }
        .ch-card-title {
          font-weight: 600;
          font-size: 14px;
          line-height: 1.3;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .ch-card-stats {
          display: flex; flex-wrap: wrap; gap: 10px;
          margin-bottom: 12px;
          padding-bottom: 12px;
          border-bottom: 1px solid var(--border);
        }
        .ch-stat {
          display: flex; align-items: center; gap: 4px;
          font-size: 12px; color: var(--text3);
        }
        .ch-prediction { margin-top: 8px; }
        .loading-state {
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          min-height: 300px;
        }
        .empty-state {
          text-align: center;
          padding: 64px 20px;
          max-width: 500px;
          margin: 0 auto;
        }
        .spin-icon { animation: spin-slow 1s linear infinite; }
        @media (max-width: 768px) {
          .page { padding: 20px; }
          .explorer-controls { flex-direction: column; }
          .explorer-controls select { width: 100% !important; }
        }
      `}</style>
    </div>
  );
}
