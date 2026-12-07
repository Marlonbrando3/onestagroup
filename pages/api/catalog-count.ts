import type { NextApiRequest, NextApiResponse } from "next";
import { effectiveCatalogQuery, parseCatalogPath, queryFromUrl } from "@/lib/catalogRouting";
import { applyCatalogFilters, validFilters } from "@/lib/catalogQuery";
import { publicCountry } from "@/lib/publicSeo";
import { publicListings } from "@/lib/publicListings";
import { findCity, findRegion } from "@/lib/seoLocations";
import { supabaseServer } from "@/lib/supabaseClient";

// Liczba ofert dla adresu katalogu (?url=/nieruchomosci/hiszpania/...?filtry) – licznik w wyszukiwarce.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const url = String(req.query.url || "");
  if (!url.startsWith("/") || url.length > 1500) return res.status(400).json({ error: "Nieprawidłowy adres." });
  const route = parseCatalogPath(url.split("?")[0]);
  const country = route && publicCountry(route.country);
  if (!route || !country) return res.status(400).json({ error: "Nieznany katalog." });
  const query = queryFromUrl(url);
  delete query.page;
  // Sortowanie zostaje: „Tylko rynek pierwotny/wtórny” zmienia liczbę ofert.
  const filterQuery = effectiveCatalogQuery(route, query);
  if (!validFilters(filterQuery)) return res.status(400).json({ error: "Nieprawidłowe filtry." });
  const regionScope = route.region ? findRegion(route.region) : undefined;
  const cityScope = route.city ? findCity(route.region, route.city) : undefined;
  if (!supabaseServer) return res.status(500).json({ error: "Baza niedostępna." });
  const filtered = applyCatalogFilters(
    publicListings(supabaseServer.from("properties").select("id", { count: "exact", head: true }), country.dbValues),
    filterQuery,
    country,
    regionScope,
    cityScope,
  );
  if (!filtered) return res.status(200).json({ count: 0 });
  const { count, error } = await (filtered as any);
  if (error) return res.status(500).json({ error: "Nie udało się policzyć ofert." });
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  // Bez tego Netlify trzyma jedną odpowiedź dla wszystkich adresów (klucz cache bez parametrów).
  res.setHeader("Netlify-Vary", "query=url");
  return res.status(200).json({ count: count ?? 0 });
}
