import { queryFromUrl } from "@/lib/catalogRouting";
import PropertyCard from "./PropertyCard";
import { useEffect, useState } from "react";
import { HomeRedHatDisplayFont as Red_Hat_DisplayFont } from "@/fonts/homeFonts";
import { useRouter } from "next/router";
import PropertyCardSkeleton from "../../components/SearchEngine/propertycardsceleton";
import { MdOutlineIosShare } from "react-icons/md";
import SelectPicker from "@/components/SelectPicker";

export default function SearchResults(props: any) {
  const router = useRouter();

  const { properties, loader, setLoader, count, locale = "pl", hideResultsCount = false, resultsHeading } = props;
  const isEn = locale === "en";
  const [sort, setSort] = useState<string>("recommended");

  const handleShareResults = async () => {
    try {
      const encoded = btoa(encodeURIComponent(JSON.stringify(router.query)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");

      const shortUrl = `${window.location.origin}/s/${encoded}`;

      await navigator.clipboard.writeText(shortUrl);

      alert(isEn ? "Link copied" : "Link skopiowany");
    } catch (err) {
      console.error(err);
      alert(isEn ? "Error copying link" : "Błąd kopiowania linku");
    }
  };

  useEffect(() => {
    if (router.isReady) {
      const sortParam =
        typeof router.query.sort === "string" &&
        ["price_asc", "price_desc", "primary_price_asc", "secondary_price_asc"].includes(router.query.sort)
          ? router.query.sort
          : "recommended";
      setSort(sortParam);
    }
  }, [router.isReady, router.query.sort]);

  const handleSortChange = (newSort: string) => {
    setSort(newSort);
    setLoader(true);

    const query: Record<string, string | string[] | undefined> = {
      ...queryFromUrl(router.asPath),
      sort: newSort,
    };
    delete query.page;

    router.push(
      {
        pathname: router.asPath.split("?")[0],
        query,
      },
      undefined,
      { shallow: false, scroll: false },
    );
  };

  return (
    <div
      className={`${Red_Hat_DisplayFont.className} w-[90vw] max-w-[1300px] mx-auto ${catalogWidth(hideResultsCount)}`}
    >
      <div
        id="summary"
        className={`relative z-[25] mb-8 flex flex-col gap-4 border-b border-[#e5dac7] py-4 md:flex-row md:items-center md:justify-between ${hideResultsCount ? "mt-[10px]" : ""}`}
      >
        {hideResultsCount ? (
          resultsHeading ? (
            <h2 className="text-[22px] font-bold text-[#182334] md:text-[26px]">{resultsHeading}</h2>
          ) : <span />
        ) : (
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9b7a36]">
            {isEn ? "Search results" : "Wyniki wyszukiwania"}
          </p>
          <div className="mt-1 text-[18px] font-bold text-[#182334]">
            {isEn ? `Found ${count} listings` : `Znaleziono ${count} ${plOffersLabel(Number(count))}`}
          </div>
        </div>
        )}

        <div className="flex items-center gap-3">
          {/* <button
            type="button"
            onClick={handleShareResults}
            aria-label="Udostępnij wyniki"
            className="flex h-11 w-11 items-center justify-center border border-[#d7c8ad] bg-[#f7f3ec] text-[#182334] transition hover:border-[#b8954c] hover:text-[#9b7a36]"
          >
            <MdOutlineIosShare className="h-5 w-5" />
          </button> */}
          <div className="flex h-11 w-full items-center rounded-[12px] border border-[#d7c8ad] bg-white px-[18px] transition focus-within:border-[#b8954c] hover:border-[#b8954c] md:w-[290px] [&>div]:w-full">
            <SelectPicker
              label={isEn ? "Sort by" : "Sortowanie"}
              value={sort}
              align="right"
              onChange={handleSortChange}
              options={[
                { value: "recommended", label: isEn ? "Recommended listings" : "Rekomendowane oferty" },
                { value: "price_asc", label: isEn ? "Lowest price first" : "Od najniższej ceny" },
                { value: "price_desc", label: isEn ? "Highest price first" : "Od najwyższej ceny" },
                { value: "primary_price_asc", label: isEn ? "New builds only – lowest price" : "Rynek pierwotny – od najniższej ceny" },
                { value: "secondary_price_asc", label: isEn ? "Resale only – lowest price" : "Rynek wtórny – od najniższej ceny" },
              ]}
            />
          </div>
        </div>
      </div>
      {!loader && Number(count) === 0 && (
        <div className="mb-10 rounded-[20px] border border-[#e5dac7] bg-[#f7f3ec] px-6 py-8 text-[#182334]">
          <p className="text-[20px] font-bold">
            {isEn ? "No listings match these filters" : "Brak ofert dla wybranych filtrów"}
          </p>
          <p className="mt-2 max-w-[640px] text-[15px] leading-7 text-[#4a5568]">
            {isEn
              ? "Try a wider price range, another town or fewer filters. You can also ask us — we search beyond the listings published here."
              : "Spróbuj szerszego przedziału cenowego, innego miasta lub mniejszej liczby filtrów. Możesz też zapytać nas — szukamy także poza ofertami opublikowanymi na stronie."}
          </p>
          <a href="#contact" className="mt-4 inline-flex font-semibold text-[#9b7a36] underline underline-offset-4">
            {isEn ? "Ask for a personal selection" : "Poproś o indywidualną selekcję"}
          </a>
        </div>
      )}
      <div className="grid grid-cols-1 gap-x-5 gap-y-7 md:grid-cols-2 lg:grid-cols-3 xl:gap-x-7 xl:gap-y-9">
        {loader
          ? Array.from({ length: 6 }).map((_, i) => (
              <PropertyCardSkeleton key={`sk-${i}`} />
            ))
          : properties.map((property: any, index: number) => (
              <PropertyCard
                key={property.external_id}
                property={property}
                locale={locale}
                imagePriority={index === 0}
                appearance="cbtop"
              />
            ))}
      </div>
    </div>
  );
}

// Lista ofert ma szerokość wyszukiwarki nad nią (3 karty w rzędzie, od 21.12.2026).
// Hiszpania PL: pages/nieruchomosci/[country]/index.tsx; Cypr i EN: MainSearchInSearchEngine.tsx.
export const catalogWidth = (wide: boolean) =>
  wide ? "lg:w-[calc(100%-50px)] xl:w-[86%] xl:max-w-[1440px]" : "xl:w-[86vw] xl:max-w-[1200px]";

// 1 ogłoszenie, 2–4 ogłoszenia (ale 12–14 ogłoszeń), 5+ ogłoszeń.
function plOffersLabel(n: number) {
  const last = n % 10;
  const lastTwo = n % 100;
  if (n === 1) return "ogłoszenie";
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "ogłoszenia" : "ogłoszeń";
}
