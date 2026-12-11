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

// Wspólna warstwa na efekty (position:fixed, nad wszystkim, bez blokowania kliknięć).
function effectLayer() {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "9999", overflow: "hidden" });
  document.body.appendChild(layer);
  return layer;
}

function dot(layer: HTMLElement, color: string, size: number) {
  const el = document.createElement("span");
  Object.assign(el.style, {
    position: "absolute",
    left: "0",
    top: "0",
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "50%",
    background: color,
    boxShadow: `0 0 8px ${color}`,
    willChange: "transform, opacity",
  });
  layer.appendChild(el);
  return el;
}

// Fajerwerk: kolorowy „wybuch” iskier rozlatujących się po okręgu.
export function crmFirework(x: number, y: number, delay = 0) {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    const layer = effectLayer();
    const palette = [COLORS[Math.floor(Math.random() * COLORS.length)], COLORS[Math.floor(Math.random() * COLORS.length)], "#ffffff"];
    const sparks = Array.from({ length: 42 }, (_, i) => {
      const angle = (i / 42) * Math.PI * 2 + Math.random() * 0.2;
      const speed = 3.8 + Math.random() * 3.2;
      return { el: dot(layer, palette[i % palette.length], 5 + Math.random() * 3), x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
    });
    const start = performance.now();
    const duration = 1300;
    const tick = (now: number) => {
      const t = now - start;
      const fade = Math.max(0, 1 - t / duration);
      for (const s of sparks) {
        s.vy += 0.06;
        s.vx *= 0.97;
        s.vy *= 0.97;
        s.x += s.vx;
        s.y += s.vy;
        s.el.style.transform = `translate(${s.x}px, ${s.y}px) scale(${0.6 + fade * 0.6})`;
        s.el.style.opacity = String(fade);
      }
      if (t < duration) requestAnimationFrame(tick);
      else layer.remove();
    };
    requestAnimationFrame(tick);
  }, delay);
}

// Rakieta: wylatuje z lewego dolnego rogu ukosem w górę, zostawia kolorowy ślad i wybucha fajerwerkiem.
export function crmRocket() {
  if (typeof window === "undefined") return;
  const layer = effectLayer();
  const rocket = document.createElement("span");
  rocket.textContent = "🚀";
  Object.assign(rocket.style, { position: "absolute", left: "0", top: "0", fontSize: "34px", lineHeight: "1", willChange: "transform", filter: "drop-shadow(0 4px 10px rgba(0,0,0,.25))" });
  layer.appendChild(rocket);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const from = { x: 30, y: h - 40 };
  const to = { x: w * (0.55 + Math.random() * 0.25), y: h * (0.12 + Math.random() * 0.12) };
  const trail: { el: HTMLSpanElement; born: number }[] = [];
  const start = performance.now();
  const duration = 1300;
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const e = 1 - Math.pow(1 - t, 2); // ease-out
    // lekki łuk
    const x = from.x + (to.x - from.x) * e;
    const y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * e) * 60;
    rocket.style.transform = `translate(${x}px, ${y}px) rotate(0deg)`;
    if (Math.random() < 0.8) {
      const s = dot(layer, COLORS[Math.floor(Math.random() * COLORS.length)], 4 + Math.random() * 3);
      s.style.transform = `translate(${x + 6 + Math.random() * 6}px, ${y + 26 + Math.random() * 6}px)`;
      trail.push({ el: s, born: now });
    }
    for (const p of trail) {
      const age = (now - p.born) / 600;
      p.el.style.opacity = String(Math.max(0, 1 - age));
    }
    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      rocket.remove();
      crmFirework(x + 17, y + 17);
      window.setTimeout(() => layer.remove(), 650);
    }
  };
  requestAnimationFrame(tick);
}

// Świętowanie wykonanego zadania – za każdym razem losowo JEDEN efekt:
// konfetti z miejsca kliknięcia, 3–4 fajerwerki na ekranie albo rakieta z rogu.
export function crmCelebrate(x: number, y: number) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const pick = Math.floor(Math.random() * 3);
  if (pick === 0) {
    crmConfetti(x, y);
    return;
  }
  if (pick === 1) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const count = 3 + Math.round(Math.random());
    for (let i = 0; i < count; i += 1) {
      const fx = w * (0.15 + (0.7 * (i + Math.random() * 0.6)) / count);
      const fy = h * (0.18 + Math.random() * 0.35);
      crmFirework(fx, fy, i * 260 + Math.random() * 120);
    }
    return;
  }
  crmRocket();
}
