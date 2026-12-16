// Loader next/image dla Google Cloud Run (next.config.ts → images.loaderFile, tylko HOSTING=cloudrun).
// Zdjęcia z zewnętrznych hostów (feedy biur) przechodzą przez /api/property-image, które sprawdza
// listę dozwolonych hostów (lib/propertyImageSources.ts). Wbudowany optymalizator /_next/image
// traktuje je wtedy jak plik lokalny, a Cloudflare zapamiętuje gotową, zmniejszoną wersję.
// Hosty zdjęć redakcyjnych dozwolone wprost w next.config.ts (images.remotePatterns).
const DIRECT_REMOTE = /^https:\/\/(images\.pexels\.com|images\.unsplash\.com)\//i;

type LoaderProps = { src: string; width: number; quality?: number };

export default function nextImageLoader({ src, width, quality }: LoaderProps) {
  const source = /^https?:\/\//i.test(src) && !DIRECT_REMOTE.test(src) ? `/api/property-image?url=${encodeURIComponent(src)}` : src;
  return `/_next/image?url=${encodeURIComponent(source)}&w=${width}&q=${quality || 75}`;
}
