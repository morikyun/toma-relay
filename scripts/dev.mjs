#!/usr/bin/env node
// 手元で見るためのサーバー。content・assets・scripts を書きかえると、自動で組み立て直します。
//   node scripts/dev.mjs                    → http://localhost:4321
//   node scripts/dev.mjs --today=2027-02-01 → 「今日」を変えて組み立てる
//   http://localhost:4321/?today=2027-01-12  → 本番と同じしくみで、先の日付の表示を見る（?today= でもとにもどる）
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { watch, existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const BUILD = path.join(ROOT, 'scripts', 'build.mjs');
const PORT = Number(process.env.PORT) || 4321;
const EXTRA = process.argv.slice(2).filter((a) => a.startsWith('--today='));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.avif': 'image/avif', '.gif': 'image/gif', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

function build() {
  const r = spawnSync(process.execPath, [BUILD, '--quiet', ...EXTRA], { stdio: 'inherit' });
  if (r.status === 0) console.log(`[${new Date().toLocaleTimeString('ja-JP')}] 組み立て直しました`);
  return r.status === 0;
}
build();

let timer = null;
for (const dir of ['content', 'assets', 'scripts']) {
  try {
    watch(path.join(ROOT, dir), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(build, 150);
    });
  } catch (e) {
    console.warn(`${dir} の変更を見張れませんでした（${e.message}）。書きかえたあとは、サーバーを起動し直してください。`);
  }
}

// Cloudflare Pages の静的ファイルの出し方をまねる（フォルダは index.html、拡張子なしは .html、なければ近くの 404.html）
async function asset(input) {
  const url = new URL(input instanceof Request ? input.url : input);
  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  let file = path.join(DIST, rel);
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return new Response('Forbidden', { status: 403 });
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!url.pathname.endsWith('/')) return new Response(null, { status: 301, headers: { Location: `${url.pathname}/${url.search}` } });
    file = path.join(file, 'index.html');
  } else if (!existsSync(file) && existsSync(`${file}.html`)) {
    file = `${file}.html`;
  }
  // 「.」「_」で始まるファイル（_worker.js など）は出さない
  if (!existsSync(file) || /^[._]/.test(path.basename(file))) {
    for (let dir = path.dirname(file); dir.startsWith(DIST); dir = path.dirname(dir)) {
      const nf = path.join(dir, '404.html');
      if (existsSync(nf)) return new Response(await readFile(nf), { status: 404, headers: { 'Content-Type': TYPES['.html'] } });
      if (dir === DIST) break;
    }
    return new Response('Not found', { status: 404 });
  }
  return new Response(await readFile(file), { headers: { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' } });
}

// 日付で出し分けるプログラム（dist/_worker.js）を、組み立て直すたびに読みこみ直して、本番と同じように出す
let worker = { mtime: 0, mod: null };
async function currentWorker() {
  const f = path.join(DIST, '_worker.js');
  if (!existsSync(f)) return null;
  const mtime = statSync(f).mtimeMs;
  if (mtime !== worker.mtime) worker = { mtime, mod: (await import(`${pathToFileURL(f).href}?v=${mtime}`)).default };
  return worker.mod;
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || `localhost:${PORT}`}`);
    const headers = new Headers();
    if (req.headers.cookie) headers.set('Cookie', req.headers.cookie);
    const request = new Request(url, { headers });
    const w = await currentWorker();
    const out = w ? await w.fetch(request, { ASSETS: { fetch: asset } }) : await asset(request);
    const head = { 'Cache-Control': 'no-store' };
    for (const [k, v] of out.headers) if (!['set-cookie', 'cache-control', 'etag'].includes(k)) head[k] = v;
    const cookies = out.headers.getSetCookie();
    if (cookies.length) head['Set-Cookie'] = cookies;
    res.writeHead(out.status, head);
    res.end(req.method === 'HEAD' ? undefined : Buffer.from(await out.arrayBuffer()));
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(`エラー：${e.message}`);
  }
}).listen(PORT, () => {
  console.log(`http://localhost:${PORT} で見られます（止めるときは Ctrl + C）`);
  console.log(`先の日付の表示は、アドレスのうしろに ?today=2027-01-12 のようにつけると見られます（?today= でもとにもどる）`);
});
