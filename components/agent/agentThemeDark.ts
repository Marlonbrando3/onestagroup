// Ciemny motyw strefy agenta. Jasny wygląd pochodzi z klas Tailwind i zostaje bez zmian;
// tutaj każda użyta klasa koloru dostaje ciemny odpowiednik (odcienie jak w ciemnym CRM).
// Nowy kolor w strefie agenta → dopisz jego klasę do listy niżej.
const DARK = 'html[data-crm-theme="dark"]';

const page = "rgb(27 31 37)";
const card = "rgb(22 26 31)";
const soft = "rgb(33 38 45)";
const raised = "rgb(43 49 57)";
const text = "rgb(230 235 241)";
const textSoft = "rgb(188 197 209)";
const muted = "rgb(150 158 169)";
const line = "rgb(55 60 66)";
const lineStrong = "rgb(73 78 84)";
const navy = "rgb(51 65 90)";
const gold = "rgb(208 171 99)";
const onGold = "#182334";

const groups: Array<[property: string, value: string, classes: string]> = [
  // Tła
  ["background-color", page, "bg-[#f4f6f8]"],
  ["background-color", card, "bg-white"],
  ["background-color", "rgb(22 26 31 / 0.92)", "bg-white/95 bg-white/90"],
  ["background-color", soft, "bg-[#f7f3ec] bg-[#f8f4ed] bg-[#f5f1ea] bg-[#fcfbf8] bg-[#fbf8f2] bg-[#fbf8f3] bg-[#faf8f4] bg-[#f4efe6]"],
  ["background-color", raised, "bg-[#f2eee7] bg-[#f3ede4] bg-[#f1ede7] bg-[#e8ddca] bg-[#dcd5ca]"],
  ["background-color", "rgb(66 55 34)", "bg-[#f3e7d1]"],
  ["background-color", "rgb(28 50 46)", "bg-[#eef6f3] bg-[#e9f3ee]"],
  ["background-color", "rgb(46 31 34)", "bg-[#fdf6f5]"],
  ["background-color", "rgb(56 31 33)", "bg-red-50"],
  ["background-color", navy, "bg-[#182334]"],
  // Teksty
  ["color", text, "text-[#182334] text-[#26364b] text-gray-900"],
  ["color", textSoft, "text-[#334155] text-[#405066] text-[#526173] text-[#5b6b7d] text-[#5f6b7a] text-[#5b5f66] text-slate-600"],
  ["color", muted, "text-slate-500 text-slate-400 text-[#7b8796] text-[#7c8796]"],
  ["color", gold, "text-[#9b7a36] text-[#b8954c] text-[#7b6844] text-[#7a5a22]"],
  ["color", "rgb(133 190 180)", "text-[#155149] text-[#216e63]"],
  ["color", "rgb(255 160 150)", "text-red-700 text-red-600 text-red-500"],
  ["color", "rgb(240 138 149)", "text-[#8e2430]"],
  ["color", "rgb(251 145 91)", "text-[#e2650f]"],
  // Ramki
  [
    "border-color",
    line,
    "border-[#ddd3c4] border-[#e8e0d5] border-[#eee6da] border-[#e5dac7] border-[#e5ddd2] border-[#ebe4da] border-[#f1ebe2] border-[#e4dacb] border-[#e3e6ea] border-[#e2d8ca] border-[#eadbbd]",
  ],
  ["border-color", lineStrong, "border-[#d9d0c4] border-[#d7cbbc] border-[#d8d0c3]"],
  ["border-color", "rgb(58 92 85)", "border-[#b8d7d0]"],
  ["border-color", "rgb(98 52 55)", "border-red-200 border-red-100"],
  ["border-color", "rgb(130 145 170)", "border-[#182334]"],
  ["border-color", "#f3842b", "border-[#f3842b]"],
  ["border-top-color", gold, "border-t-[#182334]"],
  ["accent-color", "#b8954c", "accent-[#182334]"],
  ["--tw-ring-offset-color", page, "ring-offset-2"],
  ["color", muted, "placeholder:text-slate-400"],
  // Najechanie i fokus (muszą być po stanach zwykłych)
  ["background-color", raised, "hover:bg-white hover:bg-[#f8f4ed] hover:bg-[#f5f1ea] hover:bg-[#f4efe6]"],
  ["background-color", "rgb(66 82 111)", "hover:bg-[#182334]"],
  ["background-color", "#b8954c", "hover:bg-[#b8954c]"],
  ["background-color", "#d6b66f", "hover:bg-[#d6b66f]"],
  ["background-color", "rgb(185 28 28)", "hover:bg-red-600 hover:bg-red-700"],
  ["color", text, "hover:text-[#182334] hover:text-[#21232c]"],
  ["color", gold, "hover:text-[#9b7a36]"],
  ["color", "rgb(255 160 150)", "hover:text-red-600"],
  ["color", "rgb(240 138 149)", "hover:text-[#8e2430]"],
  ["border-color", "rgb(130 145 170)", "hover:border-[#182334] hover:border-[#c3c7cd]"],
  ["border-color", "#b8954c", "hover:border-[#b8954c] focus:border-[#b8954c]"],
  ["border-color", "rgb(185 28 28)", "hover:border-red-600"],
];

const escapeClass = (name: string) => name.replace(/[^a-zA-Z0-9_-]/g, "\\$&");

function selector(name: string) {
  const base = `.${escapeClass(name)}`;
  if (name.startsWith("hover:")) return `${base}:hover`;
  if (name.startsWith("focus:")) return `${base}:focus`;
  if (name.startsWith("placeholder:")) return `${base}::placeholder`;
  return base;
}

const utilities = groups
  .map(([property, value, classes]) => `${classes.split(" ").map((name) => `${DARK} ${selector(name)}`).join(",")}{${property}:${value}}`)
  .join("\n");

// Granatowy napis na złotym tle zostaje granatowy
const navyText = selector("text-[#182334]");
const navyOnGold = [
  ...["bg-[#d6b66f]", "bg-[#d8bb78]", "bg-[#d6b36a]"].map((name) => `${DARK} ${selector(name)}${navyText}`),
  `${DARK} .${escapeClass("hover:bg-[#d6b66f]")}${navyText}:hover`,
  `${DARK} .${escapeClass("hover:bg-[#d6b66f]")}.${escapeClass("hover:text-[#182334]")}:hover`,
].join(",");

export const AGENT_THEME_CSS = `
${utilities}
${navyOnGold}{color:${onGold}}
${DARK} .${escapeClass("hover:text-white")}.${escapeClass("hover:text-white")}:hover{color:#fff}
/* Galeria: rzuty z przezroczystym tłem muszą leżeć na bieli */
${DARK} [role="dialog"] .bg-white{background-color:#fff}
${DARK} .agentSidebar{background:linear-gradient(180deg,#2a2e35 0%,#23272d 55%,#1d2025 100%);box-shadow:inset -1px 0 0 rgba(255,255,255,.05);color:rgb(216 165 130)}
${DARK} .agentBrandMark{background:#eef0f3;box-shadow:0 6px 14px rgba(0,0,0,.45)}
${DARK} .agentCrmLink{background:${card};border-color:${lineStrong};box-shadow:none;color:rgb(252 145 90)}
${DARK} .agentCrmLink:hover{background:${raised};color:rgb(248 147 98)}
${DARK} .agentNavItem{color:rgb(216 165 130)}
${DARK} .agentNavItem:hover,${DARK} .agentNavItem:focus-visible{background:rgba(255,255,255,.08);color:rgb(240 200 170)}
${DARK} .agentNavItem.active{background:${card};box-shadow:0 4px 12px rgba(0,0,0,.35);color:rgb(251 145 91)}
${DARK} .agentLogout{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.12)}
${DARK} .agentTooltip{background:rgb(57 62 67)}
${DARK} .agentTopbar{background:${card};border-bottom-color:${line}}
${DARK} .agentTopbarTitle h1,${DARK} .agentGreeting strong,${DARK} .agentAccountPanel header strong{color:${text}}
${DARK} .agentGreeting{color:rgb(169 173 179)}
${DARK} .agentSearch{background:${card};border-color:${lineStrong}}
${DARK} .agentSearch:focus-within{border-color:#f3842b}
${DARK} .agentSearch input{color:${text}}
${DARK} .agentAccountPanel{background:${card};border-color:${line};box-shadow:0 12px 32px rgba(0,0,0,.45)}
${DARK} .agentAccountPanel header{border-bottom-color:${line}}
${DARK} .agentAccountPanel button{color:${textSoft}}
${DARK} .agentAccountPanel button:hover{background:${soft}}
${DARK} .agentThemePicker{border-bottom-color:${line}}
${DARK} .agentAccountPanel .agentThemePicker button{border-color:${line}}
${DARK} .agentAccountPanel .agentThemePicker button.active{background:rgb(62 42 28);border-color:#f3842b;color:rgb(251 145 91)}
${DARK} .agentFilterInput,${DARK} .presentationInput{background-color:${soft};border-color:${lineStrong};color:${text}}
${DARK} .agentFilterInput:focus,${DARK} .presentationInput:focus{border-color:#b8954c}
${DARK} .agentPageButton{background:${card};border-color:${lineStrong};color:${textSoft}}
${DARK} .agentPageButton.active{background:${navy};border-color:rgb(130 145 170);color:#fff}
${DARK} .onestaScroll{scrollbar-color:#8a7343 ${soft}}
${DARK} .onestaScroll::-webkit-scrollbar-track{background:${soft}}
${DARK} .onestaScroll::-webkit-scrollbar-thumb{background:#8a7343;border-color:${soft}}
`;
