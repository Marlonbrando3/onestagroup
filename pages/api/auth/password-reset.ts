import type { NextApiRequest, NextApiResponse } from "next";
import nodemailer from "nodemailer";
import { supabaseServer } from "@/lib/supabaseClient";

// „Nie pamiętasz hasła?” – własna wysyłka linku przez skrzynkę Onesty (LH.pl).
// Link zawsze prowadzi na naszą domenę (/reset-hasla?token_hash=…), niezależnie od „Site URL” w Supabase.
// Odpowiedź jest zawsze taka sama, żeby nie zdradzać, które adresy mają konto.

const ALLOWED_ORIGINS = ["https://onesta.com.pl", "https://www.onesta.com.pl", "http://localhost:3000"];
const DEFAULT_ORIGIN = "https://onesta.com.pl";
const recentRequests = new Map<string, number>();

function siteOrigin(req: NextApiRequest) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "");
  const proto = host.startsWith("localhost") ? "http" : "https";
  const origin = `${proto}://${host}`;
  return ALLOWED_ORIGINS.includes(origin) ? origin : DEFAULT_ORIGIN;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const email = String(req.body?.email || "").trim().toLowerCase();
  const next = req.body?.next === "/agent" ? "/agent" : "/crm";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Podaj poprawny adres e-mail." });
  if (!supabaseServer) return res.status(500).json({ error: "Brak konfiguracji serwera." });

  // Prosty bezpiecznik przed wielokrotnym klikaniem (ten sam adres najwyżej raz na minutę).
  const last = recentRequests.get(email) || 0;
  if (Date.now() - last < 60_000) return res.status(429).json({ error: "Link został już wysłany. Spróbuj ponownie za minutę." });
  recentRequests.set(email, Date.now());

  const { data, error } = await supabaseServer.auth.admin.generateLink({ type: "recovery", email });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) {
    // Brak konta albo inny błąd – na zewnątrz ta sama odpowiedź.
    return res.status(200).json({ ok: true });
  }

  const link = `${siteOrigin(req)}/reset-hasla?token_hash=${encodeURIComponent(tokenHash)}&type=recovery&next=${encodeURIComponent(next)}`;
  const fromEmail = String(process.env.FROM_EMAIL || "").trim();
  const password = String(process.env.EMAIL_PASS || "");
  if (!fromEmail || !password) return res.status(500).json({ error: "Brak konfiguracji wysyłki e-mail." });

  const safeLink = escapeHtml(link);
  const html = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="background:#f4f1eb;margin:0;padding:28px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #e5dac7;max-width:560px"><tr><td style="background:#182334;color:#ffffff;padding:28px 34px"><p style="color:#d8b66a;font-family:Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:2px;margin:0;text-transform:uppercase">Konto Onesta</p><h1 style="font-family:Georgia,serif;font-size:28px;font-weight:500;line-height:1.2;margin:12px 0 0">Ustaw nowe hasło</h1></td></tr><tr><td style="color:#344054;font-family:Arial,sans-serif;font-size:15px;line-height:1.65;padding:32px 34px"><p style="margin:0 0 22px">Otrzymaliśmy prośbę o ustawienie nowego hasła do konta <strong>${escapeHtml(email)}</strong> (CRM i strefa agenta Onesta).</p><p style="margin:0 0 26px;text-align:center"><a href="${safeLink}" style="background:#d6a650;color:#182334;display:inline-block;font-size:13px;font-weight:700;letter-spacing:1.4px;padding:15px 26px;text-decoration:none;text-transform:uppercase;border-radius:999px">Ustaw nowe hasło</a></p><p style="color:#667085;font-size:13px;margin:0 0 10px">Link jest jednorazowy i wygasa po godzinie.</p><p style="color:#667085;font-size:13px;margin:0">Jeśli to nie Ty prosiłeś o zmianę hasła, zignoruj tę wiadomość – hasło pozostanie bez zmian.</p></td></tr></table></td></tr></table></body></html>`;
  const text = `Ustaw nowe hasło do konta Onesta (${email}):\n${link}\n\nLink jest jednorazowy i wygasa po godzinie. Jeśli to nie Ty, zignoruj tę wiadomość.`;

  try {
    const transporter = nodemailer.createTransport({
      host: "mail-serwer141299.lh.pl",
      port: 465,
      secure: true,
      auth: { user: fromEmail, pass: password },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
    await transporter.sendMail({ from: `Onesta <${fromEmail}>`, to: email, subject: "Ustaw nowe hasło – konto Onesta", text, html });
  } catch {
    recentRequests.delete(email);
    return res.status(500).json({ error: "Nie udało się wysłać wiadomości. Spróbuj ponownie za chwilę." });
  }
  return res.status(200).json({ ok: true });
}
