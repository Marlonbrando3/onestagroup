import type { NextConfig } from "next";

// Google Cloud Run (od 16.12.2026): build z HOSTING=cloudrun (Dockerfile) – samodzielny serwer Node,
// zdjęcia zmniejsza nasz serwer (next/image), a gotowe pliki trzyma w pamięci Cloudflare.
const isCloudRun = process.env.HOSTING === "cloudrun";

const nextConfig: NextConfig = {
  compress: true,
  ...(isCloudRun ? { output: "standalone" as const } : {}),
  env: {
    // Import XML w /onesari: na Vercelu (VERCEL=1 przy buildzie) idzie przez /api/...,
    // na Netlify przez funkcje w tle. Ustawiane automatycznie, bez ręcznej zmiennej.
    NEXT_PUBLIC_IMPORT_RUNTIME: isCloudRun
      ? "cloudrun"
      : process.env.VERCEL === "1"
        ? "vercel"
        : process.env.NEXT_PUBLIC_IMPORT_RUNTIME || "",
  },
  async redirects() {
    return [
      {
        source: "/okupads",
        destination: "/blog/okupados",
        permanent: true,
      },
      {
        source: "/blog/nieruchomosci-costa-blanca-old",
        destination: "/blog/nieruchomosci-costa-blanca",
        permanent: true,
      },
      // 09.10.2026: artykuł celował wprost w „nieruchomości Hiszpania” i konkurował
      // z katalogiem, który omawia te same tematy pełniej — scalamy sygnały.
      {
        source: "/blog/nieruchomosci-w-hiszpanii",
        destination: "/nieruchomosci/hiszpania",
        permanent: true,
      },
      // Wpis blogowy kanibalizował frazę „polskie biuro nieruchomości w Hiszpanii”;
      // poradnik żyje teraz pod /blog/jak-wybrac-biuro-nieruchomosci-w-hiszpanii.
      {
        source: "/blog/polskie-biuro-nieruchomosci-w-hiszpanii",
        destination: "/polskie-biuro-nieruchomosci-w-hiszpanii",
        permanent: true,
      },
      // Skrócona „pigułka” duplikowała pełny poradnik procesu zakupu.
      {
        source: "/blog/jak-kupic-nieruchomosc-w-hiszpanii-pigulka",
        destination: "/blog/nieruchomosci-w-hiszpanii-jak-wyglada-proces",
        permanent: true,
      },
      {
        source: "/nieruchomosci/hiszpania/wszystkie-regiony",
        destination: "/nieruchomosci/hiszpania",
        permanent: true,
      },
    ];
  },
  poweredByHeader: false,
  // Obrazek podglądu linku prezentacji (next/og + sharp): dołącz do funkcji fonty, zdjęcia agentów i pliki next/og.
  outputFileTracingIncludes: {
    "/api/og/prezentacja/[file]": [
      "./public/fonts/pdf/**",
      "./public/images/agency/team-*.webp",
      "./node_modules/next/dist/compiled/@vercel/og/**",
    ],
  },
  productionBrowserSourceMaps: false,
  reactStrictMode: true,
  images: {
    // Vercel (tymczasowy hosting): bez optymalizacji obrazków. Hostów zdjęć z feedów jest
    // ~90, a Next pozwala na 50 wzorców; na Netlify robi to Image CDN (netlify.toml).
    // Zdjęcia idą wtedy prosto ze źródła — działa i nie zużywa limitu optymalizacji Vercela.
    unoptimized: process.env.VERCEL === "1",
    // Cloud Run: zdjęcia z feedów (~90 hostów, limit Next to 50 wzorców) idą przez nasze
    // /api/property-image (lista dozwolonych hostów), a next/image zmniejsza je jak plik lokalny.
    ...(isCloudRun ? { loader: "custom" as const, loaderFile: "./lib/nextImageLoader.ts" } : {}),
    localPatterns: [
      // The proxy accepts a dynamic, validated `url` query parameter.
      { pathname: "/api/property-image" },
      // Static files must not carry arbitrary query parameters.
      { pathname: "/**", search: "" },
    ],
    // Property cards use the allow-listed local /api/property-image proxy so
    // every feed can use Vercel Image Optimization without opening the public
    // optimizer to arbitrary hosts. These patterns cover editorial content.
    remotePatterns: [
      // Zdjęcia z feedów idą przez Netlify Image CDN prosto ze źródła (bez funkcji).
      // Next pozwala tu na max 50 wzorców, a hostów jest ~90, więc produkcyjna
      // lista jest w netlify.toml ([images] remote_images, ta sama co w
      // lib/propertyImageSources.ts). Next sprawdza hosty tylko w trybie dev.
      // W dev dopuszczamy też http:// – część feedów (np. hotpropertiesinspain.com) podaje zdjęcia po http.
      ...(process.env.NODE_ENV === "development"
        ? [
            { protocol: "https" as const, hostname: "**" },
            { protocol: "http" as const, hostname: "**" },
          ]
        : []),
      {
        protocol: "https",
        hostname: "images.pexels.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
    formats: ["image/avif", "image/webp"],
    qualities: [70, 75],
    // Cloud Run: 30 dni – zdjęcia ofert się nie zmieniają, Cloudflare dłużej trzyma gotowe wersje.
    minimumCacheTTL: isCloudRun ? 2_592_000 : 86_400,
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 320, 384],
  },
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
