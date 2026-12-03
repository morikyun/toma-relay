// 「声を届ける」のページ（/feedback/）と、GitHub の Issue フォームがそろっているかのテスト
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

test('ページから開くフォームと、.github/ISSUE_TEMPLATE のフォームが同じ', () => {
  assert.deepEqual([...formFiles()].sort(), forms);
});

test('どのフォームにも、公開されることの注意と、送る前の確認がある', () => {
  for (const f of forms) {
    const y = read(f);
    assert.match(y, /だれでも見られる形で公開されます/, f);
    assert.match(y, /- label: この内容が、だれでも見られる形で公開されることを理解しています\n\s+required: true/, f);
    assert.match(y, /^labels: \["[^"]+"(?:, "[^"]+")*\]$/m, f);
  }
});

test('ページのボタンが、それぞれのフォームを開く', async () => {
  const data = await loadAll(ROOT, '2026-07-01');
  const site = renderSite(data);
  const html = site.get('feedback/index.html');
  const repo = data.site.links.repo;
  for (const f of formFiles()) assert.ok(html.includes(`href="${repo}/issues/new?template=${f}"`), f);
  assert.match(html, /id="call"/);
  // トップの「呼びたい声を送る」は、このページの「灯火を呼びたい」へ
  assert.match(site.get('index.html'), /<a class="btn btn--primary" href="\/feedback\/#call">呼びたい声を送る/);
  // GitHub の「New issue」の画面からも、このページを案内する
  assert.ok(read('config.yml').includes(`url: ${data.site.baseUrl}/feedback/`));
});
