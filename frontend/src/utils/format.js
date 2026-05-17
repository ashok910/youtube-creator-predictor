export const fmt = {
  num: (n) => {
    if (n == null) return '—';
    if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
    return Number(n).toLocaleString();
  },
  pct: (n, digits = 1) => n == null ? '—' : (n * 100).toFixed(digits) + '%',
  dec: (n, d = 2) => n == null ? '—' : Number(n).toFixed(d),
  months: (n) => {
    if (n == null) return '—';
    if (n < 1) return `${Math.round(n * 30)}d`;
    if (n < 12) return `${n.toFixed(1)}mo`;
    return `${(n / 12).toFixed(1)}yr`;
  }
};

export const probColor = (p) => {
  if (p >= 0.75) return 'var(--green)';
  if (p >= 0.5)  return 'var(--yellow)';
  return 'var(--accent)';
};

export const probBadge = (p) => {
  if (p >= 0.75) return 'badge-green';
  if (p >= 0.5)  return 'badge-yellow';
  return 'badge-red';
};

export const catColor = (cat) => {
  const map = {
    Gaming: '#f43f5e', Education: '#38bdf8', Tech: '#7c3aed',
    Entertainment: '#fb923c', Music: '#22d3a0', Sports: '#fbbf24',
    Lifestyle: '#e879f9', default: '#94a3b8'
  };
  return map[cat] || map.default;
};
