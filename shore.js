// تطبيق خط الشاطئ: رسم الخطين فوق المرئيتين، ومخطط التغير كل 10 أمتار.
async function Shore({ onSplit, g, NS, view, box, focus }) {
  const D = await (await fetch('shore.json')).json(), ERR = 5, C = { a: '#ffd23f', b: '#4fe0ff', loss: '#ff4f79', ok: '#8fa3a7' };
  const add = (par, tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); par.append(e); return e; };
  const pts = (p) => p.map((q) => q.join()).join(' ');
  // كل خط يظهر فوق صورته فقط: خط 2020 يسار الفاصل وخط 2021 يمينه. الإحداثيات بالمتر
  const far = 1e4, side = (id) => { const c = add(g, 'clipPath', { id }); return add(c, 'rect', { x: -far, y: -far, width: far, height: 2 * far }); };
  const cutA = side('shore-a'), cutB = side('shore-b');
  const area = add(g, 'polygon', { visibility: 'hidden', points: pts([...D.a, ...[...D.b].reverse()]), fill: C.loss, 'fill-opacity': .34 });
  for (const k of ['a', 'b']) { const one = add(g, 'g', { 'clip-path': `url(#shore-${k})` }); add(one, 'polyline', { points: pts(D[k]), fill: 'none', stroke: '#04080a', 'stroke-width': 5.5, 'stroke-opacity': .55, 'stroke-linejoin': 'round' }); add(one, 'polyline', { points: pts(D[k]), fill: 'none', stroke: C[k], 'stroke-width': 3, 'stroke-linejoin': 'round' }); }
  onSplit((x) => { cutA.setAttribute('width', Math.max(0, x + far)); cutB.setAttribute('x', x); });
  const pin = add(g, 'line', { stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', visibility: 'hidden' });

  const key = document.createElement('div'); key.className = 'key';
  key.innerHTML = `<span><i style="--c:${C.a}"></i>خط الشاطئ 2020</span><span><i style="--c:${C.b}"></i>خط الشاطئ 2021</span><label><input type="checkbox">المساحة بين الخطين<i class="f" style="--c:${C.loss}"></i></label><label><input type="checkbox" checked>إظهار الخطوط</label>`;
  view.after(key); const [fill, all] = key.querySelectorAll('input');
  fill.onchange = () => area.setAttribute('visibility', fill.checked ? 'visible' : 'hidden'); all.onchange = (e) => { g.style.display = e.target.checked ? '' : 'none'; };

  const host = document.querySelector('[data-shore-chart]'), tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
  let W = 0, bars = [], now = -1;
  const word = (d) => (Math.abs(d) <= ERR ? 'ضمن هامش الخطأ' : d < 0 ? 'تراجع نحو اليابسة' : 'تقدم نحو البحر');
  function pick(i, tell) {
    if (i < 0) { tip.hidden = true; bars.forEach((b) => b.setAttribute('opacity', 1)); now = -1; return; }
    now = i; const t = D.t[i]; bars.forEach((b, j) => b.setAttribute('opacity', j === i ? 1 : .45));
    tip.innerHTML = `<b>${Math.abs(t[5]).toFixed(1)} م</b>${word(t[5])}<br>على بعد ${t[0]} م من الطرف الشمالي`; tip.hidden = false;
    const x = +bars[i].getAttribute('x'); tip.style.left = Math.min(Math.max(0, x - tip.offsetWidth / 2), host.clientWidth - tip.offsetWidth) + 'px'; tip.style.top = -tip.offsetHeight + 26 + 'px';
    ['x1', 'y1', 'x2', 'y2'].forEach((k, n) => pin.setAttribute(k, t[n + 1])); pin.setAttribute('visibility', 'visible');
    host.firstChild.setAttribute('aria-label', `${t[0]} مترًا من الشمال: ${Math.abs(t[5]).toFixed(1)} متر، ${word(t[5])}`);
    if (tell) focus((t[1] + t[3]) / 2, (t[2] + t[4]) / 2, 260);
  }
  function chart() {
    const w = host.clientWidth; if (!w || w === W) return; W = w;
    const H = 300, l = 44, r = 6, top = 44, bot = 34, X = (m) => l + m / 1140 * (w - l - r), Y = (d) => top + (5 - d) / 40 * (H - top - bot), bw = Math.max(1.5, (w - l - r) / 114 - 2);
    host.replaceChildren(); const s = add(host, 'svg', { viewBox: `0 0 ${w} ${H}`, tabindex: 0, role: 'img', 'aria-label': 'تغير موضع خط الشاطئ كل 10 أمتار من الشمال إلى الجنوب. استخدم السهمين للتنقل' });
    add(s, 'rect', { x: l, y: Y(ERR), width: w - l - r, height: Y(-ERR) - Y(ERR), fill: '#8fa3a7', 'fill-opacity': .13 });
    for (const d of [0, -10, -20, -30]) { add(s, 'line', { x1: l, x2: w - r, y1: Y(d), y2: Y(d), stroke: d ? '#223136' : '#8fa3a7', 'stroke-width': 1 }); add(s, 'text', { x: l - 8, y: Y(d) + 5, 'text-anchor': 'end' }).textContent = d ? '−' + -d : '0'; }
    for (const m of w > 600 ? [0, 200, 400, 600, 800, 1000] : [0, 400, 800]) add(s, 'text', { x: X(m), y: H - 8, 'text-anchor': m ? 'middle' : 'start' }).textContent = m ? m + ' م' : 'الشمال';
    add(s, 'text', { x: w - r, y: H - 8, 'text-anchor': 'end' }).textContent = 'الجنوب';
    bars = D.t.map((t) => add(s, 'rect', { x: X(t[0]), width: bw, y: Math.min(Y(0), Y(t[5])), height: Math.max(1, Math.abs(Y(t[5]) - Y(0))), rx: Math.min(2, bw / 2), fill: Math.abs(t[5]) <= ERR ? C.ok : C.loss }));
    host.append(tip);
    const at = (e) => { const b = s.getBoundingClientRect(), m = (e.clientX - b.left - l) / (w - l - r) * 1140; return D.t.reduce((q, t, i) => Math.abs(t[0] + 5 - m) < Math.abs(D.t[q][0] + 5 - m) ? i : q, 0); };
    s.addEventListener('pointermove', (e) => pick(at(e))); s.addEventListener('pointerleave', () => pick(-1)); s.addEventListener('blur', () => pick(-1));
    s.addEventListener('click', (e) => { pick(at(e), true); view.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
    s.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); pick(Math.min(D.t.length - 1, Math.max(0, now + k)), true); } });
  }
  new ResizeObserver(chart).observe(host); chart();
}
