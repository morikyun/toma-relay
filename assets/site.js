// 祈りの灯火リレー：ページの小さな動き（JavaScript がなくても、内容はすべて読めます）
(() => {
  'use strict';

  // 1. 「あと◯日」を、見ている日に合わせて数え直す（日本時間）。
  //    確認用サイトで日付を変えて見ているとき（<html data-today>）は、その日で数える
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  const forced = /^(\d{4})-(\d{2})-(\d{2})$/.exec(document.documentElement.dataset.today || '');
  const today = forced ? Date.UTC(+forced[1], +forced[2] - 1, +forced[3]) : Date.UTC(+p.year, +p.month - 1, +p.day);
  document.querySelectorAll('[data-countdown]').forEach((el) => {
    const [y, m, d] = el.dataset.countdown.split('-').map(Number);
    const days = Math.round((Date.UTC(y, m - 1, d) - today) / 864e5);
    if (days < 0) { el.hidden = true; return; }
    el.textContent = days === 0 ? '今日' : days === 1 ? 'あした' : `あと${days}日`;
  });

  // 2. 見えてきたら、ふわっと表示
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  // 3. YouTube は、押したときにはじめて読みこむ
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button.yt[data-yt]');
    if (!b) return;
    const f = document.createElement('iframe');
    f.className = 'yt-frame';
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1&rel=0`;
    f.title = (b.getAttribute('aria-label') || '動画').replace(/^動画を再生：/, '');
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    f.allowFullscreen = true;
    b.replaceWith(f);
  });

  // 4. コードをコピー
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const src = document.querySelector(btn.dataset.copy);
      const status = btn.parentElement.querySelector('.copy-status');
      if (!src) return;
      try {
        await navigator.clipboard.writeText(src.textContent);
        if (status) status.textContent = 'コピーしました';
      } catch {
        const r = document.createRange();
        r.selectNodeContents(src);
        const s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        if (status) status.textContent = '選んだ状態にしました。コピーしてください';
      }
    });
  });

  // 5. 「このページの中」で、いま読んでいる場所に印をつける
  const links = [...document.querySelectorAll('.subnav__link')];
  const list = document.querySelector('.subnav__list');
  if (links.length && 'IntersectionObserver' in window) {
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const io2 = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const a = byId.get(e.target.id);
        if (!a) return;
        links.forEach((x) => x.removeAttribute('aria-current'));
        a.setAttribute('aria-current', 'location');
        if (list) list.scrollTo({ left: a.offsetLeft - (list.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    byId.forEach((_, id) => {
      const s = document.getElementById(id);
      if (s) io2.observe(s);
    });
  }

  // 6. スマホのメニュー：項目を押したら・外を押したら・Esc で閉じる
  const menus = document.querySelectorAll('details.menu');
  menus.forEach((d) => d.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => d.removeAttribute('open'))));
  document.addEventListener('click', (e) => {
    menus.forEach((d) => { if (d.open && !d.contains(e.target)) d.removeAttribute('open'); });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    menus.forEach((d) => {
      if (d.open) { d.removeAttribute('open'); d.querySelector('summary').focus(); }
    });
  });

  // 7. 開催地ページの「日本地図 ⇄ 告知画像」：地図が描き終わって少し見せたら、告知画像に切りかえる。
  //    見る前に描き終わっていたら（スマホで下にあるときなど）、見えたときにもう一度描く。
  //    さわった人がいたら、その人が選んだほうのままにする。
  document.querySelectorAll('[data-stage]').forEach((stage) => {
    const toVisual = stage.querySelector('input[value="visual"]');
    const map = stage.querySelector('.map');
    const mapView = stage.querySelector('.vstage__view--map');
    if (!toVisual || !map) return;
    // 告知画像のあいだ、うしろにうすく残る地図はさわれないようにする（キーボード・読み上げでも）
    const sync = () => { if (mapView) mapView.inert = toVisual.checked; };
    stage.addEventListener('change', sync);
    let touched = false;
    const touch = () => { touched = true; };
    stage.addEventListener('click', touch); // 指で画面を動かしただけでは「さわった」にしない
    stage.addEventListener('focusin', touch);
    // くり返す動き（星のまたたき）はのぞいて、描きこみの動きだけを見る
    const drawing = () => (map.getAnimations ? map.getAnimations({ subtree: true }) : [])
      .filter((a) => a.effect && a.effect.getComputedTiming().endTime !== Infinity);
    const start = () => {
      const seenAt = performance.now();
      const anims = drawing();
      if (anims.length && anims.every((a) => a.playState === 'finished')) anims.forEach((a) => { a.currentTime = 0; a.play(); });
      // 描きこみが終わるのを待つ（動きが止まっていても、5秒で先へ進む）
      const drawn = Promise.all(anims.map((a) => a.finished.catch(() => {})));
      Promise.race([drawn, new Promise((r) => setTimeout(r, 5000))]).then(() => {
        const wait = Math.max(800, 1800 - (performance.now() - seenAt));
        setTimeout(() => { if (!touched) { toVisual.checked = true; sync(); } }, wait);
      });
    };
    if (!('IntersectionObserver' in window)) { start(); return; }
    const io3 = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io3.disconnect();
      start();
    }, { threshold: 0.6 });
    io3.observe(map);
  });
})();
