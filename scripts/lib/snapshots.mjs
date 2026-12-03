// 先の日付の版：日付で表示が変わる日ごとに、その日のサイトを前もって組み立てておく。
// 組み立てた日の版とちがうファイルだけを dist/_t/<日付>/ に置き、Cloudflare の _worker.js（date-switch.mjs）が
// 日本時間の0時に、その日の版に切りかえて出します。組み立て直さなくても、ページもバッジも切りかわります。
import { readFile } from 'node:fs/promises';
import { loadAll } from './data.mjs';
import { renderSite } from './render.mjs';
import { parseDate } from './util.mjs';
import { SNAP_DIR } from './date-switch.mjs';

export const SNAP_FOLDER = SNAP_DIR.slice(1, -1);

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const nextDay = (s) => new Date(parseDate(s).getTime() + 86400000).toISOString().slice(0, 10);

// 表示が変わるかもしれない日：データの中のすべての日付と、その翌日（今日より先のもの）。
// 「開催日を過ぎた」「締め切りを過ぎた」などは、どれもデータの日付とくらべて決まるので、これで切りかわりをすべて拾える
export function switchDates(data, today) {
  const found = new Set();
  const seen = new Set();
  const walk = (x) => {
    if (typeof x === 'string') {
      if (ISO.test(x) && parseDate(x)) found.add(x);
    } else if (x && typeof x === 'object' && !seen.has(x)) {
      seen.add(x);
      for (const v of Array.isArray(x) ? x : Object.values(x)) walk(v);
    }
  };
  walk(data);
  const out = new Set();
  for (const d of found) for (const c of [d, nextDay(d)]) if (c > today) out.add(c);
  return [...out].sort();
}

// 「あと◯日」の数字は毎日変わるので、くらべるときは除く（見る人のブラウザでも数え直している）
export const steady = (s) => (typeof s === 'string' ? s.replace(/(data-countdown="[^"]*"[^>]*>)[^<]*/g, '$1') : s);

// ファイル名を、ページのアドレスにする（venues/2027-okinawa/index.html → /venues/2027-okinawa/）
export const urlPath = (rel) => `/${rel.replace(/(^|\/)index\.html$/, '$1')}`;

// 先の日付の版。返すのは [{ date, files: Map(ファイル名 → 中身) }]（日付の古い順）。
// files には、組み立てた日の版とちがうファイルだけが入る
export async function futureVersions(root, base, baseFiles) {
  const versions = [];
  let prev = baseFiles;
  for (const date of switchDates(base, base.today)) {
    const data = await loadAll(root, date);
    if (data.errors.length) throw new Error(`${date} の版を作れませんでした：${data.errors[0]}`);
    const files = renderSite(data);
    const names = new Set([...files.keys(), ...prev.keys()]);
    if (![...names].some((k) => steady(files.get(k)) !== steady(prev.get(k)))) continue;
    prev = files;
    versions.push({ date, files: new Map([...files].filter(([k, body]) => baseFiles.get(k) !== body)) });
  }
  return versions;
}

// _worker.js が使う一覧：[{ date, paths: ['/', '/venues/2027-okinawa/', '/badge.svg', ...] }]
export const snapshotList = (versions) => versions.map((v) => ({ date: v.date, paths: [...v.files.keys()].map(urlPath).sort() }));

export async function workerSource(versions) {
  const src = await readFile(new URL('./date-switch.mjs', import.meta.url), 'utf8');
  return `${src.replace(/^export (const|function|async function) /gm, '$1 ')}
// 先の日付の版（scripts/build.mjs が作りました）
const SNAPSHOTS = ${JSON.stringify(snapshotList(versions), null, 1)};

export default { fetch: (request, env) => handle(request, env, SNAPSHOTS) };
`;
}

// _worker.js を動かすアドレスだけを Cloudflare に伝える（写真や CSS などは、そのまま出す）。
// 決まりは100個まで。こえるときは、すべてのアドレスで動かす（見え方は同じで、無料の回数を多く使うだけ）
export function routesJson(versions) {
  const paths = [...new Set(snapshotList(versions).flatMap((s) => s.paths))].filter((p) => p !== '/404.html').sort();
  const include = [`${SNAP_DIR}*`, ...paths];
  const routes = include.length <= 100 ? { version: 1, include, exclude: [] } : { version: 1, include: ['/*'], exclude: ['/assets/*'] };
  return `${JSON.stringify(routes, null, 2)}\n`;
}
