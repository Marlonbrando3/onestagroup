import type { FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import { FiChevronDown, FiRotateCcw, FiSearch, FiSliders } from "react-icons/fi";
import { agencyRegions } from "@/data/polishAgency";
import {
  buildCatalogUrl,
  csv,
  effectiveCatalogQuery,
  parseCatalogPath,
  PROPERTY_TYPES,
  queryFromUrl,
  typeForQuery,
} from "@/lib/catalogRouting";
import { SEO_CITIES } from "@/lib/seoLocations";
import { slugify } from "@/lib/publicSeo";
import {
  cityLandingScope,
  menuLocationById,
  menuTownCandidates,
  staticMenuTowns,
  type MenuTown,
} from "@/lib/propertyNavigation";
import { loadLive } from "@/components/PropertiesNavigation";
import SelectPicker, { type PickerOption } from "@/components/SelectPicker";
import styles from "@/styles/polishAgencyHero.module.css";
import { keepPriceTo, priceOptions } from "@/lib/priceSteps";
import { normalizeOfferRef } from "@/lib/offerRef";
import { SEA_DISTANCES, seaFromQuery, seaToQuery } from "@/lib/seaDistances";
import { AMENITIES, parseAmenities } from "@/lib/amenities";
import type { IconType } from "react-icons";
import { LuCar, LuDumbbell, LuFlagTriangleRight, LuPackage, LuShieldCheck, LuSun, LuSunset, LuTrees, LuWaves } from "react-icons/lu";

const AMENITY_ICONS: Record<string, IconType> = {
  pool: LuWaves,
  seaview: LuSunset,
  garden: LuTrees,
  gated: LuShieldCheck,
  golf: LuFlagTriangleRight,
  solarium: LuSun,
  parking: LuCar,
  gym: LuDumbbell,
  storage: LuPackage,
};

// Rynek jest w „Więcej filtrów”; domyślnie pokazujemy wszystkie oferty.
const MARKETS = [
  { value: "", label: "Każdy rynek" },
  { value: "true", label: "Rynek pierwotny" },
  { value: "false", label: "Rynek wtórny" },
];

const FIELDS = ["region", "location", "town", "type", "priceMin", "priceMax", "market", "seaMax", "seaMin", "bedsMin", "bedsMax", "bathsMin", "amenities"];

// Pole „Region”: 4 wybrzeża ze stronami regionów + mniejsze kierunki filtrowane po prowincji (?region=Baleares).
const SEARCH_REGIONS = [
  ...agencyRegions.map(({ name, slug }) => ({ name, slug })),
  { name: "Cádiz", slug: "Cádiz" },
  { name: "Mallorca", slug: "Baleares" },
  { name: "Costa Azahar (Castellón)", slug: "Castellón" },
  { name: "Costa Tropical (Granada)", slug: "Granada" },
];

const PROVINCE_REGIONS = SEARCH_REGIONS.filter(({ slug }) => !agencyRegions.some((item) => item.slug === slug)).map(({ slug }) => slug);

type ProvinceTown = { name: string; value: string; count: number };
/** Miejscowości regionu filtrowanego po prowincji (np. Cádiz) – z bazy, z liczbą ofert. */
function useProvinceTowns(region: string) {
  const [towns, setTowns] = useState<ProvinceTown[]>([]);
  useEffect(() => {
    setTowns([]);
    if (!PROVINCE_REGIONS.includes(region)) return;
    let active = true;
    fetch(`/api/region-towns?region=${encodeURIComponent(region)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((result) => { if (active && Array.isArray(result?.towns)) setTowns(result.towns); })
      .catch(() => {});
    return () => { active = false; };
  }, [region]);
  return towns;
}

const coastId = (regionSlug: string) => regionSlug.replace(/-/g, "_");
const fallbackTowns = () =>
  Object.fromEntries(agencyRegions.map(({ slug }) => [coastId(slug), staticMenuTowns(coastId(slug))]));

/** Every town with live offers (alphabetical); until it loads, the curated menu towns. */
function useSearchTowns() {
  const [towns, setTowns] = useState<Record<string, MenuTown[]>>(fallbackTowns);
  useEffect(() => {
    let active = true;
    loadLive().then((data) => {
      if (!active || !data?.searchTowns) return;
      // Keep the curated fallback for a coast the live data has nothing for.
      setTowns((current) => Object.fromEntries(Object.entries(current).map(([coast, list]) =>
        [coast, data.searchTowns![coast]?.length ? data.searchTowns![coast] : list])));
    });
    return () => { active = false; };
  }, []);
  return towns;
}

type SearchState = {
  region: string;
  city: string;
  // Miejscowość w regionie filtrowanym po prowincji (Cádiz, Mallorca…): pisownie z bazy, rozdzielone „|”.
  town: string;
  market: string;
  type: string;
  beds: string;
  bedsMax: string;
  price: string;
  baths: string;
  amenities: string[];
  sea: string;
  // Numer oferty z karty; gdy wpisany, pozostałe filtry są pomijane.
  nr: string;
};

const SEARCH_TYPES = PROPERTY_TYPES.filter((type) => type.seoEnabled);
// W stanie wyszukiwarki trzymamy wybrane typy (slugi), w adresie – wartości z bazy.
// „Dom” obejmuje też wille i domy szeregowe, ale każdy checkbox zaznacza się osobno.
const typeSlugs = (value: string) => value.split(",").filter((slug) => SEARCH_TYPES.some((type) => type.slug === slug));
const typeValue = (slugs: string[]) =>
  [...new Set(SEARCH_TYPES.filter((type) => slugs.includes(type.slug)).flatMap((type) => type.dbValues))].join(",");
// Adres → typy: najpierw typy o najszerszym zakresie, każdy „zużywa” swoje wartości.
function slugsFromValues(values: string[]) {
  const left = new Set(values.map((value) => value.toLowerCase()));
  const picked: string[] = [];
  for (const type of [...SEARCH_TYPES].sort((a, b) => b.dbValues.length - a.dbValues.length)) {
    const own = type.dbValues.map((value) => value.toLowerCase());
    if (own.every((value) => left.has(value))) {
      picked.push(type.slug);
      own.forEach((value) => left.delete(value));
    }
  }
  return SEARCH_TYPES.filter((type) => picked.includes(type.slug)).map((type) => type.slug);
}

/** Typ nieruchomości: rozwijana lista z checkboxami (wiele typów naraz). */
function TypePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const selected = typeSlugs(value);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const labels = SEARCH_TYPES.filter((type) => selected.includes(type.slug)).map((type) => type.label.pl);
  const summary = labels.length ? labels.slice(0, 2).join(", ") + (labels.length > 2 ? ` +${labels.length - 2}` : "") : "Każdy typ";
  const toggle = (slug: string) =>
    onChange((selected.includes(slug) ? selected.filter((item) => item !== slug) : [...selected, slug]).join(","));
  return (
    <div ref={root} className={styles.select}>
      <button type="button" className={styles.pickerButton} aria-expanded={open} onClick={() => setOpen(!open)}>
        {summary}
      </button>
      <FiChevronDown aria-hidden="true" />
      {open && (
        <div className={styles.pickerPanel}>
          {SEARCH_TYPES.map((type) => (
            <label key={type.slug} className={styles.pickerOption}>
              <input type="checkbox" checked={selected.includes(type.slug)} onChange={() => toggle(type.slug)} />
              {type.label.pl}
            </label>
          ))}
          <div className={styles.pickerFooter}>
            <button type="button" onClick={() => onChange("")} disabled={!selected.length}>Wyczyść</button>
            <button type="button" onClick={() => setOpen(false)}>Gotowe</button>
          </div>
        </div>
      )}
      <input type="hidden" name="type" value={typeValue(selected)} disabled={!selected.length} />
    </div>
  );
}

// Pole z wybraną wartością dostaje delikatne, ciepłe tło – od razu widać, co zawęża wyniki.
const fieldClass = (active: unknown) => (active ? `${styles.field} ${styles.fieldActive}` : styles.field);

const offersLabel = (n: number) => {
  const last = n % 10;
  const lastTwo = n % 100;
  if (n === 1) return "ogłoszenie";
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "ogłoszenia" : "ogłoszeń";
};

const first = (value: string | string[] | undefined) => csv(value)[0] || "";

// Wartość z adresu spoza listy (np. ?bathsMin=7) też musi być widoczna w polu.
const withCurrent = (options: PickerOption[], value: string, label: (value: string) => string) =>
  !value || options.some((option) => option.value === value) ? options : [...options, { value, label: label(value) }];
const bedOptions = (word: "od" | "do", value: string) =>
  withCurrent(
    [
      { value: "", label: word },
      { value: "0", label: `${word} 0 (kawalerka)` },
      ...[1, 2, 3, 4, 5, 6].map((count) => ({ value: String(count), label: `${word} ${count}` })),
    ],
    value,
    (current) => `${word} ${current}`,
  );

/** Filters currently applied in a catalogue URL, mapped onto this form's fields. */
function stateFromUrl(asPath: string): SearchState {
  const route = parseCatalogPath(asPath) || { country: "hiszpania" };
  const query = effectiveCatalogQuery(route, queryFromUrl(asPath));
  let region = route.region || first(query.region);
  let city = first(query.location);
  if (route.city) {
    const seoCity = SEO_CITIES.find((item) => item.slug === route.city && item.region === route.region);
    const candidates = seoCity ? menuTownCandidates(coastId(seoCity.region)) : [];
    // Najpierw nazwa miasta ze strony, dopiero potem jej dzielnice (np. Pilar de la Horadada przed Mil Palmeras).
    const town = seoCity && (candidates.find((candidate) => slugify(candidate.name) === slugify(seoCity.name)) ||
      candidates.find((candidate) => seoCity.aliases.some((alias) => slugify(alias) === slugify(candidate.name))));
    city = town?.id || "";
  }
  if (city && !region) {
    const parent = menuLocationById(city)?.parentId;
    const match = agencyRegions.find(({ slug }) => coastId(slug) === parent);
    if (match) region = match.slug;
  }
  // Typy: wiele naraz (?type=Apartment,Bungalow) – zaznaczony typ to ten, którego wszystkie wartości są w adresie.
  const single = typeForQuery(query.type);
  const pickedTypes = single?.seoEnabled ? [single.slug] : slugsFromValues(csv(query.type));
  const priceMin = first(query.priceMin);
  const priceMax = first(query.priceMax);
  const market = first(query.market);
  return {
    region: SEARCH_REGIONS.some(({ slug }) => slug === region) ? region : "",
    town: first(query.town),
    city,
    market: ["true", "false"].includes(market) ? market : "",
    type: pickedTypes.join(","),
    beds: first(query.bedsMin) || first(query.beds),
    bedsMax: first(query.bedsMax),
    price: priceMin || priceMax ? `${priceMin}-${priceMax}` : "",
    baths: first(query.bathsMin) || first(query.baths),
    // Stary parametr ?pool=true to teraz udogodnienie „Basen”.
    amenities: parseAmenities([...csv(query.amenities), ...(first(query.pool) === "true" ? ["pool"] : [])]),
    sea: seaFromQuery(first(query.seaMax), first(query.seaMin)),
    nr: first(query.nr),
  };
}

const EMPTY: SearchState = { region: "", city: "", town: "", market: "", type: "", beds: "", bedsMax: "", price: "", baths: "", amenities: [], sea: "", nr: "" };

type Props = {
  /** Catalogue pages: start from the filters in the current URL instead of the defaults. */
  syncWithUrl?: boolean;
  /** Called right before navigating (e.g. to show the catalogue's loader). */
  onNavigate?: () => void;
  /** Druga kopia wyszukiwarki (mobilna belka) musi mieć inne id. */
  anchorId?: string;
};

export default function AgencyPropertySearch({ syncWithUrl = false, onNavigate, anchorId = "wyszukiwarka" }: Props) {
  const advancedId = `${anchorId}-advanced`;
  const router = useRouter();
  const towns = useSearchTowns();
  const fromUrl = useMemo(
    () => (syncWithUrl ? stateFromUrl(router.asPath) : EMPTY),
    [syncWithUrl, router.asPath],
  );
  const [state, setState] = useState<SearchState>(fromUrl);
  useEffect(() => setState(fromUrl), [fromUrl]);
  const set = (patch: Partial<SearchState>) => setState((current) => ({ ...current, ...patch }));
  const { region, city, market, price } = state;
  const provinceTowns = useProvinceTowns(region);
  const [advanced, setAdvanced] = useState(Boolean(fromUrl.baths || fromUrl.amenities.length || fromUrl.market));
  const [priceMin, priceMax] = price ? price.split("-") : ["", ""];
  const setPrice = (from: string, to: string) => set({ price: from || to ? `${from}-${to}` : "" });
  // The town from the current URL stays selectable even when it is outside the list.
  const townsFor = (slug: string): MenuTown[] => {
    const list = towns[coastId(slug)] || [];
    const current = city && menuLocationById(city);
    return current && current.parentId === coastId(slug) && !list.some((town) => town.id === city)
      ? [{ id: city, name: current.name, count: null }, ...list]
      : list;
  };

  const byProvince = PROVINCE_REGIONS.includes(region);
  const cityOptions: PickerOption[] = [
    { value: "", label: "Dowolne" },
    ...(byProvince
      ? withCurrent(provinceTowns.map((town) => ({ value: town.value, label: town.name })), state.town, (value) => value.split("|")[0])
      : region
        ? townsFor(region).map((town) => ({ value: town.id, label: town.name }))
        : agencyRegions.flatMap(({ name, slug }) =>
            townsFor(slug).map((town) => ({ value: town.id, label: town.name, group: name })))),
  ];

  // Adres katalogu dla bieżących filtrów – do wyszukiwania i do licznika ofert.
  function destinationFor(current: SearchState, withSort: boolean) {
    const nr = normalizeOfferRef(current.nr);
    if (nr) return buildCatalogUrl("hiszpania", { nr }, "pl");
    const [min, max] = current.price ? current.price.split("-") : ["", ""];
    const values: Record<string, string> = {
      region: current.region,
      location: current.city,
      town: PROVINCE_REGIONS.includes(current.region) ? current.town : "",
      type: typeValue(typeSlugs(current.type)),
      priceMin: min,
      priceMax: max,
      market: current.market,
      ...seaToQuery(current.market === "false" ? "" : current.sea),
      bedsMin: current.beds,
      bedsMax: current.bedsMax,
      bathsMin: current.baths,
      amenities: current.amenities.join(","),
    };
    const query: Record<string, string> = Object.fromEntries(
      FIELDS.flatMap((key) => (values[key] ? [[key, values[key]]] : [])),
    );
    if (withSort && syncWithUrl) {
      const sort = first(queryFromUrl(router.asPath).sort);
      if (sort) query.sort = sort;
    }
    // A chosen town lands on its city page when one is published; otherwise ?location= in the catalogue.
    let scope = {};
    if (query.location) {
      delete query.region;
      const town = menuLocationById(query.location);
      const landing = town && cityLandingScope("hiszpania", town);
      if (landing) { scope = landing; delete query.location; }
    }
    return buildCatalogUrl("hiszpania", query, "pl", scope);
  }

  // Licznik „Znaleziono N ogłoszeń” – odświeżany przy każdej zmianie filtrów (z opóźnieniem 300 ms).
  const countUrl = destinationFor(state, true);
  const [count, setCount] = useState<number | null>(null);
  const [counting, setCounting] = useState(false);
  useEffect(() => {
    if (!countUrl) return;
    const controller = new AbortController();
    setCounting(true);
    const timer = setTimeout(() => {
      fetch(`/api/catalog-count?url=${encodeURIComponent(countUrl)}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : null))
        .then((result) => {
          if (result && typeof result.count === "number") setCount(result.count);
          setCounting(false);
        })
        .catch(() => {});
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [countUrl]);

  // Filtry zmienione względem tego, co jest wyświetlane → przycisk „Szukaj” mieni się i zachęca do kliknięcia.
  const shownUrl = syncWithUrl ? destinationFor(fromUrl, true) : destinationFor(EMPTY, true);
  const pending = Boolean(countUrl) && destinationFor(state, true) !== shownUrl;

  function search(event: FormEvent<HTMLFormElement>) {
    const destination = destinationFor(state, true);
    if (!destination) return;
    event.preventDefault();
    if (destination === router.asPath) return;
    onNavigate?.();
    void router.push(destination, undefined, { scroll: !syncWithUrl });
  }

  return (
    <div id={anchorId} className={styles.searchWrap}>
      <form
        action="/nieruchomosci/hiszpania"
        method="get"
        onSubmit={search}
        onReset={(event) => { event.preventDefault(); setState(EMPTY); setAdvanced(false); }}
        className={styles.search}
        aria-label="Wyszukaj nieruchomość w Hiszpanii"
      >
        <div className={styles.fields}>
          <div className={fieldClass(region)}>
            <span>Wybrzeże</span>
            <SelectPicker
              label="Wybrzeże"
              name="region"
              value={region}
              options={[{ value: "", label: "Wszystkie" }, ...SEARCH_REGIONS.map(({ name, slug }) => ({ value: slug, label: name }))]}
              onChange={(value) => set({ region: value, city: "", town: "" })}
            />
          </div>
          <div className={fieldClass(city || state.town)}>
            <span>Miasto</span>
            <SelectPicker
              label="Miasto"
              name={byProvince ? "town" : "location"}
              value={byProvince ? state.town : city}
              options={cityOptions}
              onChange={(value) => set(byProvince ? { town: value } : { city: value })}
              searchPlaceholder="Wpisz nazwę miasta"
              emptyLabel="Nie ma takiego miasta na liście"
            />
          </div>
          <div className={fieldClass(state.type)}>
            <span>Typ</span>
            <TypePicker value={state.type} onChange={(type) => set({ type })} />
          </div>
          {/* Sypialnie od–do; gdy „od” > „do”, drugie pole dopasowuje się samo. */}
          <div className={fieldClass(state.beds || state.bedsMax)} role="group" aria-label="Sypialnie od – do">
            <span>Sypialnie</span>
            <div className={styles.range}>
              <SelectPicker
                label="Sypialnie od"
                name="bedsMin"
                value={state.beds}
                options={bedOptions("od", state.beds)}
                onChange={(beds) =>
                  set({ beds, ...(beds && state.bedsMax && Number(beds) > Number(state.bedsMax) ? { bedsMax: beds } : {}) })
                }
              />
              <SelectPicker
                label="Sypialnie do"
                name="bedsMax"
                align="right"
                value={state.bedsMax}
                options={bedOptions("do", state.bedsMax)}
                onChange={(bedsMax) =>
                  set({ bedsMax, ...(bedsMax && state.beds && Number(state.beds) > Number(bedsMax) ? { beds: bedsMax } : {}) })
                }
              />
            </div>
          </div>
          {/* Cena od–do; „do” pokazuje tylko kwoty wyższe od „od”. */}
          <div className={fieldClass(price)} role="group" aria-label="Cena od – do">
            <span>Cena (€)</span>
            <div className={styles.range}>
              <SelectPicker
                label="Cena od"
                name="priceMin"
                value={priceMin}
                options={priceOptions("from", priceMin, "")}
                onChange={(value) => setPrice(value, keepPriceTo(value, priceMax))}
              />
              <SelectPicker
                label="Cena do"
                name="priceMax"
                align="right"
                value={priceMax}
                options={priceOptions("to", priceMax, priceMin)}
                onChange={(value) => setPrice(priceMin, value)}
              />
            </div>
          </div>
          <button type="submit" className={pending ? `${styles.submit} ${styles.submitPending}` : styles.submit}>
            <FiSearch aria-hidden="true" />
            Szukaj
          </button>
        </div>

        <div className={styles.quick}>
          <div className={styles.quickItem}>
          <div className={state.sea && market !== "false" ? `${styles.quickField} ${styles.quickActive}` : styles.quickField}>
            <span>Odległość od morza *</span>
            <SelectPicker
              label="Odległość od morza"
              value={market === "false" ? "" : state.sea}
              disabled={market === "false"}
              describedBy={`${anchorId}-sea-hint`}
              options={withCurrent([{ value: "", label: "Dowolna" }, ...SEA_DISTANCES], state.sea, (value) => (value.endsWith("+") ? `powyżej ${value.slice(0, -1)} m` : `do ${value} m`))}
              onChange={(sea) => set({ sea })}
            />
          </div>
          <p id={`${anchorId}-sea-hint`} className={styles.quickHint}>* ten parametr dotyczy wyłącznie rynku pierwotnego</p>
          </div>
          <div className={styles.quickItem}>
          <label className={state.nr ? `${styles.quickField} ${styles.quickActive}` : styles.quickField}>
            <span>Numer oferty</span>
            <input
              type="text"
              name="nr"
              value={state.nr}
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              placeholder="np. MTI-3118"
              onChange={(event) => set({ nr: event.target.value })}
            />
          </label>
          {normalizeOfferRef(state.nr) ? <p className={styles.quickHint}>pozostałe filtry są pomijane</p> : null}
          </div>
        </div>

        <div className={styles.searchFooter}>
          <button
            type="button"
            className={styles.advancedToggle}
            aria-expanded={advanced}
            aria-controls={advancedId}
            onClick={() => setAdvanced(!advanced)}
          >
            <FiSliders aria-hidden="true" />
            Więcej filtrów
            <FiChevronDown aria-hidden="true" className={styles.chevron} />
          </button>
          <button type="reset" className={styles.reset}>
            <FiRotateCcw aria-hidden="true" />
            Wyczyść
          </button>
          <p className={`${styles.resultCount} ${counting ? styles.resultCountLoading : ""}`} aria-live="polite">
            {count === null ? (
              "Liczę ogłoszenia…"
            ) : (
              <>
                Znaleziono <strong>{count.toLocaleString("pl-PL")}</strong> {offersLabel(count)}
              </>
            )}
          </p>
        </div>

        <div id={advancedId} className={styles.advanced} hidden={!advanced}>
          <div className={fieldClass(market)}>
            <span>Rynek</span>
            <SelectPicker
              label="Rynek"
              name="market"
              value={market}
              options={MARKETS}
              onChange={(value) => set({ market: value, ...(value === "false" ? { sea: "" } : {}) })}
            />
          </div>
          <div className={fieldClass(state.baths)}>
            <span>Łazienki</span>
            <SelectPicker
              label="Łazienki"
              name="bathsMin"
              value={state.baths}
              options={withCurrent(
                [{ value: "", label: "Dowolnie" }, ...[1, 2, 3, 4].map((count) => ({ value: String(count), label: `${count}+` }))],
                state.baths,
                (value) => `${value}+`,
              )}
              onChange={(baths) => set({ baths })}
            />
          </div>
          <fieldset className={styles.amenities}>
            <legend>Udogodnienia</legend>
            <div>
              {AMENITIES.map(({ id, label }) => {
                const checked = state.amenities.includes(id);
                const Icon = AMENITY_ICONS[id];
                return (
                  <label key={id} className={checked ? styles.amenityActive : undefined}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        set({ amenities: checked ? state.amenities.filter((item) => item !== id) : [...state.amenities, id] })
                      }
                    />
                    {Icon ? <Icon aria-hidden="true" className={styles.amenityIcon} /> : null}
                    {label}
                  </label>
                );
              })}
            </div>
            <input type="hidden" name="amenities" value={state.amenities.join(",")} disabled={!state.amenities.length} />
          </fieldset>
        </div>
      </form>
    </div>
  );
}
