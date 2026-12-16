import crypto from "crypto";
import type { NextApiRequest, NextApiResponse } from "next";
import { runCrmReminders } from "@/lib/crmReminders";
import { runDataRetention } from "@/lib/dataRetention";
import { runBackgroundXmlImport } from "@/lib/onesariBackgroundImport";
import { onesariCronToken } from "@/lib/onesariImportAuth";
import metainmoHandler from "../metainmoToSupabase";
import secondaryHandler from "../secondaryToSupabase";

// Zadania cykliczne na Google Cloud Run – wywołuje je Google Cloud Scheduler
// (zastępują zaplanowane funkcje z netlify/functions). Nagłówek x-cron-secret = zmienna CRON_SECRET.
//   crm-reminders   */5 * * * *   przypomnienia CRM (przy okazji trzyma serwer w gotowości)
//   nightly-redsp   10 3 * * *    import XML REDSP, potem retencja danych
//   nightly-secondary 40 3 * * *  import XML Secondary MLS
// Import trwa do ~15 min i biegnie w trakcie zapytania (Cloud Run: limit 60 min, Scheduler: 30 min).
export const config = { maxDuration: 1800 };

function authorized(req: NextApiRequest) {
  const expected = process.env.CRON_SECRET || "";
  const given = String(req.headers["x-cron-secret"] || "");
  if (expected.length < 32 || given.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

async function runImport(kind: "metainmo" | "secondary") {
  const event = {
    queryStringParameters: { runId: crypto.randomUUID(), trigger: "cron" },
    headers: { "x-onesari-cron": onesariCronToken() },
  };
  return kind === "metainmo"
    ? runBackgroundXmlImport(event, "metainmo", "REDSP", metainmoHandler)
    : runBackgroundXmlImport(event, "secondary", "Secondary MLS", secondaryHandler);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("CDN-Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!authorized(req)) return res.status(401).json({ error: "Unauthorized" });

  const job = String(req.query.job || "");
  try {
    let result: unknown;
    if (job === "crm-reminders") {
      result = await runCrmReminders();
    } else if (job === "nightly-redsp") {
      const imported = await runImport("metainmo");
      const retention = await runDataRetention();
      result = { imported, retention };
    } else if (job === "nightly-secondary") {
      result = await runImport("secondary");
    } else if (job === "data-retention") {
      result = await runDataRetention();
    } else {
      return res.status(404).json({ error: "Unknown job" });
    }
    console.log(`cron ${job}`, JSON.stringify(result));
    return res.status(200).json({ ok: true, job, result });
  } catch (error: any) {
    console.error(`cron ${job} failed`, error);
    return res.status(500).json({ ok: false, job, error: error?.message || "failed" });
  }
}
