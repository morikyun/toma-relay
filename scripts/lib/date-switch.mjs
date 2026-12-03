// 日付で切りかわるページを、日本時間の「今日」に合わせて出し分ける。
// Cloudflare Pages の _worker.js として動きます。scripts/build.mjs が、このファイルの中身に
// 「先の日付の版」の一覧（SNAPSHOTS）を足して、dist/_worker.js を作ります。
// そのまま写すので、このファイルには import を書かず、export は const と function だけにします。

// 先の日付の版を置くフォルダ。その日が来るまでは、もとのアドレスでだけ見せる（ここを直接開いても「見つかりません」）
export const SNAP_DIR = '/_t/';

// 確認用サイトのアドレス（pr-3.toma-relay.pages.dev など）と、手元のサーバー。本番の toma-relay.pages.dev はふくみません
const PREVIEW_HOST = /^(?:.+\.toma-relay\.pages\.dev|localhost|127\.0\.0\.1)$/;
const COOKIE = 'relay_today';

// 日本時間の今日（日本には夏時間がないので、9時間進めるだけでよい）
export const todayJST = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);

export function isDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

// 今日に使う版：その日までに切りかわった版のうち、いちばん新しいもの。なければ null（組み立てた日の版のまま）
export function pickSnapshot(snapshots, today) {
  let hit = null;
  for (const s of snapshots) {
    if (s.date > today) break;
    hit = s;
  }
  return hit;
}

// 確認用サイトでは、?today=2027-01-12 で先の日付の表示を見られる。
// クッキーに覚えるので、ページを移っても続く。?today= （空）で、もとにもどる
export function previewDate(request, url) {
  if (!PREVIEW_HOST.test(url.hostname)) return null;
  const q = url.searchParams.get('today');
  if (q !== null) {
    const date = isDate(q) ? q : '';
    return { date, cookie: `${COOKIE}=${date}; Path=/; Max-Age=${date ? 86400 : 0}; Secure; SameSite=Lax` };
  }
  const m = /(?:^|;\s*)relay_today=(\d{4}-\d{2}-\d{2})(?:;|$)/.exec(request.headers.get('Cookie') || '');
  return { date: m && isDate(m[1]) ? m[1] : '', cookie: '' };
}

export async function handle(request, env, snapshots, now = Date.now()) {
  const url = new URL(request.url);
  if (url.pathname.startsWith(SNAP_DIR)) return env.ASSETS.fetch(new URL('/_not_found_/', url).href);

  const pv = previewDate(request, url);
  const snap = pickSnapshot(snapshots, pv?.date || todayJST(now));
  let req = request;
  if (pv?.date) {
    // 日付を変えて見るときは、ブラウザに残っている版を使わない
    req = new Request(request);
    req.headers.delete('If-None-Match');
    req.headers.delete('If-Modified-Since');
  }

  let res;
  if (snap && url.pathname !== '/404.html' && snap.paths.includes(url.pathname)) {
    res = await env.ASSETS.fetch(new Request(new URL(SNAP_DIR + snap.date + url.pathname, url), req));
  } else {
    res = await env.ASSETS.fetch(req);
    // 「見つかりません」のページも、その日の版にする
    if (res.status === 404 && snap?.paths.includes('/404.html')) {
      const alt = await env.ASSETS.fetch(new Request(new URL(`${SNAP_DIR}${snap.date}/404`, url), req));
      if (alt.ok) res = new Response(alt.body, { status: 404, headers: alt.headers });
    }
  }
  // どの版を出したか（「base」は組み立てた日の版）。公開のあとに確かめるため
  const out = new Response(res.body, res);
  out.headers.set('X-Relay-Version', snap?.date || 'base');
  return pv && (pv.date || pv.cookie) ? markPreview(out, pv) : out;
}

// 確認用サイトで日付を変えて見ているときは、ページの上に、その日付を出す
async function markPreview(res, pv) {
  const headers = new Headers(res.headers);
  if (pv.cookie) headers.append('Set-Cookie', pv.cookie);
  if (!pv.date) return new Response(res.body, { status: res.status, headers });
  headers.set('Cache-Control', 'no-store');
  headers.delete('ETag');
  if (!/text\/html/.test(headers.get('Content-Type') || '')) return new Response(res.body, { status: res.status, headers });
  headers.delete('Content-Length');
  const [y, m, d] = pv.date.split('-').map(Number);
  const note = `<p style="margin:0;padding:10px 16px;background:#F5D77A;color:#141B31;font:700 14px/1.6 sans-serif;text-align:center">確認用：${y}年${m}月${d}日として表示しています。<a href="?today=" style="color:inherit">今日の表示にもどす</a></p>`;
  const html = (await res.text())
    .replace(/<html\b/, `<html data-today="${pv.date}"`)
    .replace(/<body\b[^>]*>/, (tag) => `${tag}\n${note}`);
  return new Response(html, { status: res.status, headers });
}
