// Delikatne „fanfary” (konfetti) wystrzeliwane z miejsca kliknięcia – np. po oznaczeniu zadania jako wykonane.
// Bez bibliotek: kilkadziesiąt małych elementów position:fixed animowanych w requestAnimationFrame.
const COLORS = ["#d6b66f", "#e8892b", "#3c61c4", "#2e9e6b", "#c9455b", "#f3d897"];

export function crmConfetti(x: number, y: number, count = 46) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "9999", overflow: "hidden" });
  document.body.appendChild(layer);

  const pieces = Array.from({ length: count }, () => {
    const el = document.createElement("span");
    const size = 5 + Math.random() * 5;
    const round = Math.random() < 0.35;
    Object.assign(el.style, {
      position: "absolute",
      left: "0",
      top: "0",
      width: `${size}px`,
      height: `${round ? size : size * 0.55}px`,
      borderRadius: round ? "50%" : "1px",
      background: COLORS[Math.floor(Math.random() * COLORS.length)],
      willChange: "transform, opacity",
    });
    layer.appendChild(el);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1; // głównie w górę, wachlarzem
    const speed = 5 + Math.random() * 6;
    return {
      el,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: Math.random() * 360,
      vr: (Math.random() - 0.5) * 18,
    };
  });

  const start = performance.now();
  const duration = 1400;
  const tick = (now: number) => {
    const t = now - start;
    const fade = Math.max(0, 1 - Math.max(0, t - duration * 0.55) / (duration * 0.45));
    for (const p of pieces) {
      p.vy += 0.28; // grawitacja
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.rot}deg)`;
      p.el.style.opacity = String(fade);
    }
    if (t < duration) requestAnimationFrame(tick);
    else layer.remove();
  };
  requestAnimationFrame(tick);
}
