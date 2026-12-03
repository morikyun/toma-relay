#!/usr/bin/env node
// サイトを組み立てて dist/ に書き出す
//   node scripts/build.mjs                 … 組み立てる
//   node scripts/build.mjs --check         … 内容のまちがいだけを調べる（書き出さない）
//   node scripts/build.mjs --today=2027-02-01  … 「今日」を変えて、表示の切りかわりをためす
import { mkdir, writeFile, rm, cp, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAll } from './lib/data.mjs';
import { todayJST } from './lib/util.mjs';
import { pageTop } from './lib/page-top.mjs';
import { pageVenue } from './lib/page-venue.mjs';
import { pageVenues, pageWords, pageBadge, page404 } from './lib/page-misc.mjs';
import { badgeSvg } from './lib/badge.mjs';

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

  let pages = 0;
  const write = async (rel, body) => {
    const f = path.join(OUT, rel);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, body);
    if (rel.endsWith('.html')) pages++;
  };

  await write('index.html', pageTop(data));
  await write('venues/index.html', pageVenues(data));
  for (const v of data.venues) {
    await write(`venues/${v.slug}/index.html`, pageVenue(v, data));
    for (const f of v.photos) {
      await cp(path.join(ROOT, 'content', 'venues', v.slug, f), path.join(OUT, 'venues', v.slug, f));
    }
  }
  await write('words/index.html', pageWords(data));
  await write('badge/index.html', pageBadge(data));
  await write('404.html', page404(data));
  await write('badge.svg', badgeSvg(data));
  if (data.site.prototype) await write('robots.txt', 'User-agent: *\nDisallow: /\n');
  await cp(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });
  await writeFile(path.join(OUT, MARK), '');

  const nx = data.next ? `／次の灯火 ${data.next.place} ${data.next.date}` : '';
  const rel = path.relative(ROOT, OUT);
  log(`できあがり：${rel && !rel.startsWith('..') ? rel : OUT}/ に ${pages} ページを書き出しました（今日 ${today}${nx}）。`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
