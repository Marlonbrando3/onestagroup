// Odpytywanie serwera tylko wtedy, gdy karta jest na wierzchu.
// Każde zapytanie do API = wywołanie funkcji Netlify (limit 125 tys./mies.), więc karta CRM
// zostawiona w tle (np. na noc) nie może co minutę pytać serwera. Po powrocie do karty
// odświeżamy od razu (jeśli od ostatniego razu minęło min. 20 s).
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
  const timer = window.setInterval(run, intervalMs);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
