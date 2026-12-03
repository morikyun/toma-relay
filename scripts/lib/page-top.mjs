// トップページ：はじめての方が「なにが・いつ・どこで」をつかめる順に並べる
// 夜（物語）→ 夜明け → 朝（参加の入口）
import { esc } from './util.mjs';
import { layout, btn, secHead } from './html.mjs';
import { mapFigure, venueCard, unknownCard, mediaTile, glossaryList, orgList, ph, ytLite } from './parts.mjs';

export function pageTop(data) {
  const { site, home, venues, next, media, glossary } = data;
  const L = site.links;
  const bySlug = new Map(venues.map((v) => [v.slug, v]));
  const { hero: H, story: S, music: M, relay: R, people: P, join: J, words: W } = home;

  const hero = `<section class="hero theme-night" aria-labelledby="hero-title">
  <div class="hero__inner wrap">
    <div class="hero__text">
      <p class="eyebrow">${esc(H.eyebrow)}</p>
      <h1 class="hero__title" id="hero-title">${H.title.map((s) => `<span class="ln">${esc(s)}</span>`).join('')}</h1>
      <p class="hero__lead">${esc(H.lead)}</p>
      <div class="hero__ctas">
        ${next ? btn({ href: next.url, label: next.status === 'today' ? '今日の灯火へ' : '次の灯火へ' }) : btn({ href: '/venues/', label: 'すべての灯火を見る' })}
        ${btn({ href: '#story', label: 'はじまりの物語', kind: 'ghost' })}
      </div>
    </div>
    ${mapFigure({ data, idPrefix: 'top' })}
  </div>
</section>`;

  const story = `<section class="sec story theme-night" id="story" aria-labelledby="story-title">
  <div class="wrap wrap--narrow">
    ${secHead({ title: S.title, lead: S.lead, id: 'story-title' })}
    <ol class="beats" role="list">
      ${S.beats.map((b, i) => `<li class="beat reveal" style="--i:${i}"><p class="beat__word">${esc(b.word)}</p><p class="beat__text">${esc(b.text)}</p></li>`).join('\n      ')}
    </ol>
    <p class="sec__foot">${btn({ href: S.link.href, label: S.link.label, kind: 'quiet' })}</p>
  </div>
</section>`;

  const music = `<section class="sec music theme-night" id="music" aria-labelledby="music-title">
  <div class="music__inner wrap">
    <div class="music__text">
      ${secHead({ title: M.title, id: 'music-title' })}
      <p class="music__body">${esc(M.text)}</p>
      ${L.oshikatsuStart ? `<p class="music__more">${btn({ href: L.oshikatsuStart, label: '總水とおまを、もっと知る', kind: 'ghost' })}</p>` : ''}
    </div>
    <div class="music__media reveal">${M.youtubeId
      ? ytLite(M.youtubeId, M.videoTitle || [].concat(M.title).join(''))
        + (M.videoTitle ? `<p class="music__cap"><span class="music__song">${esc(M.videoTitle)}</span>${M.videoBy ? `<span class="music__by">${esc(M.videoBy)}</span>` : ''}</p>` : '')
      : ph(M.placeholder, 'YouTubeの動画IDを入れると、ここで再生できます')}</div>
  </div>
</section>`;

  const relay = `<section class="sec relay theme-light" id="relay" aria-labelledby="relay-title">
  <div class="wrap">
    ${secHead({ title: R.title, lead: R.lead, id: 'relay-title' })}
    <ol class="rtrack" role="list">
      ${venues.map((v) => `<li class="rtrack__item">${venueCard(v)}</li>`).join('\n      ')}
      <li class="rtrack__item">${unknownCard(home)}</li>
    </ol>
    <p class="sec__foot">${btn({ href: '/venues/', label: 'すべての灯火を見る', kind: 'quiet' })}</p>
  </div>
</section>`;

  const pinned = media.filter((m) => m.pinned).slice(0, 3);
  const people = `<section class="sec people theme-light" id="people" aria-labelledby="people-title">
  <div class="wrap">
    ${secHead({ title: P.title, lead: P.lead, id: 'people-title' })}
    <div class="pgrid">
      ${venues.map((v, i) => `<article class="pcard reveal" style="--i:${i}">
        <h3 class="pcard__place"><a href="${v.url}">${esc(v.place)}</a></h3>
        <p class="pcard__title">${esc(v.title)}</p>
        ${orgList(v.organizers)}
      </article>`).join('\n      ')}
    </div>
    ${pinned.length ? `<h3 class="sub-title">${esc(P.watchTitle)}</h3>
    <div class="media-grid">${pinned.map((m) => mediaTile(m, bySlug, { level: 4 })).join('')}</div>` : ''}
  </div>
</section>`;

  const resolve = (link) => (link === '@next' ? (next ? next.url : '/venues/') : L[link] || '');
  const join = `<section class="sec join theme-light" id="join" aria-labelledby="join-title">
  <div class="wrap">
    ${secHead({ title: J.title, lead: J.lead, id: 'join-title' })}
    <div class="jgrid">
      ${J.actions.map((a) => `<article class="jcard${a.feature ? ' jcard--feature' : ''}"${a.link === 'callForm' ? ' id="call"' : ''}>
        ${a.feature ? `<p class="jcard__kicker">${esc(home.unknown.title)}</p>` : ''}
        <h3 class="jcard__verb">${esc(a.verb)}</h3>
        <p class="jcard__text">${esc(a.text)}</p>
        ${btn({ href: resolve(a.link), label: a.cta, kind: a.feature ? 'primary' : 'ghost' })}
      </article>`).join('\n      ')}
    </div>
    <p class="sec__foot">${btn({ href: '/feedback/', label: '要望や情報を届ける', kind: 'quiet' })}</p>
  </div>
</section>`;

  const words = `<section class="sec words theme-light" id="words" aria-labelledby="words-title">
  <div class="wrap wrap--narrow">
    ${secHead({ title: W.title, lead: W.lead, id: 'words-title' })}
    ${glossaryList(glossary)}
    <p class="sec__foot">${btn({ href: '/words/', label: 'ことばの案内のページへ', kind: 'quiet' })}${L.oshikatsuWords ? btn({ href: L.oshikatsuWords, label: 'TOMA推し活部の用語集', kind: 'quiet' }) : ''}</p>
  </div>
</section>`;

  return layout({
    data,
    pagePath: '/',
    bodyClass: 'page-top',
    content: [hero, story, music, '<div class="dawn" aria-hidden="true"></div>', relay, people, join, words].join('\n'),
  });
}
