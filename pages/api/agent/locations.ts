import type { NextApiRequest, NextApiResponse } from "next";
import { authenticateAgent } from "@/lib/agentAuthServer";
import { agentLocationIndex } from "@/lib/agentLocations";
import { supabaseServer } from "@/lib/supabaseClient";

// Wybrzeża i WSZYSTKIE miejscowości z bazy do filtra „Regiony i miasta” w panelu agenta,
// z liczbą ofert (oferty ze zdjęciami, jak w /api/agent/properties). Pamięć: 1 godzina.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const auth = await authenticateAgent(req);
  if (!auth.agent || !supabaseServer) {
    return res.status(auth.status).json({ error: auth.error });
  }

  try {
    const { coasts } = await agentLocationIndex();
    return res.status(200).json({
      coasts: coasts.map(({ id, name, count, towns }) => ({
        id,
        name,
        count,
        towns: towns.map((town) => ({ id: town.id, name: town.name, count: town.count })),
      })),
    });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || "Nie udało się pobrać lokalizacji" });
  }
}
