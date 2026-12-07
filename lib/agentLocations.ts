import { navigationCountries, navigationRegionLabel } from "@/lib/propertyNavigation";
import { SEO_REGIONS } from "@/lib/seoLocations";
import { supabaseServer } from "@/lib/supabaseClient";

// Filtr „Regiony i miasta” w panelu agenta.
// 07.12.2026: każda miejscowość z XML-a jest osobną pozycją (bez grupowania pod główne miasta),
// żeby żadna oferta nie znikała przy wyborze konkretnych miast. Pisownie różniące się tylko
// akcentami lub wielkością liter („Mojacar” / „Mojácar”) łączymy w jedną pozycję.

export type AgentCoastGroup = { id: string; name: string; provinces: string[] };
export type AgentTown = { id: string; name: string; count: number; spellings: string[] };
export type AgentCoast = AgentCoastGroup & { count: number; towns: AgentTown[] };

const EXTRA_PROVINCES: Record<string, string[]> = {
  mallorca: ["Baleares", "Mallorca", "Majorca"],
  cypr_poludniowy: ["Cypr Południowy"],
};

// Prowincje bez własnego wybrzeża w słowniku lokalizacji – osobne pozycje w filtrze.
const EXTRA_COASTS: AgentCoastGroup[] = [
  { id: "cadiz", name: "Cádiz", provinces: ["Cádiz", "Cadiz"] },
  { id: "castellon", name: "Costa Azahar (Castellón)", provinces: ["Castellón", "Castellon", "Castelló"] },
  { id: "granada", name: "Costa Tropical (Granada)", provinces: ["Granada"] },
  { id: "valencia", name: "Walencja", provinces: ["Valencia", "València"] },
];

let groupsCache: AgentCoastGroup[] | null = null;
export function agentCoastGroups(): AgentCoastGroup[] {
  return (groupsCache ||= [
    ...navigationCountries.flatMap((country) =>
      country.regions.map((region) => {
        const seoRegion = SEO_REGIONS.find((item) => item.locationId === region.id);
        const provinces = [
          ...new Set([...(seoRegion?.provinces || []), ...(EXTRA_PROVINCES[region.id] || []), region.name]),
        ];
        return { id: region.id, name: navigationRegionLabel(region.name, "pl"), provinces };
      }),
    ),
    ...EXTRA_COASTS,
  ]);
}

const lower = (value: unknown) => String(value || "").trim().toLowerCase();
export const townKey = (value: unknown) =>
  lower(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function coastOfProvince(province: unknown) {
  const value = townKey(province);
  return agentCoastGroups().find((coast) => coast.provinces.some((item) => townKey(item) === value)) || null;
}

// Wszystkie miejscowości z bazy (oferty ze zdjęciami), z liczbą ofert. Pamięć: 1 godzina.
const PAGE = 1000;
const CACHE_MS = 60 * 60 * 1000;
let indexCache: { at: number; coasts: AgentCoast[]; towns: Map<string, AgentTown> } | null = null;

export async function agentLocationIndex() {
  if (indexCache && Date.now() - indexCache.at < CACHE_MS) return indexCache;
  const rows: { town: string | null; province: string | null }[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabaseServer!
      .from("properties")
      .select("town, province")
      .not("images", "is", null)
      .neq("images", "[]")
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...((data || []) as typeof rows));
    if (!data || data.length < PAGE) break;
  }

  const coasts = new Map<string, AgentCoast>();
  const towns = new Map<string, AgentTown>();
  const spellingCounts = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const coast = coastOfProvince(row.province);
    if (!coast) continue;
    const entry = coasts.get(coast.id) || { ...coast, count: 0, towns: [] };
    entry.count += 1;
    coasts.set(coast.id, entry);
    const name = String(row.town || "").trim();
    const key = townKey(name);
    if (!key) continue;
    const id = `${coast.id}:${key}`;
    const town = towns.get(id) || { id, name, count: 0, spellings: [] };
    town.count += 1;
    if (!town.spellings.includes(name)) town.spellings.push(name);
    towns.set(id, town);
    const counts = spellingCounts.get(id) || new Map<string, number>();
    counts.set(name, (counts.get(name) || 0) + 1);
    spellingCounts.set(id, counts);
  }
  // Nazwa wyświetlana: najczęstsza pisownia, przy remisie ta z polskimi/hiszpańskimi znakami.
  for (const [id, town] of towns) {
    const counts = [...(spellingCounts.get(id) || new Map()).entries()];
    counts.sort((a, b) => b[1] - a[1] || Number(/[^\x00-\x7f]/.test(b[0])) - Number(/[^\x00-\x7f]/.test(a[0])));
    const best = counts[0]?.[0] || town.name;
    town.name = best.charAt(0).toLocaleUpperCase("es-ES") + best.slice(1);
    coasts.get(id.split(":")[0])?.towns.push(town);
  }
  const list = [...coasts.values()]
    .map((coast) => ({ ...coast, towns: coast.towns.sort((a, b) => a.name.localeCompare(b.name, "es")) }))
    .sort((a, b) => b.count - a.count);
  indexCache = { at: Date.now(), coasts: list, towns };
  return indexCache;
}

// Warunki do filtra PostgREST (.or): oferta pasuje do któregokolwiek zaznaczonego wybrzeża lub miasta.
export async function agentLocationConditions(regionIds: string[], townIds: string[]) {
  const quoted = (value: string) => `"${value.replace(/["\\]/g, "")}"`;
  const conditions: string[] = [];
  for (const coast of agentCoastGroups().filter((item) => regionIds.includes(item.id))) {
    coast.provinces.forEach((province) => conditions.push(`province.ilike.${quoted(province)}`));
  }
  if (townIds.length) {
    const { towns } = await agentLocationIndex();
    for (const id of townIds) {
      const town = towns.get(id);
      const coast = agentCoastGroups().find((item) => item.id === id.split(":")[0]);
      if (!town || !coast) continue;
      const provinces = coast.provinces.map(quoted).join(",");
      const names = town.spellings.map(quoted).join(",");
      conditions.push(`and(province.in.(${provinces}),town.in.(${names}))`);
    }
  }
  return conditions;
}
