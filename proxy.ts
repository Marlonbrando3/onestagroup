import { NextResponse, type NextRequest } from "next/server";

// Blokada botów na Google Cloud Run (HOSTING=cloudrun). Na Netlify to samo robią
// netlify/edge-functions/block-bots*.ts – tam ten plik nic nie robi.
// Pierwsza linia obrony to reguły Cloudflare; to jest zabezpieczenie, gdyby bot ominął Cloudflare.

// Publiczne strony: crawlery, które nic nam nie dają (dane z logów Netlify 13–16.12.2026).
const BLOCKED_PUBLIC =
  /(YandexBot|YandexImages|YandexRenderResourcesBot|Baiduspider|Reflectionbot|pircrawl|Amzn-SearchBot|Amazonbot|WyszukiwarkaBot|KeenableBot|Bytespider|PetalBot|AhrefsBot|SemrushBot|MJ12bot|DotBot|DataForSeoBot|BLEXBot|GPTBot|CCBot|ClaudeBot|meta-externalagent|SeekportBot|serpstatbot|Barkrowler|ImagesiftBot)/i;

// 28.12.2026: zasada odwrócona – każdy robot, który się przedstawia, dostaje 403, chyba że jest na liście
// ALLOWED_BOTS (w nocy 27/28.12 PoliasBot, RiverBot i ShapBot zrobiły ~95% odsłon ofert).
// (?<!cu) – telefony marki CUBOT to zwykli użytkownicy.
const DECLARED_BOT = /((?<!cu)bot(?![a-z])|crawler|spider|scraper|scrapy)/i;
const ALLOWED_BOTS =
  /(Googlebot|AdsBot-Google|Storebot-Google|Mediapartners-Google|Google-|GoogleOther|bingbot|BingPreview|adidxbot|DuckDuckBot|DuckAssistBot|Applebot|OAI-SearchBot|ChatGPT-User|PerplexityBot|Perplexity-User|Claude-SearchBot|Claude-User|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|TelegramBot|Slackbot|Discordbot|Pinterestbot|redditbot|WhatsApp|CookieYes|UptimeRobot)/i;

// Scrapery udające przeglądarkę – dokładne podpisy z logów (16.12.2026: ~1 100 renderów ofert/h).
const BLOCKED_EXACT = new Set([
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
]);

// Strefy prywatne (CRM, strefa agenta, panele, API): każdy bot/crawler dostaje 403.
const ANY_BOT = /(bot|crawl|spider|slurp|scrapy|python-requests|httpclient|curl\/|wget|headless|facebookexternalhit|preview)/i;
const PRIVATE_PREFIXES = ["/crm", "/agent", "/agentlogin", "/logincrm", "/login", "/admin", "/onesari", "/api/"];
// Wyjątki: podglądy linków (Facebook/LinkedIn), zdjęcia ofert (Google Grafika) i zadania cykliczne (Cloud Scheduler).
const ALLOWED_API = ["/api/og", "/api/property-image", "/api/img", "/api/cron"];

function forbidden() {
  return new NextResponse("Forbidden", {
    status: 403,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}

function matchesPrefix(path: string, prefix: string) {
  if (prefix.endsWith("/")) return path.startsWith(prefix);
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function proxy(request: NextRequest) {
  if (process.env.HOSTING !== "cloudrun") return NextResponse.next();

  const ua = (request.headers.get("user-agent") || "").trim();
  if (BLOCKED_EXACT.has(ua) || BLOCKED_PUBLIC.test(ua)) return forbidden();
  if (DECLARED_BOT.test(ua) && !ALLOWED_BOTS.test(ua)) return forbidden();

  const path = request.nextUrl.pathname;
  if (
    PRIVATE_PREFIXES.some((prefix) => matchesPrefix(path, prefix)) &&
    !ALLOWED_API.some((prefix) => matchesPrefix(path, prefix)) &&
    ANY_BOT.test(ua)
  ) {
    return forbidden();
  }

  return NextResponse.next();
}

export const config = {
  // Pliki statyczne i zdjęcia omijają proxy (nie zużywają czasu serwera na sprawdzanie).
  matcher: ["/((?!_next/static|_next/image|favicon|.*\\.(?:png|jpg|jpeg|webp|avif|svg|ico|css|js|woff2?|txt|xml)$).*)"],
};
