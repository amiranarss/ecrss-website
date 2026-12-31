// شرائح أفقية: أسماء الشرائح والأسهم وسحب الإصبع ومفاتيح الأسهم. الانتقال بيد الزائر فقط.
// على شاشة الكمبيوتر تُضبط الشرائح لتظهر كاملة، فلا تنزل الصفحة بعجلة الماوس. وعلى الشاشات الصغيرة يبقى النزول العادي.
const Slides = (() => {
  const decks = {}, still = matchMedia('(prefers-reduced-motion: reduce)');
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  function build(deck, name) {
    const track = deck.querySelector('.track'), S = [...track.children], bar = document.createElement('div');
    bar.className = 'dbar pad';
    bar.innerHTML = `<button class="dgo" type="button" aria-label="الشريحة السابقة">${icon('M9 5l7 7-7 7')}</button><button class="dgo nxt" type="button" aria-label="الشريحة التالية">${icon('M15 5l-7 7 7 7')}</button><div class="dtabs" role="tablist"></div>`;
    deck.prepend(bar);
    const [prev, next] = bar.children, tabs = bar.querySelector('.dtabs'); let on = -1, goal = -1, wait = 0;
    tabs.setAttribute('aria-label', deck.dataset.label);
    S.forEach((s, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = s.dataset.tab; b.id = `${name}-t${i}`; b.setAttribute('role', 'tab');
      s.id ||= `${name}-s${i}`; s.setAttribute('role', 'tabpanel'); s.setAttribute('aria-labelledby', b.id); b.setAttribute('aria-controls', s.id);
      b.onclick = () => to(i); tabs.append(b);
    });
    const fit = () => { if (on >= 0 && S[on].offsetHeight && !document.body.classList.contains('fit')) track.style.height = S[on].offsetHeight + 'px'; };
    function mark(i) {
      if (i === on) return;
      on = i; prev.disabled = i === 0; next.disabled = i === S.length - 1;
      S.forEach((s, k) => { s.inert = k !== i; });
      [...tabs.children].forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; });
      const b = tabs.children[i]; tabs.scrollTo({ left: b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2, behavior: still.matches ? 'auto' : 'smooth' });
      fit();
    }
    function to(i, now) {
      i = Math.min(S.length - 1, Math.max(0, i));
      if (scrollY > 0 && !now) scrollTo({ top: 0, behavior: 'auto' });
      const moved = i !== on;
      track.scrollTo({ left: S[i].offsetLeft - S[0].offsetLeft, behavior: 'instant' }); // تظهر الشريحة مباشرة دون مرور ما بينها
      if (moved && !now && !still.matches) S[i].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
      goal = i; mark(i);
    }
    const near = () => Math.round(Math.abs(track.scrollLeft) / track.clientWidth);
    track.addEventListener('scroll', () => {
      clearTimeout(wait);
      wait = setTimeout(() => { if (!track.clientWidth) return; const i = near(); if (goal >= 0) { const g = goal; goal = -1; if (i !== g) to(g, true); return; } if (i !== on) { if (scrollY > 0) scrollTo(0, 0); mark(i); } }, 90);
    }, { passive: true });
    for (const n of ['touchstart', 'wheel']) track.addEventListener(n, () => { goal = -1; }, { passive: true });
    prev.onclick = () => to(on - 1); next.onclick = () => to(on + 1);
    let w = 0;
    new ResizeObserver(() => { fit(); if (track.clientWidth && track.clientWidth !== w) { w = track.clientWidth; if (on >= 0) to(on, true); } }).observe(track);
    const ro = new ResizeObserver(fit); S.forEach((s) => ro.observe(s));
    // تصغير محتوى الشريحة حتى يتسع له ارتفاع الشاشة، وبحد أدنى يبقى معه النص مقروءًا
    function shrink() {
      const body = document.body, foot = document.querySelector('footer'), kids = (s) => [...s.children].filter((e) => e.id !== 'globe');
      S.forEach((s) => kids(s).forEach((e) => { e.style.zoom = ''; e.style.removeProperty('--z'); }));
      body.classList.toggle('fit', innerWidth > 1000);
      if (innerWidth <= 1000) return fit();
      const room = innerHeight - document.querySelector('header').offsetHeight - bar.offsetHeight - foot.offsetHeight;
      document.documentElement.style.setProperty('--sh', room + 'px');
      const over = (s) => s.scrollHeight > s.clientHeight + 1 || [...s.querySelectorAll('.six article,.four a')].some((a) => a.scrollHeight > a.clientHeight + 1 || a.lastElementChild.offsetHeight > a.clientHeight);
      const ok = S.every((s) => { for (let z = 1; z >= .72; z -= .04) { kids(s).forEach((e) => { e.style.zoom = z; e.style.setProperty('--z', z); }); if (!over(s)) return true; } return false; });
      if (!ok) { body.classList.remove('fit'); S.forEach((s) => kids(s).forEach((e) => { e.style.zoom = ''; e.style.removeProperty('--z'); })); }
      fit();
    }
    return { shrink, deck, to, step: (d) => to(on + d), tabs };
  }
  const head = document.querySelector('header'), size = () => document.documentElement.style.setProperty('--hd', head.offsetHeight + 'px');
  new ResizeObserver(size).observe(head); size();
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !/^Arrow(Left|Right)$/.test(e.key) || e.target.closest('input,textarea,select')) return;
    const d = live(); if (!d) return;
    e.preventDefault(); const tab = d.tabs.contains(document.activeElement); d.step(e.key === 'ArrowLeft' ? 1 : -1);
    if (tab) setTimeout(() => d.tabs.querySelector('[aria-selected=true]').focus({ preventScroll: true }), 600);
  });
  const live = () => Object.values(decks).find((x) => x.deck.offsetParent);
  addEventListener('resize', () => live()?.shrink());
  document.fonts?.ready.then(() => live()?.shrink());
  return { open(name, i = 0) {
    const deck = document.querySelector(`[data-deck="${name}"]`); if (!deck) { document.body.classList.remove('fit'); return; }
    const d = decks[name] ||= build(deck, name); d.shrink(); d.to(i, true);
  } };
})();
