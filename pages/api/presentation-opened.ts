import type { NextApiRequest, NextApiResponse } from "next";
import { resolvePublicOfferListToken } from "@/lib/publicOfferListToken";
import { supabaseServer } from "@/lib/supabaseClient";

// Sam fakt pierwszego otwarcia linku do prezentacji (bez śledzenia, co klient ogląda).
// Służy tylko do sprawdzenia, czy wysłany link dotarł – w lejku pojawia się „!”, gdy przez 30 godz. nikt go nie otworzył.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false });
  }
  if (!supabaseServer) return res.status(500).json({ ok: false });
  const token = await resolvePublicOfferListToken((req.body ?? {}).token);
  if (!token) return res.status(400).json({ ok: false });
  await supabaseServer
    .from("agent_offer_lists")
    .update({ first_opened_at: new Date().toISOString() })
    .eq("public_token", token)
    .is("first_opened_at", null);
  return res.status(200).json({ ok: true });
}
