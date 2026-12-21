// Filtry katalogu ofert – wspólne dla strony katalogu i licznika w wyszukiwarce (/api/catalog-count).
import locationsData from "@/data/locations.json";
import { expandLocationSelection, getLocationCountry, type LocationEntry } from "@/lib/locations";
import { FILTER_KEYS } from "@/lib/publicSeo";
import { amenityOrFilter, AMENITY_IDS, parseAmenities } from "@/lib/amenities";
import { OFFER_REF_PATTERN, offerRefOrFilter } from "@/lib/offerRef";
import { regionOrFilter, type SeoRegion } from "@/lib/seoLocations";

type Scope = SeoRegion | undefined;
type CityScope = { aliases: string[] } | undefined;

export function parseCsvParam(val: unknown): string[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val.join(",") : String(val);
  return raw
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
}

function parseNumList(val: unknown): number[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val.join(",") : String(val);
  return raw
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isFinite(n));
}

function escapeLikeValue(value: string): string {
  return String(value).replace(/[%_,]/g, "").trim();
}

export function validFilters(query: Record<string, any>) {
  for (const [key, value] of Object.entries(query)) {
    if (
      ["country", "title", "city", "page"].includes(key) ||
      /^(utm_[a-z_]+|gclid|fbclid|msclkid|_gl)$/.test(key)
    )
      continue;
    if (
      !FILTER_KEYS.includes(key) ||
      typeof value !== "string" ||
      value.length > 500
    )
      return false;
    if (["baths", "beds"].includes(key) && !/^\d+(,\d+)*$/.test(value))
      return false;
    if (key === "amenities" && value.split(",").some((item) => !AMENITY_IDS.includes(item)))
      return false;
    // Miejscowość z regionu filtrowanego po prowincji; warianty pisowni rozdzielone „|”.
    if (key === "town" && (value.length > 300 || !/^[\p{L}0-9 ,'()./|_-]+$/u.test(value))) return false;
    if (
      (/^(price|beds|baths)(Min|Max)$/.test(key) || key === "seaMax" || key === "seaMin") &&
      (!/^\d+(\.\d+)?$/.test(value) || !Number.isFinite(Number(value)))
    )
      return false;
    if (
      key === "sort" &&
      !["recommended", "price_asc", "price_desc", "primary_price_asc", "secondary_price_asc"].includes(value)
    )
      return false;
    if (["market", "pool"].includes(key) && !["true", "false"].includes(value))
      return false;
    if (key === "nr" && value && !OFFER_REF_PATTERN.test(value.toUpperCase())) return false;
    if (key === "type" && !/^[a-zA-Z ,/-]+$/.test(value)) return false;
    if (key === "location" && !/^[a-zA-Z0-9_, -]+$/.test(value)) return false;
  }
  for (const key of ["price", "beds", "baths"]) {
    if (
      query[key + "Min"] !== undefined &&
      query[key + "Max"] !== undefined &&
      Number(query[key + "Min"]) > Number(query[key + "Max"])
    )
      return false;
  }
  return true;
}

// Nakłada filtry z adresu na zapytanie Supabase. Zwraca null, gdy filtr wskazuje nieistniejącą lokalizację.
export function applyCatalogFilters<Q extends any>(
  baseQuery: Q,
  filterQuery: Record<string, any>,
  countryOption: { slug: string },
  regionScope: Scope,
  cityScope: CityScope,
): Q | null {
  const {
    type,
    region,
    market,
    baths,
    bathsMin,
    bathsMax,
    beds,
    bedsMin,
    bedsMax,
    priceMin,
    priceMax,
    location,
  } = filterQuery;

  const provincesParam = region
    ? Array.isArray(region)
      ? region
      : [region]
    : undefined;

  const bathsFrom = bathsMin ? Number(bathsMin) : 0;
  const bathsTo = bathsMax ? Number(bathsMax) : 99;
  const bedsFrom = bedsMin ? Number(bedsMin) : 0;
  const bedsTo = bedsMax ? Number(bedsMax) : 99;
  const priceFrom = priceMin ? Number(priceMin) : 0;
  const priceTo = priceMax ? Number(priceMax) : 99_999_999;
  const marketType = market ?? null;

  const typeList = parseCsvParam(type);
  const bathsExact = parseNumList(baths);
  const bedsExact = parseNumList(beds);
  const hasBathsFilter =
    baths !== undefined || bathsMin !== undefined || bathsMax !== undefined;
  const hasBedsFilter =
    beds !== undefined || bedsMin !== undefined || bedsMax !== undefined;

  const locationParam = location ? String(location).split(",") : [];
  const countryLocations = (locationsData as LocationEntry[]).filter(
    (entry) => getLocationCountry(entry) === countryOption.slug,
  );
  if (
    locationParam.some(
      (id) => !countryLocations.some((entry) => entry.id === id),
    )
  )
    return null;
  const expandedLocations = expandLocationSelection(
    locationParam,
    countryLocations,
  );

  const selectedTowns = expandedLocations
    .filter((l) => l?.type === "town" || l?.type === "city")
    .map((l) => l!.name);

  const selectedProvinces = expandedLocations
    .filter((l) => l?.type === "province")
    .map((l) => l!.name);

  const selectedCoasts = expandedLocations
    .filter((l) => l?.type === "coast")
    .map((l) => l!.name);

  let query: any = (baseQuery as any)
    .gte("price", priceFrom)
    .lte("price", priceTo);
  if (filterQuery.pool !== undefined)
    query = query.eq("pool", filterQuery.pool === "true");
  if (marketType !== null) query = query.eq("new_build", marketType === "true");
  // Odległość od morza (z feedu dewelopera) – oferty bez tej informacji odpadają.
  const seaMax = Number(filterQuery.seaMax);
  if (filterQuery.seaMax !== undefined && Number.isFinite(seaMax) && seaMax > 0)
    query = query.not("distance_to_sea_m", "is", null).lte("distance_to_sea_m", seaMax);
  // „Powyżej 5 km”: tylko rynek pierwotny, razem z ofertami bez podanej odległości
  // (rynek wtórny nie ma tych danych wcale, więc inaczej trafiłby tu w całości).
  const seaMin = Number(filterQuery.seaMin);
  if (filterQuery.seaMin !== undefined && Number.isFinite(seaMin) && seaMin > 0)
    query = query.eq("new_build", true).or(`distance_to_sea_m.gt.${seaMin},distance_to_sea_m.is.null`);
  // Numer oferty z karty (?nr=MTI-3118).
  if (filterQuery.nr) {
    const condition = offerRefOrFilter(filterQuery.nr);
    if (!condition) return null;
    query = query.or(condition);
  }
  // Sortowanie „Tylko rynek pierwotny / wtórny – od najniższej ceny” zawęża też rynek.
  if (filterQuery.sort === "primary_price_asc") query = query.eq("new_build", true);
  if (filterQuery.sort === "secondary_price_asc") query = query.eq("new_build", false);
  if (filterQuery.town) {
    const names = String(filterQuery.town).split("|").map((name) => name.trim()).filter(Boolean).slice(0, 10);
    if (names.length) query = query.in("town", names);
  }
  // Udogodnienia: każde zaznaczone musi wystąpić (dowolny wariant nazwy cechy z feedu).
  for (const amenity of parseAmenities(filterQuery.amenities)) {
    if (amenity === "pool") {
      query = query.eq("pool", true);
      continue;
    }
    const condition = amenityOrFilter(amenity);
    if (condition) query = query.or(condition);
  }

  // Strona miasta: dokładne nazwy z landingu. Strona regionu: cała prowincja (+ dodatkowe miejscowości).
  if (regionScope && cityScope)
    query = query.in("province", regionScope.provinces).in("town", cityScope.aliases);
  else if (regionScope) query = query.or(regionOrFilter(regionScope));
  if (locationParam.length && !expandedLocations.length)
    return null;

  if (typeList.length === 1) {
    query = query.ilike("type", typeList[0]);
  } else if (typeList.length > 1) {
    query = query.or(typeList.map((t) => `type.ilike.${t}`).join(","));
  }
  //asas
  if (hasBathsFilter) {
    if (bathsExact.length > 0) {
      query = query.in("baths", bathsExact);
    } else {
      query = query.gte("baths", bathsFrom).lte("baths", bathsTo);
    }
  }

  if (hasBedsFilter) {
    if (bedsExact.length > 0) {
      query = query.in("beds", bedsExact);
    } else {
      query = query.gte("beds", bedsFrom).lte("beds", bedsTo);
    }
  }

  if (locationParam.length > 0) {
    const townLikeClauses = selectedTowns
      .map((t) => escapeLikeValue(t))
      .filter(Boolean)
      .map((t) => `town.ilike.${t}`);

    const regionNames = [...selectedProvinces, ...selectedCoasts];

    if (selectedTowns.length > 0 && regionNames.length > 0) {
      const provinceClause = `province.in.(${regionNames.map((p) => `"${p}"`).join(",")})`;
      query = query.or([...townLikeClauses, provinceClause].join(","));
    } else if (selectedTowns.length > 0) {
      query = query.or(townLikeClauses.join(","));
    } else if (regionNames.length > 0) {
      query = query.in("province", regionNames);
    }
  } else if (provincesParam?.length) {
    query = query.in("province", provincesParam);
  }

  return query as Q;
}
