// ほかのサイトに貼る小さなバッジ（320×84 の SVG）。
// 画像として貼られるので、文字はそれぞれの端末にあるフォントで表示されます。
import { esc } from './util.mjs';

const SANS = "'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic','Meiryo',sans-serif";
const SERIF = "'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif";

const units = (s) => [...s].reduce((w, ch) => w + (/[\x20-\x7e]/.test(ch) ? 0.6 : 1), 0);
function fit(s, maxUnits) {
  if (units(s) <= maxUnits) return s;
  let out = '';
  for (const ch of s) {
    if (units(out + ch) > maxUnits - 1) break;
    out += ch;
  }
  return `${out}…`;
}

export function badgeSvg({ site, venues, next }) {
  const W = 320, H = 84, TX = 108, MAXW = W - TX - 12;

  // 左がわ：灯火を順番に並べた、小さな星座（最後は「?」）
  const n = venues.length + 1;
  const x0 = 18, x1 = 88;
  const pts = Array.from({ length: n }, (_, i) => [
    Math.round(n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1)),
    i % 2 ? 30 : 54,
  ]);
  const segs = pts.slice(1).map(([x, y], i) => {
    const to = venues[i + 1];
    const solid = to && (to.status === 'lit' || to.status === 'next' || to.status === 'today');
    const [px, py] = pts[i];
    return `<line x1="${px}" y1="${py}" x2="${x}" y2="${y}" stroke="${solid ? '#D4AF37' : '#B9C0D6'}" stroke-width="1.2"${solid ? '' : ' stroke-dasharray="2 3"'} opacity="${solid ? 0.85 : 0.5}"/>`;
  }).join('');
  const stars = venues.map((v, i) => {
    const [x, y] = pts[i];
    if (v.status === 'lit') return `<circle cx="${x}" cy="${y}" r="3.2" fill="#D4AF37"/>`;
    if (v.status === 'next' || v.status === 'today') {
      return `<circle cx="${x}" cy="${y}" r="7.5" fill="none" stroke="#F5D77A" stroke-width="1" opacity=".55"/><circle cx="${x}" cy="${y}" r="4" fill="#F5D77A"/>`;
    }
    return `<circle cx="${x}" cy="${y}" r="2.8" fill="#1E2B4D" stroke="#F5D77A" stroke-width="1.1"/>`;
  }).join('');
  const [qx, qy] = pts[n - 1];
  const q = `<circle cx="${qx}" cy="${qy}" r="6" fill="none" stroke="#B9C0D6" stroke-width="1" stroke-dasharray="2 2"/>`
    + `<text x="${qx}" y="${qy + 3}" font-size="8" text-anchor="middle" fill="#F4EFE6" font-family="${SERIF}">?</text>`;

  // 右がわ：文字
  const line2 = next
    ? `${next.status === 'today' ? '今日、灯る' : '次の灯火'}　${next.dateMD} ${next.place}`
    : '次の灯火は、どこに灯るだろう。';
  const fs2 = Math.min(next ? 17 : 13, Math.floor(MAXW / units(line2)));
  const line3 = next ? fit(next.title, Math.floor(MAXW / 11)) : '';
  const label = `${site.name}　${line2}${line3 ? `　${next.title}` : ''}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#24335A"/><stop offset="1" stop-color="#141B31"/></linearGradient></defs>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="url(#bg)" stroke="#D4AF37" stroke-opacity=".35"/>
<g>${segs}${stars}${q}</g>
<text x="${TX}" y="27" font-size="11" fill="#D4AF37" font-family="${SANS}" font-weight="700" letter-spacing="1.2">${esc(site.name)}</text>
<text x="${TX}" y="${line3 ? 50 : 53}" font-size="${fs2}" fill="#F4EFE6" font-family="${SERIF}" font-weight="700">${esc(line2)}</text>
${line3 ? `<text x="${TX}" y="69" font-size="11" fill="#B9C0D6" font-family="${SANS}">${esc(line3)}</text>` : ''}
</svg>
`;
}
