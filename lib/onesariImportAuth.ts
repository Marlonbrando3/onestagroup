import crypto from "crypto";

// Automatyczny (nocny) import XML: zaufane wywołanie serwer → serwer bez sesji użytkownika.
// Token wyliczany z klucza serwerowego (sam klucz nigdy nie wychodzi poza serwer).
export function onesariCronToken() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!secret) return "";
  return crypto.createHash("sha256").update(`${secret}:onesari-xml-cron`).digest("hex");
}

export function isOnesariCronRequest(headers: Record<string, unknown>) {
  const expected = onesariCronToken();
  const given = String(headers["x-onesari-cron"] || "");
  if (!expected || given.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}
