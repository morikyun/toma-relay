// 「声を届ける」のページ（/feedback/）・README の登録ガイドと、GitHub の Issue フォームがそろっているかのテスト
// （node --test scripts/test/feedback.test.mjs）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAll } from '../lib/data.mjs';
import { renderSite } from '../lib/render.mjs';
import { formFiles } from '../lib/page-feedback.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(ROOT, '.github', 'ISSUE_TEMPLATE');
const forms = readdirSync(DIR).filter((f) => f.endsWith('.yml') && f !== 'config.yml').sort();
const read = (f) => readFileSync(path.join(DIR, f), 'utf8');
// このリポジトリで使える Issue の Type。フォームの「type:」は、このどれかにします
const TYPES = ['Task', 'Bug', 'Feature'];
const typeOf = (y) => /^type: (.+)$/m.exec(y)?.[1];

test('ページから開くフォームと、.github/ISSUE_TEMPLATE のフォームが同じ', () => {
  assert.deepEqual([...formFiles()].sort(), forms);
});

test('どのフォームにも、Type・ラベル・公開されることの注意と、送る前の確認がある', () => {
  for (const f of forms) {
    const y = read(f);
    assert.ok(TYPES.includes(typeOf(y)), `${f}：「type:」を ${TYPES.join('・')} のどれかにしてください`);
    assert.match(y, /だれでも見られる形で公開されます/, f);
    assert.match(y, /- label: この内容が、だれでも見られる形で公開されることを理解しています\n\s+required: true/, f);
    assert.match(y, /^labels: \["[^"]+"(?:, "[^"]+")*\]$/m, f);
  }
});

// YAML では、くくらずに書いた 2027-07-07 は日付、40 は数、yes や true は真偽値として読まれる。
// GitHub のフォームは、文字が入るところにそれがあると、フォームごと出なくなる
const NOT_TEXT = /^(?:\d{4}-\d{1,2}-\d{1,2}(?:[Tt ].*)?|[-+]?(?:\d[\d_]*)?\.?\d+(?:e[-+]?\d+)?|[-+]?\d+(?::[0-5]?\d)+(?:\.\d*)?|0[xob][\da-f_]+|[-+]?\.(?:inf|nan)|true|false|yes|no|on|off|y|n|null|~)$/i;
// 数や真偽値を書くところ
const VALUE_KEYS = new Set(['required', 'default', 'multiple', 'blank_issues_enabled']);

function notText(yaml) {
  const found = [];
  let block = -1; // 「|」のあとの、ひとかたまりの文の字下げ（この中は、すべて文字として読まれる）
  yaml.split('\n').forEach((line, i) => {
    const indent = /^ */.exec(line)[0].length;
    if (block >= 0 && (line.trim() === '' || indent > block)) return;
    block = -1;
    const [, key = '', value] = /^\s*(?:-\s+)?(?:([\w-]+):(?:\s+|$))?(.*?)\s*$/.exec(line);
    if (/^[|>][-+]?$/.test(value)) {
      block = indent;
      return;
    }
    if (!value || /^["'[{#]/.test(value) || VALUE_KEYS.has(key)) return;
    if (NOT_TEXT.test(value)) found.push(`${i + 1}行目「${line.trim()}」`);
  });
  return found;
}

test('フォームの文字のところが、YAML で日付や数として読まれない', () => {
  for (const f of [...forms, 'config.yml']) {
    assert.deepEqual(notText(read(f)), [], `${f}：日付や数だけの値は、"2027-07-07" のように「"」でくくってください`);
  }
});

test('ページのボタンが、それぞれのフォームを開く', async () => {
  const data = await loadAll(ROOT, '2026-07-01');
  const site = renderSite(data);
  const html = site.get('feedback/index.html');
  const repo = data.site.links.repo;
  for (const f of formFiles()) assert.ok(html.includes(`href="${repo}/issues/new?template=${f}"`), f);
  assert.match(html, /id="call"/);
  // GitHub がはじめての方へ、README の登録ガイドを案内する
  assert.ok(html.includes(`href="${repo}/blob/main/README.md"`));
  // トップの「呼びたい声を送る」は、このページの「灯火を呼びたい」へ
  assert.match(site.get('index.html'), /<a class="btn btn--primary" href="\/feedback\/#call">呼びたい声を送る/);
  // GitHub の「New issue」の画面からも、このページを案内する
  assert.ok(read('config.yml').includes(`url: ${data.site.baseUrl}/feedback/`));
});

test('README の登録ガイドが、どのフォームも、名前・Type・ラベルをそろえて案内している', async () => {
  const readme = readFileSync(path.join(ROOT, 'README.md'), 'utf8').split('\n');
  const { site } = await loadAll(ROOT, '2026-07-01');
  for (const f of forms) {
    const y = read(f);
    const name = /^name: (.+)$/m.exec(y)[1].replace(/^(["'])(.*)\1$/, '$2');
    const labels = JSON.parse(/^labels: (\[.*\])$/m.exec(y)[1]);
    const line = readme.find((l) => l.includes(`(${site.links.repo}/issues/new?template=${f})`));
    assert.ok(line, `${f}：README の「まず、お願いしたいことを選びます」に、このフォームへのリンクがありません`);
    assert.ok(line.includes(`[${name}](`), `${f}：README のリンクの文字を、フォームの名前「${name}」にそろえてください`);
    const kinds = `Type は「${typeOf(y)}」、ラベルは「${labels.join('」「')}」`;
    assert.ok(line.includes(kinds), `${f}：README に「${kinds}」と書いてください`);
  }
});
