// 灯火の一覧・ことばの案内・バッジ・見つからないページ
import { esc } from './util.mjs';
import { layout, btn, secHead } from './html.mjs';
import { mapFigure, venueCard, unknownCard, glossaryList } from './parts.mjs';

const back = '<p class="vhero__back"><a href="/"><span aria-hidden="true">←</span> トップへ</a></p>';

// ページのいちばん上。actions には、ページの中へ飛ぶボタンなどを入れられる
export function pageHero({ title, lead, extra = '', actions = '' }) {
  return `<section class="phero theme-night" aria-labelledby="p-title">
  <div class="phero__inner${extra ? ' phero__inner--map' : ''} wrap">
    <div class="phero__text">
      ${back}
      <h1 class="phero__title" id="p-title">${esc(title)}</h1>
      ${lead ? `<p class="phero__lead">${esc(lead)}</p>` : ''}
      ${actions ? `<div class="phero__actions">${actions}</div>` : ''}
    </div>
    ${extra}
  </div>
</section>
<div class="dawn${extra ? '' : ' dawn--short'}" aria-hidden="true"></div>`;
}

export function pageVenues(data) {
  const { home, venues } = data;
  const years = [];
  for (const v of venues) {
    const y = v.date.slice(0, 4);
    const g = years.find((x) => x.y === y);
    if (g) g.list.push(v);
    else years.push({ y, list: [v] });
  }
  const content = `${pageHero({ title: home.relay.title, lead: home.relay.lead, extra: mapFigure({ data, idPrefix: 'list' }) })}
<section class="sec theme-light vlist-sec" aria-label="灯火の一覧">
  <div class="wrap">
    ${years.map(({ y, list }) => `<h2 class="year">${y}</h2>
    <ol class="vlist" role="list">${list.map((v) => `<li class="vlist__item">${venueCard(v)}</li>`).join('')}</ol>`).join('\n    ')}
    <div class="vlist__unknown">${unknownCard(home, { level: 2 })}</div>
  </div>
</section>`;
  return layout({ data, title: home.relay.title, pagePath: '/venues/', bodyClass: 'page-venues', content });
}

export function pageWords(data) {
  const { home, glossary, site } = data;
  const content = `${pageHero({ title: home.words.title, lead: home.words.lead })}
<section class="sec theme-light" aria-label="ことばの一覧">
  <div class="wrap wrap--narrow">
    ${glossaryList(glossary)}
    ${site.links.oshikatsuWords ? `<p class="sec__foot">${btn({ href: site.links.oshikatsuWords, label: 'TOMA推し活部の用語集', kind: 'quiet' })}</p>` : ''}
  </div>
</section>`;
  return layout({ data, title: home.words.title, pagePath: '/words/', bodyClass: 'page-words', content });
}

export function pageBadge(data) {
  const { site } = data;
  const base = site.baseUrl ? site.baseUrl.replace(/\/$/, '') : 'https://（公開するURL）';
  const snippet = `<a href="${base}/"><img src="${base}/badge.svg" width="320" height="84" alt="${site.name}（次の灯火の案内）"></a>`;
  const textSnippet = `<a href="${base}/">${site.name}｜${site.tagline}</a>`;
  const copyRow = (target) => `<div class="copy-row"><button class="btn btn--ghost" type="button" data-copy="${target}">コードをコピー</button><span class="copy-status" role="status" aria-live="polite"></span></div>`;
  const content = `${pageHero({ title: 'バッジを貼る', lead: 'TOMA推し活部など、ほかのサイトからこのリレーを案内するためのバッジです。サイトが更新されると、次の灯火の日にちと場所も入れかわります。' })}
<section class="sec theme-light" aria-labelledby="b1">
  <div class="wrap wrap--narrow">
    ${secHead({ title: 'バッジで貼るとき', id: 'b1' })}
    <div class="badge-preview"><img src="/badge.svg" width="320" height="84" alt="バッジの見本"></div>
    <p class="badge-how">下のコードを、貼りたい場所に入れてください。</p>
    <pre class="code"><code id="badge-code">${esc(snippet)}</code></pre>
    ${copyRow('#badge-code')}
    <h3 class="sub-title">文字のリンクで貼るとき</h3>
    <pre class="code"><code id="text-code">${esc(textSnippet)}</code></pre>
    ${copyRow('#text-code')}
    ${site.baseUrl ? '' : '<p class="muted badge-note">公開するURLが決まると、コードの中の「（公開するURL）」が自動で入れかわります。</p>'}
  </div>
</section>`;
  return layout({ data, title: 'バッジを貼る', pagePath: '/badge/', bodyClass: 'page-badge', content });
}

export function page404(data) {
  const content = `<section class="nf theme-night" aria-labelledby="nf-title">
  <div class="wrap wrap--narrow">
    <p class="nf__mark" aria-hidden="true">?</p>
    <h1 class="nf__title" id="nf-title">この星は、まだ見つかりません。</h1>
    <p class="nf__lead">お探しのページは、移動したか、まだ用意されていないようです。</p>
    <div class="nf__btns">${btn({ href: '/', label: 'トップへもどる' })}${btn({ href: '/venues/', label: 'すべての灯火を見る', kind: 'ghost' })}</div>
  </div>
</section>`;
  return layout({ data, title: 'ページが見つかりません', pagePath: '/404.html', bodyClass: 'page-404', content });
}
