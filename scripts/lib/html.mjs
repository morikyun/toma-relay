// 全ページ共通の枠（head・次の灯火バー・ヘッダー・フッター）と、ボタンなどの小さな部品
import { esc, fmtDate, linkAttrs, isExternal } from './util.mjs';

const FONTS = 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&display=swap';

const NAV = [
  ['/#story', 'はじまり'],
  ['/#music', '音'],
  ['/#relay', '道のり'],
  ['/#people', '灯す人'],
  ['/#join', '参加する'],
  ['/#words', 'ことば'],
];

export const logoMark = () =>
  '<svg class="logo__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">'
  + '<path d="M7.5 22L16 9.5L24.5 19" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>'
  + '<circle cx="7.5" cy="22" r="2.6" fill="currentColor"/><circle cx="16" cy="9.5" r="3.2" fill="currentColor"/>'
  + '<circle cx="24.5" cy="19" r="2.2" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';

// リンク先が空のときは「準備中」のボタンになる
export function btn({ href, label, kind = 'primary', pending = '準備中', cls = '' }) {
  const c = `btn btn--${kind}${cls ? ' ' + cls : ''}`;
  if (!href) return `<span class="${c} is-pending" aria-disabled="true">${esc(label)}<span class="btn__note">${esc(pending)}</span></span>`;
  const arrow = isExternal(href) ? '↗' : href.startsWith('#') ? '↓' : '→';
  return `<a class="${c}"${linkAttrs(href)}>${esc(label)}<span class="arr" aria-hidden="true">${arrow}</span></a>`;
}

export function secHead({ title, lead = '', id = '', eyebrow = '' }) {
  const t = Array.isArray(title) ? title.map((s) => `<span class="ln">${esc(s)}</span>`).join('') : esc(title);
  return `<header class="sec__head">${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}`
    + `<h2 class="sec__title"${id ? ` id="${id}"` : ''}>${t}</h2>`
    + `${lead ? `<p class="sec__lead">${esc(lead)}</p>` : ''}</header>`;
}

export function nextBar(next) {
  if (!next) return '';
  return `<a class="nextbar" href="${next.url}">
  <span class="nextbar__inner wrap">
    <span class="nextbar__label">${next.status === 'today' ? '今日、灯る' : '次の灯火'}</span>
    <span class="nextbar__text"><span class="nextbar__date">${esc(fmtDate(next.date, { year: false, note: next.dateNote }))}</span> <span class="nextbar__place">${esc(next.place)}</span> <span class="nextbar__title">${esc(next.title)}</span></span>
    ${next.countdown ? `<span class="nextbar__count" data-countdown="${next.date}">${esc(next.countdown)}</span>` : ''}
    <span class="nextbar__arrow" aria-hidden="true">→</span>
  </span>
</a>`;
}

function header(site) {
  const items = NAV.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join('');
  return `<header class="site-header">
  <div class="site-header__inner wrap">
    <a class="logo" href="/">${logoMark()}<span class="logo__name">${esc(site.name)}</span>${site.prototype ? '<span class="logo__proto">試作</span>' : ''}</a>
    <nav class="gnav" aria-label="サイトの案内"><ul>${items}</ul></nav>
    <details class="menu">
      <summary class="menu__btn"><span class="when-closed">メニュー</span><span class="when-open">とじる</span></summary>
      <nav class="menu__panel" aria-label="サイトの案内（メニュー）"><ul>${items}<li><a href="/venues/">すべての灯火</a></li></ul></nav>
    </details>
  </div>
</header>`;
}

function footer(site) {
  const L = site.links || {};
  const ext = (href, label) => (href ? `<li><a${linkAttrs(href)}>${esc(label)}<span class="ext" aria-hidden="true">↗</span></a></li>` : '');
  return `<footer class="site-footer">
  <div class="site-footer__inner wrap">
    <div class="site-footer__brand">
      <a class="logo logo--ink" href="/">${logoMark()}<span class="logo__name">${esc(site.name)}</span></a>
      <p class="site-footer__tagline">${esc(site.tagline)}</p>
    </div>
    <nav class="site-footer__nav" aria-label="フッターの案内">
      <ul>
        <li><a href="/venues/">灯火の道のり</a></li>
        <li><a href="/words/">ことばの案内</a></li>
        <li><a href="/badge/">バッジを貼る</a></li>
        <li><a href="/feedback/">声を届ける</a></li>
      </ul>
      <ul>
        ${ext(L.oshikatsu, 'TOMA推し活部')}
        ${ext(L.tomaBlog, '總水とおまのブログ')}
      </ul>
    </nav>
    <div class="site-footer__notes">
      <p>${esc(site.footerNote)}</p>
      ${site.prototype ? `<p class="site-footer__proto">${esc(site.prototypeNote)}</p>` : ''}
    </div>
  </div>
</footer>`;
}

export function layout({ data, title = '', description = '', pagePath = '/', image = '', bodyClass = '', content, hideNext = false }) {
  const { site, next } = data;
  const fullTitle = title ? `${title}｜${site.name}` : `${site.name}｜${site.tagline}`;
  const desc = description || site.description;
  const base = site.baseUrl ? site.baseUrl.replace(/\/$/, '') : '';
  const abs = base ? base + pagePath : '';
  // 共有したときの画像は、公開先（baseUrl）が決まってから出す（相対パスでは読まれないため）
  const ogImage = base && image ? base + image : '';
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
${site.prototype ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<meta name="theme-color" content="#141B31">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="ja_JP">
${abs ? `<meta property="og:url" content="${esc(abs)}">\n<link rel="canonical" href="${esc(abs)}">\n` : ''}${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">\n` : ''}<meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="/assets/site.css">
<script>document.documentElement.classList.add('js')</script>
<script src="/assets/site.js" defer></script>
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">本文へ移動</a>
${hideNext ? '' : nextBar(next)}
${header(site)}
<main id="main">
${content}
</main>
${footer(site)}
</body>
</html>
`;
}
