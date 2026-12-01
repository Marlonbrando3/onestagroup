import crypto from "crypto";
import { onesariCronToken } from "./onesariImportAuth";

// Zaplanowana funkcja Netlify uruchamia import XML w tle (funkcja *-background odpowiada od razu 202).
export async function triggerOnesariXmlImport(kind: "metainmo" | "secondary") {
  const base = process.env.URL || process.env.DEPLOY_PRIME_URL || "https://onesta.com.pl";
  const token = onesariCronToken();
  if (!token) return { ok: false, error: "Brak klucza serwerowego" };
  const runId = crypto.randomUUID();
  const fn = kind === "metainmo" ? "metainmoToSupabase-background" : "secondaryToSupabase-background";
  const response = await fetch(`${base}/.netlify/functions/${fn}?runId=${runId}&trigger=cron`, {
    method: "POST",
    headers: { "x-onesari-cron": token },
  });
  return { ok: response.status === 202 || response.ok, status: response.status, runId };
}
