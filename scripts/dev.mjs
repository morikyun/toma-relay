#!/usr/bin/env node
// 手元で見るためのサーバー。content・assets・scripts を書きかえると、自動で組み立て直します。
//   node scripts/dev.mjs                    → http://localhost:4321
//   node scripts/dev.mjs --today=2027-02-01 → 「今日」を変えて見る
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { watch, existsSync, statSync, createReadStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

const send = (res, status, file, type) => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
};

http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    res.writeHead(400).end();
    return;
  }
  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  let file = path.join(DIST, rel);
  if (file !== DIST && !file.startsWith(DIST + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!url.pathname.endsWith('/')) {
      res.writeHead(301, { Location: `${url.pathname}/${url.search}` }).end();
      return;
    }
    file = path.join(file, 'index.html');
  }
  if (!existsSync(file) || path.basename(file).startsWith('.')) {
    const nf = path.join(DIST, '404.html');
    if (existsSync(nf)) send(res, 404, nf, TYPES['.html']);
    else res.writeHead(404).end('Not found');
    return;
  }
  send(res, 200, file, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
}).listen(PORT, () => {
  console.log(`http://localhost:${PORT} で見られます（止めるときは Ctrl + C）`);
});
