import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NextApiRequest, NextApiResponse } from "next";
import sharp from "sharp";
import { isAllowedPropertyImageUrl } from "@/lib/propertyImageSources";

// Zmniejszanie zdjęć na Google Cloud Run (loader: lib/nextImageLoader.ts).
// Wbudowane /_next/image przy własnym loaderze jest wyłączone, więc robimy to tu (sharp).
// Każda wersja jest liczona raz – potem serwuje ją pamięć Cloudflare (Cache-Control na 30 dni).
export const config = { api: { responseLimit: false } };

const WIDTHS = new Set([16, 32, 48, 64, 96, 128, 256, 320, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840]);
const QUALITIES = new Set([70, 75]);
const DIRECT_REMOTE_HOSTS = new Set(["images.pexels.com", "images.unsplash.com"]);
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const PUBLIC_DIR = path.join(process.cwd(), "public");

async function loadLocal(src: string): Promise<Buffer | null> {
  const pathname = decodeURIComponent(src.split("?")[0]);
  const file = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return null;
  try {
    return await readFile(file);
  } catch {
    return null;
  }
}

async function loadRemote(src: string): Promise<Buffer | null> {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return null;
  }
  for (let redirects = 0; redirects <= 3; redirects += 1) {
    if (!(DIRECT_REMOTE_HOSTS.has(url.hostname) || isAllowedPropertyImageUrl(url))) return null;
    const response = await fetch(url, {
      headers: { Accept: "image/avif,image/webp,image/*,*/*;q=0.8", "User-Agent": "Onesta-Image/1.0" },
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return null;
      url = new URL(location, url);
      continue;
    }
    if (!response.ok) return null;
    const length = Number(response.headers.get("content-length") || 0);
    if (length > MAX_SOURCE_BYTES) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    return buffer.length > MAX_SOURCE_BYTES ? null : buffer;
  }
  return null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).end();
  }
  const src = String(req.query.url || "");
  const width = Number(req.query.w);
  const quality = Number(req.query.q || 75);
  if (!src || !WIDTHS.has(width) || !QUALITIES.has(quality)) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(400).json({ error: "Invalid image request" });
  }

  try {
    const source = src.startsWith("/") && !src.startsWith("//") ? await loadLocal(src) : await loadRemote(src);
    if (!source) {
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.status(404).end();
    }
    const output = await sharp(source, { failOn: "none" })
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
    const cache = "public, max-age=2592000, s-maxage=2592000, stale-while-revalidate=604800";
    res.setHeader("Content-Type", "image/webp");
    res.setHeader("Cache-Control", cache);
    res.setHeader("CDN-Cache-Control", cache);
    res.setHeader("Content-Length", String(output.length));
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method === "HEAD") return res.status(200).end();
    return res.status(200).send(output);
  } catch (error: any) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    res.setHeader("Cache-Control", "public, max-age=60");
    return res.status(timeout ? 504 : 502).json({ error: timeout ? "Image source timed out" : "Image failed" });
  }
}
