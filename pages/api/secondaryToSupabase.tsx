import type { NextApiRequest, NextApiResponse } from "next";
import crypto from "crypto";
import { upsertImportRun } from "../../lib/onesariImportRuns";
import { pruneDeadImagesForRows } from "../../lib/imageHealth";
import { isOnesariCronRequest } from "../../lib/onesariImportAuth";
import { XMLParser } from "fast-xml-parser";
import { supabaseServer } from "../../lib/supabaseClient";
import {
  canAccessOnesari,
  isOnesariEnabled,
  rejectDisabledOnesari,
} from "../../lib/onesariFeature";

export const config = {
  maxDuration: 300,
};

const SECONDARY_XML_URL =
  "https://www.propmls.com/property-export/26t676x0545/export_1.xml";
const SECONDARY_TABLE = "properties";
const SECONDARY_MIN_PRICE_EUR = 150_000;
const SECONDARY_CHUNK_SIZE = 100;
const SECONDARY_WRITE_DELAY_MS = 0;
const SECONDARY_DELETE_CHUNK_SIZE = 200;
const SECONDARY_SELECT_CHUNK_SIZE = 200;
const RETRY_DELAYS_MS = [1000, 2500, 5000, 10000, 15000];
let secondaryImportInProgress = false;

function toArray<T>(value: T | T[] | undefined | null): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function detectProperties(parsed: any): any[] {
  if (!parsed || typeof parsed !== "object") return [];
  if (parsed?.root?.property) return toArray(parsed.root.property);
  if (parsed?.properties?.property) return toArray(parsed.properties.property);
  if (parsed?.property) return toArray(parsed.property);

  const firstObjectKey = Object.keys(parsed).find(
    (k) => parsed[k] && typeof parsed[k] === "object",
  );
  if (!firstObjectKey) return [];

  const node = parsed[firstObjectKey];
  if (node?.property) return toArray(node.property);
  if (node?.listing) return toArray(node.listing);
  return [];
}

function getSecondaryPrice(property: any): number {
  const price = Number(property?.price ?? 0);
  return Number.isFinite(price) ? price : 0;
}

function normalizeUrlString(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&#38;/g, "&")
    .replace(/&AMP;/g, "&");
}

function normalizeUrlValue<T>(value: T): T {
  if (typeof value === "string") {
    return normalizeUrlString(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeUrlValue(item)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, any> = {};
    for (const [key, v] of Object.entries(value as Record<string, any>)) {
      out[key] = normalizeUrlValue(v);
    }
    return out as T;
  }
  return value;
}

function splitFeatureTokens(input: string): string[] {
  return input
    .split(/[,;|]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

function extractFeatures(property: any): string[] {
  const candidates: any[] = [
    property?.features?.feature,
    property?.features,
    property?.feature,
    property?.characteristics?.characteristic,
    property?.characteristics,
    property?.extras?.extra,
    property?.extras,
    property?.amenities?.amenity,
    property?.amenities,
    property?.equipment?.item,
    property?.equipment,
  ];

  const all = candidates.flatMap((c) => toArray(c));

  const normalized = all.flatMap((item) => {
    if (!item) return [];
    if (typeof item === "string") return splitFeatureTokens(item);
    if (typeof item === "object") {
      const textCandidate =
        item?.name ??
        item?.value ??
        item?.label ??
        item?.title ??
        item?.["#text"] ??
        item?.text;
      if (typeof textCandidate === "string") {
        return splitFeatureTokens(textCandidate);
      }
    }
    return [];
  });

  return Array.from(new Set(normalized));
}

const delay = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function isTransientSupabaseError(error: any) {
  const message = String(error?.message || error?.details || "").toLowerCase();
  const status = String(error?.status || error?.code || "");
  return (
    status.startsWith("5") ||
    message.includes("520") ||
    message.includes("502") ||
    message.includes("503") ||
    message.includes("504") ||
    message.includes("timeout") ||
    message.includes("network") ||
    message.includes("fetch failed")
  );
}

async function upsertChunkWithRetry(chunk: any[]) {
  for (let attempt = 1; attempt <= RETRY_DELAYS_MS.length + 1; attempt += 1) {
    const { error } = await supabaseServer!
      .from(SECONDARY_TABLE)
      .upsert(chunk, { onConflict: "external_id", ignoreDuplicates: false });

    if (!error) {
      return null;
    }

    if (!isTransientSupabaseError(error) || attempt > RETRY_DELAYS_MS.length) {
      return error;
    }

    await delay(RETRY_DELAYS_MS[attempt - 1]);
  }

  return { message: "Nie udało się zapisać chunku do Supabase" };
}

async function deleteStaleSecondaryRows(currentExternalIds: Set<string>) {
  const staleIds: string[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabaseServer!
      .from(SECONDARY_TABLE)
      .select("id,external_id")
      .like("external_id", "SEC-%")
      .order("id", { ascending: true })
      .range(from, from + SECONDARY_SELECT_CHUNK_SIZE - 1);

    if (error) {
      return { deletedRows: 0, error };
    }

    const rows = data || [];
    for (const row of rows) {
      if (!currentExternalIds.has(String(row.external_id))) {
        staleIds.push(String(row.id));
      }
    }

    if (rows.length < SECONDARY_SELECT_CHUNK_SIZE) break;
    from += SECONDARY_SELECT_CHUNK_SIZE;
    await delay(250);
  }

  let deletedRows = 0;
  for (let i = 0; i < staleIds.length; i += SECONDARY_DELETE_CHUNK_SIZE) {
    const ids = staleIds.slice(i, i + SECONDARY_DELETE_CHUNK_SIZE);
    const { error } = await supabaseServer!
      .from(SECONDARY_TABLE)
      .delete()
      .in("id", ids);

    if (error) {
      return { deletedRows, error };
    }

    deletedRows += ids.length;
    await delay(SECONDARY_WRITE_DELAY_MS);
  }

  return { deletedRows, error: null };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (!isOnesariEnabled()) {
    return rejectDisabledOnesari(res);
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!supabaseServer) {
    return res.status(500).json({
      error: "Brak SUPABASE_SERVICE_ROLE_KEY dla endpointu serwerowego",
    });
  }

  // Nocny import (zaplanowana funkcja Netlify) – zaufane wywołanie serwerowe, bez sesji użytkownika.
  if (!isOnesariCronRequest(req.headers)) {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) {
      return res.status(401).json({ error: "Brak tokenu dostępu" });
    }

    const { data: userData, error: userError } =
      await supabaseServer.auth.getUser(token);
    if (userError || !userData.user) {
      return res.status(401).json({ error: "Brak dostępu" });
    }
    if (!canAccessOnesari(userData.user.email)) {
      return res.status(403).json({ error: "Brak dostępu do Onesari" });
    }
  }

  let stage = "init";
  const streamMode = req.headers["x-import-progress"] === "1";
  let streamOpen = false;
  let lockAcquired = false;

  const sendEvent = (payload: Record<string, any>) => {
    if (!streamMode) return;
    if (!streamOpen) {
      res.writeHead(200, {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      });
      streamOpen = true;
    }
    res.write(`${JSON.stringify(payload)}\n`);
  };

  const sendProgress = (
    currentStage: string,
    message: string,
    percent: number,
    processed: number | null = null,
    total: number | null = null,
  ) => {
    sendEvent({
      type: "progress",
      stage: currentStage,
      message,
      percent,
      processed,
      total,
    });
  };

  // Import uruchomiony bezpośrednio (np. lokalnie, bez funkcji tła) też trafia do historii importów –
  // panel pokazuje wtedy poprawną datę ostatniej aktualizacji. Funkcja tła zapisuje historię sama (nagłówek x-onesari-run).
  const recordOwnRun = !req.headers["x-onesari-run"];
  const recordRun = async (status: "completed" | "failed", payload: Record<string, any>) => {
    if (!recordOwnRun) return;
    const errorText = String(payload?.error || payload?.details || "");
    await upsertImportRun(crypto.randomUUID(), "secondary", {
      status,
      message: status === "completed" ? "Secondary MLS: import zakończony." : `Secondary MLS: błąd – ${errorText}`,
      progressPercent: 100,
      processed: payload?.total_saved ?? null,
      total: payload?.total_mapped ?? payload?.total_xml ?? null,
      result: payload,
      error: status === "failed" ? errorText : null,
      completedAt: new Date().toISOString(),
    });
  };

  const sendError = async (status: number, payload: Record<string, any>) => {
    if (status !== 409) await recordRun("failed", payload);
    if (streamMode) {
      sendEvent({ type: "error", ok: false, status, ...payload });
      res.end();
      return;
    }
    return res.status(status).json(payload);
  };

  const sendResult = async (payload: Record<string, any>) => {
    await recordRun("completed", payload);
    if (streamMode) {
      sendEvent({ type: "result", ok: true, data: payload });
      res.end();
      return;
    }
    return res.status(200).json(payload);
  };

  try {
    if (secondaryImportInProgress) {
      return sendError(409, {
        error: "Import Secondary MLS już trwa. Poczekaj na zakończenie obecnego procesu.",
      });
    }

    secondaryImportInProgress = true;
    lockAcquired = true;

    const parser = new XMLParser({
      ignoreAttributes: false,
      processEntities: false,
      htmlEntities: false,
    });

    stage = "download_parse_xml";
    sendProgress(stage, "Pobieram XML Secondary MLS...", 5);
    let xmlData = "";
    let lastFetchError: any = null;
    const maxAttempts = 5;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await fetch(SECONDARY_XML_URL, {
          headers: { "cache-control": "no-cache" },
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        xmlData = await response.text();

        if (!xmlData || xmlData.length < 100) {
          throw new Error("Empty or truncated XML response");
        }

        lastFetchError = null;
        break;
      } catch (err: any) {
        lastFetchError = err;
        if (attempt < maxAttempts) {
          await delay(300 * attempt);
        }
      }
    }

    if (lastFetchError || !xmlData) {
      return sendError(500, {
        error: "Nie udało się pobrać XML",
        details: lastFetchError?.message ?? "download failed",
        stage,
        attempts: maxAttempts,
      });
    }

    sendProgress(stage, "Przetwarzam XML Secondary MLS...", 18);
    const parsed = parser.parse(xmlData);
    const properties = detectProperties(parsed);

    if (!properties.length) {
      return sendError(400, {
        error: "Nie znaleziono rekordów w XML (nieznana struktura feedu).",
      });
    }

    const eligibleProperties = properties.filter(
      (property: any) => getSecondaryPrice(property) >= SECONDARY_MIN_PRICE_EUR,
    );
    const skippedBelowMinPrice = properties.length - eligibleProperties.length;

    stage = "map_records";
    sendProgress(
      stage,
      `Mapuję oferty od ${SECONDARY_MIN_PRICE_EUR.toLocaleString("pl-PL")} EUR...`,
      30,
      eligibleProperties.length,
      eligibleProperties.length,
    );
    const idCollisions: Record<string, number> = {};
    let duplicateIdRows = 0;

    const mapped = eligibleProperties.map((property: any, index: number) => {
      const rawId =
        property?.id ??
        property?.ref ??
        property?.reference ??
        property?.listing_id ??
        property?.listingId ??
        index + 1;
      const baseExternalId = `SEC-${String(rawId)}`;
      idCollisions[baseExternalId] = (idCollisions[baseExternalId] ?? 0) + 1;
      const occurrence = idCollisions[baseExternalId];
      if (occurrence > 1) duplicateIdRows += 1;
      const externalId =
        occurrence === 1 ? baseExternalId : `${baseExternalId}-${occurrence}`;

      const features = extractFeatures(property);

      return {
        source: "SECONDARY_XML",
        external_id: externalId,
        ref: String(rawId),
        price: getSecondaryPrice(property),
        currency: property?.currency ?? null,
        type: property?.type ?? null,
        town: property?.town ?? property?.city ?? null,
        province: property?.province ?? property?.region ?? null,
        country: property?.country ?? null,
        new_build: false,
        beds: property?.beds ?? null,
        baths: property?.baths ?? null,
        features,
        images: normalizeUrlValue(
          toArray(property?.images?.image ?? property?.images ?? []),
        ),
        descriptions: property?.desc ?? property?.description ?? {},
        urls: normalizeUrlValue(property?.url ?? {}),
        updated_at: new Date(),
      };
    });

    // Martwe linki do zdjęć (404 na serwerze agencji) – oferta bez działającego zdjęcia znika ze strony.
    stage = "check_images";
    sendProgress(stage, `Sprawdzam zdjęcia ofert: 0/${mapped.length}`, 40, 0, mapped.length);
    const imageCheck = await pruneDeadImagesForRows(mapped as any[], (done, total) =>
      sendProgress(stage, `Sprawdzam zdjęcia ofert: ${done}/${total}`, 40 + Math.round((done / total) * 9), done, total),
    );

    stage = "insert_rows";
    const chunkSize = SECONDARY_CHUNK_SIZE;
    let insertedRows = 0;
    sendProgress(stage, `Rozpoczynam zapis do bazy: 0/${mapped.length}`, 50, 0, mapped.length);
    for (let i = 0; i < mapped.length; i += chunkSize) {
      const chunk = mapped.slice(i, i + chunkSize);
      const error = await upsertChunkWithRetry(chunk);

      if (error) {
        return sendError(500, {
          error: "Błąd zapisu do properties",
          details: error.message,
          stage,
          insertedRows,
        });
      }
      insertedRows += chunk.length;
      const percent =
        mapped.length > 0 ? Math.min(90, 50 + Math.round((insertedRows / mapped.length) * 40)) : 90;
      sendProgress(
        stage,
        `Zapis do bazy: ${insertedRows}/${mapped.length}`,
        percent,
        insertedRows,
        mapped.length,
      );

      if (insertedRows < mapped.length) {
        await delay(SECONDARY_WRITE_DELAY_MS);
      }
    }

    stage = "delete_stale_sec_rows";
    sendProgress(stage, "Czyszczę rekordy Secondary MLS spoza aktualnego XML...", 94, insertedRows, mapped.length);
    const currentExternalIds = new Set(
      mapped.map((property: any) => String(property.external_id)),
    );
    const { deletedRows, error: staleDeleteError } =
      await deleteStaleSecondaryRows(currentExternalIds);

    if (staleDeleteError) {
      return sendError(500, {
        error:
          staleDeleteError.message ||
          "Nowe dane zapisane, ale czyszczenie starych rekordów nie powiodło się.",
        stage,
        insertedRows,
      });
    }

    stage = "done";
    const payload = {
      message: "Export secondary XML do properties zakończony",
      total_xml: properties.length,
      total_mapped: mapped.length,
      total_skipped_below_min_price: skippedBelowMinPrice,
      min_price_eur: SECONDARY_MIN_PRICE_EUR,
      total_saved: insertedRows,
      total_deleted_sec: deletedRows,
      offers_without_working_images: imageCheck.deadOffers,
      offers_with_trimmed_images: imageCheck.trimmedOffers,
      duplicate_id_rows: duplicateIdRows,
      xml_url: SECONDARY_XML_URL,
      table: SECONDARY_TABLE,
      stage,
    };
    sendProgress(stage, "Import Secondary MLS zakończony.", 100, insertedRows, mapped.length);
    return sendResult(payload);
  } catch (err: any) {
    return sendError(500, {
      error: "Błąd serwera",
      details: err?.message ?? String(err),
      stage,
    });
  } finally {
    if (lockAcquired) {
      secondaryImportInProgress = false;
    }
  }
}
