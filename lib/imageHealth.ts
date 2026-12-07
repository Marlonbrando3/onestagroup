// Sprawdzanie zdjęć z feedów (import rynku wtórnego): czy plik nadal istnieje na serwerze agencji.
// Sprawdzamy tylko pierwsze zdjęcie oferty (to z kafelka). Gdy nie działa, szukamy pierwszego
// działającego wśród kolejnych i obcinamy martwy początek. Gdy żadne ze sprawdzonych nie działa,
// oferta dostaje pustą listę zdjęć i nie pokazuje się na stronie (wraca przy kolejnym imporcie,
// jeśli agencja poprawi zdjęcia). Błędy sieci i przekroczony czas NIE oznaczają martwego zdjęcia.

const TIMEOUT_MS = 6000;
const MAX_CHECKED_PER_OFFER = 6;
const CONCURRENCY = 24;

const imageUrl = (image: unknown) =>
  typeof image === "string"
    ? image
    : image && typeof image === "object"
      ? String((image as Record<string, unknown>).url || (image as Record<string, unknown>).src || "")
      : "";

async function request(url: string, method: "HEAD" | "GET") {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method,
      redirect: "follow",
      signal: controller.signal,
      headers: method === "GET" ? { Range: "bytes=0-0" } : undefined,
    });
    if (method === "GET") await response.body?.cancel().catch(() => {});
    return response.status;
  } finally {
    clearTimeout(timer);
  }
}

// true = zdjęcie istnieje (albo nie da się tego stwierdzić), false = serwer mówi, że go nie ma.
export async function imageExists(url: string): Promise<boolean> {
  if (!/^https?:\/\//i.test(url)) return true;
  try {
    let status = await request(url, "HEAD");
    // Część serwerów nie obsługuje HEAD – wtedy pytamy o pierwszy bajt pliku.
    if (status === 405 || status === 501 || status === 403) status = await request(url, "GET");
    return !(status === 404 || status === 410);
  } catch {
    return true;
  }
}

export async function pruneDeadImages<T>(images: T[]): Promise<{ images: T[]; dead: boolean }> {
  if (!images.length) return { images, dead: false };
  for (let index = 0; index < Math.min(images.length, MAX_CHECKED_PER_OFFER); index += 1) {
    if (await imageExists(imageUrl(images[index]))) {
      return { images: index === 0 ? images : images.slice(index), dead: false };
    }
  }
  return { images: [], dead: true };
}

// Sprawdza zdjęcia wielu ofert naraz (kilkadziesiąt zapytań równolegle).
export async function pruneDeadImagesForRows<R extends { images: any[] }>(
  rows: R[],
  onProgress?: (done: number, total: number) => void,
) {
  let next = 0;
  let done = 0;
  let deadOffers = 0;
  let trimmedOffers = 0;
  const worker = async () => {
    while (next < rows.length) {
      const row = rows[next++];
      const before = row.images.length;
      const result = await pruneDeadImages(row.images);
      if (result.dead) deadOffers += 1;
      else if (result.images.length < before) trimmedOffers += 1;
      row.images = result.images;
      done += 1;
      if (onProgress && done % 100 === 0) onProgress(done, rows.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, rows.length) }, worker));
  return { deadOffers, trimmedOffers };
}
