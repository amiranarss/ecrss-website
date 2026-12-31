// أداة مقارنة مرئيتين: فاصل متحرك وتكبير وتحريك. الإحداثيات بالمتر من الركن العلوي الأيسر.
const Compare = (() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const SETS = {
    superres: {
      w: 7550, h: 4070, max: 2,
      a: { src: 'sr-10m.webp', x: 0, y: 0, w: 7560, h: 4080, px: true, t: 'المرئية الأصلية', d: 'سنتينل-2، حجم البكسل 10 أمتار' },
      b: { src: 'sr-esrgan.webp', x: 0, y: 0, w: 7560, h: 4080, t: 'المرئية المحسّنة', d: 'ESRGAN، حجم البكسل 2.5 متر' },
      spots: [['منطقة سكنية', 3500, 3050, 3000], ['أراضٍ زراعية', 2050, 2050, 3000], ['أحواض مائية', 4750, 1700, 3000], ['المرئية كاملة']],
    },
    changes: {
      w: 470.6, h: 1083.8, max: 9, tall: .9,
      a: { src: 'cd-2020.webp', x: 0, y: 0, w: 471, h: 1084, t: '22 يوليو 2020', d: 'Pléiades، حجم البكسل 0.5 متر' },
      b: { src: 'cd-2021.webp', x: .1, y: .1, w: 470.7, h: 1083.9, t: '23 نوفمبر 2021', d: 'Pléiades Neo، حجم البكسل 0.3 متر' },
      spots: [['منطقة الإنشاءات', 170, 950, 470], ['المباني الساحلية', 160, 640, 470], ['خط الشاطئ', 190, 300, 470], ['المرئية كاملة']],
    },
  };
  SETS.landuse = {
    w: 1435.8, h: 1284.7, max: 4, tall: .9,
    a: { src: 'lu-2022.webp', x: 0, y: 0, w: 1435.8, h: 1284.7, t: 'المرئية الفضائية', d: 'جيلين-1، 2022، حجم البكسل نحو 0.5 متر' },
    b: { src: 'lu-class.webp', x: 0, y: 0, w: 1435.8, h: 1284.7, t: 'خريطة الاستخدامات', d: 'ست فئات لاستخدامات الأراضي' },
    spots: [['عرض عام', 718, 642, 1435], ['البساتين والحقول', 900, 740, 750], ['منشآت ومبانٍ', 960, 1010, 600], ['تجمع سكني', 250, 400, 600], ['المرئية كاملة']],
  };
  SETS.rocks = {
    w: 15800, h: 17900, max: .4, tall: .9,
    a: { src: 'rk-raw.webp', x: 0, y: 0, w: 15800, h: 17900, t: 'المرئية الفضائية', d: 'سنتينل-2، حجم البكسل 10 أمتار' },
    b: { src: 'rk-map.webp', x: 0, y: 0, w: 15800, h: 17900, t: 'خريطة الوحدات الصخرية', d: 'عشر وحدات صخرية' },
    names: 'rk-id.json',
    spots: [['عرض عام', 7900, 8900, 15800], ['جرانيتات المسكوفيت', 6000, 7200, 8500], ['الميتاجابرو', 11500, 12500, 8500], ['رواسب الوديان', 10800, 15200, 8500], ['المرئية كاملة']],
  };
  SETS.shore = { ...SETS.changes, start: 1, spots: [['القطاع الشمالي', 150, 160, 470], ['القطاع الأوسط', 215, 600, 470], ['القطاع الجنوبي', 390, 960, 470], ['المرئية كاملة']], after: (api) => Shore(api) };
  const made = {};
  function build(box, S) {
    const el = (tag, cls, par, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; par.append(e); return e; };
    const v = el('div', 'cv', box); v.tabIndex = 0; v.setAttribute('role', 'group');
    v.setAttribute('aria-label', 'أداة المقارنة. الأسهم لتحريك المرئية، وعلامتا + و− للتكبير والتصغير');
    const la = el('div', 'lay', v), lb = el('div', 'lay', v);
    const NS = 'http://www.w3.org/2000/svg', svg = S.after && v.appendChild(document.createElementNS(NS, 'svg')), g = svg && svg.appendChild(document.createElementNS(NS, 'g'));
    if (svg) { svg.setAttribute('class', 'over'); svg.setAttribute('aria-hidden', 'true'); }
    const pic = (l) => { const i = el('img', '', l); i.draggable = false; return i; };
    const ia = pic(la), ib = pic(lb), ta = el('div', 'tag a', v), tb = el('div', 'tag b', v);
    let A = S.a, B = S.b;
    const bar = el('button', 'bar', v); bar.type = 'button'; bar.setAttribute('role', 'slider'); bar.setAttribute('aria-label', 'الفاصل بين المرئيتين'); bar.setAttribute('aria-valuemin', 0); bar.setAttribute('aria-valuemax', 100);
    const sc = el('div', 'sc', v), zm = el('div', 'zm', v), wait = el('div', 'wait', v, 'جارٍ تحميل المرئيتين…'); wait.setAttribute('role', 'status');
    const lev = S.pairs && el('div', 'spots lev', box); if (lev) { lev.setAttribute('role', 'group'); lev.setAttribute('aria-label', 'مستوى التحسين'); box.prepend(lev); }
    const row = el('div', 'spots', box); row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'مواقع للمقارنة');
    let W = 0, H = 0, s = 1, cx = S.w / 2, cy = S.h / 2, cut = .5, spot = 0, split = null, hover = null;

    function draw() {
      if (!W) return;
      s = clamp(s, Math.min(W / S.w, H / S.h), S.max);
      const mid = (c, v, n) => (v >= n * s ? n / 2 : clamp(c, v / 2 / s, n - v / 2 / s)); cx = mid(cx, W, S.w); cy = mid(cy, H, S.h);
      for (const [i, o] of [[ia, A], [ib, B]]) if (i.naturalWidth) i.style.transform = `translate(${W / 2 + (o.x - cx) * s}px,${H / 2 + (o.y - cy) * s}px) scale(${o.w * s / i.naturalWidth},${o.h * s / i.naturalHeight})`;
      if (hover) hover();
      if (split) split(cx + (cut - .5) * W / s);
      if (g) g.setAttribute('transform', `translate(${W / 2 - cx * s} ${H / 2 - cy * s}) scale(${s})`);
      lb.style.clipPath = `inset(0 0 0 ${cut * 100}%)`; bar.style.left = cut * 100 + '%'; bar.setAttribute('aria-valuenow', Math.round(cut * 100));
      const m = [5, 10, 20, 50, 100, 200, 500, 1000, 2000].filter((n) => n * s <= 130).pop() || 5;
      sc.innerHTML = `${m >= 1000 ? m / 1000 + ' كم' : m + ' م'}<i style="width:${m * s}px"></i>`;
    }
    const mark = (n) => { spot = n; [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', i === n)); };
    function show(n) { const [, x, y, span] = S.spots[n]; mark(n); if (span) { cx = x; cy = y; s = Math.max(W, H * (S.tall || 1.2)) / span; } else { cx = S.w / 2; cy = S.h / 2; s = 0; } draw(); }
    function zoom(k, px = W / 2, py = H / 2) {
      const t = clamp(s * k, Math.min(W / S.w, H / S.h), S.max), gx = cx + (px - W / 2) / s, gy = cy + (py - H / 2) / s;
      cx = gx - (px - W / 2) / t; cy = gy - (py - H / 2) / t; s = t; mark(-1); draw();
    }
    S.spots.forEach(([n], i) => { const b = el('button', 'btn b', row, n); b.type = 'button'; b.onclick = () => show(i); });
    for (const [t, k, n] of [['+', 1.6, 'تكبير'], ['−', 1 / 1.6, 'تصغير']]) { const b = el('button', '', zm, t); b.type = 'button'; b.setAttribute('aria-label', n); b.onclick = () => zoom(k); }

    const at = (e) => { const r = v.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, P = new Map();
    v.addEventListener('pointerdown', (e) => { if (e.target.closest('.zm,.bar')) return; v.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); });
    v.addEventListener('pointermove', (e) => {
      const o = P.get(e.pointerId); if (!o) return;
      const n = at(e), q = [...P].find(([k]) => k !== e.pointerId)?.[1]; P.set(e.pointerId, n);
      if (q) { const d = (a) => Math.hypot(a[0] - q[0], a[1] - q[1]); zoom(d(n) / Math.max(d(o), 1), (n[0] + q[0]) / 2, (n[1] + q[1]) / 2); }
      const f = q ? 2 : 1; cx -= (n[0] - o[0]) / s / f; cy -= (n[1] - o[1]) / s / f; if (spot !== -1) mark(-1); draw();
    });
    for (const n of ['pointerup', 'pointercancel']) v.addEventListener(n, (e) => P.delete(e.pointerId));
    v.addEventListener('dblclick', (e) => { if (!e.target.closest('.zm,.bar')) zoom(1.8, ...at(e)); });
    v.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(Math.exp(-e.deltaY / 200), ...at(e)); } }, { passive: false });
    v.addEventListener('keydown', (e) => {
      const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (e.target === bar) { if (m && m[0]) { cut = clamp(cut + m[0] * .04, .02, .98); draw(); e.preventDefault(); } return; }
      if (e.target !== v) return;
      if (m) { cx += m[0] * 60 / s; cy += m[1] * 60 / s; mark(-1); draw(); e.preventDefault(); } else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4);
    });
    let drag = false;
    bar.addEventListener('pointerdown', (e) => { drag = true; bar.setPointerCapture(e.pointerId); });
    bar.addEventListener('pointermove', (e) => { if (drag) { cut = clamp(at(e)[0] / W, .02, .98); draw(); } });
    for (const n of ['pointerup', 'pointercancel']) bar.addEventListener(n, () => { drag = false; });

    new ResizeObserver(() => { const w = v.clientWidth, h = v.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; if (spot >= 0) show(spot); else draw(); }).observe(v);
    const load = (i, o) => new Promise((ok, no) => { if (i.dataset.src === o.src && i.naturalWidth) return ok(); i.dataset.src = o.src; i.onload = ok; i.onerror = no; i.src = o.src; });
    // اسم الوحدة تحت المؤشر: بالمرور بالماوس، أو باللمس على الهاتف
    if (S.names) {
      const tip = el('div', 'nm', v); tip.hidden = true; tip.setAttribute('aria-hidden', 'true');
      let D = null, pt = null, tap = null;
      const put = () => {
        const x = pt && Math.floor((cx + (pt[0] - W / 2) / s) / S.w * (D ? D.w : 0)), y = pt && Math.floor((cy + (pt[1] - H / 2) / s) / S.h * (D ? D.h : 0));
        if (!D || !pt || x < 0 || y < 0 || x >= D.w || y >= D.h) { tip.hidden = true; return; }
        const [n, c] = D.names[D.id[y * D.w + x]]; tip.innerHTML = `<i style="background:${c}"></i>${n}`; tip.hidden = false;
        const w = tip.offsetWidth, h = tip.offsetHeight, up = pt[2] ? 26 : 16;
        tip.style.transform = `translate(${clamp(pt[2] ? pt[0] - w / 2 : pt[0] + 16 + w > W - 6 ? pt[0] - 16 - w : pt[0] + 16, 6, Math.max(6, W - w - 6))}px,${pt[1] - up - h < 6 ? pt[1] + up : pt[1] - up - h}px)`;
      };
      hover = put;
      fetch(S.names).then((r) => r.json()).then((d) => { const id = new Uint8Array(d.w * d.h); let k = 0; for (const m of d.runs.matchAll(/([a-z])(\d*)/g)) { const n = +m[2] || 1; id.fill(m[1].charCodeAt(0) - 97, k, k + n); k += n; } D = { ...d, id }; put(); }).catch(() => {});
      v.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'touch') pt = e.target.closest('.zm') ? null : at(e);
        else if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 8) { tap = null; pt = null; }
        put();
      });
      v.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { pt = null; put(); } });
      v.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { tap = e.isPrimary && !e.target.closest('.zm,.bar') ? [e.clientX, e.clientY] : null; if (!tap) { pt = null; put(); } } });
      v.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && tap) { pt = [...at(e), 1]; tap = null; put(); } });
      v.addEventListener('pointercancel', () => { tap = null; });
    }
    let turn = 0;
    function pair(a, b, first) {
      const my = ++turn; wait.hidden = false; wait.textContent = 'جارٍ تحميل المرئيتين…'; A = a; B = b;
      for (const [i, o, t] of [[ia, a, ta], [ib, b, tb]]) { i.className = o.px ? 'px' : ''; i.alt = `${o.t}، ${o.d}`; t.innerHTML = `<b>${o.t}</b>${o.d}`; }
      Promise.all([load(ia, a), load(ib, b)]).then(() => { if (my !== turn) return; wait.hidden = true; if (first && W) show(S.start || 0); else draw(); }).catch(() => { if (my === turn) wait.textContent = 'تعذر تحميل المرئيتين. أعد تحميل الصفحة.'; });
    }
    if (lev) S.pairs.forEach(([n, a, b], k) => { const e = el('button', 'btn b', lev, n); e.type = 'button'; e.setAttribute('aria-pressed', k === 0); e.onclick = () => { [...lev.children].forEach((x) => x.setAttribute('aria-pressed', x === e)); pair(S[a], S[b]); }; });
    pair(A, B, true);
    mark(S.start || 0);
    if (S.after) S.after({ onSplit(f) { split = f; draw(); }, g, NS, view: v, box, focus(x, y, span) { mark(-1); cx = x; cy = y; s = Math.max(s, Math.max(W, H * 1.2) / span); draw(); } });
  }
  return { open(name) { if (!SETS[name] || made[name]) return; made[name] = true; build(document.querySelector(`[data-cmp="${name}"]`), SETS[name]); } };
})();
