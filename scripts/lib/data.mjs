// content/ の中身を読みこみ、たしかめて、ページづくりに使える形にする
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { parseDate, fmtDate, daysBetween, countdownText, isHttpsUrl } from './util.mjs';

export const TICKET_STATUS = ['unknown', 'before', 'on_sale', 'sold_out', 'closed', 'none'];
const STATUS_LABEL = { lit: '灯った', today: '今日、灯る', next: '次の灯火', upcoming: 'これから' };
const MEDIA_KIND = ['blog', 'video', 'link'];
export const PHOTO_EXT = /\.(jpe?g|png|webp|avif|gif)$/i;
const YT = /^[A-Za-z0-9_-]{11}$/;

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const arr = (v) => (Array.isArray(v) ? v : []);

async function readJson(file, rel, errors) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    errors.push(`${rel}: ファイルが見つかりません。`);
    return null;
  }
  try {
    return JSON.parse(text.replace(/^﻿/, ''));
  } catch (e) {
    const byLine = /line (\d+)/.exec(e.message);
    const byPos = /position (\d+)/.exec(e.message);
    const line = byLine ? +byLine[1] : byPos ? text.slice(0, +byPos[1]).split('\n').length : null;
    errors.push(`${rel}: 書き方に誤りがあります${line ? `（${line}行目のあたり）` : ''}。カンマ「,」の付けすぎ・付け忘れや、「"」の閉じ忘れがないか見てください。`);
    return null;
  }
}

function checkUrl(u, label, rel, errors) {
  if (u && !isHttpsUrl(u)) errors.push(`${rel}: ${label}のURLは「https://」から始まる形で書いてください（今は「${u}」）。`);
}

// site.json のリンクは、このサイトの中のページ（「/」から始まる。例：/feedback/#call）でもよい
function checkLink(u, label, rel, errors) {
  if (u && !isHttpsUrl(u) && !/^\/(?!\/)[^\s"'<>]*$/.test(u)) errors.push(`${rel}: ${label}は「https://」から始まるURLか、「/」から始まるこのサイトの中のページで書いてください（今は「${u}」）。`);
}

function normalizeVenue(raw, slug, rel, files, errors, warnings) {
  const v = {
    slug,
    place: str(raw.place),
    placeReading: str(raw.placeReading),
    title: str(raw.title),
    titleReading: str(raw.titleReading),
    subtitle: str(raw.subtitle),
    date: str(raw.date),
    dateNote: str(raw.dateNote),
    time: { open: str(raw.time?.open), start: str(raw.time?.start), end: str(raw.time?.end) },
    venueName: str(raw.venueName),
    address: str(raw.address),
    venueUrl: str(raw.venueUrl),
    coords: { lat: raw.coords?.lat, lng: raw.coords?.lng },
    lead: str(raw.lead),
    host: str(raw.host),
    // 出演：名前だけ（"總水とおま"）でも、紹介つき（{ "name", "reading", "note", "profile" }）でも書ける
    performers: arr(raw.performers)
      .map((p) => (typeof p === 'string'
        ? { name: str(p), reading: '', note: '', profile: '' }
        : { name: str(p?.name), reading: str(p?.reading), note: str(p?.note), profile: str(p?.profile) }))
      .filter((p) => p.name),
    program: arr(raw.program).map(str).filter(Boolean),
    organizers: arr(raw.organizers)
      .map((o) => ({ name: str(o?.name), role: str(o?.role), url: str(o?.url), members: arr(o?.members).map(str).filter(Boolean) }))
      .filter((o) => o.name),
    tickets: {
      status: str(raw.tickets?.status) || 'unknown',
      saleStart: str(raw.tickets?.saleStart),
      saleEnd: str(raw.tickets?.saleEnd),
      url: str(raw.tickets?.url),
      price: str(raw.tickets?.price),
      note: str(raw.tickets?.note),
      // 券の種類が複数あるとき（一般・会員向けなど）。until を過ぎた券は自動で隠れる
      items: arr(raw.tickets?.items)
        .map((x) => ({ label: str(x?.label), price: str(x?.price), note: str(x?.note), until: str(x?.until), url: str(x?.url) }))
        .filter((x) => x.label || x.url),
    },
    // 告知画像（フライヤーなど）。あるときは、ページのいちばん上に大きく出る
    visual: str(raw.visual?.src) ? { src: str(raw.visual.src), alt: str(raw.visual.alt) } : null,
    // 前夜祭・ツアーなど、あわせて開かれる会
    events: arr(raw.events)
      .map((e) => ({
        title: str(e?.title), date: str(e?.date), time: str(e?.time), lead: str(e?.lead),
        places: arr(e?.places).map(str).filter(Boolean), price: str(e?.price), apply: str(e?.apply),
        note: str(e?.note), until: str(e?.until), url: str(e?.url), cta: str(e?.cta),
      }))
      .filter((e) => e.title || e.date),
    links: arr(raw.links).map((l) => ({ label: str(l?.label), url: str(l?.url) })).filter((l) => l.label && l.url),
    videos: arr(raw.videos).map((x) => ({ youtubeId: str(x?.youtubeId), title: str(x?.title), by: str(x?.by) })).filter((x) => x.youtubeId || x.title),
    access: { mapQuery: str(raw.access?.mapQuery), notes: arr(raw.access?.notes).map(str).filter(Boolean) },
    faq: arr(raw.faq).map((f) => ({ q: str(f?.q), a: str(f?.a) })).filter((f) => f.q),
    report: raw.report
      ? {
          summary: str(raw.report.summary),
          numbers: arr(raw.report.numbers).map((n) => ({ value: String(n?.value ?? '').trim(), unit: str(n?.unit), label: str(n?.label) })).filter((n) => n.value),
          gallery: arr(raw.report.gallery).map((g) => ({ src: str(g?.src), alt: str(g?.alt), caption: str(g?.caption) })),
          voices: arr(raw.report.voices).map((x) => ({ text: str(x?.text), by: str(x?.by) })).filter((x) => x.text),
        }
      : null,
  };

  if (raw.slug && raw.slug !== slug) errors.push(`${rel}: slug（${raw.slug}）がフォルダ名（${slug}）と違います。slug の行は消すか、フォルダ名と同じにしてください。`);
  const required = [['place', '地名（place）'], ['title', '会の名前（title）'], ['date', '日にち（date）'], ['venueName', '会場名（venueName）'], ['lead', 'ひとことの紹介（lead）']];
  for (const [k, label] of required) if (!v[k]) errors.push(`${rel}: ${label}が空です。`);
  if (v.date && !parseDate(v.date)) errors.push(`${rel}: 日にち「${v.date}」は「2027-07-07」のように、年-月-日の形で書いてください。`);
  if (parseDate(v.date) && slug.slice(0, 4) !== v.date.slice(0, 4)) warnings.push(`${rel}: フォルダ名の年（${slug.slice(0, 4)}）と、日にちの年（${v.date.slice(0, 4)}）が違います。`);
  const { lat, lng } = v.coords;
  if (typeof lat !== 'number' || typeof lng !== 'number' || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    errors.push(`${rel}: 地図の位置（coords）の lat（緯度）と lng（経度）を数字で書いてください（例: "lat": 34.227, "lng": 135.169）。`);
  }
  for (const [k, val] of Object.entries(v.time)) {
    if (val && !/^\d{1,2}:\d{2}$/.test(val)) errors.push(`${rel}: 時間（time.${k}）は「14:00」のような形で書いてください。`);
  }
  if (!TICKET_STATUS.includes(v.tickets.status)) errors.push(`${rel}: チケットの状態（tickets.status）は ${TICKET_STATUS.join(' / ')} のどれかにしてください。`);
  if (v.tickets.status === 'on_sale' && !v.tickets.url && !v.tickets.items.length) {
    errors.push(`${rel}: チケット販売中（on_sale）のときは、販売ページのURL（tickets.url）か、券の一覧（tickets.items）を入れてください。`);
  }
  if (v.tickets.saleStart && !parseDate(v.tickets.saleStart)) errors.push(`${rel}: 販売開始日（tickets.saleStart）は「2027-03-26」のような形で書いてください。`);
  if (v.tickets.saleEnd && !parseDate(v.tickets.saleEnd)) errors.push(`${rel}: 販売終了日（tickets.saleEnd）は「2026-12-25」のような形で書いてください。`);
  checkUrl(v.venueUrl, '会場の公式サイト（venueUrl）', rel, errors);
  checkUrl(v.tickets.url, 'チケット（tickets.url）', rel, errors);
  v.tickets.items.forEach((x, i) => {
    const name = x.label ? `チケット「${x.label}」` : `チケットの${i + 1}番目（tickets.items）`;
    if (!x.label) errors.push(`${rel}: ${name}に、券の名前（label）を入れてください。`);
    if (!x.url) errors.push(`${rel}: ${name}に、販売ページのURL（url）を入れてください。`);
    checkUrl(x.url, name, rel, errors);
    if (x.until && !parseDate(x.until)) errors.push(`${rel}: ${name}の販売終了日（until）は「2026-12-19」のような形で書いてください。`);
  });
  v.links.forEach((l) => checkUrl(l.url, `リンク「${l.label}」`, rel, errors));
  v.organizers.forEach((o) => checkUrl(o.url, `「${o.name}」`, rel, errors));
  v.videos.forEach((x) => {
    if (x.youtubeId && !YT.test(x.youtubeId)) errors.push(`${rel}: YouTube の動画ID「${x.youtubeId}」は11文字です。URLの「v=」のあとの11文字だけを入れてください。`);
  });
  if (v.visual) {
    const g = v.visual;
    if (!g.alt) errors.push(`${rel}: 告知画像の説明（visual の alt）が空です。何が写っているか、どんな文字が入っているかを短く書いてください。`);
    if (!PHOTO_EXT.test(g.src)) errors.push(`${rel}: 告知画像「${g.src}」は jpg / png / webp のどれかにしてください。`);
    else if (!files.includes(g.src)) errors.push(`${rel}: 告知画像「${g.src}」が、このフォルダの中に見つかりません。`);
  }
  v.events.forEach((e, i) => {
    const name = e.title ? `関連イベント「${e.title}」` : `関連イベントの${i + 1}番目（events）`;
    if (!e.title) errors.push(`${rel}: ${name}に、名前（title）を入れてください。`);
    if (!parseDate(e.date)) errors.push(`${rel}: ${name}の日にち（date）は「2027-01-10」のような形で書いてください。`);
    if (e.until && !parseDate(e.until)) errors.push(`${rel}: ${name}の申し込み締め切り（until）は「2027-01-10」のような形で書いてください。`);
    checkUrl(e.url, name, rel, errors);
  });
  v.report?.gallery.forEach((g) => {
    if (!g.alt) errors.push(`${rel}: 写真の説明（report.gallery の alt）が空です。何が写っているかを短く書いてください。`);
    if (g.src && !PHOTO_EXT.test(g.src)) errors.push(`${rel}: 写真「${g.src}」は jpg / png / webp のどれかにしてください。`);
    else if (g.src && !files.includes(g.src)) errors.push(`${rel}: 写真「${g.src}」が、このフォルダの中に見つかりません。`);
  });
  return v;
}

export async function loadAll(root, today) {
  const errors = [];
  const warnings = [];
  const C = (...p) => path.join(root, 'content', ...p);
  const site = (await readJson(C('site.json'), 'content/site.json', errors)) || {};
  const home = (await readJson(C('home.json'), 'content/home.json', errors)) || {};
  const glossaryRaw = (await readJson(C('glossary.json'), 'content/glossary.json', errors)) || [];
  const mediaRaw = (await readJson(C('media.json'), 'content/media.json', errors)) || [];
  const peopleRaw = (await readJson(C('people.json'), 'content/people.json', errors)) || [];

  site.links = site.links || {};
  for (const [k, u] of Object.entries(site.links)) checkLink(u, `links.${k}`, 'content/site.json', errors);
  if (site.baseUrl && !isHttpsUrl(site.baseUrl)) errors.push('content/site.json: baseUrl は「https://」から始まる形で書いてください。');

  const venues = [];
  let entries = [];
  try {
    entries = await readdir(C('venues'), { withFileTypes: true });
  } catch {
    errors.push('content/venues: フォルダが見つかりません。');
  }
  for (const ent of entries) {
    if (!ent.isDirectory() || /^[_.]/.test(ent.name)) continue;
    const rel = `content/venues/${ent.name}`;
    if (!/^\d{4}-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(ent.name)) {
      errors.push(`${rel}: フォルダ名は「年-ローマ字」の形にしてください（例: 2027-wakayama）。使えるのは、小文字の英字・数字・ハイフンです。`);
      continue;
    }
    const dir = C('venues', ent.name);
    const files = await readdir(dir);
    const raw = await readJson(path.join(dir, 'venue.json'), `${rel}/venue.json`, errors);
    if (!raw) continue;
    const v = normalizeVenue(raw, ent.name, `${rel}/venue.json`, files, errors, warnings);
    v.story = files.includes('story.md') ? await readFile(path.join(dir, 'story.md'), 'utf8') : '';
    v.photos = files.filter((f) => PHOTO_EXT.test(f));
    venues.push(v);
  }

  // 日付の順に並べ、今日を基準に「灯った／次の灯火／これから」を決める
  venues.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.slug.localeCompare(b.slug)));
  const nextIdx = venues.findIndex((v) => v.date >= today);
  venues.forEach((v, i) => {
    v.ordinal = i + 1;
    v.ordinalLabel = i + 1 < 10 ? `${i + 1}つ目の灯火` : `${i + 1}番目の灯火`;
    v.status = v.date < today ? 'lit' : i === nextIdx ? (v.date === today ? 'today' : 'next') : 'upcoming';
    v.statusLabel = STATUS_LABEL[v.status];
    v.dateLabel = fmtDate(v.date, { note: v.dateNote });
    v.dateYMD = fmtDate(v.date, { weekday: false });
    v.dateMD = fmtDate(v.date, { year: false, weekday: false });
    v.days = daysBetween(today, v.date);
    v.countdown = v.status === 'lit' ? '' : countdownText(v.days);
    v.url = `/venues/${v.slug}/`;
    v.displayName = v.title.includes('「') ? `${v.place} ${v.title}` : `${v.place}「${v.title}」`;
    v.prev = venues[i - 1] || null;
    v.next = venues[i + 1] || null;

    // チケット：販売終了日を過ぎた券は隠し、どれも買えなくなったら「販売終了」にする
    const T = v.tickets;
    T.active = T.items.filter((x) => !x.until || x.until >= today);
    T.end = T.saleEnd || (T.items.length && T.items.every((x) => x.until) ? T.items.map((x) => x.until).sort().at(-1) : '');
    T.autoClosed = T.status === 'on_sale' && ((T.end && T.end < today) || (T.items.length > 0 && !T.active.length && !T.url));
    if (T.autoClosed) T.status = 'closed';

    // 関連イベント：日付で「受付中／受付終了／終わりました」が切りかわる
    const REL = { '-1': '前日', 0: '同じ日', 1: '翌日' };
    v.events.forEach((e) => {
      e.state = e.date < today ? 'past' : e.until && e.until < today ? 'closed' : 'open';
      e.rel = REL[daysBetween(v.date, e.date)] || '';
      e.dateLabel = fmtDate(e.date);
    });
    v.events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  });

  // 人のリンク：people.json に書いた名前は、どの開催地の発起人・運営メンバーでも自動でリンクになる
  const linkOf = new Map();
  arr(peopleRaw).forEach((p, i) => {
    const name = str(p?.name);
    const url = str(p?.url);
    const rel = `content/people.json（${i + 1}番目「${name || '名前なし'}」）`;
    if (!name || !url) errors.push(`${rel}: name（お名前）と url（リンク）を両方入れてください。`);
    checkUrl(url, 'url', rel, errors);
    if (linkOf.has(name)) errors.push(`${rel}: 「${name}」はもう書かれています。1つにまとめてください。`);
    else if (name && url) linkOf.set(name, url);
  });
  const named = new Set();
  venues.forEach((v) => v.organizers.forEach((o) => {
    named.add(o.name);
    if (!o.url) o.url = linkOf.get(o.name) || '';
    o.members = o.members.map((name) => {
      named.add(name);
      return { name, url: linkOf.get(name) || '' };
    });
  }));
  for (const name of linkOf.keys()) {
    if (!named.has(name)) warnings.push(`content/people.json: 「${name}」は、どの開催地の発起人・運営メンバーにも見つかりません。venue.json と同じ書き方（「さん」まで）か確かめてください。`);
  }

  const glossary = arr(glossaryRaw).map((g, i) => {
    const x = { term: str(g?.term), reading: str(g?.reading), short: str(g?.short), more: str(g?.more) };
    if (!x.term || !x.short) errors.push(`content/glossary.json: ${i + 1}番目の言葉に、term（言葉）か short（ひとこと説明）が足りません。`);
    return x;
  });

  const slugs = new Set(venues.map((v) => v.slug));
  const media = arr(mediaRaw).map((m, i) => {
    const x = {
      kind: str(m?.kind), title: str(m?.title), by: str(m?.by), visual: str(m?.visual),
      url: str(m?.url), youtubeId: str(m?.youtubeId), venue: str(m?.venue), pinned: !!m?.pinned,
    };
    const rel = `content/media.json（${i + 1}番目「${x.title || '題名なし'}」）`;
    if (!MEDIA_KIND.includes(x.kind)) errors.push(`${rel}: kind は ${MEDIA_KIND.join(' / ')} のどれかにしてください。`);
    if (!x.title) errors.push(`${rel}: title（題名）が空です。`);
    checkUrl(x.url, 'url', rel, errors);
    if (x.youtubeId && !YT.test(x.youtubeId)) errors.push(`${rel}: YouTube の動画ID「${x.youtubeId}」は11文字です。`);
    if (x.venue && !slugs.has(x.venue)) errors.push(`${rel}: venue「${x.venue}」という開催地のフォルダがありません。`);
    return x;
  });
  if (home.music?.youtubeId && !YT.test(home.music.youtubeId)) errors.push('content/home.json: music.youtubeId は11文字の動画IDにしてください。');

  return { site, home, glossary, media, venues, next: venues[nextIdx] || null, today, errors, warnings };
}
