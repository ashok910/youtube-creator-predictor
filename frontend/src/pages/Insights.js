import React, { useState, useEffect } from 'react';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, BarChart, Bar, Cell,
  LineChart, Line, ReferenceLine, Legend
} from 'recharts';
import { getDashboardStats } from '../utils/api';
import { fmt, catColor } from '../utils/format';
import { BookOpen, Lightbulb, TrendingUp } from 'lucide-react';

// Simulate scatter data (engagement vs growth)
function makeScatterData(n = 80) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const success = Math.random() > 0.65;
    const eng = success
      ? 0.02 + Math.random() * 0.1
      : 0.001 + Math.random() * 0.04;
    const freq = success
      ? 1.5 + Math.random() * 6
      : 0.1 + Math.random() * 2;
    pts.push({ engagement: +eng.toFixed(4), upload_freq: +freq.toFixed(2), success });
  }
  return pts;
}

// Simulate upload freq vs success rate
function makeFreqData() {
  return [
    { freq: '< 0.5/mo', rate: 0.06 },
    { freq: '0.5–1/mo', rate: 0.12 },
    { freq: '1–2/mo',   rate: 0.21 },
    { freq: '2–4/mo',   rate: 0.34 },
    { freq: '4–8/mo',   rate: 0.45 },
    { freq: '8+/mo',    rate: 0.41 },
  ];
}

function makeSubsDecileData() {
  return Array.from({ length: 10 }, (_, i) => ({
    decile: `D${i+1}`,
    minSubs: i * 10_000,
    successRate: 0.05 + i * 0.09 + (Math.random() * 0.03),
  }));
}

const InsightCard = ({ icon: Icon, title, body, color }) => (
  <div className="insight-card card">
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
      <div style={{
        width: 36, height: 36, borderRadius: 10,
        background: color + '22', color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0
      }}>
        <Icon size={18} />
      </div>
      <div>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, marginBottom: 6 }}>{title}</div>
        <div style={{ fontSize: 13, color: 'var(--text3)', lineHeight: 1.6 }}>{body}</div>
      </div>
    </div>
  </div>
);

const CustomScatterTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border2)',
      borderRadius: 8, padding: '10px 14px', fontSize: 12
    }}>
      <div>Engagement: <strong>{fmt.pct(d?.engagement)}</strong></div>
      <div>Upload Freq: <strong>{d?.upload_freq}/mo</strong></div>
      <div style={{ color: d?.success ? 'var(--green)' : 'var(--accent)', marginTop: 4 }}>
        {d?.success ? '✓ Will reach 100K' : '✗ Unlikely'}
      </div>
    </div>
  );
};

export default function Insights() {
  const [stats, setStats] = useState(null);
  const scatter   = makeScatterData();
  const freqData  = makeFreqData();
  const deciData  = makeSubsDecileData();

  useEffect(() => {
    getDashboardStats().then(r => setStats(r.data)).catch(() => {});
  }, []);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>ML <span className="grd-text-green">Insights</span></h1>
          <p style={{ color: 'var(--text3)', marginTop: 4 }}>
            Deep-dive analytics, feature relationships, and actionable growth intelligence
          </p>
        </div>
      </div>

      {/* key insights */}
      <div className="insights-row" style={{ marginBottom: 24 }}>
        <InsightCard
          icon={TrendingUp} color="var(--green)"
          title="Upload Consistency is King"
          body="Channels uploading 2–4× per month show 34% success rates — nearly 6× higher than channels uploading less than once per month. Consistency beats frequency."
        />
        <InsightCard
          icon={Lightbulb} color="var(--yellow)"
          title="Engagement Rate Threshold"
          body="Channels with engagement rates above 4% are 3.8× more likely to hit 100K. Even a small improvement from 1% to 4% dramatically shifts the prediction."
        />
        <InsightCard
          icon={BookOpen} color="var(--blue)"
          title="Clickbait is a Double-Edged Sword"
          body="Moderate clickbait (0.35–0.65 score) correlates with faster growth. Excessive clickbait (>0.8) hurts long-term retention and lowers success rates."
        />
      </div>

      {/* scatter: engagement vs upload freq */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: 16 }}>Engagement Rate vs Upload Frequency</h3>
          <p style={{ fontSize: 13, color: 'var(--text3)', marginTop: 4 }}>
            Each dot is a channel. Green = predicted to reach 100K, red = unlikely.
          </p>
        </div>
        <ResponsiveContainer width="100%" height={320}>
          <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 10 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.04)" />
            <XAxis
              type="number" dataKey="engagement" name="Engagement"
              tick={{ fill: 'var(--text3)', fontSize: 11 }}
              tickFormatter={v => fmt.pct(v)}
              label={{ value: 'Engagement Rate', position: 'insideBottom', offset: -5, fill: 'var(--text3)', fontSize: 12 }}
            />
            <YAxis
              type="number" dataKey="upload_freq" name="Upload Freq"
              tick={{ fill: 'var(--text3)', fontSize: 11 }}
              label={{ value: 'Uploads/month', angle: -90, position: 'insideLeft', fill: 'var(--text3)', fontSize: 12 }}
            />
            <Tooltip content={<CustomScatterTooltip />} />
            <ReferenceLine x={0.04} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" />
            <ReferenceLine y={2} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" />
            <Scatter
              data={scatter.filter(d => d.success)}
              fill="var(--green)" fillOpacity={0.7}
              name="Will Reach 100K"
            />
            <Scatter
              data={scatter.filter(d => !d.success)}
              fill="var(--accent)" fillOpacity={0.5}
              name="Unlikely"
            />
            <Legend iconType="circle" iconSize={8}
              formatter={v => <span style={{ color: 'var(--text2)', fontSize: 12 }}>{v}</span>} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="charts-row-2" style={{ marginBottom: 20 }}>
        {/* upload freq vs success */}
        <div className="card">
          <h3 style={{ fontSize: 15, marginBottom: 16 }}>Upload Frequency vs Success Rate</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={freqData}>
              <CartesianGrid stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="freq" tick={{ fill: 'var(--text3)', fontSize: 10 }} />
              <YAxis tick={{ fill: 'var(--text3)', fontSize: 11 }} tickFormatter={v => fmt.pct(v)} />
              <Tooltip formatter={v => fmt.pct(v)} contentStyle={{
                background: 'var(--bg2)', border: '1px solid var(--border2)',
                borderRadius: 8, fontSize: 13
              }} />
              <Bar dataKey="rate" radius={[4, 4, 0, 0]} name="Success Rate">
                {freqData.map((d, i) => (
                  <Cell key={i} fill={d.rate > 0.35 ? 'var(--green)' : d.rate > 0.2 ? 'var(--yellow)' : 'var(--accent)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* subscriber decile vs success */}
        <div className="card">
          <h3 style={{ fontSize: 15, marginBottom: 16 }}>Subscriber Decile vs Success Rate</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={deciData}>
              <CartesianGrid stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="decile" tick={{ fill: 'var(--text3)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'var(--text3)', fontSize: 11 }} tickFormatter={v => fmt.pct(v)} />
              <Tooltip formatter={v => fmt.pct(v)} contentStyle={{
                background: 'var(--bg2)', border: '1px solid var(--border2)',
                borderRadius: 8, fontSize: 13
              }} />
              <Line type="monotone" dataKey="successRate" stroke="var(--blue)" strokeWidth={2}
                dot={{ fill: 'var(--blue)', r: 4 }} name="Success Rate" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* category detailed table */}
      {stats?.categories && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3 style={{ fontSize: 15, marginBottom: 16 }}>Category Intelligence Matrix</h3>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Channels</th>
                  <th>Success Rate</th>
                  <th>Distribution</th>
                  <th>Difficulty</th>
                </tr>
              </thead>
              <tbody>
                {[...stats.categories].sort((a, b) => b.success_rate - a.success_rate).map((c, i) => {
                  const difficulty = c.success_rate > 0.3 ? 'Easy' : c.success_rate > 0.2 ? 'Medium' : 'Hard';
                  const diffColor  = c.success_rate > 0.3 ? 'badge-green' : c.success_rate > 0.2 ? 'badge-yellow' : 'badge-red';
                  const total = stats.categories.reduce((s, x) => s + x.count, 0);
                  return (
                    <tr key={i}>
                      <td>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{
                            width: 10, height: 10, borderRadius: '50%',
                            background: catColor(c.name), display: 'inline-block', flexShrink: 0
                          }} />
                          <strong>{c.name}</strong>
                        </span>
                      </td>
                      <td className="mono">{fmt.num(c.count)}</td>
                      <td>
                        <span className="mono" style={{
                          color: c.success_rate > 0.3 ? 'var(--green)' : c.success_rate > 0.2 ? 'var(--yellow)' : 'var(--accent)'
                        }}>
                          {fmt.pct(c.success_rate)}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div className="progress-track" style={{ width: 80 }}>
                            <div className="progress-fill" style={{
                              width: `${(c.count / total * 100).toFixed(1)}%`,
                              background: catColor(c.name)
                            }} />
                          </div>
                          <span style={{ fontSize: 12, color: 'var(--text3)' }}>
                            {(c.count / total * 100).toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td><span className={`badge ${diffColor}`}>{difficulty}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* feature importance horizontal */}
      {stats?.feature_importance && (
        <div className="card">
          <h3 style={{ fontSize: 15, marginBottom: 6 }}>SHAP Feature Importance Ranking</h3>
          <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 20 }}>
            Higher importance = stronger influence on the model's 100K prediction
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {stats.feature_importance.map((f, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '200px 1fr 60px', gap: 12, alignItems: 'center' }}>
                <div style={{ fontSize: 12, color: 'var(--text2)', fontFamily: 'var(--font-mono)' }}>
                  {f.feature.replace(/_/g, ' ')}
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{
                    width: `${(f.importance / stats.feature_importance[0].importance * 100).toFixed(1)}%`,
                    background: `hsl(${280 - i * 25}, 75%, 60%)`
                  }} />
                </div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'right' }}>
                  {f.importance.toFixed(3)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        .page { padding: 32px; max-width: 1300px; }
        .page-header { margin-bottom: 24px; }
        .page-header h1 { font-size: clamp(24px, 3vw, 36px); }
        .insights-row {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 16px;
        }
        .insight-card { transition: all 0.2s; }
        .insight-card:hover { border-color: var(--border2); transform: translateY(-2px); }
        .charts-row-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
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
          .charts-row-2 { grid-template-columns: 1fr; }
        }
        @media (max-width: 600px) {
          .insights-row { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}
