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

// Rakieta: prosta, kreskówkowa – wylatuje z lewego dolnego rogu łukiem za prawą górną krawędź ekranu,
// zostawia za sobą długą kolorową smugę, która po wylocie rakiety zamienia się w lekki dymek i znika.
const ROCKET_SVG = `<svg width="40" height="64" viewBox="0 0 30 48" xmlns="http://www.w3.org/2000/svg">
  <path d="M15 44 L10 36 H20 Z" fill="#ffb02e"/>
  <path d="M15 47 L12 38 H18 Z" fill="#ffe27a"/>
  <path d="M7 26 L1 36 L8 34 Z" fill="#e8483f"/>
  <path d="M23 26 L29 36 L22 34 Z" fill="#e8483f"/>
  <path d="M15 2 C23 9 24 22 21 36 H9 C6 22 7 9 15 2 Z" fill="#ffffff" stroke="#182334" stroke-width="2" stroke-linejoin="round"/>
  <path d="M15 2 C19 5.5 21 9 22 13 H8 C9 9 11 5.5 15 2 Z" fill="#e8483f" stroke="#182334" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="15" cy="21" r="4.2" fill="#7cc4f2" stroke="#182334" stroke-width="2"/>
</svg>`;

export function crmRocket() {
  if (typeof window === "undefined") return;
  const layer = effectLayer();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const ns = "http://www.w3.org/2000/svg";

  // Smuga: jedna linia SVG z kolorowym gradientem, dorysowywana za rakietą.
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  Object.assign(svg.style, { position: "absolute", inset: "0", overflow: "visible", transition: "filter .7s ease, opacity .7s ease" });
  const gradId = `crmTrail${Date.now()}`;
  svg.innerHTML = `<defs><linearGradient id="${gradId}" gradientUnits="userSpaceOnUse" x1="0" y1="${h}" x2="${w}" y2="0">
    <stop offset="0" stop-color="#3c61c4"/><stop offset=".35" stop-color="#2e9e6b"/><stop offset=".65" stop-color="#d6b66f"/><stop offset="1" stop-color="#e8892b"/>
  </linearGradient></defs>`;
  const path = document.createElementNS(ns, "path");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", `url(#${gradId})`);
  path.setAttribute("stroke-width", "8");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("opacity", "0.85");
  path.style.transition = "stroke-width .7s ease";
  svg.appendChild(path);
  layer.appendChild(svg);

  const rocket = document.createElement("div");
  rocket.innerHTML = ROCKET_SVG;
  Object.assign(rocket.style, { position: "absolute", left: "0", top: "0", width: "40px", height: "64px", willChange: "transform" });
  layer.appendChild(rocket);

  // Tor: łuk (krzywa Béziera) od lewego dolnego rogu do punktu za prawą górną krawędzią.
  const p0 = { x: -10, y: h + 30 };
  const p1 = { x: w * 0.35, y: h * 0.15 };
  const p2 = { x: w + 80, y: -120 };
  const at = (t: number) => ({
    x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x,
    y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y,
  });
  const points: string[] = [];
  const start = performance.now();
  const duration = 1500;
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const e = t * t * (3 - 2 * t); // płynny start i przyspieszenie
    const pos = at(e);
    const ahead = at(Math.min(1, e + 0.01));
    const angle = (Math.atan2(ahead.y - pos.y, ahead.x - pos.x) * 180) / Math.PI + 90;
    rocket.style.transform = `translate(${pos.x - 20}px, ${pos.y - 32}px) rotate(${angle}deg)`;
    points.push(`${pos.x.toFixed(1)},${pos.y.toFixed(1)}`);
    path.setAttribute("d", `M${points.join(" L")}`);
    if (t < 1) {
      requestAnimationFrame(tick);
      return;
    }
    // Rakieta poza ekranem – smuga rozmywa się w dymek i znika.
    rocket.remove();
    requestAnimationFrame(() => {
      path.setAttribute("stroke", "#d9dde3");
      path.style.strokeWidth = "22";
      svg.style.filter = "blur(7px)";
      svg.style.opacity = "0";
    });
    window.setTimeout(() => layer.remove(), 800);
  };
  requestAnimationFrame(tick);
}

// Unoszące się emotki (jak reakcje na żywo): kilka sztuk wylatuje z dołu ekranu, kołysze się na boki i znika.
export function crmFloatingEmojis(emoji: string, count = 7) {
  if (typeof window === "undefined") return;
  const layer = effectLayer();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const items = Array.from({ length: count }, (_, i) => {
    const el = document.createElement("span");
    el.textContent = emoji;
    const size = 30 + Math.random() * 18;
    Object.assign(el.style, { position: "absolute", left: "0", top: "0", fontSize: `${size}px`, lineHeight: "1", willChange: "transform, opacity" });
    layer.appendChild(el);
    return {
      el,
      x: w * (0.15 + Math.random() * 0.7),
      delay: i * 110 + Math.random() * 90,
      rise: h * (0.55 + Math.random() * 0.3),
      sway: 18 + Math.random() * 26,
      phase: Math.random() * Math.PI * 2,
      duration: 1500 + Math.random() * 500,
    };
  });
  const start = performance.now();
  const total = Math.max(...items.map((it) => it.delay + it.duration));
  const tick = (now: number) => {
    const elapsed = now - start;
    for (const it of items) {
      const t = (elapsed - it.delay) / it.duration;
      if (t < 0 || t > 1) {
        it.el.style.opacity = "0";
        continue;
      }
      const y = h + 20 - it.rise * t;
      const x = it.x + Math.sin(it.phase + t * Math.PI * 2) * it.sway;
      const scale = t < 0.15 ? 0.4 + (t / 0.15) * 0.6 : 1;
      it.el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      it.el.style.opacity = String(t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.3) : 1);
    }
    if (elapsed < total) requestAnimationFrame(tick);
    else layer.remove();
  };
  requestAnimationFrame(tick);
}

// Kciuk w górę: pojawia się na środku ekranu, szybko rośnie i znika.
export function crmThumbsUp() {
  if (typeof window === "undefined") return;
  const layer = effectLayer();
  const el = document.createElement("span");
  el.textContent = "👍";
  Object.assign(el.style, {
    position: "absolute",
    left: "50%",
    top: "45%",
    fontSize: "96px",
    lineHeight: "1",
    transform: "translate(-50%, -50%) scale(0.2)",
    opacity: "0",
    filter: "drop-shadow(0 10px 24px rgba(24,35,52,.25))",
    willChange: "transform, opacity",
  });
  layer.appendChild(el);
  el.animate(
    [
      { transform: "translate(-50%, -50%) scale(0.2) rotate(-12deg)", opacity: 0 },
      { transform: "translate(-50%, -50%) scale(1.15) rotate(4deg)", opacity: 1, offset: 0.35 },
      { transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1, offset: 0.55 },
      { transform: "translate(-50%, -50%) scale(1.6)", opacity: 0 },
    ],
    { duration: 1100, easing: "ease-out", fill: "forwards" },
  ).onfinish = () => layer.remove();
}

// 3–4 fajerwerki odpalane po kolei w górnej części ekranu.
export function crmFireworksShow() {
  if (typeof window === "undefined") return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const count = 3 + Math.round(Math.random());
  for (let i = 0; i < count; i += 1) {
    const fx = w * (0.15 + (0.7 * (i + Math.random() * 0.6)) / count);
    const fy = h * (0.18 + Math.random() * 0.35);
    crmFirework(fx, fy, i * 260 + Math.random() * 120);
  }
}

// Aktywne efekty po wykonaniu zadania (losowo jeden). Rakieta jest w kodzie, ale wyłączona.
const ACTIVE_CELEBRATIONS: Array<(x: number, y: number) => void> = [
  (x, y) => crmConfetti(x, y),
  () => crmFireworksShow(),
  () => crmFloatingEmojis("👏"),
  () => crmFloatingEmojis("😍"),
  () => crmThumbsUp(),
];

// Świętowanie wykonanego zadania – za każdym razem losowo JEDEN efekt z ACTIVE_CELEBRATIONS.
export function crmCelebrate(x: number, y: number) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  if (ACTIVE_CELEBRATIONS.length) {
    ACTIVE_CELEBRATIONS[Math.floor(Math.random() * ACTIVE_CELEBRATIONS.length)](x, y);
    return;
  }
  // Wyłączone na razie warianty (konfetti / fajerwerki / rakieta) – używane tylko, gdy lista aktywnych jest pusta.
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
