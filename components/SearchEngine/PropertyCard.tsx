import { propertyPath, propertyTitle, slugify } from "@/lib/publicSeo";
import Link from "next/link";
import { useState } from "react";
import { IoMdPin } from "react-icons/io";
import { IoBedOutline } from "react-icons/io5";
import { PiBathtubLight } from "react-icons/pi";
import { FaSwimmingPool } from "react-icons/fa";
import { BiArea } from "react-icons/bi";
import { MdIosShare } from "react-icons/md";
import { FiArrowRight, FiEye } from "react-icons/fi";
import ResultsSlider from "./ResultsSlider";
import { validTitleOrEmpty } from "../../lib/titlesDictionary";
import {
  HomeMontserratSans,
  HomeRedHatDisplayFont as Red_Hat_DisplayFont,
} from "@/fonts/homeFonts";
import { getCoastLabelFromProvince } from "@/lib/regionMap";
import { localePath, propertyTypeLabel, SiteLocale } from "@/lib/i18n";
import { getPropertyCountryOption } from "@/lib/propertyCountries";

type PropertyProps = {
  property: any;
  onBrokenImages?: (externalId: string | number) => void;
  locale?: SiteLocale;
  detailHrefOverride?: string;
  imagePriority?: boolean;
  appearance?: "default" | "cbtop";
  /** Strefa agenta: obok naszego numeru (MTI-…) pokaż też numer z feedu, np. REDSP „SP1526”. */
  showFeedRef?: boolean;
  /** Strefa agenta: ikonka oka pod „Udostępnij” – podgląd wszystkich zdjęć w popupie. */
  onPreview?: () => void;
};

function formatPrice(price: number | string | null | undefined) {
  const numeric = Number(price || 0);
  if (!numeric) return "Konsultacja";
  return `${numeric.toLocaleString("pl-PL")} €`;
}

// 0 sypialni w feedzie = kawalerka (studio) – nie pokazujemy „0”.
function bedsValue(value: unknown, isEn: boolean, fallback = "-") {
  if (value !== null && value !== undefined && value !== "" && Number(value) === 0) return isEn ? "Studio" : "Kawalerka";
  return formatValue(value, fallback);
}

function formatValue(value: unknown, fallback = "-") {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
}

function formatDistanceToSea(value: unknown, locale: SiteLocale) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;

  return (
    <span className="text-gray-900 font-900 text-[13px]">
      {Math.round(numeric).toLocaleString(locale === "en" ? "en-US" : "pl-PL")}{" "}
      m {locale === "en" ? "to the sea" : "do morza"}{" "}
    </span>
  );
}

export default function PropertyCard({
  property,
  onBrokenImages,
  locale = "pl",
  detailHrefOverride,
  imagePriority = false,
  appearance = "default",
  showFeedRef = false,
  onPreview,
}: PropertyProps) {
  const [copiedShowed, setCopiedShowed] = useState(false);
  const feedRefValue = String(property?.ref || "").trim();
  const feedRef =
    showFeedRef && feedRefValue && !String(property?.external_id || "").includes(feedRefValue)
      ? `${property?.source === "METAINMO" ? "REDSP" : "feed"} ${feedRefValue}`
      : "";
  const isEn = locale === "en";
  const paths = localePath[locale];

  const market = property?.new_build
    ? isEn
      ? "PRIMARY MARKET"
      : "RYNEK PIERWOTNY"
    : isEn
      ? "RESALE MARKET"
      : "RYNEK WTÓRNY";
  const countryName =
    typeof property?.country === "string"
      ? property.country
      : property?.country?.name || "hiszpania";

  const countrySlug = getPropertyCountryOption(countryName).slug;
  const propertyType =
    property?.type && property.type in propertyTypeLabel[locale]
      ? propertyTypeLabel[locale][property.type]
      : isEn
        ? "Property"
        : "Nieruchomość";
  const listingTitle = propertyTitle(property, locale);
  const slug = slugify(listingTitle);
  const locationLabel = getCoastLabelFromProvince(property?.province);
  const distanceToSeaLabel = formatDistanceToSea(
    property?.distance_to_sea_m,
    locale,
  );

  const detailHref =
    detailHrefOverride ||
    propertyPath(property, locale) ||
    paths.properties(countrySlug);

  const share = async () => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${detailHref}`
        : detailHref;

    try {
      if (navigator.share) {
        await navigator.share({
          title: isEn ? "View this property" : "Zobacz tę nieruchomość",
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedShowed(true);
        setTimeout(() => setCopiedShowed(false), 1500);
      }
    } catch {}
  };

  const stats = [
    {
      label: isEn ? "Bedrooms" : "Sypialnie",
      value: bedsValue(property?.beds, isEn),
      Icon: IoBedOutline,
    },
    {
      label: isEn ? "Bathrooms" : "Łazienki",
      value: formatValue(property?.baths),
      Icon: PiBathtubLight,
    },
    {
      label: isEn ? "Pool" : "Basen",
      value:
        property?.pool === true ? (isEn ? "Yes" : "Tak") : isEn ? "No" : "Nie",
      Icon: FaSwimmingPool,
    },
    {
      label: isEn ? "Area" : "Powierzchnia",
      value: property?.surface_built ? `${property.surface_built} m²` : "-",
      Icon: BiArea,
    },
  ];

  if (appearance === "cbtop") {
    const cardStats = [
      {
        label: isEn ? "Bedrooms" : "Sypialnie",
        value: bedsValue(property?.beds, isEn, "—"),
        Icon: IoBedOutline,
        displayLabel: undefined,
      },
      {
        label: isEn ? "Bathrooms" : "Łazienki",
        value: formatValue(property?.baths, "—"),
        Icon: PiBathtubLight,
        displayLabel: undefined,
      },
      {
        label: isEn ? "sq m" : "m²",
        value: property?.surface_built ? String(property.surface_built) : "—",
        Icon: BiArea,
        displayLabel: "m²",
      },
      {
        label: isEn ? "pool" : "basen",
        value:
          property?.pool === true
            ? isEn
              ? "Yes"
              : "Tak"
            : isEn
              ? "No"
              : "Nie",
        Icon: FaSwimmingPool,
        displayLabel: undefined,
      },
    ];

    return (
      <article
        className={`${HomeMontserratSans.className} group relative flex h-full flex-col rounded-[16px] border border-[#e2d8ca] bg-white shadow-[0_10px_35px_rgba(24,35,52,0.07)] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_22px_60px_rgba(24,35,52,0.14)]`}
      >
        {/* „Rekomendowana” na styku zdjęcia: lewy górny róg nad „Rynek pierwotny”, do połowy wysunięta ponad kartę. */}
        {property?.onesta_featured === true ? (
          <span className="pointer-events-none absolute -top-[11px] left-4 z-20 rounded-full bg-[#d6b66f] px-3 py-[6px] text-[9px] font-bold uppercase leading-none tracking-[0.14em] text-[#182334] shadow-[0_6px_16px_rgba(24,35,52,0.18)]">
            {isEn ? "Recommended" : "Rekomendowana"}
          </span>
        ) : null}
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-[15px] bg-[#dcd5ca]">
          <ResultsSlider
            date={property?.updated_at}
            region={locationLabel || property?.province}
            town={property?.town}
            countrySlug={countrySlug}
            locale={locale}
            images={property?.images}
            market={market}
            recommended={false}
            offPlan={property?.off_plan === true}
            deliveryDate={property?.vacantFromDate}
            propertyId={property?.external_id}
            propertyTitle={listingTitle}
            slug={slug}
            detailHrefOverride={detailHrefOverride}
            imagePriority={imagePriority}
            appearance="cbtop"
            onAllImagesFailed={() => onBrokenImages?.(property?.external_id)}
          />
        </div>

        <Link
          href={detailHref}
          prefetch={false}
          className="flex flex-1 flex-col px-5 pb-5 pt-5 text-left"
          aria-label={
            isEn
              ? `Open property details: ${listingTitle}`
              : `Otwórz szczegóły: ${listingTitle}`
          }
        >
          <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#9b7a36]">
            {propertyType} · ref. {property?.external_id}
          </p>
          <h3
            className={`${HomeMontserratSans.className} mt-2 min-h-[69px] text-[16px] font-semibold leading-[1.45] text-[#182334] [text-wrap:pretty]`}
          >
            {listingTitle}
          </h3>

          <div className="mt-5 grid grid-cols-4 border-y border-[#ebe4da] py-3">
            {cardStats.map(({ label, value, Icon, displayLabel }) => (
              <div
                key={label}
                className="flex min-w-0 flex-col items-center border-r border-[#ebe4da] px-1 last:border-r-0"
                title={label}
              >
                <Icon className="h-7 w-7 text-[#b8954c]" aria-hidden="true" />
                <p className="mt-1.5 truncate text-[12px] font-extrabold text-[#26364b]">
                  {value}
                  {displayLabel ? (
                    <>
                      {" "}
                      <span className="text-[8px] font-bold text-slate-400">
                        {displayLabel}
                      </span>
                    </>
                  ) : null}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-auto flex items-end justify-between gap-4 pt-5">
            <div>
              <p className="text-[8px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                {property?.new_build
                  ? isEn
                    ? "Price from"
                    : "Cena od"
                  : isEn
                    ? "Price"
                    : "Cena"}
              </p>
              <p className="mt-1 text-[23px] font-extrabold tracking-[-0.03em] text-[#9b7a36]">
                {formatPrice(property?.price)}
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#182334] text-white transition duration-300 group-hover:bg-[#d6b66f] group-hover:text-[#182334]">
              <FiArrowRight aria-hidden="true" />
            </span>
          </div>
        </Link>
      </article>
    );
  }

  return (
    <article
      className={`${Red_Hat_DisplayFont.className} group relative flex h-full flex-col border border-[#e5dac7] bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl`}
    >
      {property?.onesta_featured === true ? (
        <span className="pointer-events-none absolute -top-[11px] left-3 z-20 rounded-full bg-[#d6b66f] px-3 py-[6px] text-[10px] font-bold uppercase leading-none tracking-[0.12em] text-[#182334] shadow-[0_6px_16px_rgba(24,35,52,0.18)]">
          {isEn ? "Recommended" : "Rekomendowana"}
        </span>
      ) : null}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-[inherit] bg-[#e8ddca]">
        <ResultsSlider
          date={property?.updated_at}
          region={property?.province}
          countrySlug={countrySlug}
          locale={locale}
          images={property?.images}
          market={market}
          recommended={false}
            offPlan={property?.off_plan === true}
          deliveryDate={property?.vacantFromDate}
          propertyId={property?.external_id}
          propertyTitle={listingTitle}
          slug={slug}
          detailHrefOverride={detailHrefOverride}
          imagePriority={imagePriority}
          onAllImagesFailed={() => onBrokenImages?.(property?.external_id)}
        />
      </div>

      <div className="flex flex-1 flex-col justify-between">
        {/* Kolumna: treść u góry, ikony (sypialnie, łazienki…) zawsze tuż nad ceną – równo we wszystkich kartach. */}
        <div className="relative flex flex-1 flex-col p-3">
          <button
            type="button"
            onClick={share}
            aria-label="Udostępnij nieruchomość"
            className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center border border-[#e5dac7] bg-[#f7f3ec] text-[#182334] transition hover:border-[#b8954c] hover:text-[#9b7a36]"
          >
            <MdIosShare className="h-4 w-4" />
          </button>
          {onPreview ? (
            <button
              type="button"
              onClick={onPreview}
              aria-label="Podgląd zdjęć"
              title="Podgląd zdjęć"
              className="absolute right-3 top-[52px] z-10 flex h-8 w-8 items-center justify-center border border-[#e5dac7] bg-[#f7f3ec] text-[#182334] transition hover:border-[#b8954c] hover:text-[#9b7a36]"
            >
              <FiEye className="h-4 w-4" />
            </button>
          ) : null}

          {copiedShowed && (
            <div className="absolute right-12 top-3 z-20 bg-[#182334] px-3 py-2 text-xs font-semibold text-white shadow-lg">
              {isEn ? "Link copied" : "Skopiowano link"}
            </div>
          )}

          {/* Tytuł u góry; odległość do morza + REF zawsze tuż nad ikonami (wolne miejsce przy krótkim tytule – między tytułem a odległością). */}
          <Link href={detailHref} prefetch={false} className="flex flex-1 flex-col pr-9">
            <div className="flex items-start gap-1.5 text-xs text-[#5f6b7a]">
              <IoMdPin className="mt-[2px] h-4 w-4 shrink-0 text-[#b8954c]" />
              {/* span zamiast p – style stron (np. „p + p” z odstępem) nie rozsuwają wybrzeża i miasta */}
              <div className="leading-[1.35]">
                <span className="block font-semibold text-[#182334]">
                  {locationLabel || (isEn ? "Coast" : "Wybrzeże")}
                </span>
                <span className="block">{property?.town || (isEn ? "Spain" : "Hiszpania")}</span>
              </div>
            </div>

            <h3 className="mt-2 min-h-[42px] text-[15px] font-bold leading-[1.3] text-[#182334]">
              {listingTitle}
            </h3>

            <div className="mt-auto h-[40px] pt-1">
              {distanceToSeaLabel && (
                <p className="mt-1 text-[13px] font-bold text-[#5f6b7a]">
                  {distanceToSeaLabel}
                </p>
              )}
              <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7c8796]">
                ref. {property?.external_id}
                {feedRef ? <span className="text-[#9b7a36]"> · {feedRef}</span> : null}
              </span>
            </div>
          </Link>

          <div className="mt-3 grid grid-cols-4 gap-1 border-y border-[#e5dac7] py-2">
            {stats.map(({ label, value, Icon }) => (
              <div
                key={label}
                className="flex min-w-0 items-center justify-center gap-1.5 px-1 text-center"
                title={label}
              >
                <Icon className="h-4 w-4 shrink-0 text-[#9b7a36]" />
                <span className="truncate text-sm font-bold text-[#182334]">
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#e5dac7] bg-[#fbf8f2] px-3 py-3">
          {/* span zamiast p – style stron (np. „p + p”) nie rozsuwają etykiety i ceny */}
          <div>
            <span className="block text-[9px] font-bold uppercase leading-none tracking-[0.12em] text-[#7c8796]">
              {isEn ? "Price" : "Cena"}
            </span>
            <span className="mt-1 block text-[20px] font-extrabold leading-tight text-[#9b7a36]">
              {property?.new_build && Number(property?.price || 0) > 0 && (
                <span className="mr-1 text-xs font-bold">
                  {isEn ? "from" : "od"}
                </span>
              )}
              {formatPrice(property?.price)}
            </span>
          </div>
          <Link
            href={detailHref}
            prefetch={false}
            className="shrink-0 rounded-[12px] border border-[#b8954c] bg-[#d6b36a] px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#182334] transition hover:border-[#182334] hover:bg-[#182334] hover:text-white"
          >
            {isEn ? "Details" : "Szczegóły"}
          </Link>
        </div>
      </div>
    </article>
  );
}
