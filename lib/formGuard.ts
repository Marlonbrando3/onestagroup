import type { NextApiRequest, NextApiResponse } from "next";

// Ochrona formularzy mailowych przed pustymi zgłoszeniami (boty wysyłające żądania prosto do API,
// pomijające walidację w przeglądarce). Zwraca true, gdy zgłoszenie odrzucono – handler kończy wtedy pracę.
const text = (value: unknown) => String(value ?? "").trim();
const looksLikePhone = (value: string) => value.replace(/\D/g, "").length >= 7;
const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export function rejectEmptyContact(
  req: NextApiRequest,
  res: NextApiResponse,
  fields: { name?: unknown; phone?: unknown; email?: unknown; honeypot?: unknown },
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return true;
  }
  // Ukryte pole „website” wypełniają tylko boty – udajemy sukces, nic nie wysyłamy.
  if (text(fields.honeypot)) {
    res.status(200).json({ ok: true, status: 200 });
    return true;
  }
  const phone = text(fields.phone);
  const email = text(fields.email);
  const hasContact = looksLikePhone(phone) || looksLikeEmail(email);
  if (!hasContact) {
    res.status(400).json({ ok: false, status: 400, error: "Podaj telefon lub adres e-mail." });
    return true;
  }
  return false;
}
