// Odpytywanie serwera tylko wtedy, gdy karta jest na wierzchu.
// Każde zapytanie do API = wywołanie funkcji Netlify (limit 125 tys./mies.), więc karta CRM
// zostawiona w tle (np. na noc) nie może co minutę pytać serwera. Po powrocie do karty
// odświeżamy od razu (jeśli od ostatniego razu minęło min. 20 s).
// intervalMs = 0 → bez odpytywania co jakiś czas: tylko przy wejściu na stronę i powrocie do karty
// (liczniki i dzwonki; dodatkowo odświeżają się po kliknięciu i po zmianach w CRM).
export function startVisiblePolling(load: () => void, intervalMs: number) {
  if (typeof window === "undefined") return () => undefined;
  let last = 0;
  const run = () => {
    if (document.visibilityState !== "visible") return;
    last = Date.now();
    load();
  };
  const onVisible = () => {
    if (document.visibilityState === "visible" && Date.now() - last > 20_000) run();
  };
  run();
  const timer = intervalMs > 0 ? window.setInterval(run, intervalMs) : 0;
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    if (timer) window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
