#!/usr/bin/env node
// サイトを組み立てて dist/ に書き出す
//   node scripts/build.mjs                 … 組み立てる
//   node scripts/build.mjs --check         … 内容のまちがいだけを調べる（書き出さない）
//   node scripts/build.mjs --today=2027-02-01  … 「今日」を変えて、表示の切りかわりをためす
// 日付で表示が変わる日ごとの「先の日付の版」も作り、日本時間の0時に Cloudflare が切りかえます（scripts/lib/snapshots.mjs）。
import { mkdir, writeFile, rm, cp, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAll } from './lib/data.mjs';
import { todayJST } from './lib/util.mjs';
import { renderSite } from './lib/render.mjs';
import { futureVersions, workerSource, routesJson, SNAP_FOLDER } from './lib/snapshots.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MARK = '.built-by-relay';
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));
const log = (...m) => { if (!args.quiet) console.log(...m); };
const exists = (p) => access(p).then(() => true, () => false);

async function main() {
  let today;
  try {
    today = todayJST(typeof args.today === 'string' ? args.today : process.env.BUILD_DATE);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }

  const data = await loadAll(ROOT, today);
  for (const w of data.warnings) console.warn(`注意：${w}`);
  if (data.errors.length) {
    console.error(`\n内容に直すところが ${data.errors.length} 件あります。\n`);
    data.errors.forEach((e, i) => console.error(`  ${i + 1}. ${e}`));
    console.error('');
    process.exit(1);
  }
  if (args.check) {
    console.log(`チェックOK：開催地 ${data.venues.length} か所。直すところは見つかりませんでした。`);
    return;
  }

  // 書き出し先（前にこの道具で作ったフォルダだけを消して作り直す）
  const OUT = path.resolve(ROOT, typeof args.out === 'string' ? args.out : 'dist');
  if (OUT === ROOT || ROOT.startsWith(OUT + path.sep)) {
    console.error('書き出し先には、このフォルダそのものは選べません。');
    process.exit(1);
  }
  if ((await exists(OUT)) && (await readdir(OUT)).length && !(await exists(path.join(OUT, MARK)))) {
    console.error(`書き出し先「${OUT}」に、ほかのファイルが入っています。別のフォルダを選んでください。`);
    process.exit(1);
  }
  await rm(OUT, { recursive: true, force: true });

  const write = async (rel, body) => {
    const f = path.join(OUT, rel);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, body);
  };

  const files = renderSite(data);
  for (const [rel, body] of files) await write(rel, body);
  for (const v of data.venues) {
    for (const f of v.photos) {
      await cp(path.join(ROOT, 'content', 'venues', v.slug, f), path.join(OUT, 'venues', v.slug, f));
    }
  }
  await cp(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });

  // 先の日付の版と、それを日本時間の0時に切りかえる Cloudflare のプログラム（_worker.js）
  const versions = await futureVersions(ROOT, data, files);
  for (const v of versions) {
    for (const [rel, body] of v.files) await write(path.posix.join(SNAP_FOLDER, v.date, rel), body);
  }
  if (versions.length) {
    await write('_worker.js', await workerSource(versions));
    await write('_routes.json', routesJson(versions));
  }
  await writeFile(path.join(OUT, MARK), '');

  const pages = [...files.keys()].filter((f) => f.endsWith('.html')).length;
  const nx = data.next ? `／次の灯火 ${data.next.place} ${data.next.date}` : '';
  const vs = versions.length ? `／先の日付の版 ${versions.map((v) => v.date).join('・')}` : '';
  const rel = path.relative(ROOT, OUT);
  log(`できあがり：${rel && !rel.startsWith('..') ? rel : OUT}/ に ${pages} ページを書き出しました（今日 ${today}${nx}${vs}）。`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
