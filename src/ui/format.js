const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const money = (n) =>
  '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

/** "47h 59m", "3d 4h", "12m" */
export function duration(ms) {
  if (ms <= 0) return '0m';
  if (ms < 60_000) return '<1m';
  const totalMin = Math.floor(ms / 60_000);
  const d = Math.floor(totalMin / 1440), h = Math.floor((totalMin % 1440) / 60), m = totalMin % 60;
  if (d >= 3) return `${d}d ${h}h`;
  if (d || h) return `${d * 24 + h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m`;
}

export function clockTime(ms) {
  return new Date(ms).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
export function shortTime(ms) {
  return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export const SIM = '<span class="sim-tag">SIMULATED</span>';
