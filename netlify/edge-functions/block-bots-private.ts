// Boty nie mają czego szukać w CRM, strefie agenta, panelach ani w API – każde ich wejście
// to wywołanie funkcji Netlify. Blokujemy KAŻDEGO bota/crawlera (403) przed funkcją serwera.
// Wyjątki (ścieżki niżej nieobjęte): /api/og (podglądy linków na Facebooku/LinkedIn)
// i /api/property-image (zdjęcia ofert dla Google Grafika).
// Webhooki (Meta, SMSAPI, mailing) nie przedstawiają się jako boty – przechodzą.
const ANY_BOT = /(bot|crawl|spider|slurp|scrapy|python-requests|httpclient|curl\/|wget|headless|facebookexternalhit|preview)/i;

const ALLOWED_API = ["/api/og", "/api/property-image"];

export default async function blockBotsPrivate(request: Request) {
  const path = new URL(request.url).pathname;
  if (ALLOWED_API.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return undefined;
  const ua = request.headers.get("user-agent") || "";
  if (ANY_BOT.test(ua)) {
    return new Response("Forbidden", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
    });
  }
  return undefined;
}

export const config = {
  path: [
    "/crm",
    "/crm/*",
    "/agent",
    "/agent/*",
    "/agentlogin",
    "/logincrm",
    "/login",
    "/admin",
    "/admin/*",
    "/onesari",
    "/onesari/*",
    "/api/*",
  ],
};
