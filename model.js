// شبكة عصبية صغيرة تُدرَّب داخل المتصفح: 9 خصائص لكل بكسل ← 12 خلية ← عدد الفئات
var Model = (() => {
  const F = 9, HID = 12, C = 4;
  // متوسط متحرك سريع حول كل بكسل
  function blur(src, w, h, r) {
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h), n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      let s = 0; const o = y * w;
      for (let k = -r; k <= r; k++) s += src[o + Math.min(w - 1, Math.max(0, k))];
      for (let x = 0; x < w; x++) { tmp[o + x] = s / n; s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
      for (let y = 0; y < h; y++) { out[y * w + x] = s / n; s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
    }
    return out;
  }
  function features(rgba, w, h) {
    const N = w * h, R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N), L = new Float32Array(N), Q = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      R[i] = rgba[4 * i] / 255; G[i] = rgba[4 * i + 1] / 255; B[i] = rgba[4 * i + 2] / 255;
      L[i] = (R[i] + G[i] + B[i]) / 3; Q[i] = L[i] * L[i];
    }
    const sd = (r) => { const a = blur(L, w, h, r), b = blur(Q, w, h, r); for (let i = 0; i < N; i++) b[i] = Math.sqrt(Math.max(0, b[i] - a[i] * a[i])); return b; };
    const cols = [R, G, B, blur(R, w, h, 2), blur(G, w, h, 2), blur(B, w, h, 2), sd(2), sd(7), blur(L, w, h, 7)];
    const X = new Float32Array(N * F);
    cols.forEach((c, f) => {
      let m = 0, v = 0; for (let i = 0; i < N; i++) m += c[i]; m /= N;
      for (let i = 0; i < N; i++) v += (c[i] - m) ** 2; v = Math.sqrt(v / N) || 1;
      for (let i = 0; i < N; i++) X[i * F + f] = (c[i] - m) / v;
    });
    return X;
  }
  function create(seed = 7) {
    let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - .5) * .9;
    const n = HID * (F + 1) + C * (HID + 1), W = Float32Array.from({ length: n }, rnd);
    return { W, m: new Float32Array(n), v: new Float32Array(n), t: 0 };
  }
  const U = HID * (F + 1);
  // خطوات تدريب Adam على كل العينات، مع وزن متساوٍ لكل فئة
  function train(net, X, idx, lab, active, steps) {
    const { W, m, v } = net, g = new Float32Array(W.length), h = new Float32Array(HID), z = new Float32Array(C), cnt = [0, 0, 0, 0];
    lab.forEach((c) => cnt[c]++);
    const k = cnt.filter(Boolean).length; let loss = 0;
    for (let st = 0; st < steps; st++) {
      g.fill(0); loss = 0;
      for (let q = 0; q < idx.length; q++) {
        const o = idx[q] * F, y = lab[q], w = 1 / (cnt[y] * k); let mx = -1e9, sum = 0;
        for (let a = 0; a < HID; a++) { let t = W[a * (F + 1) + F]; for (let f = 0; f < F; f++) t += W[a * (F + 1) + f] * X[o + f]; h[a] = Math.tanh(t); }
        for (let c = 0; c < C; c++) { let t = W[U + c * (HID + 1) + HID]; for (let a = 0; a < HID; a++) t += W[U + c * (HID + 1) + a] * h[a]; z[c] = active[c] ? t : -1e9; if (z[c] > mx) mx = z[c]; }
        for (let c = 0; c < C; c++) { z[c] = Math.exp(z[c] - mx); sum += z[c]; }
        for (let c = 0; c < C; c++) z[c] = z[c] / sum;
        loss -= w * Math.log(z[y] + 1e-9);
        for (let c = 0; c < C; c++) { if (!active[c]) continue; const e = (z[c] - (c === y ? 1 : 0)) * w, b = U + c * (HID + 1); for (let a = 0; a < HID; a++) g[b + a] += e * h[a]; g[b + HID] += e; }
        for (let a = 0; a < HID; a++) {
          let e = 0; for (let c = 0; c < C; c++) if (active[c]) e += (z[c] - (c === y ? 1 : 0)) * W[U + c * (HID + 1) + a];
          e *= w * (1 - h[a] * h[a]); const b = a * (F + 1); for (let f = 0; f < F; f++) g[b + f] += e * X[o + f]; g[b + F] += e;
        }
      }
      net.t++; const c1 = 1 - .9 ** net.t, c2 = 1 - .999 ** net.t;
      for (let i = 0; i < W.length; i++) { const e = g[i] + .002 * W[i]; m[i] = .9 * m[i] + .1 * e; v[i] = .999 * v[i] + .001 * e * e; W[i] -= .03 * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); }
    }
    return loss;
  }
  // تصنيف كل بكسل (أو بكسل من كل step) مع درجة الثقة
  function predict(net, X, w, h, active, cls, conf, step = 1) {
    const { W } = net, hd = new Float32Array(HID), z = new Float32Array(C);
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const i = y * w + x, o = i * F; let mx = -1e9, b = 0, sum = 0;
      for (let a = 0; a < HID; a++) { const p = a * (F + 1); let t = W[p + F]; for (let f = 0; f < F; f++) t += W[p + f] * X[o + f]; hd[a] = t > 4 ? 1 : t < -4 ? -1 : Math.tanh(t); }
      for (let c = 0; c < C; c++) { if (!active[c]) { z[c] = -1e9; continue; } const p = U + c * (HID + 1); let t = W[p + HID]; for (let a = 0; a < HID; a++) t += W[p + a] * hd[a]; z[c] = t; if (t > mx) { mx = t; b = c; } }
      for (let c = 0; c < C; c++) if (active[c]) sum += Math.exp(z[c] - mx);
      const p = 1 / sum;
      for (let v = y; v < y + step && v < h; v++) for (let u = x; u < x + step && u < w; u++) { cls[v * w + u] = b; conf[v * w + u] = p; }
    }
  }
  function patch(x, y, w, h, r = 3) { const o = []; for (let v = Math.max(0, y - r); v <= Math.min(h - 1, y + r); v++) for (let u = Math.max(0, x - r); u <= Math.min(w - 1, x + r); u++) o.push(v * w + u); return o; }
  return { features, create, train, predict, patch };
})();
