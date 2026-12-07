import { useEffect, useState, type RefObject } from "react";
import { FiChevronUp, FiSearch } from "react-icons/fi";
import AgencyPropertySearch from "@/components/AgencyPropertySearch";

// Mobilna belka „Szukaj” (jak w Airbnb): gdy wyszukiwarka zniknie z ekranu, u góry wysuwa się
// belka, która jedzie z użytkownikiem. Kliknięcie rozwija wyszukiwarkę na ekranie, „Zwiń” ją chowa.
export default function MobileSearchBar({
  watchRef,
  title,
  subtitle,
  onNavigate,
}: {
  watchRef: RefObject<HTMLElement | null>;
  title: string;
  subtitle?: string;
  onNavigate?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const element = watchRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting), {
      rootMargin: "-80px 0px 0px 0px",
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [watchRef]);

  // Rozwinięta wyszukiwarka blokuje przewijanie strony pod spodem; Esc ją zwija.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-hidden={!visible}
        tabIndex={visible ? 0 : -1}
        className={`fixed left-3 right-3 top-[84px] z-30 flex items-center gap-3 rounded-full border border-[#e2dbcf] bg-white/95 px-4 py-2.5 text-left shadow-[0_10px_28px_rgba(10,22,42,0.18)] backdrop-blur transition-all duration-300 ${
          visible && !open ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-6 opacity-0"
        }`}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#10213a] text-white">
          <FiSearch aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-bold text-[#182334]">Szukaj</span>
          <span className="block truncate text-[12px] text-[#5b6575]">{subtitle ? `${title} · ${subtitle}` : title}</span>
        </span>
      </button>

      <div
        className={`fixed inset-0 z-50 transition ${open ? "visible" : "invisible"}`}
        role="dialog"
        aria-modal="true"
        aria-label="Wyszukiwarka nieruchomości"
      >
        <button
          type="button"
          aria-label="Zwiń wyszukiwarkę"
          onClick={() => setOpen(false)}
          className={`absolute inset-0 bg-[#0a162a]/45 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
        />
        <div
          className={`absolute left-0 right-0 top-0 max-h-[92vh] overflow-y-auto rounded-b-[26px] bg-[#f4f6f8] px-3 pb-4 pt-4 shadow-2xl transition-transform duration-300 ${
            open ? "translate-y-0" : "-translate-y-full"
          }`}
        >
          {open && (
            <AgencyPropertySearch
              syncWithUrl
              anchorId="wyszukiwarka-mobilna"
              onNavigate={() => {
                setOpen(false);
                onNavigate?.();
              }}
            />
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mx-auto mt-3 flex items-center gap-2 rounded-full border border-[#d7c8ad] bg-white px-5 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em] text-[#182334]"
          >
            <FiChevronUp aria-hidden="true" />
            Zwiń
          </button>
        </div>
      </div>
    </div>
  );
}
