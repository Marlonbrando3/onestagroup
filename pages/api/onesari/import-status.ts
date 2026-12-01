import type { NextApiRequest, NextApiResponse } from "next";
import { supabaseServer } from "../../../lib/supabaseClient";
import { canAccessOnesari, isOnesariEnabled, rejectDisabledOnesari } from "../../../lib/onesariFeature";
import { mapImportRunsError } from "../../../lib/onesariImportRuns";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isOnesariEnabled()) {
    return rejectDisabledOnesari(res);
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!supabaseServer) {
    return res.status(500).json({ error: "Brak SUPABASE_SERVICE_ROLE_KEY" });
  }

  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return res.status(401).json({ error: "Brak tokenu dostępu" });
  }

  const { data: userData, error: userError } = await supabaseServer.auth.getUser(token);
  if (userError || !userData.user) {
    return res.status(401).json({ error: "Brak dostępu" });
  }
  if (!canAccessOnesari(userData.user.email)) {
    return res.status(403).json({ error: "Brak dostępu do Onesari" });
  }

  // Ostatni import każdego źródła (do informacji „ostatnia aktualizacja” przy przyciskach).
  if (req.query.latest === "1") {
    const latest: Record<string, unknown> = {};
    for (const kind of ["metainmo", "secondary"]) {
      const { data: rows, error: latestError } = await supabaseServer
        .from("onesari_import_runs")
        .select("status,message,completed_at,updated_at,result")
        .eq("kind", kind)
        .in("status", ["completed", "failed"])
        .order("updated_at", { ascending: false })
        .limit(1);
      if (latestError) return res.status(500).json({ error: mapImportRunsError(latestError) });
      const row = rows?.[0];
      // Historia importów bywa niepełna (starsze importy lokalne nie były zapisywane) – sprawdzamy też,
      // kiedy oferty z tego źródła faktycznie się zmieniły, i pokazujemy późniejszą z dat.
      const source = kind === "metainmo" ? "METAINMO" : "SECONDARY_XML";
      const [{ data: newest }, { count: offersCount }] = await Promise.all([
        supabaseServer.from("properties").select("updated_at").eq("source", source).order("updated_at", { ascending: false }).limit(1),
        supabaseServer.from("properties").select("id", { count: "exact", head: true }).eq("source", source),
      ]);
      const propertiesUpdatedAt = newest?.[0]?.updated_at ? String(newest[0].updated_at) : null;
      const runFinishedAt = row ? String(row.completed_at || row.updated_at) : null;
      if (propertiesUpdatedAt && (!runFinishedAt || Date.parse(propertiesUpdatedAt) > Date.parse(runFinishedAt) + 60_000)) {
        latest[kind] = {
          status: "completed",
          automatic: false,
          finishedAt: propertiesUpdatedAt,
          saved: offersCount ?? null,
          removed: 0,
          error: null,
        };
        continue;
      }
      latest[kind] = row
        ? {
            status: row.status,
            automatic: String(row.message || "").includes("(automatycznie)"),
            finishedAt: row.completed_at || row.updated_at,
            saved: Number((row.result as any)?.total_saved ?? (row.result as any)?.total_after_dedupe ?? 0) || null,
            removed:
              Number((row.result as any)?.total_deleted_stale ?? (row.result as any)?.total_deleted_sec ?? 0) || 0,
            error: row.status === "failed" ? String(row.message || "") : null,
          }
        : null;
    }
    return res.status(200).json({ latest });
  }

  const id = String(req.query.id || "").trim();
  if (!id) {
    return res.status(400).json({ error: "Brak ID importu" });
  }

  const { data, error } = await supabaseServer
    .from("onesari_import_runs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return res.status(500).json({ error: mapImportRunsError(error) });
  }

  if (!data) {
    return res.status(404).json({ error: "Nie znaleziono importu" });
  }

  return res.status(200).json({
    importRun: {
      id: data.id,
      kind: data.kind,
      status: data.status,
      message: data.message,
      progressPercent: data.progress_percent,
      processed: data.processed,
      total: data.total,
      result: data.result,
      error: data.error,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
      completedAt: data.completed_at,
    },
  });
}
