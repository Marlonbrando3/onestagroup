// Loader next/image dla Google Cloud Run (next.config.ts → images.loaderFile, tylko HOSTING=cloudrun).
// Przy własnym loaderze Next wyłącza /_next/image, więc zdjęcia zmniejsza pages/api/img.ts
// (pliki lokalne z /public i zdjęcia z feedów z listy lib/propertyImageSources.ts).
// Cloudflare zapamiętuje każdą gotową wersję, więc serwer liczy ją tylko raz.
type LoaderProps = { src: string; width: number; quality?: number };

export default function nextImageLoader({ src, width, quality }: LoaderProps) {
  // SVG i data: bez przeliczania – podajemy plik wprost.
  if (/^data:/i.test(src) || /\.svg($|\?)/i.test(src)) return src;
  return `/api/img?url=${encodeURIComponent(src)}&w=${width}&q=${quality || 75}`;
}
