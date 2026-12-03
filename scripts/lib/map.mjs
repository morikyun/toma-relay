// 灯火の星座の地図（SVG）をつくる。
// 開催地が増えると星が増え、地図の範囲も自動で広がります。
import { esc } from './util.mjs';
import { LAND, ISLANDS } from './japan.mjs';

const BASE = { lonMin: 122.8, lonMax: 146.2, latMin: 24.0, latMax: 45.8 };
const PAD = 1.5;
const r1 = (n) => Math.round(n * 10) / 10;

function makeProjection(venues, width) {
  let { lonMin, lonMax, latMin, latMax } = BASE;
  for (const v of venues) {
    lonMin = Math.min(lonMin, v.coords.lng);
    lonMax = Math.max(lonMax, v.coords.lng);
    latMin = Math.min(latMin, v.coords.lat);
    latMax = Math.max(latMax, v.coords.lat);
  }
  lonMin -= PAD; lonMax += PAD; latMin -= PAD; latMax += PAD;
  const k = Math.cos((((latMin + latMax) / 2) * Math.PI) / 180);
  const s = width / ((lonMax - lonMin) * k);
  return {
    width,
    height: Math.round((latMax - latMin) * s),
    key: [lonMin, lonMax, latMin, latMax, width].join(','),
    project: (lng, lat) => [(lng - lonMin) * k * s, (latMax - lat) * s],
  };
}

function inside(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

const cache = new Map();
function landLayer(proj, gap) {
  const key = `${proj.key}|${gap}`;
  if (cache.has(key)) return cache.get(key);
  const polys = LAND.map((p) => p.map(([lng, lat]) => proj.project(lng, lat)));
  const isLand = (x, y) => polys.some((p) => inside(x, y, p));
  const dots = [];
  const rowH = gap * 0.866;
  let row = 0;
  for (let y = gap / 2; y < proj.height; y += rowH, row++) {
    for (let x = gap / 2 + (row % 2) * (gap / 2); x < proj.width; x += gap) {
      if (isLand(x, y)) dots.push([x, y]);
    }
  }
  for (const [lng, lat] of ISLANDS) {
    const [x, y] = proj.project(lng, lat);
    if (x < 2 || y < 2 || x > proj.width - 2 || y > proj.height - 2) continue;
    if (dots.some(([a, b]) => Math.hypot(a - x, b - y) < gap * 0.75)) continue;
    dots.push([x, y]);
  }
  const result = { d: dots.map(([x, y]) => `M${r1(x)} ${r1(y)}h.01`).join(''), isLand };
  cache.set(key, result);
  return result;
}

function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function skyStars(proj, isLand) {
  const rand = mulberry32(7707);
  const n = Math.round((proj.width * proj.height) / 6000);
  const out = [];
  for (let tries = 0; out.length < n && tries < n * 10; tries++) {
    const x = rand() * proj.width;
    const y = rand() * proj.height;
    const rr = 0.4 + rand() * 0.8;
    const op = 0.2 + rand() * 0.5;
    const d = rand() * 4;
    if (isLand(x, y)) continue;
    const tw = out.length % 6 === 0;
    out.push(`<circle class="sky${tw ? ' tw' : ''}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(rr)}" opacity="${op.toFixed(2)}"${tw ? ` style="--d:${d.toFixed(1)}s"` : ''}/>`);
  }
  return out.join('');
}

// 2つの星をむすぶ弧。となり合う弧が重ならないよう、ふくらむ向きを交互にする
function arc([x1, y1], [x2, y2], i) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
  const side = i % 2 === 0 ? 1 : -1;
  const bend = Math.min(len * 0.22, 80);
  const cx = (x1 + x2) / 2 + nx * bend * side;
  const cy = (y1 + y2) / 2 + ny * bend * side;
  return `M${r1(x1)} ${r1(y1)}Q${r1(cx)} ${r1(cy)} ${r1(x2)} ${r1(y2)}`;
}

function sparkle(s) {
  const a = r1(s * 0.2);
  return `M0 ${-s}C${a} ${-a} ${a} ${-a} ${s} 0C${a} ${a} ${a} ${a} 0 ${s}C${-a} ${a} ${-a} ${a} ${-s} 0C${-a} ${-a} ${-a} ${-a} 0 ${-s}Z`;
}

const textW = (s, fs) =>
  [...String(s)].reduce((w, ch) => w + (/[\x20-\x7e]/.test(ch) ? (ch === ' ' ? 0.3 : 0.6) : 1) * fs, 0);

const DIRS = [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 1], [-1, -1], [-1, 1]];
const RANK = { today: 0, next: 0, lit: 1, upcoming: 2 };

function labelBox(x, y, dx, dy, dist, w, h) {
  const dd = dx && dy ? dist * 0.75 : dist;
  const x0 = dx > 0 ? x + dd : dx < 0 ? x - dd - w : x - w / 2;
  const y0 = dy > 0 ? y + dd : dy < 0 ? y - dd - h : y - h / 2;
  return { x0, y0, x1: x0 + w, y1: y0 + h };
}
const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

export function renderMap({
  venues, width, idPrefix, highlight = null, showUnknown = true,
  unknownHref = '/#call', unknownLabel = '次はどこに？', unknownAria = '', cls = '',
}) {
  const proj = makeProjection(venues, width);
  const W = proj.width, H = proj.height;
  const wide = width >= 500;
  const gap = wide ? 6 : 5;
  const dot = wide ? 2.3 : 2;
  const fs = wide ? 15 : 14;
  const fs2 = fs - 3;
  const land = landLayer(proj, gap);
  const pts = venues.map((v) => proj.project(v.coords.lng, v.coords.lat));
  const U = [W - 46, H - 72];

  // 星と星をむすぶ線
  const segs = [];
  for (let i = 0; i < venues.length - 1; i++) {
    const st = venues[i + 1].status;
    const kind = st === 'lit' ? 'lit' : st === 'next' || st === 'today' ? 'next' : 'future';
    const draw = kind !== 'future';
    segs.push(`<path class="seg seg-${kind} ${draw ? 'seg-draw' : 'seg-fade'}" d="${arc(pts[i], pts[i + 1], i)}"${draw ? ' pathLength="100"' : ''} style="--i:${i}"/>`);
  }
  if (showUnknown && venues.length) {
    const i = venues.length - 1;
    segs.push(`<path class="seg seg-unknown seg-fade" d="${arc(pts[i], U, i)}" style="--i:${i + 1}"/>`);
  }

  // 名前の置き場所（重ならない場所を順にさがす）
  const obstacles = pts.map(([x, y]) => ({ x0: x - 9, y0: y - 9, x1: x + 9, y1: y + 9 }));
  if (showUnknown) obstacles.push({ x0: U[0] - 42, y0: U[1] - 16, x1: U[0] + 42, y1: U[1] + 24 + fs2 });
  const order = venues.map((_, i) => i).sort((a, b) => RANK[venues[a].status] - RANK[venues[b].status] || a - b);
  const placed = [];
  const labels = [];
  for (const i of order) {
    const v = venues[i];
    const [x, y] = pts[i];
    const w = Math.max(textW(v.place, fs), textW(v.dateYMD, fs2)) + 2;
    const h = fs + fs2 + 4;
    let best = null;
    search: for (const dist of [12, 28]) {
      for (const [dx, dy] of DIRS) {
        const b = labelBox(x, y, dx, dy, dist, w, h);
        if (b.x0 < 2 || b.y0 < 2 || b.x1 > W - 2 || b.y1 > H - 2) continue;
        if (placed.some((p) => hit(p, b))) continue;
        if (obstacles.some((o, j) => j !== i && hit(o, b))) continue;
        best = { b, dx, dy, dist };
        break search;
      }
    }
    if (!best) best = { b: labelBox(x, y, 1, 0, 12, w, h), dx: 1, dy: 0, dist: 12 };
    placed.push(best.b);
    labels[i] = best;
  }

  const labelSvg = (i) => {
    const v = venues[i];
    const { b, dx, dy, dist } = labels[i];
    const [x, y] = pts[i];
    const anchor = dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle';
    const tx = dx > 0 ? b.x0 : dx < 0 ? b.x1 : x;
    const dd = (dx && dy ? dist * 0.75 : dist) - 3;
    const lead = dist > 12
      ? `<line class="lbl-lead" x1="${r1(x + dx * 9)}" y1="${r1(y + dy * 9)}" x2="${r1(x + dx * dd)}" y2="${r1(y + dy * dd)}"/>`
      : '';
    return `${lead}<text class="lbl-place" x="${r1(tx)}" y="${r1(b.y0 + fs * 0.9)}" font-size="${fs}" text-anchor="${anchor}">${esc(v.place)}</text>`
      + `<text class="lbl-date" x="${r1(tx)}" y="${r1(b.y0 + fs + 3 + fs2 * 0.9)}" font-size="${fs2}" text-anchor="${anchor}">${esc(v.dateYMD)}</text>`;
  };

  const stars = venues.map((v, i) => {
    const [x, y] = pts[i].map(r1);
    const hl = highlight === v.slug;
    const hot = v.status === 'next' || v.status === 'today';
    const sz = hot ? 8 : v.status === 'lit' ? 7 : 5.5;
    const aria = `${v.displayName}　${v.dateLabel}　${v.statusLabel}`;
    return `<a class="star star-${v.status}${hl ? ' is-hl' : ''}" href="${v.url}" aria-label="${esc(aria)}" style="--i:${i}">`
      + `<circle class="star-hit" cx="${x}" cy="${y}" r="16"/>`
      + (v.status !== 'upcoming' ? `<circle class="star-halo" cx="${x}" cy="${y}" r="${sz * 2.2}" fill="url(#${idPrefix}-halo)"/>` : '')
      + (hot ? `<circle class="star-ring" cx="${x}" cy="${y}" r="${sz}"/>` : '')
      + (hl ? `<circle class="hl-ring" cx="${x}" cy="${y}" r="${sz + 6}"/>` : '')
      + `<path class="star-core" transform="translate(${x} ${y})" d="${sparkle(sz)}"/>`
      + `<g class="lbl">${labelSvg(i)}</g></a>`;
  }).join('\n');

  const unknown = showUnknown
    ? `<a class="unknown-node" href="${esc(unknownHref)}" aria-label="${esc(unknownAria || unknownLabel)}" style="--i:${venues.length}">`
      + `<circle class="star-hit" cx="${U[0]}" cy="${U[1]}" r="22"/>`
      + `<circle class="u-ring" cx="${U[0]}" cy="${U[1]}" r="13"/>`
      + `<text class="u-q" x="${U[0]}" y="${r1(U[1] + fs * 0.36)}" font-size="${fs + 1}" text-anchor="middle">?</text>`
      + `<text class="u-lbl" x="${U[0]}" y="${r1(U[1] + 19 + fs2)}" font-size="${fs2}" text-anchor="middle">${esc(unknownLabel)}</text></a>`
    : '';

  const defs = `<defs><radialGradient id="${idPrefix}-halo"><stop offset="0" stop-color="#F5D77A" stop-opacity=".55"/><stop offset=".45" stop-color="#D4AF37" stop-opacity=".18"/><stop offset="1" stop-color="#D4AF37" stop-opacity="0"/></radialGradient></defs>`;

  return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-label="灯火の星座の地図">
${defs}
<g aria-hidden="true">${skyStars(proj, land.isLand)}<path class="land" d="${land.d}" stroke-width="${dot}"/></g>
<g class="segs" aria-hidden="true">${segs.join('')}</g>
${stars}
${unknown}
</svg>`;
}
