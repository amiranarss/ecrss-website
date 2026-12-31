// صورة منقسمة: الفاصل يتحرك وحده ببطء ولا يتبع الماوس أو الإصبع. في صفحة التطبيقات يفتح الضغط على الصورة التطبيق.
document.querySelectorAll('.split').forEach((box, i) => {
  const MID = 50, SWING = 38, card = box.closest('.all'); // المنتصف والمدى بالنسبة المئوية
  // بطاقات التطبيقات: لكل خط بداية وسرعة مختلفة حتى لا تتحرك معًا. مدة الدورة بالمللي ثانية
  const TURN = card ? 15000 + i * 2.6 % 5 * 1400 : 16000;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let phase = card ? i * 2.4 : 0, last = 0, raf = 0;
  const put = (v) => box.style.setProperty('--at', v + '%');
  function step(t) {
    raf = requestAnimationFrame(step);
    const dt = Math.max(0, Math.min(50, t - last)); last = t;
    if (still.matches) return;
    phase += dt / TURN * 2 * Math.PI; put(MID + SWING * Math.sin(phase));
  }
  new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(step); } }, { threshold: .3 }).observe(box);
  put(MID + SWING * Math.sin(phase));
});
