import React, { useEffect, useState } from 'react';
import {
  AreaChart, Area, BarChart, Bar, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, ResponsiveContainer, XAxis, YAxis, CartesianGrid,
  Tooltip, Cell, PieChart, Pie, Legend
} from 'recharts';
import { getDashboardStats, trainModel } from '../utils/api';
import { fmt, catColor } from '../utils/format';
import { TrendingUp, Users, Target, Award, RefreshCw, Cpu } from 'lucide-react';
import toast from 'react-hot-toast';

const StatCard = ({ icon: Icon, label, value, sub, color, glow }) => (
  <div className="stat-card" style={{ '--glow': glow }}>
    <div className="stat-icon" style={{ background: color + '22', color }}>
      <Icon size={20} />
    </div>
    <div className="stat-body">
      <div className="stat-value mono">{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  </div>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border2)',
      borderRadius: 8, padding: '10px 14px', fontSize: 13
    }}>
      <div style={{ color: 'var(--text3)', marginBottom: 4, fontFamily: 'var(--font-mono)', fontSize: 11 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color }}>
          {p.name}: <strong>{p.value}</strong>
        </div>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const [stats, setStats]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState(false);

  const loadStats = () => {
    setLoading(true);
    getDashboardStats()
      .then(r => setStats(r.data))
      .catch(() => toast.error('Failed to load dashboard stats'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadStats(); }, []);

  const handleTrain = () => {
    setTraining(true);
    toast.loading('Training model on synthetic dataset…', { id: 'train' });
    trainModel()
      .then(r => {
        toast.success(`Model trained! AUC: ${r.data.metrics?.auc_roc}`, { id: 'train' });
        loadStats();
      })
      .catch(() => toast.error('Training failed', { id: 'train' }))
      .finally(() => setTraining(false));
  };

  if (loading) return (
    <div className="page-loading">
      <div className="spinner" style={{ width: 40, height: 40, borderWidth: 3 }} />
      <p style={{ color: 'var(--text3)', marginTop: 16 }}>Loading dashboard…</p>
    </div>
  );

  const s = stats || {};
  const metrics = s.model_metrics || {};

  return (
    <div className="page">
      {/* header */}
      <div className="page-header">
        <div>
          <h1>Analytics <span className="grd-text-fire">Dashboard</span></h1>
          <p style={{ color: 'var(--text3)', marginTop: 4 }}>
            ML model performance & channel growth insights across {fmt.num(s.total_channels)} channels
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" onClick={loadStats} style={{ padding: '10px 14px' }}>
            <RefreshCw size={16} />
          </button>
          <button className="btn btn-primary" onClick={handleTrain} disabled={training}>
            {training ? <div className="spinner" style={{ width: 16, height: 16 }} /> : <Cpu size={16} />}
            {training ? 'Training…' : 'Train Model'}
          </button>
        </div>
      </div>

      {/* top stats */}
      <div className="stats-grid">
        <StatCard icon={Users}     label="Channels Analyzed" value={fmt.num(s.total_channels)}       color="var(--blue)"   glow="var(--glow-pur)" />
        <StatCard icon={TrendingUp} label="Success Rate"      value={fmt.pct(s.success_rate)}         color="var(--green)"  glow="var(--glow-grn)" sub="Reach 100K in 6mo" />
        <StatCard icon={Target}    label="Model Accuracy"    value={fmt.pct(metrics.accuracy)}        color="var(--accent)" glow="var(--glow-red)" />
        <StatCard icon={Award}     label="AUC-ROC Score"     value={fmt.dec(metrics.auc_roc, 3)}      color="var(--yellow)" glow="0 0 40px rgba(251,191,36,0.25)" />
      </div>

      {/* model metrics bar */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h3 style={{ fontSize: 16 }}>Model Performance Metrics</h3>
          <span className="badge badge-green">LightGBM</span>
        </div>
        <div className="metrics-bar-grid">
          {[
            { label: 'Accuracy',  val: metrics.accuracy,  color: 'var(--blue)' },
            { label: 'Precision', val: metrics.precision, color: 'var(--green)' },
            { label: 'Recall',    val: metrics.recall,    color: 'var(--yellow)' },
            { label: 'F1 Score',  val: metrics.f1,        color: 'var(--accent)' },
            { label: 'AUC-ROC',   val: metrics.auc_roc,   color: '#a78bfa' },
          ].map(m => (
            <div key={m.label} className="metric-bar-item">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 13, color: 'var(--text2)' }}>{m.label}</span>
                <span className="mono" style={{ fontSize: 13, color: m.color }}>{fmt.pct(m.val)}</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: fmt.pct(m.val), background: m.color }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* charts row 1 */}
      <div className="charts-row">
        {/* monthly predictions */}
        <div className="card chart-card">
          <h3 style={{ marginBottom: 20, fontSize: 16 }}>Monthly Predictions vs Actual</h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={s.monthly_predictions || []} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#ff3d6e" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ff3d6e" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#22d3a0" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22d3a0" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="month" tick={{ fill: 'var(--text3)', fontSize: 11, fontFamily: 'Space Mono' }} />
              <YAxis tick={{ fill: 'var(--text3)', fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="predicted" stroke="#ff3d6e" strokeWidth={2} fill="url(#gp)" name="Predicted" />
              <Area type="monotone" dataKey="actual"    stroke="#22d3a0" strokeWidth={2} fill="url(#ga)" name="Actual" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* category pie */}
        <div className="card chart-card-sm">
          <h3 style={{ marginBottom: 20, fontSize: 16 }}>Channel Categories</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={s.categories || []}
                dataKey="count"
                nameKey="name"
                cx="50%" cy="50%"
                innerRadius={55}
                outerRadius={90}
                paddingAngle={3}
              >
                {(s.categories || []).map((c, i) => (
                  <Cell key={i} fill={catColor(c.name)} />
                ))}
              </Pie>
              <Tooltip formatter={(v) => fmt.num(v)} contentStyle={{
                background: 'var(--bg2)', border: '1px solid var(--border2)',
                borderRadius: 8, fontSize: 13
              }} />
              <Legend
                iconType="circle"
                iconSize={8}
                formatter={(v) => <span style={{ color: 'var(--text2)', fontSize: 12 }}>{v}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* feature importance + category success */}
      <div className="charts-row">
        <div className="card chart-card">
          <h3 style={{ marginBottom: 20, fontSize: 16 }}>Top Feature Importances <span className="badge badge-purple" style={{ marginLeft: 8 }}>SHAP</span></h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={(s.feature_importance || []).slice(0, 9)} layout="vertical" margin={{ left: 140, right: 10 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.04)" horizontal={false} />
              <XAxis type="number" tick={{ fill: 'var(--text3)', fontSize: 11 }} />
              <YAxis
                type="category" dataKey="feature"
                tick={{ fill: 'var(--text2)', fontSize: 11, fontFamily: 'Space Mono' }}
                width={130}
                tickFormatter={v => v.replace(/_/g, ' ')}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="importance" radius={[0, 4, 4, 0]}>
                {(s.feature_importance || []).map((_, i) => (
                  <Cell key={i} fill={`hsl(${320 - i * 28},80%,60%)`} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card chart-card-sm">
          <h3 style={{ marginBottom: 20, fontSize: 16 }}>Success Rate by Category</h3>
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={s.categories || []}>
              <PolarGrid stroke="rgba(255,255,255,0.08)" />
              <PolarAngleAxis dataKey="name" tick={{ fill: 'var(--text2)', fontSize: 11 }} />
              <Radar dataKey="success_rate" stroke="#7c3aed" fill="#7c3aed" fillOpacity={0.25} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* top channels table */}
      {s.top_channels && (
        <div className="card" style={{ marginTop: 20 }}>
          <h3 style={{ marginBottom: 16, fontSize: 16 }}>🏆 Top Predicted Channels</h3>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th><th>Channel</th><th>Category</th>
                  <th>Subscribers</th><th>Probability</th><th>Confidence</th>
                </tr>
              </thead>
              <tbody>
                {s.top_channels.map((ch, i) => (
                  <tr key={i}>
                    <td className="mono" style={{ color: 'var(--text3)' }}>{String(i + 1).padStart(2, '0')}</td>
                    <td style={{ fontWeight: 600 }}>{ch.title}</td>
                    <td>
                      <span className="badge" style={{
                        background: catColor(ch.category) + '22',
                        color: catColor(ch.category)
                      }}>{ch.category}</span>
                    </td>
                    <td className="mono">{fmt.num(ch.subscribers)}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="progress-track" style={{ width: 60 }}>
                          <div className="progress-fill" style={{
                            width: fmt.pct(ch.probability),
                            background: ch.probability > 0.7 ? 'var(--green)' : 'var(--yellow)'
                          }} />
                        </div>
                        <span className="mono" style={{ fontSize: 12, color: 'var(--text2)' }}>
                          {fmt.pct(ch.probability)}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${ch.probability > 0.8 ? 'badge-green' : ch.probability > 0.6 ? 'badge-yellow' : 'badge-red'}`}>
                        {ch.probability > 0.8 ? 'Very High' : ch.probability > 0.6 ? 'High' : 'Moderate'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <style>{`
        .page { padding: 32px; max-width: 1400px; }
        .page-header {
          display: flex; align-items: flex-start;
          justify-content: space-between;
          margin-bottom: 28px;
          flex-wrap: wrap; gap: 16px;
        }
        .page-header h1 { font-size: clamp(24px, 3vw, 36px); }
        .page-loading {
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          min-height: 60vh;
        }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
          margin-bottom: 20px;
        }
        .stat-card {
          background: var(--bg1);
          border: 1px solid var(--border);
          border-radius: var(--radius-lg);
          padding: 20px;
          display: flex;
          align-items: center;
          gap: 16px;
          transition: all 0.2s;
        }
        .stat-card:hover {
          border-color: var(--border2);
          box-shadow: var(--glow);
        }
        .stat-icon {
          width: 48px; height: 48px;
          border-radius: var(--radius);
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .stat-value { font-size: 26px; font-weight: 700; letter-spacing: -1px; }
        .stat-label { font-size: 12px; color: var(--text3); text-transform: uppercase; letter-spacing: 0.5px; }
        .stat-sub { font-size: 11px; color: var(--text3); margin-top: 2px; }
        .metrics-bar-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
          gap: 20px;
        }
        .metric-bar-item {}
        .charts-row {
          display: grid;
          grid-template-columns: 1fr 380px;
          gap: 16px;
          margin-bottom: 20px;
        }
        .chart-card    { min-height: 300px; }
        .chart-card-sm { min-height: 300px; }
        .data-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 14px;
        }
        .data-table th {
          text-align: left;
          padding: 10px 14px;
          color: var(--text3);
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          font-family: var(--font-mono);
          border-bottom: 1px solid var(--border);
        }
        .data-table td {
          padding: 12px 14px;
          border-bottom: 1px solid var(--border);
          color: var(--text2);
        }
        .data-table tr:last-child td { border-bottom: none; }
        .data-table tr:hover td { background: rgba(255,255,255,0.02); }
        @media (max-width: 900px) {
          .page { padding: 20px; }
          .charts-row { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}
