import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { BarChart2, Search, Zap, LayoutDashboard, Activity, Menu, X } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Predictor from './pages/Predictor';
import Explorer  from './pages/Explorer';
import Insights  from './pages/Insights';
import { healthCheck } from './utils/api';

function NavItem({ to, icon: Icon, label }) {
  return (
    <NavLink to={to} className={({ isActive }) =>
      `nav-item ${isActive ? 'active' : ''}`
    }>
      <Icon size={16} />
      <span>{label}</span>
    </NavLink>
  );
}

function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState(null);
  const location = useLocation();

  useEffect(() => { setMenuOpen(false); }, [location]);

  useEffect(() => {
    healthCheck()
      .then(r => setApiStatus(r.data))
      .catch(() => setApiStatus({ status: 'error' }));
  }, []);

  return (
    <div className="app-shell">
      <div className="bg-grid" />
      <div className="noise" />

      {/* ── sidebar ── */}
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        {/* logo */}
        <div className="sidebar-logo">
          <div className="logo-icon">
            <Zap size={18} fill="currentColor" />
          </div>
          <div>
            <div className="logo-name">CreatorIQ</div>
            <div className="logo-sub">YouTube Predictor</div>
          </div>
        </div>

        {/* status dot */}
        <div className="api-status">
          <span className={`status-dot ${apiStatus?.status === 'ok' ? 'ok' : 'err'}`} />
          <span className="status-label">
            {apiStatus?.status === 'ok' ? 'API Connected' : 'API Offline'}
          </span>
          {apiStatus?.model_loaded && (
            <span className="badge badge-green" style={{ fontSize: 9, padding: '2px 6px' }}>
              MODEL LIVE
            </span>
          )}
        </div>

        <nav className="sidebar-nav">
          <NavItem to="/"         icon={LayoutDashboard} label="Dashboard" />
          <NavItem to="/predict"  icon={Zap}             label="Predictor" />
          <NavItem to="/explore"  icon={Search}          label="Explorer" />
          <NavItem to="/insights" icon={BarChart2}        label="Insights" />
        </nav>

        <div className="sidebar-footer">
          <div className="mono" style={{ fontSize: 11, color: 'var(--text3)' }}>
            v1.0 · LightGBM + SHAP
          </div>
        </div>
      </aside>

      {/* ── mobile top bar ── */}
      <header className="topbar">
        <button className="btn btn-ghost icon-btn" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className="logo-name" style={{ fontSize: 18 }}>CreatorIQ</div>
        <div style={{ width: 40 }} />
      </header>

      {/* overlay */}
      {menuOpen && <div className="overlay" onClick={() => setMenuOpen(false)} />}

      {/* ── main ── */}
      <main className="main-content">
        <Routes>
          <Route path="/"         element={<Dashboard />} />
          <Route path="/predict"  element={<Predictor />} />
          <Route path="/explore"  element={<Explorer />} />
          <Route path="/insights" element={<Insights />} />
        </Routes>
      </main>

      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--bg2)',
            color: 'var(--text)',
            border: '1px solid var(--border2)',
            fontFamily: 'var(--font-body)',
            fontSize: 14
          }
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout />
      <style>{`
        .app-shell {
          display: flex;
          min-height: 100vh;
          position: relative;
        }

        /* ── sidebar ── */
        .sidebar {
          width: 240px;
          min-height: 100vh;
          background: var(--bg1);
          border-right: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          padding: 24px 16px;
          position: fixed;
          top: 0; left: 0; bottom: 0;
          z-index: 50;
          transition: transform 0.3s cubic-bezier(0.4,0,0.2,1);
        }
        .sidebar-logo {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 24px;
        }
        .logo-icon {
          width: 36px; height: 36px;
          background: var(--grd-fire);
          border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
          color: #fff;
          box-shadow: 0 4px 16px rgba(255,61,110,0.4);
        }
        .logo-name {
          font-family: var(--font-display);
          font-size: 20px;
          font-weight: 800;
          color: var(--text);
        }
        .logo-sub {
          font-size: 10px;
          color: var(--text3);
          text-transform: uppercase;
          letter-spacing: 0.8px;
          font-family: var(--font-mono);
        }
        .api-status {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          background: var(--bg2);
          border-radius: var(--radius);
          margin-bottom: 24px;
          font-size: 12px;
          color: var(--text3);
        }
        .status-dot {
          width: 8px; height: 8px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .status-dot.ok  { background: var(--green); box-shadow: 0 0 8px var(--green); }
        .status-dot.err { background: var(--accent); box-shadow: 0 0 8px var(--accent); }
        .status-label { flex: 1; }

        .sidebar-nav {
          display: flex;
          flex-direction: column;
          gap: 4px;
          flex: 1;
        }
        .nav-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 14px;
          border-radius: var(--radius);
          color: var(--text3);
          text-decoration: none;
          font-family: var(--font-display);
          font-size: 14px;
          font-weight: 600;
          transition: all 0.15s;
        }
        .nav-item:hover { background: var(--bg2); color: var(--text2); }
        .nav-item.active {
          background: rgba(255,61,110,0.12);
          color: var(--accent);
          border: 1px solid rgba(255,61,110,0.2);
        }
        .sidebar-footer {
          padding-top: 16px;
          border-top: 1px solid var(--border);
        }

        /* ── topbar (mobile) ── */
        .topbar {
          display: none;
          position: fixed;
          top: 0; left: 0; right: 0;
          height: 56px;
          background: var(--bg1);
          border-bottom: 1px solid var(--border);
          z-index: 60;
          align-items: center;
          justify-content: space-between;
          padding: 0 16px;
        }
        .icon-btn {
          padding: 8px !important;
          border-radius: var(--radius-sm) !important;
        }
        .overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.6);
          z-index: 40;
          backdrop-filter: blur(4px);
        }

        /* ── main ── */
        .main-content {
          flex: 1;
          margin-left: 240px;
          min-height: 100vh;
          position: relative;
          z-index: 1;
        }

        @media (max-width: 768px) {
          .sidebar {
            transform: translateX(-100%);
          }
          .sidebar.open {
            transform: translateX(0);
          }
          .topbar { display: flex; }
          .main-content {
            margin-left: 0;
            padding-top: 56px;
          }
        }
      `}</style>
    </BrowserRouter>
  );
}
