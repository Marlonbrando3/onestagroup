// Cena „od” i „do” w wyszukiwarkach katalogu. „Do” pokazuje tylko kwoty wyższe od wybranego „od”.
import type { SiteLocale } from "@/lib/i18n";

const HIGHER = [300_000, 400_000, 500_000, 600_000, 750_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000];
export const PRICE_FROM = [150_000, 200_000, ...HIGHER];
export const PRICE_TO = [250_000, ...HIGHER];

/** 150000 → „150 000” (EN: 150,000) – pełne kwoty, bez „tys.” i „mln” (decyzja Marka 21.12.2026). */
export const formatAmount = (value: number, locale: SiteLocale = "pl") =>
  value.toLocaleString(locale === "en" ? "en-GB" : "pl-PL", { maximumFractionDigits: 0 });

/** Opcje listy; `current` (np. z adresu strony) jest dopisywane, gdy nie ma go wśród kwot. */
export function priceOptions(kind: "from" | "to", current: string, from: string, locale: SiteLocale = "pl") {
  const word = locale === "en" ? (kind === "from" ? "from" : "to") : kind === "from" ? "od" : "do";
  const steps = kind === "from" ? PRICE_FROM : PRICE_TO.filter((step) => step > Number(from || 0));
  const values = [...new Set([...steps, ...(Number(current) > 0 ? [Number(current)] : [])])].sort((a, b) => a - b);
  return [
    { value: "", label: locale === "en" ? "any" : "dowolna", short: word },
    ...values.map((value) => ({
      value: String(value),
      label: locale === "en" ? `${word} €${formatAmount(value, locale)}` : `${word} ${formatAmount(value, locale)} €`,
      short: formatAmount(value, locale),
    })),
  ];
}

/** Cena „do” nie może być niższa od „od” (ani jej równa) – wtedy wraca do „dowolna”. */
export const keepPriceTo = (from: string, to: string) => (from && to && Number(to) <= Number(from) ? "" : to);
