// 共通の小さな道具（日付・文字のエスケープなど）

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const isHttpsUrl = (u) => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u);
export const isExternal = (href) => /^https?:\/\//.test(String(href || ''));

// 外部リンクは新しいタブで開く
export const linkAttrs = (href) =>
  isExternal(href) ? ` href="${esc(href)}" target="_blank" rel="noopener"` : ` href="${esc(href)}"`;

export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? ''));
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

const WD = ['日', '月', '火', '水', '木', '金', '土'];

// 2027.1.11（月・祝）
export function fmtDate(s, { year = true, weekday = true, note = '' } = {}) {
  const d = parseDate(s);
  if (!d) return '';
  const base = `${year ? d.getUTCFullYear() + '.' : ''}${d.getUTCMonth() + 1}.${d.getUTCDate()}`;
  if (!weekday) return base;
  return `${base}（${WD[d.getUTCDay()]}${note ? '・' + note : ''}）`;
}

// 2027年3月26日（金）
export function fmtDateJa(s, { weekday = true, note = '' } = {}) {
  const d = parseDate(s);
  if (!d) return '';
  const base = `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
  if (!weekday) return base;
  return `${base}（${WD[d.getUTCDay()]}${note ? '・' + note : ''}）`;
}

// 日本時間の「今日」。--today=YYYY-MM-DD で差しかえられる
export function todayJST(override) {
  if (override) {
    if (!parseDate(override)) throw new Error(`日付「${override}」は YYYY-MM-DD の形で書いてください（例: 2027-02-01）。`);
    return override;
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

export const daysBetween = (from, to) => Math.round((parseDate(to) - parseDate(from)) / 86400000);

export function countdownText(days) {
  if (days == null || Number.isNaN(days) || days < 0) return '';
  if (days === 0) return '今日';
  if (days === 1) return 'あした';
  return `あと${days}日`;
}

export function timeText(t = {}) {
  const parts = [];
  if (t.open) parts.push(`開場 ${t.open}`);
  if (t.start) parts.push(`開演 ${t.start}`);
  if (t.end) parts.push(`終演 ${t.end}予定`);
  return parts.join('　');
}
