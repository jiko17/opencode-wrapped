const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function comma(n) {
  const v = Math.round(Number(n) || 0);
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function compact(n) {
  const v = Number(n) || 0;
  if (v < 0) return '-' + compact(-v);
  const units = [
    ['T', 1e12, 2],
    ['B', 1e9, 2],
    ['M', 1e6, 1],
    ['K', 1e3, 1],
  ];
  for (const [suffix, unit, digits] of units) {
    if (v >= unit * 0.9995) {
      const text = (v / unit).toFixed(digits).replace(/\.0+$/, '');
      return text + suffix;
    }
  }
  return String(Math.round(v));
}

export function pct(share) {
  const v = Number(share);
  if (!Number.isFinite(v) || v <= 0) return '0%';
  if (v > 0 && v < 0.005) return '<1%';
  return `${Math.round(v * 100)}%`;
}

export function usd(n) {
  const v = Number(n) || 0;
  if (v <= 0) return '$0';
  if (v < 0.01) return '<$0.01';
  if (v >= 1000) return '$' + comma(Math.round(v));
  return '$' + v.toFixed(2);
}

export function formatDuration(ms) {
  const v = Number(ms) || 0;
  if (v >= 3600000) {
    return (v / 3600000).toFixed(1).replace(/\.0$/, '') + 'h';
  }
  if (v >= 60000) return Math.round(v / 60000) + 'm';
  if (v > 0) return Math.round(v / 1000) + 's';
  return '0m';
}

export function formatDateLong(isoDate) {
  const [y, m, d] = String(isoDate || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function formatDateShort(isoDate) {
  const [, m, d] = String(isoDate || '').split('-').map(Number);
  if (!m || !d) return '';
  return `${MONTHS[m - 1].slice(0, 3)} ${d}`;
}

export function formatMonth(isoMonth) {
  const [, m] = String(isoMonth || '').split('-').map(Number);
  if (!m) return '';
  return MONTHS[m - 1];
}

export function monthDay(isoMonth) {
  const [, m] = String(isoMonth || '').split('-').map(Number);
  if (!m) return '';
  return MONTHS[m - 1].slice(0, 3);
}

export function formatClock(hour) {
  const h = ((Math.round(Number(hour) || 0) % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}

export function hourLabel(hour) {
  const h = ((Math.round(Number(hour) || 0) % 24) + 24) % 24;
  if (h >= 22 || h < 5) return 'Night owl';
  if (h < 9) return 'Early bird';
  if (h < 12) return 'Morning builder';
  if (h < 18) return 'Afternoon shipper';
  return 'Evening coder';
}

/** Days between two YYYY-MM-DD dates (b - a), using UTC math to dodge DST. */
export function daysBetween(a, b) {
  const ta = Date.parse(`${a}T00:00:00Z`);
  const tb = Date.parse(`${b}T00:00:00Z`);
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 0;
  return Math.round((tb - ta) / 86400000);
}
