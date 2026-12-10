import {
  buildCatalogUrl,
  parseCatalogPath,
  effectiveCatalogQuery,
  catalogRoutePath,
  type CatalogRoute,
  PROPERTY_TYPES,
} from "@/lib/catalogRouting";
import { landingContent, catalogBreadcrumbs } from "@/lib/catalogContent";
import { publicListings } from "@/lib/publicListings";
import SeoHead from "@/components/SeoHead";
import SeoBreadcrumbs from "@/components/SeoBreadcrumbs";
import SeoLocationContent from "@/components/SeoLocationContent";
import { findRegion, findCity } from "@/lib/seoLocations";
import { publicCache,
  canonicalCatalog,
  hasFilters,
  publicCountry,
  noStore,
  logPublicRender,
} from "@/lib/publicSeo";
import { useState, useRef, useEffect } from "react";
import { GetServerSideProps } from "next";
import { supabaseServer } from "@/lib/supabaseClient";
import { useRouter } from "next/router";
import MiniHomeView from "../../../components/SearchEngine/MiniHomeView";
import Header from "../../../components/Header";
import SearchEngine from "../../../components/SearchEngine/SearchEngine";
import Footer from "../../../components/Footer";
import ContactFormMain from "../../../components/ContactFormMain";
import WhatsAppButton from "@/components/whatsapp/whatsappButton";
import Consultation from "@/components/consulatation/consultation";
import RecommendedOffersPopup from "../../../components/SearchEngine/RecommendedOffersPopup";
import SpainCatalogContent from "@/components/SpainCatalogContent";
import AgencyPropertySearch from "@/components/AgencyPropertySearch";
import MobileSearchBar from "@/components/MobileSearchBar";
import { applyCatalogFilters, validFilters } from "@/lib/catalogQuery";
import { attachDevelopmentTitles } from "@/lib/developmentTitles";
import { Red_Hat_DisplayFont } from "@/fonts/fonts";
import { SiteLocale } from "@/lib/i18n";

const PROPERTY_LIST_COLUMNS = [
  "external_id",
  "type",
  "town",
  "province",
  "price",
  "beds",
  "baths",
  "images",
  "new_build",
  "onesta_featured",
  "off_plan",
  "surface_built",
  "pool",
  "vacantFromDate:available_from",
  "updated_at",
  "country",
  "title",
  "distance_to_sea_m",
].join(",");

interface Property {
  external_id: string | number;
  type: string;
  town: string;
  province: string;
  price: number;
  beds: number;
  baths: number;
  images: string[];
  new_build: boolean;
  onesta_featured: boolean;
  off_plan?: boolean | null;
  surface_built: number;
  pool: boolean;
  headerAdvertisement: string;
  vacantFromDate: string | null;
  updated_at: string;
  country: string;
  distance_to_sea_m: number | null;
}

interface PageProps {
  properties: Property[];
  country: string;
  totalCount: number;
  totalPages: number;
  currentPage: number;
  perPage: number;
  query: Record<string, string | string[]>;
  locale?: SiteLocale;
  regionSlug?: string;
  citySlug?: string;
  catalogRoute: CatalogRoute;
}

export default function ListingsPage(props: PageProps) {
  const router = useRouter();
  const country = props.catalogRoute.country;
  const locale = props.locale ?? "pl";
  const isEn = locale === "en";

  const searchEngine = useRef<HTMLDivElement>(null);
  const mobileButtonSearchEngine = useRef<HTMLButtonElement>(null);

  const [loader, setLoader] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [propertiesState, setPropertiesState] = useState<Property[]>(
    props.properties ?? [],
  );
  const [pageState, setPageState] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [consultationOpen, setConsultationOpen] = useState(false);
  const [showOffersPopup, setShowOffersPopup] = useState(false);
  const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasShownPopupRef = useRef(false);
  const hasScrolledToMiddleRef = useRef(false);

  const handleConsultationPopUp = () => setConsultationOpen((prev) => !prev);

  const showPopup = () => {
    if (!hasShownPopupRef.current) {
      setShowOffersPopup(true);
      hasShownPopupRef.current = true;
    }
  };

  const observer = useRef<IntersectionObserver | null>(null);

  const lastElementRef = (node: HTMLDivElement | null) => {
    if (loadingMore) return;
    if (observer.current) observer.current.disconnect();

    observer.current = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasMore) {
        setPageState((prev) => prev + 1);
      }
    });

    if (node) observer.current.observe(node);
  };

  useEffect(() => {
    setPropertiesState(props.properties ?? []);
    setPageState(1);
    setHasMore(true);
  }, [props.properties]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.innerWidth < 768 &&
      searchEngine.current
    ) {
      searchEngine.current.style.top = "-120vh";
    }
  }, []);

  useEffect(() => {
    const resetTimer = () => {
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
      }
      // Only start timer if user has scrolled to middle
      if (hasScrolledToMiddleRef.current) {
        inactivityTimerRef.current = setTimeout(() => {
          showPopup();
        }, 5000);
      }
    };

    const handleActivity = () => {
      // Only reset timer if user has scrolled to middle
      if (hasScrolledToMiddleRef.current) {
        resetTimer();
      }
    };

    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      const windowHeight = window.innerHeight;
      const scrollPercentage = scrollTop / (docHeight - windowHeight);

      // User scrolled to middle - NOW start the timer
      if (scrollPercentage >= 0.5 && !hasScrolledToMiddleRef.current) {
        hasScrolledToMiddleRef.current = true;
        resetTimer();
      }
    };

    window.addEventListener("scroll", handleScroll);
    window.addEventListener("mousemove", handleActivity);
    window.addEventListener("keydown", handleActivity);
    window.addEventListener("click", handleActivity);
    window.addEventListener("touchstart", handleActivity);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("mousemove", handleActivity);
      window.removeEventListener("keydown", handleActivity);
      window.removeEventListener("click", handleActivity);
      window.removeEventListener("touchstart", handleActivity);
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setLoader(false);
  }, [router.asPath]);

  if (!country || typeof country !== "string") return null;

  const handleShowMobileFilters = () => {
    if (!searchEngine.current || !mobileButtonSearchEngine.current) return;
    if (typeof window !== "undefined" && window.innerWidth >= 768) return;

    const next = !isMobileFiltersOpen;
    setIsMobileFiltersOpen(next);

    searchEngine.current.style.top = next ? "0px" : "-120vh";
    mobileButtonSearchEngine.current.innerHTML = next
      ? isEn
        ? "Close"
        : "Zamknij"
      : isEn
        ? "Filters"
        : "Filtry";
  };

  const region = findRegion(props.regionSlug);
  const city = findCity(props.regionSlug, props.citySlug);
  const content = landingContent(props.catalogRoute, locale);
  const { title, h1, metaDescription: description } = content;
  const path = catalogRoutePath(props.catalogRoute, locale);
  const canonical = canonicalCatalog(content.canonical || path, props.query);
  const filtered = hasFilters(props.query);
  // Spanish catalogue (PL) uses the same search as /polskie-biuro-nieruchomosci-w-hiszpanii.
  const spainSearch = country === "hiszpania" && locale === "pl";
  // Nagłówek nad listą ofert (SEO): „Nieruchomości Hiszpania”, „Nieruchomości Costa Blanca”…
  const listingType = PROPERTY_TYPES.find((type) => type.slug === props.catalogRoute.propertyType);
  const listingPlace = city?.name || region?.name || "Hiszpania";
  const resultsHeading = listingType
    ? `${listingType.label.pl} na sprzedaż – ${listingPlace}`
    : `Nieruchomości ${listingPlace}`;
  const isSpainLanding =
    country === "hiszpania" &&
    !region &&
    !city &&
    !props.catalogRoute.propertyType &&
    locale === "pl";
  const breadcrumbs = catalogBreadcrumbs(props.catalogRoute, locale);

  return (
    <div
      className={`${isSpainLanding ? `${Red_Hat_DisplayFont.className} spain-catalog-font` : ""} w-full overflow-x-clip bg-gray-100/[0.3]`}
    >
      <style jsx global>{`
        .spain-catalog-font,
        .spain-catalog-font * {
          font-family: ${Red_Hat_DisplayFont.style.fontFamily} !important;
        }
      `}</style>
      <SeoHead
        title={
          props.currentPage > 1
            ? `${title.replace(" | Onesta", "")} — ${isEn ? "page" : "strona"} ${props.currentPage} | Onesta`
            : title
        }
        description={description}
        canonical={canonical}
        robots={filtered ? "noindex, follow" : "index, follow"}
        alternates={{
          pl: canonicalCatalog(
            catalogRoutePath(props.catalogRoute, "pl"),
            props.query,
          ),
          en: canonicalCatalog(
            catalogRoutePath(props.catalogRoute, "en"),
            props.query,
          ),
        }}
      />
      <WhatsAppButton />
      <Consultation
        handleConsultationPopUp={handleConsultationPopUp}
        ConsultationsShowed={consultationOpen}
        locale={locale}
        contextLabel={[region?.name, city?.name].filter(Boolean).join(" / ")}
      />
      <Header
        handleConsultationPopUp={handleConsultationPopUp}
        handleShowOffersPopup={() => {
          setShowOffersPopup(true);
          hasShownPopupRef.current = false;
        }}
        locale={locale}
      />
      <div className="pt-[74px] xl:pt-[82px]" />
      <MiniHomeView wide={spainSearch}>
        <header>
          <SeoBreadcrumbs
            items={breadcrumbs}
            className="hidden lg:flex lg:text-white/60 lg:[&_a:hover]:text-white/90"
          />
          <h1 className="max-w-4xl text-3xl font-semibold leading-tight md:text-4xl lg:text-[42px] lg:drop-shadow-sm">
            {h1}
          </h1>
          {!filtered && content.intro ? (
            <p className="mt-3 max-w-4xl leading-7">{content.intro}</p>
          ) : isSpainLanding && !filtered ? (
            <p className="mt-3 w-full max-w-[1000px] text-sm leading-5 text-[#4a5568] lg:text-white/90 lg:drop-shadow-sm">
              Szukasz nieruchomości w Hiszpanii? W Onesta znajdziesz{" "}
              <strong>apartamenty, mieszkania, domy i wille na sprzedaż</strong>{" "}
              w najpopularniejszych regionach hiszpańskiego wybrzeża, między
              innymi na Costa Blanca, Costa del Sol, Costa Cálida i Costa de
              Almería. Prezentujemy oferty z rynku pierwotnego i wtórnego oraz
              pomagamy przejść przez cały proces zakupu — od wyboru odpowiedniej
              lokalizacji i nieruchomości, przez prezentacje i formalności, aż
              do finalizacji transakcji i odbioru nieruchomości. Skorzystaj z
              filtrów poniżej, aby wybrać region, typ nieruchomości, liczbę
              sypialni i budżet.
            </p>
          ) : (
            <p className="mt-3 max-w-4xl leading-7 text-[#4a5568] lg:text-white/90 lg:drop-shadow-sm">
              {description}
            </p>
          )}
        </header>
      </MiniHomeView>
      {spainSearch && (
        <div ref={searchRef} className="relative z-30 mx-auto w-[90vw] max-w-[1300px] lg:w-[calc(100%-50px)] lg:max-w-[1760px] lg:-mt-[60px]">
          <AgencyPropertySearch syncWithUrl onNavigate={() => setLoader(true)} />
        </div>
      )}
      {spainSearch && (
        <MobileSearchBar
          watchRef={searchRef}
          title={resultsHeading}
          subtitle={offersCountLabel(Number(props.totalCount || 0))}
          onNavigate={() => setLoader(true)}
        />
      )}
      <RecommendedOffersPopup
        locale={locale}
        isOpen={showOffersPopup}
        onClose={() => setShowOffersPopup(false)}
      />
      <div id="oferty" className="scroll-mt-24">
        <SearchEngine
          loader={loader}
          setLoader={setLoader}
          handleShowMobileFilters={handleShowMobileFilters}
          searchEngine={searchEngine}
          mobileButtonSearchEngine={mobileButtonSearchEngine}
          count={props.totalCount}
          // Liczba ofert jest już w wyszukiwarce nad wynikami („Znaleziono N ogłoszeń”).
          hideResultsCount={spainSearch}
          resultsHeading={spainSearch ? resultsHeading : undefined}
          {...props}
          properties={propertiesState}
          isMobileFiltersOpen={isMobileFiltersOpen}
          setIsMobileFiltersOpen={setIsMobileFiltersOpen}
          locale={locale}
          hideFilters={spainSearch}
        />
      </div>

      <div ref={lastElementRef} style={{ height: 50 }} />

      {loadingMore && (
        <div className="flex items-center justify-center gap-2 mb-[50px]">
          <span className="w-6 h-6 bg-yellow-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
          <span className="w-6 h-6 bg-yellow-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
          <span className="w-6 h-6 bg-yellow-500 rounded-full animate-bounce" />
        </div>
      )}

      {!filtered && content.bottomContent ? (
        <section className="mx-auto max-w-[1300px] px-5 py-8 whitespace-pre-line">
          {content.bottomContent}
        </section>
      ) : !filtered && !props.catalogRoute.propertyType && isSpainLanding ? (
        <SpainCatalogContent onConsultation={handleConsultationPopUp} />
      ) : !filtered &&
        !props.catalogRoute.propertyType &&
        country === "hiszpania" ? (
        <SeoLocationContent
          regionSlug={region?.slug}
          citySlug={city?.slug}
          locale={locale}
          onConsultation={handleConsultationPopUp}
        />
      ) : null}
      <ContactFormMain locale={locale} contained={isSpainLanding} />
      <Footer locale={locale} />
    </div>
  );
}

function offersCountLabel(n: number) {
  const last = n % 10;
  const lastTwo = n % 100;
  const word = n === 1 ? "ogłoszenie" : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "ogłoszenia" : "ogłoszeń";
  return `${n.toLocaleString("pl-PL")} ${word}`;
}

const listingsServerSideProps: GetServerSideProps<PageProps> = async (
  context,
) => {
  noStore(context.res);
  const locale: SiteLocale = context.resolvedUrl.startsWith("/en/")
    ? "en"
    : "pl";
  const requestPath = context.resolvedUrl.split("?")[0];
  let route = parseCatalogPath(requestPath);
  const inputQuery = { ...context.query };
  for (const key of ["catalog", "title", "city"]) delete inputQuery[key];
  if (!route && ["/properties", "/en/properties"].includes(requestPath)) {
    const requestedCountry =
      inputQuery.country === undefined ? "hiszpania" : inputQuery.country;
    const option =
      typeof requestedCountry === "string"
        ? publicCountry(requestedCountry)
        : undefined;
    if (!option?.seoEnabled) return { notFound: true };
    route = { country: option.slug };
  }
  if (!route) return { notFound: true };
  const { country, region: regionSlug, city: citySlug } = route;
  const countryOption = publicCountry(country)!;
  delete inputQuery.country;
  const destination = buildCatalogUrl(country, inputQuery, locale, route)!;
  // Normalize the scope before accessing the database. Compare parsed query strings
  // so encoding/order differences cannot cause a redirect loop.
  const currentUrl = new URL(context.resolvedUrl, "https://onesta.com.pl");
  const nextUrl = new URL(destination, currentUrl);
  currentUrl.searchParams.sort();
  nextUrl.searchParams.sort();
  if (
    currentUrl.pathname + currentUrl.search !==
    nextUrl.pathname + nextUrl.search
  )
    return { redirect: { destination, permanent: true } };
  const filterQuery = effectiveCatalogQuery(route, inputQuery);
  const regionScope = regionSlug ? findRegion(regionSlug) : undefined;
  const cityScope = citySlug ? findCity(regionSlug, citySlug) : undefined;
  const rawPage = context.query.page;
  if (
    rawPage !== undefined &&
    (typeof rawPage !== "string" || !/^[1-9]\d*$/.test(rawPage))
  )
    return { notFound: true };
  const page = Number(rawPage || 1);
  if (
    !Number.isSafeInteger(page) ||
    page > Math.floor(Number.MAX_SAFE_INTEGER / 24)
  )
    return { notFound: true };
  if (!validFilters(filterQuery)) return { notFound: true };

  // 24 = pełne wiersze przy 2, 3 i 4 ofertach w rzędzie.
  const limit = 24;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const { sort } = filterQuery;
  if (!supabaseServer) throw new Error("Property database unavailable");
  const filtered = applyCatalogFilters(
    publicListings(
      supabaseServer
        .from("properties")
        .select(PROPERTY_LIST_COLUMNS, { count: "exact" }),
      countryOption.dbValues,
    ),
    filterQuery,
    countryOption,
    regionScope,
    cityScope,
  );
  if (!filtered) return { notFound: true };
  let query = filtered;

  // Rank the full filtered result set before pagination.
  const priceSort = ["price_asc", "price_desc", "primary_price_asc", "secondary_price_asc"].includes(String(sort));
  if (!priceSort) {
    query = query.order("onesta_featured", {
      ascending: false,
      nullsFirst: false,
    });
    // Kolejność „Rekomendowane”: najpierw polecane, potem rynek pierwotny, na końcu wtórny.
    query = query.order("new_build", { ascending: false, nullsFirst: false });
  }

  query = query
    .order("price", { ascending: sort !== "price_desc" })
    .order("id", { ascending: true })
    .range(from, to);

  const { data: rawProperties, count, error } = await query;
  const properties = rawProperties ? await attachDevelopmentTitles(rawProperties as any[]) : rawProperties;

  // PostgREST reports a requested range beyond the last row as HTTP 416.
  if (error?.code === "PGRST103") return { notFound: true };
  if (error) throw new Error("Property catalogue query failed");

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  // An empty filtered search is a normal answer (noindex via `filtered`), not a missing page.
  if (page > totalPages) return { notFound: true };

  const currentPage = Math.min(page, totalPages);

  return {
    props: {
      properties: (properties ?? []) as unknown as Property[],
      country: countryOption.label,
      catalogRoute: route,
      locale,
      ...(regionScope ? { regionSlug: regionScope.slug } : {}),
      ...(cityScope ? { citySlug: cityScope.slug } : {}),
      totalCount,
      totalPages,
      currentPage,
      perPage: limit,
      query: inputQuery as Record<string, string | string[]>,
    },
  };
};


// Catalogue pages are public and identical for every visitor: keep them on Netlify's CDN
// for 24 h (query string is part of the key). Errors, 404s and redirects stay uncached.
export const getServerSideProps: GetServerSideProps<PageProps> = async (context) => {
  const result = await listingsServerSideProps(context);
  if ("props" in result) {
    logPublicRender(context, "catalog");
    publicCache(context.res, 86400, 7 * 86400);
  }
  else noStore(context.res);
  return result;
};
