// 1日ぶんのサイトの中身（ページ・バッジなど）を、「ファイル名 → 中身」の一覧にする。
// 写真と assets は日付で変わらないので、ここには入れません（scripts/build.mjs が写します）。
import { pageTop } from './page-top.mjs';
import { pageVenue } from './page-venue.mjs';
import { pageVenues, pageWords, pageBadge, page404 } from './page-misc.mjs';
import { pageFeedback } from './page-feedback.mjs';
import { badgeSvg } from './badge.mjs';

export function renderSite(data) {
  const files = new Map();
  files.set('index.html', pageTop(data));
  files.set('venues/index.html', pageVenues(data));
  for (const v of data.venues) files.set(`venues/${v.slug}/index.html`, pageVenue(v, data));
  files.set('words/index.html', pageWords(data));
  files.set('badge/index.html', pageBadge(data));
  files.set('feedback/index.html', pageFeedback(data));
  files.set('404.html', page404(data));
  files.set('badge.svg', badgeSvg(data));
  if (data.site.prototype) files.set('robots.txt', 'User-agent: *\nDisallow: /\n');
  return files;
}
