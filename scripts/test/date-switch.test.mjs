// 日付で切りかわる仕組みのテスト（node --test scripts/test/date-switch.test.mjs）
// 先の日付の版を、Cloudflare のプログラム（_worker.js）で出した結果が、
// その日に組み立て直した結果と同じになるかを、1日ずつ確かめます。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm, copyFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadAll } from '../lib/data.mjs';
import { renderSite } from '../lib/render.mjs';
import { futureVersions, snapshotList, steady, urlPath, SNAP_FOLDER } from '../lib/snapshots.mjs';
import { handle, pickSnapshot, todayJST } from '../lib/date-switch.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// 組み立てた日。どの開催日よりも前にして、すべての切りかわりを通す
const BASE = '2026-07-01';
const PROD = 'https://toma-relay.pages.dev';
const PREVIEW = 'https://pr-9.toma-relay.pages.dev';

const at = (date, time = '12:00') => Date.parse(`${date}T${time}:00+09:00`);
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const typeOf = (p) => (p.endsWith('.svg') ? 'image/svg+xml' : p.endsWith('.txt') ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8');
// 確認用の帯と data-today を外す
const unmark = (html) => html.replace(/ data-today="[^"]*"/, '').replace(/\n<p style="[^"]*">確認用：.*?<\/p>/, '');
const pageOf = (rel) => (rel === '404.html' ? '/no-such-page/' : urlPath(rel));

// Cloudflare Pages の静的ファイルの出し方をまねる（フォルダは index.html、拡張子なしは .html、なければ近くの 404.html）
function fakeAssets(read) {
  return {
    async fetch(input) {
      const p = new URL(input instanceof Request ? input.url : input).pathname;
      let body = p.endsWith('/') ? read(`${p}index.html`) : read(p) ?? read(`${p}.html`);
      let status = 200;
      let type = typeOf(p);
      if (body === undefined) {
        status = 404;
        type = typeOf('.html');
        const dirs = p.split('/').slice(1, -1);
        for (let i = dirs.length; i >= 0 && body === undefined; i--) body = read(`/${[...dirs.slice(0, i), '404.html'].join('/')}`);
      }
      return new Response(body ?? 'Not found', { status, headers: { 'Content-Type': type } });
    },
  };
}

async function setup() {
  const base = await loadAll(ROOT, BASE);
  const baseFiles = renderSite(base);
  const versions = await futureVersions(ROOT, base, baseFiles);
  const all = new Map(baseFiles);
  for (const v of versions) for (const [rel, body] of v.files) all.set(`${SNAP_FOLDER}/${v.date}/${rel}`, body);
  return { baseFiles, versions, snapshots: snapshotList(versions), env: { ASSETS: fakeAssets((p) => all.get(p.slice(1))) } };
}
const ready = setup();

test('日本時間の0時で、日付が変わる', () => {
  assert.equal(todayJST(Date.parse('2027-01-11T23:59:59+09:00')), '2027-01-11');
  assert.equal(todayJST(Date.parse('2027-01-12T00:00:00+09:00')), '2027-01-12');
  assert.equal(todayJST(Date.parse('2027-01-11T15:00:00Z')), '2027-01-12');
});

test('その日までの版のうち、いちばん新しい版をえらぶ', () => {
  const s = [{ date: '2026-12-26', paths: [] }, { date: '2027-01-12', paths: [] }];
  assert.equal(pickSnapshot(s, '2026-12-25'), null);
  assert.equal(pickSnapshot(s, '2026-12-26').date, '2026-12-26');
  assert.equal(pickSnapshot(s, '2027-01-11').date, '2026-12-26');
  assert.equal(pickSnapshot(s, '2099-01-01').date, '2027-01-12');
});

test('どの日に見ても、その日に組み立て直したサイトと同じ中身が出る', async () => {
  const { versions, snapshots, env } = await ready;
  assert.ok(versions.length > 0, '先の日付の版ができていません');
  const exact = new Set([BASE, ...versions.map((v) => v.date)]);
  const days = [];
  for (let d = BASE; d <= addDays(versions.at(-1).date, 1); d = addDays(d, 1)) days.push(d);
  days.push('2099-12-31');
  for (const date of days) {
    const truth = renderSite(await loadAll(ROOT, date));
    for (const [rel, body] of truth) {
      const p = pageOf(rel);
      const res = await handle(new Request(PROD + p), env, snapshots, at(date));
      assert.equal(res.status, rel === '404.html' ? 404 : 200, `${date} ${p}`);
      assert.equal(res.headers.get('X-Relay-Version'), pickSnapshot(snapshots, date)?.date || 'base', `${date} ${p}`);
      const got = await res.text();
      // 版の日ちょうどなら、まったく同じ。ほかの日は「あと◯日」の数字だけがちがってよい（ブラウザで数え直す）
      if (exact.has(date)) assert.equal(got, body, `${date} ${p}`);
      else assert.equal(steady(got), steady(body), `${date} ${p}`);
    }
  }
});

test('先の日付の版は、直接は開けない', async () => {
  const { versions, snapshots, env } = await ready;
  const res = await handle(new Request(`${PROD}/${SNAP_FOLDER}/${versions.at(-1).date}/`), env, snapshots, at(BASE));
  assert.equal(res.status, 404);
});

test('確認用サイトでは ?today= で先の日付を見られる。本番では効かない', async () => {
  const { versions, snapshots, env, baseFiles } = await ready;
  const last = versions.at(-1).date;
  const truth = renderSite(await loadAll(ROOT, last));

  let res = await handle(new Request(`${PREVIEW}/?today=${last}`), env, snapshots, at(BASE));
  assert.match(res.headers.get('Set-Cookie'), new RegExp(`relay_today=${last};`));
  let html = await res.text();
  assert.match(html, new RegExp(`<html data-today="${last}"`));
  assert.match(html, /確認用：/);
  assert.equal(unmark(html), truth.get('index.html'));

  // クッキーで覚えているので、ほかのページに移っても続く
  res = await handle(new Request(`${PREVIEW}/venues/`, { headers: { Cookie: `relay_today=${last}` } }), env, snapshots, at(BASE));
  assert.equal(unmark(await res.text()), truth.get('venues/index.html'));

  // ?today= （空）で、もとにもどる
  res = await handle(new Request(`${PREVIEW}/?today=`), env, snapshots, at(BASE));
  assert.match(res.headers.get('Set-Cookie'), /Max-Age=0/);
  assert.equal(await res.text(), baseFiles.get('index.html'));

  // 本番では効かない
  res = await handle(new Request(`${PROD}/?today=${last}`, { headers: { Cookie: `relay_today=${last}` } }), env, snapshots, at(BASE));
  assert.equal(res.headers.get('Set-Cookie'), null);
  assert.equal(await res.text(), baseFiles.get('index.html'));
});

test('組み立てた dist の _worker.js と _routes.json も、そのとおりに動く', async () => {
  const out = await mkdtemp(path.join(os.tmpdir(), 'relay-'));
  try {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build.mjs'), `--today=${BASE}`, `--out=${out}`, '--quiet'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const routes = JSON.parse(await readFile(path.join(out, '_routes.json'), 'utf8'));
    assert.equal(routes.version, 1);
    assert.ok(routes.include.length > 0 && routes.include.length + routes.exclude.length <= 100);
    assert.ok([...routes.include, ...routes.exclude].every((x) => x.length <= 100));

    await copyFile(path.join(out, '_worker.js'), path.join(out, 'worker-test.mjs'));
    const worker = (await import(pathToFileURL(path.join(out, 'worker-test.mjs')).href)).default;
    const read = (p) => {
      try {
        return readFileSync(path.join(out, p), 'utf8');
      } catch {
        return undefined;
      }
    };
    const env = { ASSETS: fakeAssets(read) };
    const { versions } = await ready;
    const last = versions.at(-1).date;

    // 確認用サイトで、いちばん先の日付を見る
    const res = await worker.fetch(new Request(`${PREVIEW}/badge/?today=${last}`), env);
    assert.equal(unmark(await res.text()), renderSite(await loadAll(ROOT, last)).get('badge/index.html'));
    // 本番は、いまの日付（日本時間）の版
    const now = renderSite(await loadAll(ROOT, todayJST()));
    for (const rel of ['index.html', 'badge.svg']) {
      const got = await (await worker.fetch(new Request(PROD + urlPath(rel)), env)).text();
      assert.equal(steady(got), steady(now.get(rel)), rel);
    }
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
