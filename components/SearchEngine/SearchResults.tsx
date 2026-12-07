import { queryFromUrl } from "@/lib/catalogRouting";
import PropertyCard from "./PropertyCard";
import { useEffect, useState } from "react";
import { HomeRedHatDisplayFont as Red_Hat_DisplayFont } from "@/fonts/homeFonts";
import { useRouter } from "next/router";
import PropertyCardSkeleton from "../../components/SearchEngine/propertycardsceleton";
import { MdOutlineIosShare } from "react-icons/md";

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

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newSort = e.target.value;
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
      className={`${Red_Hat_DisplayFont.className} w-[90vw] max-w-[1300px] mx-auto ${hideResultsCount ? "lg:w-[calc(100%-24px)] lg:max-w-[1760px]" : ""}`}
    >
      <div
        id="summary"
        className={`mb-6 flex flex-col gap-4 border-b border-[#e5dac7] p-4 shadow-sm md:flex-row md:items-center md:justify-between ${hideResultsCount ? "mt-[10px]" : ""}`}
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
          <select
            value={sort}
            onChange={handleSortChange}
            className="h-11 cursor-pointer appearance-none rounded-[12px] border border-[#d7c8ad] bg-white bg-[length:14px] bg-[right_16px_center] bg-no-repeat pl-5 pr-11 text-[14px] font-semibold text-[#182334] outline-none transition hover:border-[#b8954c] focus:border-[#b8954c]"
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239b7a36' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
          >
            <option value="recommended">
              {isEn ? "Recommended listings" : "Rekomendowane oferty"}
            </option>
            <option value="price_asc">
              {isEn ? "Lowest price first" : "Od najniższej ceny"}
            </option>
            <option value="price_desc">
              {isEn ? "Highest price first" : "Od najwyższej ceny"}
            </option>
            <option value="primary_price_asc">
              {isEn ? "New builds only – lowest price" : "Tylko rynek pierwotny – od najniższej ceny"}
            </option>
            <option value="secondary_price_asc">
              {isEn ? "Resale only – lowest price" : "Tylko rynek wtórny – od najniższej ceny"}
            </option>
          </select>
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
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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

// 1 ogłoszenie, 2–4 ogłoszenia (ale 12–14 ogłoszeń), 5+ ogłoszeń.
function plOffersLabel(n: number) {
  const last = n % 10;
  const lastTwo = n % 100;
  if (n === 1) return "ogłoszenie";
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "ogłoszenia" : "ogłoszeń";
}
