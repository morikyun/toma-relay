// 開催地ごとのページ（content/venues の1フォルダ＝1ページ）
// 日付が過ぎると「これからの案内」から「当日の記録」へ、並びが自動で切りかわる
import { esc, linkAttrs, fmtDate, fmtDateJa, timeText } from './util.mjs';
import { md } from './markdown.mjs';
import { layout, btn, secHead } from './html.mjs';
import { mapFigure, statusChip, mediaTile, orgList, relayNav, ph } from './parts.mjs';

const TICKET = {
  unknown: ['確認中', 'チケットの案内は、確認がとれしだい掲載します。'],
  before: ['販売前', ''],
  on_sale: ['販売中', ''],
  sold_out: ['完売', 'チケットは完売しました。'],
  closed: ['販売終了', 'チケットの販売は終了しました。'],
  none: ['チケット不要', 'チケットは必要ありません。'],
};

const pending = (text = '確認がとれしだい掲載します') => `<span class="muted">${text}</span>`;

export function pageVenue(v, data) {
  const { site, home, venues, next, media } = data;
  const L = site.links;
  const lit = v.status === 'lit';
  const T = v.tickets;
  const time = timeText(v.time);
  const bySlug = new Map(venues.map((x) => [x.slug, x]));
  // 買える券が1つなら販売ページへ、いくつかあるならこのページのチケット欄へ
  const buyHref = T.active.length + (T.url ? 1 : 0) > 1 ? '#tickets' : T.url || T.active[0]?.url || '';

  // ---- いちばん上（夜空） ----
  const ctas = [];
  if (lit) {
    if (v.report) ctas.push(btn({ href: '#report', label: '当日の記録を見る' }));
    if (next) ctas.push(btn({ href: next.url, label: '次の灯火へ', kind: v.report ? 'ghost' : 'primary' }));
  } else {
    if (T.status === 'on_sale') ctas.push(btn({ href: buyHref, label: 'チケットを買う' }));
    else if (T.status === 'before' || T.status === 'unknown') ctas.push(btn({ href: L.notify, label: '知らせを受け取る' }));
    ctas.push(btn({ href: '#info', label: '開催情報を見る', kind: ctas.length ? 'ghost' : 'primary' }));
  }
  const longTitle = [...v.title].length > 8;
  // 告知画像があるときは、日本地図と同じ場所に重ねて置き、ボタンで切りかえられるようにする。
  // はじめは地図。描き終わると、告知画像が横から入る（assets/site.js の 7。JavaScript がなくてもボタンで切りかえられる）
  const visualSrc = v.visual ? `${v.url}${encodeURIComponent(v.visual.src)}` : '';
  const heroMap = mapFigure({ data, idPrefix: 'v', highlight: v.slug, mini: true });
  const heroMedia = v.visual
    ? `<div class="vstage" data-stage>
      <div class="vstage__views">
        <div class="vstage__view vstage__view--map">${heroMap}</div>
        <figure class="vstage__view vstage__view--visual vvisual"><img src="${visualSrc}" alt="${esc(v.visual.alt)}" decoding="async"></figure>
      </div>
      <fieldset class="vswitch">
        <legend class="vh">表示の切りかえ</legend>
        <span class="vswitch__track">
          <label class="vswitch__opt"><input type="radio" name="vstage" value="map" checked>日本地図</label>
          <label class="vswitch__opt"><input type="radio" name="vstage" value="visual">告知画像</label>
        </span>
      </fieldset>
    </div>`
    : heroMap;
  const hero = `<section class="vhero theme-night" aria-labelledby="v-title">
  <div class="vhero__inner wrap">
    <div class="vhero__text">
      <p class="vhero__back"><a href="/venues/"><span aria-hidden="true">←</span> 灯火の道のり</a></p>
      <p class="vhero__meta">${statusChip(v)}<span>${esc(v.ordinalLabel)}</span></p>
      <p class="vhero__place">${esc(v.place)}${v.placeReading ? `<span class="vhero__place-r">${esc(v.placeReading)}</span>` : ''}</p>
      <h1 class="vhero__title${longTitle ? ' vhero__title--long' : ''}" id="v-title">${esc(v.title)}${v.titleReading ? `<span class="vhero__reading">${esc(v.titleReading)}</span>` : ''}</h1>
      ${v.subtitle ? `<p class="vhero__sub">${esc(v.subtitle)}</p>` : ''}
      <p class="vhero__when"><span class="vhero__date">${esc(v.dateLabel)}</span>${time ? `<span class="vhero__time">${esc(time)}</span>` : ''}</p>
      <p class="vhero__venue">${esc(v.venueName)}${v.address ? `<span class="vhero__addr">${esc(v.address)}</span>` : ''}</p>
      ${!lit && v.countdown ? `<p class="vhero__count" data-countdown="${v.date}">${esc(v.countdown)}</p>` : ''}
      ${!lit && T.status === 'before' && T.saleStart ? `<p class="vhero__sale">チケット販売開始　${esc(fmtDate(T.saleStart))}</p>` : ''}
      ${!lit && T.status === 'on_sale' && T.end ? `<p class="vhero__sale">チケット販売中　${esc(fmtDate(T.end))}まで</p>` : ''}
      ${!lit && T.status === 'closed' ? '<p class="vhero__sale">チケットの販売は終了しました</p>' : ''}
      ${!lit && T.status === 'sold_out' ? '<p class="vhero__sale">チケットは完売しました</p>' : ''}
      <p class="vhero__lead">${esc(v.lead)}</p>
      <div class="vhero__ctas">${ctas.join('')}</div>
    </div>
    ${heroMedia}
  </div>
  <div class="wrap">${relayNav(v, home, { compact: true })}</div>
</section>`;

  // ---- 中身のセクション ----
  const S = {};
  const R = v.report;
  if (lit && R) {
    S.report = ['当日の記録', '記録', `<div class="report">
    ${R.numbers.length ? `<ul class="nums" role="list">${R.numbers.map((n) => `<li class="num"><span class="num__value">${esc(n.value)}<span class="num__unit">${esc(n.unit)}</span></span><span class="num__label">${esc(n.label)}</span></li>`).join('')}</ul>` : ''}
    ${R.summary ? `<p class="report__summary">${esc(R.summary)}</p>` : ''}
    ${R.gallery.length ? `<div class="gallery">${R.gallery.map((g) => `<figure class="gallery__item">${g.src ? `<img src="${v.url}${encodeURIComponent(g.src)}" alt="${esc(g.alt)}" loading="lazy" decoding="async">` : ph(g.alt, '写っている方の掲載の同意を確認してから')}${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
    ${R.voices.length
      ? `<ul class="voices" role="list">${R.voices.map((x) => `<li class="voice"><p class="voice__text">${esc(x.text)}</p>${x.by ? `<p class="voice__by">${esc(x.by)}</p>` : ''}</li>`).join('')}</ul>`
      : '<p class="report__note">参加した方の声は、掲載の同意をいただいたものから載せていきます。</p>'}
  </div>`];
  } else if (lit) {
    // 開催日を過ぎたのに、まだ記録（report）が入っていないとき
    S.report = ['当日の記録', '記録', `<div class="report"><p class="report__note">この日の記録は、まとまりしだい、ここに載せていきます。</p></div>`];
  }

  const rows = [
    ['日にち', esc(v.dateLabel)],
    ['時間', time ? esc(time) : lit ? '' : pending()],
    ['会場', `${v.venueUrl ? `<a${linkAttrs(v.venueUrl)}>${esc(v.venueName)}<span class="ext" aria-hidden="true">↗</span></a>` : esc(v.venueName)}${v.address ? `<br><span class="muted">${esc(v.address)}</span>` : ''}`],
    ['主催', esc(v.host)],
    ['出演', esc(v.performers.map((p) => (p.note ? `${p.name}（${p.note}）` : p.name)).join('、'))],
    ['内容', v.program.length ? `<ul class="plain-list">${v.program.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : lit ? '' : pending()],
    ['関連イベント', v.events.length
      ? `<ul class="plain-list">${v.events.map((e) => `<li><a href="#events">${esc(fmtDateJa(e.date).replace(/^\d+年/, ''))}　${esc(e.title)}</a>${e.rel ? `<span class="muted">（${esc(e.rel)}）</span>` : ''}</li>`).join('')}</ul>`
      : ''],
  ].filter(([, val]) => val);
  S.info = [lit ? '開催の記録' : '開催情報', '開催情報', `<dl class="facts">${rows.map(([k, val]) => `<div class="facts__row"><dt>${k}</dt><dd>${val}</dd></div>`).join('')}</dl>`];

  if (!lit) {
    const [tLabel, tDefault] = TICKET[T.status] || TICKET.unknown;
    const selling = T.status === 'on_sale';
    const tBtns = [
      selling && T.url ? btn({ href: T.url, label: 'チケットを買う' }) : '',
      T.status === 'before' || T.status === 'unknown' ? btn({ href: L.notify, label: '販売の知らせを受け取る', kind: 'ghost' }) : '',
    ].join('');
    const tItems = selling && T.active.length
      ? `<ul class="tlist" role="list">${T.active.map((x) => `<li class="titem">
      <div class="titem__text"><p class="titem__label">${esc(x.label)}</p>${x.price ? `<p class="titem__price">${esc(x.price)}</p>` : ''}${x.note ? `<p class="titem__sub">${esc(x.note)}</p>` : ''}${x.until ? `<p class="titem__sub">${esc(fmtDateJa(x.until))}まで</p>` : ''}</div>
      ${btn({ href: x.url, label: '購入ページへ', cls: 'titem__btn' })}
    </li>`).join('')}</ul>`
      : '';
    // 日付で自動的に販売終了になったときは、販売中の案内（note）を出さない
    const tNote = T.autoClosed ? tDefault : T.note || tDefault;
    S.tickets = ['チケット', 'チケット', `<div class="ticket ticket--${T.status}">
    <p class="ticket__status"><span class="chip chip--ticket">${tLabel}</span></p>
    ${T.status === 'before' && T.saleStart ? `<p class="ticket__when">販売開始 <strong>${esc(fmtDateJa(T.saleStart))}</strong></p>` : ''}
    ${selling && T.end ? `<p class="ticket__when">販売は <strong>${esc(fmtDateJa(T.end))}</strong> まで</p>` : ''}
    ${T.price ? `<p class="ticket__price">${esc(T.price)}</p>` : ''}
    ${tItems}
    ${tNote ? `<p class="ticket__note">${esc(tNote)}</p>` : ''}
    ${tBtns ? `<div class="ticket__btns">${tBtns}</div>` : ''}
  </div>`];
  }

  if (v.performers.some((p) => p.profile)) {
    S.artists = ['出演者', '出演', `<div class="artists">${v.performers.map((p) => `<article class="artist">
      <h3 class="artist__name">${esc(p.name)}${p.reading ? `<span class="artist__reading">${esc(p.reading)}</span>` : ''}</h3>
      ${p.note ? `<p class="artist__note">${esc(p.note)}</p>` : ''}
      ${p.profile ? `<p class="artist__profile">${esc(p.profile)}</p>` : ''}
    </article>`).join('')}</div>`];
  }

  if (v.events.length) {
    const EV_STATE = { open: '受付中', closed: '受付終了', past: '終わりました' };
    S.events = ['関連イベント', '関連イベント', `<div class="events">${v.events.map((e) => {
      // 申し込みの案内（「残りわずか」など）は、受付中のあいだだけ出す
      const rows = [
        ['料金', e.price],
        ['申し込み', e.state === 'open' ? e.apply || (e.until ? `${fmtDateJa(e.until)}まで` : '') : ''],
      ].filter(([, val]) => val);
      return `<article class="event event--${e.state}">
      <p class="event__meta">${e.rel ? `<span class="chip chip--rel">${esc(e.rel)}</span>` : ''}<span class="event__date">${esc(e.dateLabel)}</span>${e.time ? `<span class="event__time">${esc(e.time)}</span>` : ''}${e.until || e.state === 'past' ? `<span class="chip chip--state">${EV_STATE[e.state]}</span>` : ''}</p>
      <h3 class="event__title">${esc(e.title)}</h3>
      ${e.lead ? `<p class="event__lead">${esc(e.lead)}</p>` : ''}
      ${e.places.length ? `<ol class="route" role="list" aria-label="まわるところ">${e.places.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
      ${rows.length ? `<dl class="facts facts--compact">${rows.map(([k, val]) => `<div class="facts__row"><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>` : ''}
      ${e.note ? `<p class="event__note">${esc(e.note)}</p>` : ''}
      ${e.url && e.state === 'open' ? `<div class="event__btns">${btn({ href: e.url, label: e.cta || 'くわしく見る・申し込む' })}</div>` : ''}
    </article>`;
    }).join('')}</div>`];
  }

  S.story = [lit ? '物語' : 'この灯火の物語', '物語', v.story.trim() ? `<div class="prose">${md(v.story)}</div>` : pending('この灯火の物語は、準備中です。')];

  const help = home.join.actions.find((a) => a.link === 'volunteerForm');
  S.people = ['灯す人たち', '灯す人', `${orgList(v.organizers)}
    ${!lit && help ? `<div class="vsec__cta"><p>${esc(help.text)}</p>${btn({ href: L.volunteerForm, label: help.cta, kind: 'ghost' })}</div>` : ''}`];

  const items = [
    ...v.videos.map((x) => ({ kind: 'video', title: x.title || `${v.displayName}の動画`, by: x.by, youtubeId: x.youtubeId, url: '', venue: '' })),
    ...v.links.map((l) => ({ kind: 'link', title: l.label, by: '', url: l.url, visual: l.label, venue: '' })),
    ...media.filter((m) => m.venue === v.slug).map((m) => ({ ...m, venue: '' })),
  ];
  if (items.length) S.media = ['見る・読む', '見る・読む', `<div class="media-grid">${items.map((m) => mediaTile(m, bySlug)).join('')}</div>`];

  if (!lit) {
    const q = v.access.mapQuery || v.venueName;
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
    S.access = ['アクセス', 'アクセス', `<dl class="facts">
      <div class="facts__row"><dt>会場</dt><dd>${esc(v.venueName)}</dd></div>
      ${v.address ? `<div class="facts__row"><dt>所在地</dt><dd>${esc(v.address)}</dd></div>` : ''}
    </dl>
    ${v.access.notes.length ? `<ul class="notes">${v.access.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : `<p class="access__note">${pending('駐車場や、最寄り駅からの道順は、確認がとれしだい掲載します。')}</p>`}
    <div class="access__btns">${btn({ href: mapUrl, label: '地図アプリで開く', kind: 'ghost' })}${v.venueUrl ? btn({ href: v.venueUrl, label: '会場の公式サイト', kind: 'quiet' }) : ''}</div>`];
    if (v.faq.length) {
      S.faq = ['よくある質問', '質問', `<div class="faq">${v.faq.map((f) => `<details class="faq__item"><summary class="faq__q"><span>${esc(f.q)}</span><span class="gl__toggle" aria-hidden="true"></span></summary><div class="faq__a">${md(f.a)}</div></details>`).join('')}</div>`];
    }
  }

  const order = lit
    ? ['report', 'info', 'artists', 'events', 'story', 'people', 'media']
    : ['info', 'artists', 'tickets', 'events', 'story', 'people', 'media', 'access', 'faq'];
  const list = order.filter((id) => S[id]).map((id) => ({ id, title: S[id][0], nav: S[id][1], body: S[id][2] }));

  const subnav = `<nav class="subnav" aria-label="このページの中">
  <div class="wrap"><ul class="subnav__list" role="list">${list.map((s) => `<li><a class="subnav__link" href="#${s.id}">${esc(s.nav)}</a></li>`).join('')}</ul></div>
</nav>`;

  const sections = list.map((s, i) => `<section class="vsec${i % 2 ? ' vsec--alt' : ''}" id="${s.id}" aria-labelledby="${s.id}-title">
  <div class="wrap wrap--narrow">
    ${secHead({ title: s.title, id: `${s.id}-title` })}
    ${s.body}
  </div>
</section>`).join('\n');

  const end = `<section class="vsec vsec--end" aria-labelledby="end-title">
  <div class="wrap">
    <h2 class="vsec__endtitle" id="end-title">リレーは、つづいていきます。</h2>
    ${relayNav(v, home)}
    <p class="sec__foot">${btn({ href: '/venues/', label: 'すべての灯火を見る', kind: 'quiet' })}</p>
  </div>
</section>`;

  return layout({
    data,
    title: v.displayName,
    description: `${v.dateLabel}　${v.venueName}。${v.lead}`,
    pagePath: v.url,
    image: visualSrc,
    bodyClass: `page-venue is-${v.status}`,
    content: [hero, '<div class="dawn" aria-hidden="true"></div>', subnav, sections, end].join('\n'),
    hideNext: !!next && next.slug === v.slug,
  });
}
