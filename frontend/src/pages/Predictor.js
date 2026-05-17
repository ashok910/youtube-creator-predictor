import React, { useState } from 'react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Cell
} from 'recharts';
import { analyzeChannel } from '../utils/api';
import { fmt, probColor } from '../utils/format';
import { Zap, AlertTriangle, TrendingUp, Info, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';

const SAMPLE_IDS = [
  { label: 'Demo Tech Channel',  id: 'UCnUYZLuoy1rq1aVMwx4aTzw' },
  { label: 'Demo Gaming Channel', id: 'UCam8T03EOFBsNdR2thrIrDQ' },
  { label: 'Demo Edu Channel',   id: 'UC295-Dw4tztjbBsuzuPHVUg' },
  { label: 'Random Demo ID',     id: 'demo_channel_xyz_001' },
];

function GaugeMeter({ value }) {
  const pct    = Math.round(value * 100);
  const angle  = -135 + (value * 270);
  const color  = probColor(value);

  return (
    <div className="gauge-wrap">
      <svg viewBox="0 0 200 130" width="200" height="130">
        {/* track */}
        <path d="M 25 105 A 75 75 0 1 1 175 105" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" strokeLinecap="round" />
        {/* fill – gradient stops approximate arc */}
        <path d="M 25 105 A 75 75 0 1 1 175 105" fill="none"
          stroke={color} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${value * 236} 236`}
          style={{ filter: `drop-shadow(0 0 8px ${color})` }}
        />
        {/* needle */}
        <g transform={`rotate(${angle}, 100, 100)`}>
          <line x1="100" y1="100" x2="100" y2="38" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <circle cx="100" cy="100" r="6" fill={color} />
        </g>
        {/* center text */}
        <text x="100" y="90"  textAnchor="middle" fill="white"       fontSize="28" fontWeight="700" fontFamily="Space Mono">{pct}%</text>
        <text x="100" y="108" textAnchor="middle" fill="var(--text3)" fontSize="11" fontFamily="DM Sans">probability</text>
      </svg>
    </div>
  );
}

function ShapBar({ item }) {
  const isPositive = item.shap >= 0;
  const abs = Math.abs(item.shap);
  const max = 0.2;
  const pct = Math.min((abs / max) * 100, 100);

  return (
    <div className="shap-row">
      <div className="shap-label">{item.label}</div>
      <div className="shap-bar-track">
        <div
          className="shap-bar-fill"
          style={{
            width: pct + '%',
            background: isPositive ? 'var(--green)' : 'var(--accent)',
            marginLeft: isPositive ? '50%' : `calc(50% - ${pct/2}%)`,
          }}
        />
        <div className="shap-center-line" />
      </div>
      <div className="shap-val mono" style={{ color: isPositive ? 'var(--green)' : 'var(--accent)' }}>
        {isPositive ? '+' : ''}{item.shap.toFixed(3)}
      </div>
    </div>
  );
}

export default function Predictor() {
  const [channelId, setChannelId] = useState('');
  const [result, setResult]       = useState(null);
  const [loading, setLoading]     = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  const handleAnalyze = (id) => {
    const cid = (id || channelId).trim();
    if (!cid) { toast.error('Enter a channel ID'); return; }
    setLoading(true);
    setResult(null);
    analyzeChannel(cid)
      .then(r => {
        setResult(r.data);
        toast.success('Analysis complete!');
      })
      .catch(e => {
        const msg = e.response?.data?.error || e.message;
        toast.error('Analysis failed: ' + msg.slice(0, 80));
      })
      .finally(() => setLoading(false));
  };

  const ch   = result?.channel;
  const pred = result?.prediction;
  const feat = result?.features;
  const shap = result?.shap?.shap_values || [];

  const radarData = feat ? [
    { subject: 'Upload Freq',  value: Math.min(feat.upload_frequency / 8 * 100, 100) },
    { subject: 'Engagement',   value: Math.min(feat.engagement_rate / 0.1 * 100, 100) },
    { subject: 'Consistency',  value: (feat.upload_consistency || 0) * 100 },
    { subject: 'Clickbait',    value: (feat.clickbait_score || 0) * 100 },
    { subject: 'Sentiment',    value: ((feat.title_sentiment_score || 0) + 1) * 50 },
    { subject: 'Growth Rate',  value: Math.min((feat.subscriber_growth_rate || 0) / 5000 * 100, 100) },
  ] : [];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Channel <span className="grd-text-fire">Predictor</span></h1>
          <p style={{ color: 'var(--text3)', marginTop: 4 }}>
            Enter a YouTube Channel ID to predict if it will reach 100K subscribers in 6 months
          </p>
        </div>
      </div>

      {/* search box */}
      <div className="search-section card">
        <div className="search-row">
          <input
            className="input"
            placeholder="Channel ID (e.g. UCxxxxxx) or any string for demo mode"
            value={channelId}
            onChange={e => setChannelId(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAnalyze()}
          />
          <button className="btn btn-primary" onClick={() => handleAnalyze()} disabled={loading} style={{ whiteSpace: 'nowrap' }}>
            {loading
              ? <><div className="spinner" style={{ width: 16, height: 16 }} /> Analyzing…</>
              : <><Zap size={16} /> Analyze</>}
          </button>
        </div>

        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 8 }}>Try sample channels:</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {SAMPLE_IDS.map(s => (
              <button key={s.id} className="btn btn-ghost"
                style={{ fontSize: 12, padding: '6px 12px' }}
                onClick={() => { setChannelId(s.id); handleAnalyze(s.id); }}>
                {s.label} <ChevronRight size={12} />
              </button>
            ))}
          </div>
        </div>

        <div className="info-box">
          <Info size={14} />
          <span>No YouTube API key? No problem — demo mode generates realistic synthetic channel data automatically.</span>
        </div>
      </div>

      {/* result panel */}
      {result && (
        <div className="result-panel">
          {/* channel header */}
          <div className="channel-hero card">
            <img src={ch?.thumbnail || `https://picsum.photos/seed/${ch?.channel_id}/80/80`}
              alt={ch?.title} className="ch-avatar" />
            <div className="ch-info">
              <h2>{ch?.title}</h2>
              <div className="ch-meta">
                <span className="badge badge-blue">{fmt.num(ch?.subscribers)} subs</span>
                <span className="badge badge-purple">{fmt.num(ch?.video_count)} videos</span>
                <span className="badge badge-yellow">{fmt.months(ch?.age_months)} old</span>
                {ch?.country && <span className="badge" style={{ background: 'var(--bg3)', color: 'var(--text3)' }}>🌍 {ch.country}</span>}
              </div>
              <p style={{ fontSize: 13, color: 'var(--text3)', marginTop: 8, maxWidth: 500, lineClamp: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {ch?.description || 'No description available.'}
              </p>
            </div>

            {/* verdict */}
            <div className={`verdict ${pred?.will_reach_100k ? 'yes' : 'no'}`}>
              <div className="verdict-icon">{pred?.will_reach_100k ? '🚀' : '⚠️'}</div>
              <div className="verdict-title">
                {pred?.will_reach_100k ? 'Will Reach 100K' : 'Unlikely to Reach 100K'}
              </div>
              <div className="verdict-conf">{pred?.confidence} Confidence</div>
            </div>
          </div>

          {/* tabs */}
          <div className="tab-list" style={{ marginBottom: 20 }}>
            {['overview', 'features', 'shap', 'videos'].map(t => (
              <button key={t} className={`tab ${activeTab === t ? 'active' : ''}`}
                onClick={() => setActiveTab(t)}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>

          {/* tab: overview */}
          {activeTab === 'overview' && (
            <div className="tab-content">
              <div className="overview-grid">
                {/* gauge */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <h3 style={{ marginBottom: 4, fontSize: 15 }}>Success Probability</h3>
                  <GaugeMeter value={pred?.probability || 0} />
                  {pred?.estimated_months != null && pred?.estimated_months > 0 && (
                    <div style={{ textAlign: 'center', marginTop: 8 }}>
                      <div className="mono" style={{ fontSize: 20, color: 'var(--green)' }}>
                        ~{pred.estimated_months}mo
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text3)' }}>estimated to 100K</div>
                    </div>
                  )}
                </div>

                {/* radar */}
                <div className="card">
                  <h3 style={{ marginBottom: 16, fontSize: 15 }}>Channel Radar</h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="rgba(255,255,255,0.08)" />
                      <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--text2)', fontSize: 11 }} />
                      <Radar dataKey="value" stroke={pred?.will_reach_100k ? 'var(--green)' : 'var(--accent)'}
                        fill={pred?.will_reach_100k ? 'var(--green)' : 'var(--accent)'} fillOpacity={0.2} strokeWidth={2} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>

                {/* risk + drivers */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="card">
                    <h3 style={{ fontSize: 14, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <AlertTriangle size={16} style={{ color: 'var(--yellow)' }} /> Risk Factors
                    </h3>
                    {(pred?.risk_factors || []).length === 0
                      ? <p style={{ fontSize: 13, color: 'var(--green)' }}>✓ No major risk factors detected</p>
                      : (pred?.risk_factors || []).map((r, i) => (
                        <div key={i} className="risk-item">⚠ {r}</div>
                      ))}
                  </div>
                  <div className="card">
                    <h3 style={{ fontSize: 14, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <TrendingUp size={16} style={{ color: 'var(--green)' }} /> Growth Drivers
                    </h3>
                    {(pred?.growth_drivers || []).length === 0
                      ? <p style={{ fontSize: 13, color: 'var(--text3)' }}>No strong growth drivers detected</p>
                      : (pred?.growth_drivers || []).map((d, i) => (
                        <div key={i} className="driver-item">✓ {d}</div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* tab: features */}
          {activeTab === 'features' && feat && (
            <div className="tab-content">
              <div className="features-grid">
                {Object.entries(feat).map(([k, v]) => (
                  <div key={k} className="feat-card">
                    <div className="feat-key mono">{k.replace(/_/g, ' ')}</div>
                    <div className="feat-val mono">{typeof v === 'number' ? (v > 1000 ? fmt.num(v) : v.toFixed(3)) : String(v)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* tab: shap */}
          {activeTab === 'shap' && (
            <div className="tab-content">
              <div className="card">
                <h3 style={{ marginBottom: 8, fontSize: 15 }}>SHAP Feature Contributions</h3>
                <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 20 }}>
                  Green bars push toward 100K prediction, red bars push against it. Longer = stronger influence.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {shap.map((item, i) => <ShapBar key={i} item={item} />)}
                </div>
              </div>
            </div>
          )}

          {/* tab: videos */}
          {activeTab === 'videos' && (
            <div className="tab-content">
              <div className="videos-grid">
                {(ch?.recent_videos || []).map((v, i) => (
                  <div key={i} className="video-card card">
                    <div className="video-thumb" style={{
                      background: `hsl(${i * 37}, 40%, 15%)`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 28, borderRadius: 8, marginBottom: 10, height: 80
                    }}>▶</div>
                    <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.3, marginBottom: 8, color: 'var(--text)' }}>
                      {v.title}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <span className="badge badge-blue">{fmt.num(v.views)} views</span>
                      <span className="badge badge-green">{fmt.num(v.likes)} likes</span>
                      <span className="badge badge-yellow">{fmt.num(v.comments)} cmts</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <style>{`
        .page { padding: 32px; max-width: 1200px; }
        .page-header { margin-bottom: 24px; }
        .page-header h1 { font-size: clamp(24px, 3vw, 36px); }
        .search-section { margin-bottom: 24px; }
        .search-row { display: flex; gap: 12px; }
        .info-box {
          display: flex; align-items: center; gap: 8px;
          padding: 10px 14px;
          background: rgba(56,189,248,0.08);
          border: 1px solid rgba(56,189,248,0.2);
          border-radius: var(--radius);
          font-size: 12px; color: var(--blue);
          margin-top: 16px;
        }
        .result-panel {}
        .channel-hero {
          display: flex; align-items: flex-start; gap: 20px;
          margin-bottom: 20px; flex-wrap: wrap;
        }
        .ch-avatar {
          width: 80px; height: 80px;
          border-radius: 50%;
          object-fit: cover;
          border: 2px solid var(--border2);
          flex-shrink: 0;
        }
        .ch-info { flex: 1; min-width: 200px; }
        .ch-info h2 { font-size: 22px; margin-bottom: 8px; }
        .ch-meta { display: flex; flex-wrap: wrap; gap: 6px; }
        .verdict {
          padding: 16px 20px;
          border-radius: var(--radius);
          text-align: center;
          min-width: 160px;
          flex-shrink: 0;
        }
        .verdict.yes { background: rgba(34,211,160,0.1); border: 1px solid rgba(34,211,160,0.3); }
        .verdict.no  { background: rgba(255,61,110,0.1); border: 1px solid rgba(255,61,110,0.3); }
        .verdict-icon { font-size: 32px; margin-bottom: 8px; }
        .verdict-title { font-family: var(--font-display); font-weight: 700; font-size: 14px; }
        .verdict-conf { font-size: 12px; color: var(--text3); margin-top: 4px; }
        .overview-grid {
          display: grid;
          grid-template-columns: 220px 1fr 1fr;
          gap: 16px;
        }
        .risk-item {
          font-size: 13px; color: var(--yellow);
          padding: 6px 0; border-bottom: 1px solid var(--border);
        }
        .risk-item:last-child { border-bottom: none; }
        .driver-item {
          font-size: 13px; color: var(--green);
          padding: 6px 0; border-bottom: 1px solid var(--border);
        }
        .driver-item:last-child { border-bottom: none; }
        .gauge-wrap { margin: 8px 0; }
        .shap-row {
          display: grid;
          grid-template-columns: 200px 1fr 70px;
          align-items: center;
          gap: 12px;
          padding: 8px 0;
          border-bottom: 1px solid var(--border);
        }
        .shap-row:last-child { border-bottom: none; }
        .shap-label { font-size: 12px; color: var(--text2); }
        .shap-bar-track {
          height: 10px; background: var(--bg3);
          border-radius: 5px; position: relative;
          overflow: hidden;
        }
        .shap-bar-fill {
          position: absolute; top: 0; height: 100%;
          border-radius: 5px;
          transition: width 0.8s cubic-bezier(0.34,1.56,0.64,1);
        }
        .shap-center-line {
          position: absolute;
          top: 0; bottom: 0; left: 50%;
          width: 1px; background: rgba(255,255,255,0.2);
        }
        .shap-val { font-size: 11px; text-align: right; }
        .features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
          gap: 10px;
        }
        .feat-card {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          padding: 12px;
        }
        .feat-key { font-size: 10px; color: var(--text3); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; }
        .feat-val { font-size: 16px; color: var(--text); }
        .tab-content { animation: fadeIn 0.2s ease; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .videos-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 12px;
        }
        .video-card { padding: 16px; }
        @media (max-width: 900px) {
          .page { padding: 20px; }
          .overview-grid { grid-template-columns: 1fr; }
          .search-row { flex-direction: column; }
          .shap-row { grid-template-columns: 120px 1fr 60px; }
        }
      `}</style>
    </div>
  );
}
