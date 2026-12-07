import type { NextApiRequest, NextApiResponse } from "next";
import { publicListings } from "@/lib/publicListings";
import { supabaseServer } from "@/lib/supabaseClient";

// Miejscowości dla regionów filtrowanych po prowincji (Cádiz, Mallorca, Castellón, Granada) –
// pole „Miasto” w wyszukiwarce. Pisownie różniące się akcentami/wielkością liter łączymy.
const ALLOWED = ["Cádiz", "Baleares", "Castellón", "Granada"];
const key = (value: string) =>
  value.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const province = String(req.query.region || "");
  if (!ALLOWED.includes(province)) return res.status(400).json({ error: "Nieznany region." });
  if (!supabaseServer) return res.status(500).json({ error: "Baza niedostępna." });
  const { data, error } = await publicListings(supabaseServer.from("properties").select("town")).eq("province", province).limit(2000);
  if (error) return res.status(500).json({ error: "Nie udało się pobrać miejscowości." });
  const groups = new Map<string, { counts: Map<string, number>; count: number }>();
  for (const row of (data || []) as { town: string | null }[]) {
    const name = String(row.town || "").trim();
    if (!name) continue;
    const group = groups.get(key(name)) || { counts: new Map(), count: 0 };
    group.count += 1;
    group.counts.set(name, (group.counts.get(name) || 0) + 1);
    groups.set(key(name), group);
  }
  const towns = [...groups.values()]
    .map(({ counts, count }) => {
      const spellings = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
      const label = spellings[0];
      return { name: label.charAt(0).toLocaleUpperCase("es-ES") + label.slice(1), value: spellings.join("|"), count };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.setHeader("Netlify-Vary", "query=region");
  return res.status(200).json({ towns });
}
