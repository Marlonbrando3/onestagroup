// Twarda blokada crawlerów, które nic nam nie dają (wyszukiwarki spoza PL, zbieracze danych),
// a każdy ich odczyt oferty = wywołanie funkcji Netlify (limit 125 tys./mies.).
// Dane z logów 13–14.12.2026: pircrawl 294, YandexBot 269, Baiduspider 195, Reflectionbot 145,
// Amzn-SearchBot 58 renderów na dobę. Google, Bing i wyszukiwarki AI (ChatGPT, Perplexity, Claude) przechodzą.
// Edge Functions mają osobny limit (1 mln/mies.) i działają przed funkcją serwera.
const BLOCKED =
  /(YandexBot|YandexImages|YandexRenderResourcesBot|Baiduspider|Reflectionbot|pircrawl|Amzn-SearchBot|Amazonbot|WyszukiwarkaBot|KeenableBot|Bytespider|PetalBot|AhrefsBot|SemrushBot|MJ12bot|DotBot|DataForSeoBot|BLEXBot|GPTBot|CCBot|ClaudeBot|meta-externalagent|SeekportBot|serpstatbot|Barkrowler|ImagesiftBot)/i;

// Scrapery udające przeglądarkę – dokładne podpisy z logów (16.12.2026: ~1 100 renderów ofert/h,
// oferta po ofercie, ~25/min, Chrome 131 z 2024 r. – prawdziwe przeglądarki dawno się zaktualizowały).
const BLOCKED_EXACT = new Set([
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
]);

export default async function blockBots(request: Request) {
  const ua = request.headers.get("user-agent") || "";
  if (BLOCKED.test(ua) || BLOCKED_EXACT.has(ua.trim())) {
    return new Response("Forbidden", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return undefined;
}

export const config = {
  path: ["/nieruchomosci/*", "/en/*", "/properties/*", "/hiszpania", "/oferty/*", "/cbtop"],
};
