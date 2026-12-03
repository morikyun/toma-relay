// story.md などを HTML にする、ごく小さな変換。
// 使える書き方：空行で段落／「## 見出し」／「> ひと言」（最後の行を「> （お名前）」にすると話した人の名前）／「- 箇条書き」「・箇条書き」／**太字**／[文字](https://…)
// HTML をそのまま書いても、文字として表示されます（安全のため）。
import { esc } from './util.mjs';

function inline(text) {
  let s = esc(text);
  s = s.replace(/\[([^\]]+)\]\(((?:https:\/\/|\/)[^\s)]*)\)/g, (_, label, href) => {
    const ext = href.startsWith('https://');
    return `<a href="${href}"${ext ? ' target="_blank" rel="noopener"' : ''}>${label}${ext ? '<span class="ext" aria-hidden="true">↗</span>' : ''}</a>`;
  });
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return s;
}

export function md(src) {
  const text = String(src ?? '').replace(/\r\n?/g, '\n').trim();
  if (!text) return '';
  const out = [];
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim() !== '');
    while (lines.length && /^#{2,3}\s+/.test(lines[0])) {
      out.push(`<h3>${inline(lines.shift().replace(/^#{2,3}\s+/, ''))}</h3>`);
    }
    if (!lines.length) continue;
    if (lines.every((l) => /^>/.test(l))) {
      const body = lines.map((l) => l.replace(/^>\s?/, ''));
      // 最後の行が「（お名前）」だけなら、話した人の名前として引用の下に添える
      const by = body.length > 1 ? body[body.length - 1].match(/^[（(]([^（）()]+)[）)]$/) : null;
      if (by) body.pop();
      const quote = `<blockquote><p>${body.map(inline).join('<br>')}</p></blockquote>`;
      out.push(by ? `<figure class="quote">${quote}<figcaption class="quote__by">${inline(by[1])}</figcaption></figure>` : quote);
    } else if (lines.every((l) => /^(?:-\s+|・)/.test(l))) {
      out.push(`<ul>${lines.map((l) => `<li>${inline(l.replace(/^(?:-\s+|・)/, ''))}</li>`).join('')}</ul>`);
    } else {
      out.push(`<p>${lines.map(inline).join('<br>')}</p>`);
    }
  }
  return out.join('\n');
}
