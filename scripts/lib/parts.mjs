// いくつかのページで使いまわす部品
import { esc, linkAttrs } from './util.mjs';
import { renderMap } from './map.mjs';
import { md } from './markdown.mjs';

export const statusChip = (v) => `<span class="chip chip--${v.status}">${esc(v.statusLabel)}</span>`;

// 画像が入る場所（何を入れるかを書いておく）
export const ph = (label, hint = '') =>
  `<div class="ph" role="img" aria-label="${esc(label)}（画像が入る場所）"><span class="ph__label">${esc(label)}</span>${hint ? `<span class="ph__hint">${esc(hint)}</span>` : ''}</div>`;

export function mapFigure({ data, idPrefix, highlight = null, mini = false }) {
  const { venues, home } = data;
  const opts = { venues, highlight, unknownHref: '/#call', unknownAria: `${home.unknown.title}呼びたい声を送る` };
  const svgs = mini
    ? renderMap({ ...opts, width: 380, idPrefix: `${idPrefix}m`, cls: 'map__svg' })
    : renderMap({ ...opts, width: 560, idPrefix: `${idPrefix}w`, cls: 'map__svg map__svg--wide' })
      + renderMap({ ...opts, width: 380, idPrefix: `${idPrefix}n`, cls: 'map__svg map__svg--narrow' });
  return `<figure class="map${mini ? ' map--mini' : ''}${highlight ? ' map--hl' : ''}">
  <div class="map__stage">${svgs}</div>
  <figcaption class="map__cap">
    <ul class="map__legend" role="list">
      <li><span class="lg lg--lit" aria-hidden="true"></span>灯った</li>
      <li><span class="lg lg--next" aria-hidden="true"></span>次の灯火</li>
      <li><span class="lg lg--upcoming" aria-hidden="true"></span>これから</li>
    </ul>
    <p class="map__note">星にふれると、その土地のページへ</p>
  </figcaption>
</figure>`;
}

export function venueCard(v, { level = 3 } = {}) {
  const h = `h${level}`;
  const hot = v.status === 'next' || v.status === 'today';
  return `<article class="rcard rcard--${v.status}">
  <p class="rcard__meta">${statusChip(v)}<span class="rcard__ord">${esc(v.ordinalLabel)}</span></p>
  <${h} class="rcard__place"><a class="rcard__link" href="${v.url}">${esc(v.place)}</a></${h}>
  <p class="rcard__title">${esc(v.title)}</p>
  <p class="rcard__date">${esc(v.dateLabel)}</p>
  <p class="rcard__venue">${esc(v.venueName)}</p>
  ${hot && v.countdown ? `<p class="rcard__count" data-countdown="${v.date}">${esc(v.countdown)}</p>` : ''}
  <p class="rcard__go" aria-hidden="true">${v.status === 'lit' ? '記録を見る' : 'くわしく見る'}<span class="arr">→</span></p>
</article>`;
}

export function unknownCard(home, { level = 3 } = {}) {
  const h = `h${level}`;
  return `<article class="rcard rcard--unknown">
  <p class="rcard__q" aria-hidden="true">?</p>
  <${h} class="rcard__utitle">${esc(home.unknown.title)}</${h}>
  <p class="rcard__text">${esc(home.unknown.text)}</p>
  <p class="rcard__go"><a class="rcard__link" href="/#call">呼びたい声を送る<span class="arr" aria-hidden="true">→</span></a></p>
</article>`;
}

export const ytLite = (id, title) =>
  `<button class="yt" type="button" data-yt="${esc(id)}" aria-label="動画を再生：${esc(title)}"><img src="https://i.ytimg.com/vi/${esc(id)}/hqdefault.jpg" alt="" loading="lazy" decoding="async" width="480" height="360"><span class="yt__play" aria-hidden="true"></span></button>`;

const KIND = { blog: 'ブログ', video: '動画', link: 'リンク' };

export function mediaTile(m, bySlug, { level = 3 } = {}) {
  const v = m.venue ? bySlug.get(m.venue) : null;
  const h = `h${level}`;
  const visual = m.youtubeId
    ? ytLite(m.youtubeId, m.title)
    : m.kind === 'video'
      ? ph('動画が入ります', 'YouTubeの動画IDを入れると、ここで再生できます')
      : `<div class="mtile__card" aria-hidden="true"><span class="mtile__cardtext">${esc(m.visual || m.title)}</span></div>`;
  return `<article class="mtile mtile--${esc(m.kind)}">
  <div class="mtile__visual">${visual}</div>
  <div class="mtile__body">
    <p class="mtile__kind">${KIND[m.kind] || ''}${v ? `<span class="mtile__venue">${esc(v.place)}</span>` : ''}</p>
    <${h} class="mtile__title">${esc(m.title)}</${h}>
    ${m.by ? `<p class="mtile__by">${esc(m.by)}</p>` : ''}
    ${m.url ? `<a class="mtile__link"${linkAttrs(m.url)}>${m.kind === 'blog' ? '記事を読む' : m.youtubeId ? 'YouTubeで見る' : 'ひらく'}<span class="arr" aria-hidden="true">↗</span></a>` : ''}
  </div>
</article>`;
}

export function glossaryList(items) {
  return `<div class="glossary">${items.map((g) => {
    const head = `<span class="gl__term">${esc(g.term)}</span>${g.reading ? `<span class="gl__reading">${esc(g.reading)}</span>` : ''}<span class="gl__short">${esc(g.short)}</span>`;
    return g.more
      ? `<details class="gl"><summary class="gl__sum">${head}<span class="gl__toggle" aria-hidden="true"></span></summary><div class="gl__more">${md(g.more)}</div></details>`
      : `<div class="gl gl--plain"><div class="gl__sum">${head}</div></div>`;
  }).join('\n')}</div>`;
}

// お名前にリンクがあれば、その人のページへ（↗ は別のタブで開く目印）
const nameLink = (name, url) => (url ? `<a${linkAttrs(url)}>${esc(name)}<span class="ext" aria-hidden="true">↗</span></a>` : esc(name));

export function orgList(orgs) {
  if (!orgs.length) return '<p class="muted">準備しているメンバーは、確認がとれしだい掲載します。</p>';
  return `<ul class="orglist" role="list">${orgs.map((o) =>
    `<li class="org"><span class="org__name">${nameLink(o.name, o.url)}</span>${o.role ? `<span class="org__role">${esc(o.role)}</span>` : ''}${o.members?.length ? `<span class="org__members">${o.members.map((m) => `<span class="org__member">${nameLink(m.name, m.url)}</span>`).join('、')}</span>` : ''}</li>`).join('')}</ul>`;
}

// 前の灯火・続く灯火への案内
export function relayNav(v, home, { compact = false } = {}) {
  const item = (dir, t, side) =>
    `<a class="rnav rnav--${side}" href="${t.url}"><span class="rnav__dir">${dir}</span><span class="rnav__name">${esc(t.displayName)}</span>${compact ? '' : `<span class="rnav__date">${esc(t.dateLabel)}</span>`}</a>`;
  const prev = v.prev
    ? item('<span aria-hidden="true">←</span> 前の灯火', v.prev, 'prev')
    : '<div class="rnav rnav--prev rnav--edge"><span class="rnav__dir">はじまりの灯火</span><span class="rnav__name">ここから、リレーが始まりました</span></div>';
  const next = v.next
    ? item('続く灯火 <span aria-hidden="true">→</span>', v.next, 'next')
    : `<a class="rnav rnav--next rnav--edge" href="/#call"><span class="rnav__dir">続く灯火 <span aria-hidden="true">→</span></span><span class="rnav__name">${esc(home.unknown.short)}</span></a>`;
  return `<nav class="relaynav${compact ? ' relaynav--compact' : ''}" aria-label="灯火のつながり">${prev}${next}</nav>`;
}
