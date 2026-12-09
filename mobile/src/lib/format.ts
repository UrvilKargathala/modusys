const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const inrWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatInr(value: number): string {
  return inr.format(value);
}

export function formatInrWhole(value: number): string {
  return inrWhole.format(Math.round(value));
}

export function formatInrShort(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const trim = (n: number) => n.toFixed(n >= 100 ? 0 : 1).replace(/\.0$/, '');
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)} Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)} L`;
  return inrWhole.format(value);
}

export function formatPercent(value: number): string {
  return `${Math.abs(value).toFixed(1)}%`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '';
  let h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${ampm}`;
}

export function formatHours(minutes: number | null | undefined): string {
  if (minutes == null || minutes <= 0) return '0h 0m';
  const m = Math.floor(minutes);
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function formatDay(value: string): string {
  const [y, mo, d] = value.slice(0, 10).split('-').map(Number);
  if (!y || !mo || !d) return '';
  const wd = WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return `${wd}, ${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}/${y}`;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function istToday(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function istGreeting(now: Date = new Date()): string {
  const hour = new Date(now.getTime() + IST_OFFSET_MS).getUTCHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function istMonth(offset: number, now: Date = new Date()): { from: string; to: string; label: string } {
  const today = istToday(now);
  const [y, m] = today.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + offset, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  const from = first.toISOString().slice(0, 10);
  const end = last.toISOString().slice(0, 10);
  return {
    from,
    to: offset === 0 ? today : end,
    label: `${MONTHS[first.getUTCMonth()]} ${first.getUTCFullYear()}`,
  };
}

export function formatMobile(value: string): string {
  const m = value.replace(/[\s-]/g, '').match(/^(\+91|0)?(\d{5})(\d{5})$/);
  return m ? `${m[1] ? `${m[1]} ` : ''}${m[2]} ${m[3]}` : value;
}
