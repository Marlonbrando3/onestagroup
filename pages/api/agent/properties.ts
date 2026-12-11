import type { NextApiRequest, NextApiResponse } from "next";
import { authenticateAgent } from "@/lib/agentAuthServer";
import { AGENT_OFFER_CARD_COLUMNS } from "@/lib/agentOffers";
import { getPropertyCountryOption } from "@/lib/propertyCountries";
import { agentLocationConditions } from "@/lib/agentLocations";
import { supabaseServer } from "@/lib/supabaseClient";

const PAGE_SIZE = 30;

function queryText(value: string | string[] | undefined) {
  return String(Array.isArray(value) ? value[0] : value || "").trim();
}

function queryNumber(value: string | string[] | undefined) {
  const parsed = Number(queryText(value));
  return Number.isFinite(parsed) ? parsed : null;
}

// Wiele wartości jednego parametru (?regions=a&regions=b), maks. 100.
function queryList(value: string | string[] | undefined) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.map((item) => String(item).trim()).filter(Boolean).slice(0, 100);
}

function safeSearchValue(value: string) {
  return value.replace(/[%_,()"'\\]/g, " ").replace(/\s+/g, " ").trim();
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const auth = await authenticateAgent(req);
  if (!auth.agent || !supabaseServer) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const page = Math.max(1, Math.floor(queryNumber(req.query.page) || 1));
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const search = safeSearchValue(queryText(req.query.search));
  // Numer referencyjny z feedu (<ref>, np. SP1526, N9115) albo nasz numer oferty (MTI-…).
  // Spacje traktujemy jak dowolny łącznik, np. „MTI 3118” znajdzie MTI-3118-115-10-115.
  const ref = safeSearchValue(queryText(req.query.ref)).replace(/\s+/g, "%");
  const country = queryText(req.query.country);
  const province = queryText(req.query.province);
  const regions = queryList(req.query.regions);
  const towns = queryList(req.query.towns);
  // Typy nieruchomości – wiele naraz (?type=Villa&type=Bungalow); „all” = bez filtra.
  const types = queryList(req.query.type)
    .map(safeSearchValue)
    .filter((item) => item && item !== "all")
    .slice(0, 20);
  const market = queryText(req.query.market);
  const bedsMin = queryNumber(req.query.bedsMin);
  const priceMin = queryNumber(req.query.priceMin);
  const priceMax = queryNumber(req.query.priceMax);
  // Maks. odległość do morza (m) — dane ma tylko rynek pierwotny w Hiszpanii (REDSP);
  // oferty bez tej informacji przy aktywnym filtrze są pomijane.
  const seaMax = queryNumber(req.query.seaMax);
  const sort = queryText(req.query.sort) || "updated_desc";

  let query = supabaseServer
    .from("properties")
    .select(AGENT_OFFER_CARD_COLUMNS, { count: "exact" })
    .not("images", "is", null)
    .neq("images", "[]");

  if (search) {
    query = query.or(
      [
        `town.ilike.%${search}%`,
        `province.ilike.%${search}%`,
        `external_id.ilike.%${search}%`,
        `ref.ilike.%${search}%`,
      ].join(","),
    );
  }

  if (ref) {
    query = query.or(`ref.ilike.%${ref}%,external_id.ilike.%${ref}%`);
  }

  if (country && country !== "all") {
    query = query.in("country", getPropertyCountryOption(country).dbValues);
  }
  if (province && province !== "all") query = query.ilike("province", province);
  // Regiony i miasta: oferta pasuje, jeśli leży w którymś z zaznaczonych wybrzeży LUB miast.
  if (regions.length || towns.length) {
    const conditions = await agentLocationConditions(regions, towns);
    if (conditions.length) query = query.or(conditions.join(","));
  }
  if (types.length === 1) query = query.ilike("type", types[0]);
  else if (types.length > 1) query = query.or(types.map((item) => `type.ilike."${item}"`).join(","));
  if (market === "primary") query = query.eq("new_build", true);
  if (market === "secondary") query = query.eq("new_build", false);
  // „Tylko kawalerki” = 0 sypialni w feedzie
  if (queryText(req.query.bedsMin) === "studio") query = query.eq("beds", 0);
  else if (bedsMin !== null && bedsMin > 0) query = query.gte("beds", bedsMin);
  if (priceMin !== null && priceMin >= 0) query = query.gte("price", priceMin);
  if (priceMax !== null && priceMax > 0) query = query.lte("price", priceMax);
  if (seaMax !== null && seaMax > 0) query = query.lte("distance_to_sea_m", seaMax);

  if (sort === "price_asc") {
    query = query.order("price", { ascending: true, nullsFirst: false });
  } else if (sort === "price_desc") {
    query = query.order("price", { ascending: false, nullsFirst: false });
  } else if (sort === "price_asc_sea") {
    // Najpierw cena rosnąco, przy tej samej cenie – bliżej morza
    query = query
      .order("price", { ascending: true, nullsFirst: false })
      .order("distance_to_sea_m", { ascending: true, nullsFirst: false });
  } else if (sort === "sea_asc") {
    // Od najbliżej morza (oferty bez odległości na końcu), przy tej samej odległości – taniej
    query = query
      .order("distance_to_sea_m", { ascending: true, nullsFirst: false })
      .order("price", { ascending: true, nullsFirst: false });
  } else {
    query = query.order("updated_at", { ascending: false, nullsFirst: false });
  }

  const { data, count, error } = await query.range(from, to);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({
    data: data || [],
    count: count || 0,
    page,
    pageSize: PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil((count || 0) / PAGE_SIZE)),
    agent: auth.agent,
  });
}
