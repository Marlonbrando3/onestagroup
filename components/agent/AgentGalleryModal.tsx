import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { createPortal } from "react-dom";
import { FaCheck, FaChevronLeft, FaChevronRight, FaPlus } from "react-icons/fa";
import { FiExternalLink, FiX } from "react-icons/fi";
import { IoMdPin } from "react-icons/io";
import { splitOfferImages } from "@/lib/presentationOffer";
import { isOptimizedPropertyImage, propertyImageUrl } from "@/lib/propertyImages";
import { propertyPath, propertyTitle } from "@/lib/publicSeo";
import { getCoastLabelFromProvince } from "@/lib/regionMap";

// Strefa agenta: szybki podgląd wszystkich zdjęć i rzutów oferty bez wchodzenia w ogłoszenie.
// Duże zdjęcie + pasek miniatur, strzałki ← →, Esc, przesuwanie palcem.

type Props = {
  property: any;
  selected: boolean;
  onToggle: () => void;
  onClose: () => void;
};

function formatPrice(price: unknown) {
  const numeric = Number(price || 0);
  return numeric ? `${numeric.toLocaleString("pl-PL")} €` : "Cena na zapytanie";
}

export default function AgentGalleryModal({ property, selected, onToggle, onClose }: Props) {
  const { photos, floorplans } = useMemo(() => splitOfferImages(property?.images), [property]);
  const [tab, setTab] = useState<"photos" | "plans">("photos");
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const thumbsRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<number | null>(null);
  const [mounted, setMounted] = useState(false);

  const images = tab === "plans" ? floorplans : photos;
  const current = images[index] || "";
  const title = propertyTitle(property, "pl");
  const href = propertyPath(property, "pl") || "";
  const coast = getCoastLabelFromProvince(property?.province);
  const feedRef = String(property?.ref || "").trim();

  useEffect(() => setMounted(true), []);

  const go = (step: number) => {
    if (!images.length) return;
    setIndex((value) => (value + step + images.length) % images.length);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images.length, onClose]);

  // Aktywna miniatura zawsze widoczna w pasku.
  useEffect(() => {
    const thumb = thumbsRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`);
    thumb?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [index, tab]);

  const switchTab = (next: "photos" | "plans") => {
    setTab(next);
    setIndex(0);
  };

  const onTouchStart = (event: TouchEvent) => {
    touchStart.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (touchStart.current === null) return;
    const dx = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
    touchStart.current = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };

  // Następne i poprzednie zdjęcie ładują się w tle – przełączanie bez czekania.
  const neighbours = images.length > 1 ? Array.from(new Set([images[(index + 1) % images.length], images[(index - 1 + images.length) % images.length]])) : [];

  if (!mounted) return null;

  return createPortal(
    <div
      aria-label={`Zdjęcia: ${title}`}
      aria-modal="true"
      className="fixed inset-0 z-[1000] flex flex-col bg-[rgba(10,14,22,0.97)] text-white backdrop-blur-md"
      role="dialog"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {/* Nagłówek: najważniejsze dane + akcje */}
      <header className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-white/10 px-4 py-3 md:px-6">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold md:text-[17px]">{title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-white/70">
            <span className="inline-flex items-center gap-1">
              <IoMdPin className="text-[#d6b66f]" />
              {[property?.town, coast].filter(Boolean).join(" · ") || "Hiszpania"}
            </span>
            <span className="font-extrabold text-[#d6b66f]">{formatPrice(property?.price)}</span>
            <span>{property?.external_id}</span>
            {feedRef && !String(property?.external_id || "").includes(feedRef) ? (
              <span>{property?.source === "METAINMO" ? "REDSP" : "feed"} {feedRef}</span>
            ) : null}
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <button
            className={`inline-flex h-10 items-center gap-2 rounded-full border-2 px-4 text-[13px] font-extrabold transition ${
              selected ? "border-[#d6b66f] bg-[#d6b66f] text-[#182334]" : "border-white/70 text-white hover:border-[#d6b66f] hover:text-[#d6b66f]"
            }`}
            type="button"
            onClick={onToggle}
          >
            {selected ? <FaCheck aria-hidden="true" /> : <FaPlus aria-hidden="true" />}
            <span className="whitespace-nowrap">{selected ? "W prezentacji" : <>Dodaj<span className="hidden sm:inline"> do prezentacji</span></>}</span>
          </button>
          {href ? (
            <a
              className="inline-flex h-10 items-center gap-2 rounded-full border-2 border-white/25 px-4 text-[13px] font-bold text-white/90 transition hover:border-white hover:text-white"
              href={href}
              rel="noreferrer"
              target="_blank"
            >
              <FiExternalLink aria-hidden="true" /> <span className="whitespace-nowrap"><span className="hidden sm:inline">Otwórz </span>ogłoszenie</span>
            </a>
          ) : null}
          <button
            aria-label="Zamknij podgląd"
            className="ml-auto flex shrink-0 sm:ml-1 h-10 w-10 items-center justify-center rounded-full bg-white/10 text-[22px] transition hover:bg-white/20"
            type="button"
            onClick={onClose}
          >
            <FiX />
          </button>
        </div>
      </header>

      {/* Duże zdjęcie */}
      <div
        className="relative min-h-0 flex-1 select-none"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
        onTouchEnd={onTouchEnd}
        onTouchStart={onTouchStart}
      >
        {current ? (
          <div className="pointer-events-none absolute inset-3 md:inset-x-20 md:inset-y-5">
            {!loaded[current] ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="h-9 w-9 animate-spin rounded-full border-4 border-white/20 border-t-[#d6b66f]" />
              </div>
            ) : null}
            <Image
              key={current}
              fill
              alt={`${title} – ${tab === "plans" ? "rzut" : "zdjęcie"} ${index + 1}`}
              className={`object-contain transition-opacity duration-200 ${loaded[current] ? "opacity-100" : "opacity-0"} ${tab === "plans" ? "rounded bg-white" : ""}`}
              sizes="(max-width: 767px) 100vw, 90vw"
              src={propertyImageUrl(current)}
              unoptimized={!isOptimizedPropertyImage(current)}
              onLoad={() => setLoaded((value) => ({ ...value, [current]: true }))}
              onError={() => setLoaded((value) => ({ ...value, [current]: true }))}
            />
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-white/60">Brak zdjęć</div>
        )}
        {/* Podładowanie sąsiednich zdjęć */}
        <div aria-hidden="true" className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0">
          {neighbours.map((url) => (
            <Image key={`pre-${url}`} alt="" height={10} sizes="90vw" src={propertyImageUrl(url)} unoptimized={!isOptimizedPropertyImage(url)} width={10} />
          ))}
        </div>

        {images.length > 1 ? (
          <>
            <button
              aria-label="Poprzednie zdjęcie"
              className="absolute left-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-[18px] backdrop-blur transition hover:bg-[#d6b66f] hover:text-[#182334] md:left-5"
              type="button"
              onClick={() => go(-1)}
            >
              <FaChevronLeft />
            </button>
            <button
              aria-label="Następne zdjęcie"
              className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-[18px] backdrop-blur transition hover:bg-[#d6b66f] hover:text-[#182334] md:right-5"
              type="button"
              onClick={() => go(1)}
            >
              <FaChevronRight />
            </button>
          </>
        ) : null}
        {images.length ? (
          <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[12px] font-bold tabular-nums">
            {index + 1} / {images.length}
          </span>
        ) : null}
      </div>

      {/* Zakładki + pasek miniatur */}
      <footer className="border-t border-white/10 px-3 pb-3 pt-2 md:px-6">
        {floorplans.length ? (
          <div className="mb-2 flex gap-2" role="tablist">
            {([
              ["photos", `Zdjęcia (${photos.length})`],
              ["plans", `Rzuty (${floorplans.length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                aria-selected={tab === key}
                className={`rounded-full px-4 py-1.5 text-[12.5px] font-bold transition ${
                  tab === key ? "bg-[#d6b66f] text-[#182334]" : "bg-white/10 text-white/80 hover:bg-white/20"
                }`}
                role="tab"
                type="button"
                onClick={() => switchTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        <div ref={thumbsRef} className="flex gap-2 overflow-x-auto pb-1 [scrollbar-color:rgba(255,255,255,0.25)_transparent] [scrollbar-width:thin]">
          {images.map((url, thumbIndex) => (
            <button
              key={`${tab}-${url}`}
              aria-label={`Pokaż ${thumbIndex + 1}`}
              className={`relative h-[62px] w-[92px] shrink-0 overflow-hidden rounded-md border-2 transition md:h-[70px] md:w-[104px] ${
                thumbIndex === index ? "border-[#d6b66f] opacity-100" : "border-transparent opacity-55 hover:opacity-90"
              } ${tab === "plans" ? "bg-white" : "bg-white/5"}`}
              data-index={thumbIndex}
              type="button"
              onClick={() => setIndex(thumbIndex)}
            >
              <Image
                fill
                alt=""
                className={tab === "plans" ? "object-contain" : "object-cover"}
                loading="lazy"
                sizes="110px"
                src={propertyImageUrl(url)}
                unoptimized={!isOptimizedPropertyImage(url)}
              />
            </button>
          ))}
        </div>
      </footer>
    </div>,
    document.body,
  );
}
