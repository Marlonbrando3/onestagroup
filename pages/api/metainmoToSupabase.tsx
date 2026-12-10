import type { NextApiRequest, NextApiResponse } from "next";
import crypto from "crypto";
import { upsertImportRun } from "../../lib/onesariImportRuns";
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

const METAINMO_CHUNK_SIZE = 100;
const METAINMO_WRITE_DELAY_MS = 0;
const METAINMO_DELETE_CHUNK_SIZE = 200;
const METAINMO_SELECT_CHUNK_SIZE = 200;
const RETRY_DELAYS_MS = [1000, 2500, 5000, 10000, 15000];
const METAINMO_XML_URL =
  "https://xml.redsp.net/files/1127/9317amm45f/dom-hisz-kyero_v3.xml";
// Feed REDSP v4: te same oferty, dodatkowo numer projektu (<development_ref>) i piętro (<floor>).
// Z niego bierzemy tylko te dwa pola; reszta importu dalej korzysta z feedu Kyero v3.
const METAINMO_V4_XML_URL =
  "https://xml.redsp.net/files/1127/9317amm45f/dom-hisz-redsp_v4.xml";
let metainmoImportInProgress = false;

const delay = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function toArray<T>(value: T | T[] | undefined | null): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function toText(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text ? text : null;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  const text = toText(value);
  if (!text) return null;

  const normalized = text.replace(",", ".").match(/-?\d+(?:\.\d+)?/);
  if (!normalized) return null;

  const parsed = Number(normalized[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function toInteger(value: unknown): number | null {
  const number = toNumber(value);
  return number === null ? null : Math.round(number);
}

function toBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  const text = toText(value)?.toLowerCase();
  if (!text) return null;
  if (["1", "true", "yes", "tak"].includes(text)) return true;
  if (["0", "false", "no", "nie"].includes(text)) return false;
  return null;
}

function normalizeProvince(value: unknown): string | null {
  const province = toText(value);
  if (!province) return null;

  const normalized = province
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  return normalized === "malaga" ? "Malaga" : province;
}

function decodeDescriptionText(value: string): string {
  const decodedNumericEntities = value.replace(
    /&#(?:x([\da-f]+)|(\d+));/gi,
    (entity, hexValue, decimalValue) => {
      const codePoint = Number.parseInt(hexValue ?? decimalValue, hexValue ? 16 : 10);
      if (!Number.isFinite(codePoint)) return entity;

      try {
        return String.fromCodePoint(codePoint);
      } catch {
        return entity;
      }
    },
  );

  return decodedNumericEntities
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\r\n?/g, "\n");
}

function normalizeDescriptions(value: unknown): unknown {
  if (typeof value === "string") return decodeDescriptionText(value);
  if (Array.isArray(value)) return value.map(normalizeDescriptions);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        normalizeDescriptions(item),
      ]),
    );
  }
  return value;
}

function featureMeasurement(
  features: string[],
  pattern: RegExp,
): number | null {
  for (const feature of features) {
    const match = feature.match(pattern);
    if (match?.[1]) return toNumber(match[1]);
  }
  return null;
}

function normalizeTimestamp(value: unknown): string {
  const text = toText(value);
  if (!text) return new Date().toISOString();
  const date = new Date(text.replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function buildMetainmoExternalId(property: any): string | null {
  const rawId =
    toText(property?.id) ??
    toText(property?.ref) ??
    toText(property?.reference) ??
    toText(property?.url?.pl) ??
    toText(property?.url?.en) ??
    toText(property?.url);

  return rawId ? `MTI-${rawId}` : null;
}

type DevelopmentInfo = {
  development_ref: string | null;
  floor: number | null;
  delivery_date: string | null;
  key_ready: boolean | null;
  off_plan: boolean | null;
};

// Mapa ref → { development_ref, floor } z feedu v4. Gdy feed jest niedostępny, zwraca null
// i import zapisuje oferty bez zmiany tych pól (nie kasujemy ich).
async function loadDevelopmentInfo(): Promise<Map<string, DevelopmentInfo> | null> {
  try {
    const response = await fetch(METAINMO_V4_XML_URL, { headers: { "cache-control": "no-cache" } });
    if (!response.ok) return null;
    const xml = await response.text();
    const tag = (block: string, name: string) => {
      const match = block.match(new RegExp(`<${name}>([^<]*)</${name}>`));
      return match ? match[1].trim() : "";
    };
    const info = new Map<string, DevelopmentInfo>();
    for (const block of xml.split("</property>")) {
      const ref = tag(block, "ref");
      if (!ref) continue;
      const floor = tag(block, "floor");
      const delivery = tag(block, "delivery_date").match(/^(\d{4})-(\d{2})-(\d{2})/);
      const keyReady = tag(block, "key_ready");
      const offPlan = tag(block, "off_plan");
      info.set(ref, {
        delivery_date:
          delivery && Number(delivery[1]) >= 2000 && Number(delivery[2]) >= 1 && Number(delivery[2]) <= 12
            ? `${delivery[1]}-${delivery[2]}-${delivery[3] === "00" ? "01" : delivery[3]}`
            : null,
        key_ready: keyReady === "1" ? true : keyReady === "0" ? false : null,
        off_plan: offPlan === "1" ? true : offPlan === "0" ? false : null,
        development_ref: tag(block, "development_ref") || null,
        floor: floor !== "" && Number.isFinite(Number(floor)) ? Number(floor) : null,
      });
    }
    return info.size ? info : null;
  } catch (error) {
    console.error("Import REDSP: nie udało się pobrać feedu v4 (numery projektów)", error);
    return null;
  }
}

function detectProperties(parsed: any): any[] {
  if (!parsed || typeof parsed !== "object") return [];
  if (parsed?.root?.property) return toArray(parsed.root.property);
  if (parsed?.properties?.property) return toArray(parsed.properties.property);
  if (parsed?.property) return toArray(parsed.property);

  const firstObjectKey = Object.keys(parsed).find(
    (key) => parsed[key] && typeof parsed[key] === "object",
  );
  if (!firstObjectKey) return [];

  const node = parsed[firstObjectKey];
  if (node?.property) return toArray(node.property);
  return [];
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
    for (const [key, item] of Object.entries(value as Record<string, any>)) {
      out[key] = normalizeUrlValue(item);
    }
    return out as T;
  }
  return value;
}

function splitFeatureTokens(input: string): string[] {
  return input
    .split(/[,;|]/)
    .map((value) => value.trim())
    .filter(Boolean);
}

function extractFeatures(property: any): string[] {
  const directCandidates: any[] = [
    property?.features?.feature,
    property?.feature,
    property?.amenities?.amenity,
    property?.extras?.extra,
  ];

  const directValues = directCandidates.flatMap((candidate) => toArray(candidate));
  const directFeatures = directValues.flatMap((item) => {
    if (typeof item === "string") return splitFeatureTokens(item);
    if (item && typeof item === "object") {
      const textCandidate =
        item?.name ?? item?.value ?? item?.label ?? item?.title ?? item?.["#text"];
      return typeof textCandidate === "string" ? splitFeatureTokens(textCandidate) : [];
    }
    return [];
  });

  const keyedFlags =
    property?.features && typeof property.features === "object" && !Array.isArray(property.features)
      ? Object.entries(property.features)
          .filter(([key, value]) => key !== "feature" && toBoolean(value) === true)
          .map(([key]) => key)
      : [];

  return Array.from(new Set([...directFeatures, ...keyedFlags]));
}

function buildRawPayload(property: any) {
  return {
    id: toText(property?.id),
    complex_id: toText(property?.complex_id),
    complex: toText(property?.complex),
    complex_url: toText(property?.complex_url),
    created: toText(property?.created),
    updated: toText(property?.updated),
    company: toText(property?.company),
    category: toText(property?.category),
    street: toText(property?.street),
    distance_airport: toText(property?.distance_airport),
    hospital_distance: toText(property?.hospital_distance),
    distance_beach: toText(property?.distance_beach),
    location_detail: toText(property?.location_detail),
    energy_rating: property?.energy_rating ?? null,
  };
}

export function mapMetainmoProperty(property: any) {
  const features = extractFeatures(property);
  const distanceToSea =
    toInteger(property.distance_beach) ??
    toInteger(
      featureMeasurement(
        features,
        /^Beach:\s*([\d.,]+)\s*Meters\b/i,
      ),
    );
  const surfaceUsable =
    toNumber(property.usable_living_area_m2) ??
    featureMeasurement(
      features,
      /^Useable Build Space:\s*([\d.,]+)\s*Msq\.?\b/i,
    );
  const title =
    toText(property?.name?.pl) ??
    toText(property?.name?.en) ??
    toText(property?.name) ??
    null;

  return {
    source: "METAINMO",
    external_id: buildMetainmoExternalId(property),
    complex_id:
      toText(property.complex_id) ??
      toText(property.complex_url) ??
      toText(property.complex) ??
      null,

    price: toNumber(property.price),
    currency: toText(property.currency),
    price_freq: toText(property.price_freq),
    operation:
      toText(property.price_freq) ??
      (toText(property.type)?.toLowerCase() === "sale" ? "sale" : null),

    part_ownership: toBoolean(property.part_ownership),
    leasehold: toBoolean(property.leasehold),
    new_build: true,

    type: toText(property.type),
    town: toText(property.town) ?? toText(property.city),
    province: normalizeProvince(property.province ?? property.region),
    country: toText(property.country) ?? "Spain",
    ref: toText(property.ref),

    surface_built: toNumber(property.surface_area?.built ?? property.surface_area),
    surface_plot: toNumber(property.surface_area?.plot ?? property.plot_area),
    surface_usable: surfaceUsable,

    latitude: toNumber(property.location?.latitude ?? property.latitude),
    longitude: toNumber(property.location?.longitude ?? property.longitude),

    beds: toInteger(property.beds),
    baths: toInteger(property.baths),
    pool:
      toBoolean(property.pool) ??
      features.some((feature) => feature.toLowerCase().includes("pool")),

    urls: normalizeUrlValue(property.url ?? {}),
    descriptions: normalizeDescriptions(property.desc ?? {}),
    features,
    images: normalizeUrlValue(toArray(property.images?.image ?? property.images)),

    date: toText(property.date) ?? toText(property.created),
    updated_at: normalizeTimestamp(property.updated ?? property.date),
    title,
    distance_to_sea_m: distanceToSea,
    raw_payload: buildRawPayload(property),
  };
}

function dedupeRowsByExternalId(rows: any[]) {
  const uniqueRows = new Map<string, any>();
  let duplicateRows = 0;
  let skippedRows = 0;

  for (const row of rows) {
    const externalId = toText(row?.external_id);
    if (!externalId) {
      skippedRows += 1;
      continue;
    }

    if (uniqueRows.has(externalId)) {
      duplicateRows += 1;
    }

    uniqueRows.set(externalId, row);
  }

  return {
    rows: Array.from(uniqueRows.values()),
    duplicateRows,
    skippedRows,
  };
}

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
      .from("properties")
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

async function deleteStaleMetainmoRows(currentExternalIds: Set<string>) {
  const staleIds: string[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabaseServer!
      .from("properties")
      .select("id,external_id")
      .eq("source", "METAINMO")
      .order("id", { ascending: true })
      .range(from, from + METAINMO_SELECT_CHUNK_SIZE - 1);

    if (error) {
      return { deletedRows: 0, error };
    }

    const rows = data || [];
    for (const row of rows) {
      if (!currentExternalIds.has(String(row.external_id))) {
        staleIds.push(String(row.id));
      }
    }

    if (rows.length < METAINMO_SELECT_CHUNK_SIZE) break;
    from += METAINMO_SELECT_CHUNK_SIZE;
    await delay(250);
  }

  let deletedRows = 0;
  for (let i = 0; i < staleIds.length; i += METAINMO_DELETE_CHUNK_SIZE) {
    const ids = staleIds.slice(i, i + METAINMO_DELETE_CHUNK_SIZE);
    const { error } = await supabaseServer!
      .from("properties")
      .delete()
      .in("id", ids);

    if (error) {
      return { deletedRows, error };
    }

    deletedRows += ids.length;
    await delay(METAINMO_WRITE_DELAY_MS);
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
    stage: string,
    message: string,
    percent: number,
    processed: number | null = null,
    total: number | null = null,
  ) => {
    sendEvent({ type: "progress", stage, message, percent, processed, total });
  };

  // Import uruchomiony bezpośrednio (np. lokalnie, bez funkcji tła) też trafia do historii importów –
  // panel pokazuje wtedy poprawną datę ostatniej aktualizacji. Funkcja tła zapisuje historię sama (nagłówek x-onesari-run).
  const recordOwnRun = !req.headers["x-onesari-run"];
  const recordRun = async (status: "completed" | "failed", payload: Record<string, any>) => {
    if (!recordOwnRun) return;
    const errorText = String(payload?.error || payload?.details || "");
    await upsertImportRun(crypto.randomUUID(), "metainmo", {
      status,
      message: status === "completed" ? "REDSP: import zakończony." : `REDSP: błąd – ${errorText}`,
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
    if (metainmoImportInProgress) {
      return sendError(409, {
        error: "Import REDSP już trwa. Poczekaj na zakończenie obecnego procesu.",
      });
    }

    metainmoImportInProgress = true;
    lockAcquired = true;

    sendProgress("download_xml", "Pobieram XML REDSP...", 5);
    // Feed v4 (numery projektów i piętra) pobieramy równolegle z głównym XML.
    const developmentInfoPromise = loadDevelopmentInfo();
    const response = await fetch(METAINMO_XML_URL, {
      headers: { "cache-control": "no-cache" },
    });

    if (!response.ok) {
      return sendError(500, { error: "Nie udało się pobrać XML" });
    }

    const xmlData = await response.text();

    sendProgress("parse_xml", "Przetwarzam XML...", 15);
    const parser = new XMLParser({ ignoreAttributes: false });
    const parsed = parser.parse(xmlData);
    const properties = detectProperties(parsed);

    if (!properties.length) {
      return sendError(400, {
        error: "Nie znaleziono rekordów w XML (nieznana struktura feedu).",
      });
    }

    sendProgress("map_records", "Mapuję rekordy z XML...", 28, properties.length, properties.length);
    // 🔹 mapowanie XML → struktura do Supabase
    const mapped = properties.map(mapMetainmoProperty);

    sendProgress("development_info", "Dopisuję numery projektów, piętra i terminy oddania (feed v4)...", 40);
    const developmentInfo = await developmentInfoPromise;
    if (developmentInfo) {
      for (const row of mapped as Array<Record<string, any>>) {
        const info = row?.ref ? developmentInfo.get(String(row.ref)) : undefined;
        row.development_ref = info?.development_ref ?? null;
        row.floor = info?.floor ?? null;
        row.delivery_date = info?.delivery_date ?? null;
        row.key_ready = info?.key_ready ?? null;
        row.off_plan = info?.off_plan ?? null;
      }
    }

    const {
      rows: uniqueMetainmoRows,
      duplicateRows,
      skippedRows,
    } = dedupeRowsByExternalId(mapped);

    const chunkSize = METAINMO_CHUNK_SIZE;
    const totalRows = uniqueMetainmoRows.length;
    let savedRows = 0;

    sendProgress(
      "insert_rows",
      `Rozpoczynam zapis do bazy: 0/${totalRows}`,
      50,
      0,
      totalRows,
    );

    // 🔹 wysyłka do Supabase
    for (let i = 0; i < uniqueMetainmoRows.length; i += chunkSize) {
      const chunk = uniqueMetainmoRows.slice(i, i + chunkSize);

      const error = await upsertChunkWithRetry(chunk);

      if (error) {
        console.error(error);
        return sendError(500, { error: error.message || "Błąd zapisu do properties" });
      }

      savedRows += chunk.length;
      const percent =
        totalRows > 0 ? Math.min(90, 50 + Math.round((savedRows / totalRows) * 40)) : 90;
      sendProgress(
        "insert_rows",
        `Zapis do bazy: ${savedRows}/${totalRows}`,
        percent,
        savedRows,
        totalRows,
      );

      if (savedRows < totalRows) {
        await delay(METAINMO_WRITE_DELAY_MS);
      }
    }

    sendProgress(
      "delete_stale_rows",
      "Czyszczę rekordy, których nie ma już w XML...",
      94,
      savedRows,
      totalRows,
    );
    const currentExternalIds = new Set(
      uniqueMetainmoRows.map((property: any) => String(property.external_id)),
    );
    const { deletedRows, error: staleDeleteError } =
      await deleteStaleMetainmoRows(currentExternalIds);

    if (staleDeleteError) {
      console.error(staleDeleteError);
      return sendError(500, {
        error:
          staleDeleteError.message ||
          "Nowe dane zapisane, ale czyszczenie starych rekordów nie powiodło się.",
      });
    }

    const payload = {
      message: "Export do Supabase zakończony",
      total_xml: mapped.length,
      total_after_dedupe: uniqueMetainmoRows.length,
      total_saved: savedRows,
      total_deleted_stale: deletedRows,
      duplicate_external_id_rows: duplicateRows,
      skipped_missing_external_id_rows: skippedRows,
    };

    sendProgress("done", "Import METAINMO zakończony.", 100, totalRows, totalRows);
    return sendResult(payload);
  } catch (err) {
    console.error(err);
    return sendError(500, { error: "Błąd serwera" });
  } finally {
    if (lockAcquired) {
      metainmoImportInProgress = false;
    }
  }
}
