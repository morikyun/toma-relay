// 声を届ける（/feedback/）：呼びたい気持ち・開催地の情報・サイトへの要望を、GitHub の Issue で受けつける案内。
// フォームの中身は .github/ISSUE_TEMPLATE/ にあります。ファイル名を変えたら、下の file と、
// README の登録ガイドの一覧もそろえます（ずれていないかは npm test で確かめます）。
import { esc, linkAttrs } from './util.mjs';
import { layout, btn, secHead } from './html.mjs';
import { pageHero } from './page-misc.mjs';

// トップの「呼びたい声を送る」から来る、いちばん大きな入口
export const CALL_FORM = '1-call.yml';

export const FORM_GROUPS = [
  {
    title: '灯火のこと',
    forms: [
      { file: '2-venue.yml', title: '開催地を登録・更新する', text: '発表ずみの新しい灯火の登録や、チケット・時間など、決まったことの書き足し。会が終わったあとの記録も、こちらへ。' },
      { file: '3-media.yml', title: '動画・ブログを紹介する', text: '灯火の記録や、仲間の動画・ブログを、サイトの一覧に載せます。作った人に、紹介してよいかを確かめてから送ってください。' },
    ],
  },
  {
    title: 'サイトのこと',
    forms: [
      { file: '4-fix.yml', title: 'まちがい・表示のくずれを直す', text: '文章や日にちのまちがい、古くなった情報、開かないリンク、文字の重なりなど。' },
      { file: '5-idea.yml', title: 'サイトへのアイデア', text: 'もっと見やすく、使いやすく。「こんなページがあったら」という提案も、どうぞ。' },
      { file: '6-question.yml', title: '質問・相談', text: 'どれを選ぶか迷ったときは、こちらへ。まとまっていない相談も、いつもの言葉で大丈夫です。' },
    ],
  },
];

// このページから開くフォームのファイル名（並びはページに出る順）
export const formFiles = () => [CALL_FORM, ...FORM_GROUPS.flatMap((g) => g.forms.map((f) => f.file))];

const STEPS = [
  ['GitHub に入る', 'フォームを開くと、GitHub の画面に移ります。「Sign in」から入ってください。アカウントがない方は「Sign up」で作ってから、もう一度このページからフォームを開きます。'],
  ['質問に答えて書く', 'いちばん上の題名（Title）には、お願いしたいことを短く書きます。下の質問は、＊の印がある欄だけ書けば送れます。わからないところは、空のままで大丈夫です。'],
  ['送って、返事を待つ', '画面の下の「Create」（「Submit new issue」と出ることもあります）を押すと届きます。運営からの返事は、その Issue のコメント欄に書きこまれます。'],
];

export function pageFeedback(data) {
  const { site, home } = data;
  const L = site.links || {};
  const repo = (L.repo || '').replace(/\/$/, '');
  const formUrl = (file) => (repo ? `${repo}/issues/new?template=${file}` : '');
  // README.md の登録ガイド（画面の進み方と、GitHub の言葉の案内）
  const guideUrl = repo ? `${repo}/blob/main/README.md` : '';

  const card = (f) => {
    const url = formUrl(f.file);
    return `<li class="fgrid__item"><article class="rcard fcard">
        <h4 class="fcard__title">${url ? `<a class="rcard__link"${linkAttrs(url)}>${esc(f.title)}<span class="vh">（GitHub のフォームが、新しいタブで開きます）</span></a>` : esc(f.title)}</h4>
        <p class="fcard__text">${esc(f.text)}</p>
        <p class="rcard__go" aria-hidden="true">${url ? 'フォームを開く<span class="arr">↗</span>' : '準備中'}</p>
      </article></li>`;
  };

  const hero = pageHero({
    title: '声を届ける',
    lead: '呼びたい気持ちも、開催地の情報も、サイトへの気づきも。届いた声を、次の灯火へつないでいきます。',
    actions: btn({ href: '#forms', label: 'フォームを選ぶ' }) + btn({ href: '#how', label: '送り方を見る', kind: 'ghost' }),
  });

  const intro = `<section class="sec theme-light fb-intro" aria-labelledby="fb-intro-title">
  <div class="fb-intro__inner wrap">
    <div class="fb-intro__copy">
      ${secHead({ title: '声は、GitHub で受け付けています。', id: 'fb-intro-title' })}
      <p>このサイトは、GitHub（ギットハブ）という場所で作っています。お願いや相談は、GitHub の「Issue（イシュー）」に一件ずつ書いてもらい、運営への連絡票として使っています。</p>
      <p>フォームの質問は日本語で、答えていくだけで送れます。ITのくわしい知識はいりません。</p>
      ${guideUrl ? `<p>GitHub がはじめての方のために、画面の進み方と言葉の意味を、登録ガイドにまとめています。</p>
      <p class="fb-intro__guide">${btn({ href: guideUrl, label: 'GitHub の登録ガイドを読む', kind: 'quiet' })}</p>` : ''}
    </div>
    <aside class="fb-before" aria-labelledby="fb-before-title">
      <h3 class="fb-before__title" id="fb-before-title">送る前に、知っておいてほしいこと</h3>
      <ul>
        <li>送るには、GitHub のアカウント（無料）がいります。</li>
        <li>アカウント名・書いた内容・画像・コメントは、だれでも見られる形で公開されます。あとで消しても、履歴に残ることがあります。</li>
        <li>電話番号・メールアドレス・住所などの連絡先や、子どもの名前は書かないでください。</li>
        <li>人が写る写真や告知画像（フライヤー）は、公開の許可がとれているものだけを貼ってください。</li>
        <li>まだ発表されていない開催地や企画は、書かないでください。</li>
      </ul>
      <p class="fb-before__more">${btn({ href: '#private', label: '公開したくないご相談は', kind: 'quiet' })}</p>
    </aside>
  </div>
</section>`;

  const call = `<article class="jcard jcard--feature fcall" id="call" aria-labelledby="call-title">
      <p class="jcard__kicker">${esc(home.unknown.text)}</p>
      <h3 class="fcall__title" id="call-title">灯火を呼びたい</h3>
      <p class="jcard__text">この土地にも、とおまさんの音を届けたい。そう感じたら、その気持ちを送ってください。日にちも会場も仲間も、まだ決まっていなくて大丈夫です。</p>
      <dl class="fcall__notes">
        <div class="fcall__note"><dt>書くこと</dt><dd>呼びたい土地と、その気持ち。バトンを繋ぐ人として手を挙げたいかどうかも、選べます。</dd></div>
        <div class="fcall__note"><dt>公開のこと</dt><dd>送った声は、だれでも見られます。同じ土地に呼びたい人が、見つけてくれるかもしれません。連絡先と、まだ発表していない計画は書かないでください。</dd></div>
        <div class="fcall__note"><dt>そのあと</dt><dd>運営がコメント欄でお返事します。くわしいお話は、公開されない方法でやりとりできるよう、運営からご案内します。</dd></div>
      </dl>
      ${btn({ href: formUrl(CALL_FORM), label: '呼びたい声を送る' })}
      ${formUrl(CALL_FORM) ? '<p class="fcall__sub">GitHub のフォームが、新しいタブで開きます。</p>' : ''}
    </article>`;

  const forms = `<section class="sec theme-light fb-forms" id="forms" aria-labelledby="forms-title">
  <div class="wrap">
    ${secHead({ title: 'お願いしたいことを選ぶ', lead: '近いものを選ぶと、GitHub の入力フォームが新しいタブで開きます。迷ったときは「質問・相談」へどうぞ。', id: 'forms-title' })}
    ${call}
    ${FORM_GROUPS.map((g) => `<div class="fgroup">
      <h3 class="fgroup__title">${esc(g.title)}</h3>
      <ul class="fgrid fgrid--${g.forms.length}" role="list">
      ${g.forms.map(card).join('\n      ')}
      </ul>
    </div>`).join('\n    ')}
  </div>
</section>`;

  const after = [
    ['after', '届いたあとは', '運営が内容を確かめます。サイトに載せるものは、運営が直したページを用意し、確認用のページで見直してから公開します。Issue を送っただけで、サイトがすぐに変わることはありません。', ''],
    ['mistake', 'まちがえて書いてしまったら', '連絡先などを書いてしまったときは、その Issue のコメントで「消してほしい」と知らせてください。書き直しても前の内容は履歴に残るので、運営が履歴ごと消します。', ''],
    ['private', '公開したくないご相談は', '連絡先や、公開の許可がまだの写真など、公開したくない内容は、Issue には書かないでください。運営のメンバーに、Messenger などで直接お送りください。',
      L.contactForm ? btn({ href: L.contactForm, label: '公開されない窓口へ', kind: 'ghost' }) : ''],
  ];

  const how = `<section class="sec theme-light fb-how" id="how" aria-labelledby="how-title">
  <div class="wrap">
    ${secHead({ title: '送り方は、3つの手順で。', id: 'how-title' })}
    <ol class="fsteps" role="list">
      ${STEPS.map(([t, x], i) => `<li class="fstep"><p class="fstep__num" aria-hidden="true">${i + 1}</p><h3 class="fstep__title">${esc(t)}</h3><p class="fstep__text">${esc(x)}</p></li>`).join('\n      ')}
    </ol>
    <div class="fafter">
      ${after.map(([id, t, x, extra]) => `<section class="fafter__item" id="${id}" aria-labelledby="${id}-title"><h3 class="fafter__title" id="${id}-title">${esc(t)}</h3><p class="fafter__text">${esc(x)}</p>${extra ? `<p class="fafter__btn">${extra}</p>` : ''}</section>`).join('\n      ')}
    </div>
    ${repo ? `<p class="sec__foot">${btn({ href: `${repo}/issues`, label: 'これまでに届いた声を見る', kind: 'quiet' })}</p>` : ''}
  </div>
</section>`;

  return layout({
    data,
    title: '声を届ける',
    description: '呼びたい気持ち、開催地の情報、サイトへの要望を、GitHub の Issue で受け付けています。送り方と、送る前に知っておいてほしいことの案内です。',
    pagePath: '/feedback/',
    bodyClass: 'page-feedback',
    content: [hero, intro, forms, how].join('\n'),
  });
}
