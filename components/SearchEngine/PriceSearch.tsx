import SelectPicker from "@/components/SelectPicker";
import { keepPriceTo, priceOptions } from "@/lib/priceSteps";

type PriceRange = { min: number; max: number };

type Props = {
  value: PriceRange;
  onChange: (val: PriceRange) => void;
  locale?: "pl" | "en";
};

// Górna granica „bez limitu” – ta sama wartość co DEFAULT_PRICE.max w MainSearchInSearchEngine.
const OPEN_ENDED_MAX = 5_000_000;

/** Cena od – do (Cypr i wersja angielska). */
export default function PriceSelect({ value, onChange, locale = "pl" }: Props) {
  const isEn = locale === "en";
  const from = value.min > 0 ? String(value.min) : "";
  const to = value.max !== OPEN_ENDED_MAX ? String(value.max) : "";
  const change = (nextFrom: string, nextTo: string) =>
    onChange({ min: Number(nextFrom || 0), max: nextTo ? Number(nextTo) : OPEN_ENDED_MAX });

  return (
    <div role="group" aria-label={isEn ? "Price from – to" : "Cena od – do"} className="flex h-full w-full flex-col justify-center tracking-normal">
      <span className="mb-1 text-xs font-semibold text-[#5f6b7a]">{isEn ? "Price (€)" : "Cena (€)"}</span>
      <div className="grid grid-cols-2 gap-2 [&_button]:!pr-[18px] [&_button]:!text-[14px]">
        <SelectPicker
          label={isEn ? "Price from" : "Cena od"}
          value={from}
          options={priceOptions("from", from, "", locale)}
          onChange={(next) => change(next, keepPriceTo(next, to))}
        />
        <SelectPicker
          label={isEn ? "Price to" : "Cena do"}
          align="right"
          value={to}
          options={priceOptions("to", to, from, locale)}
          onChange={(next) => change(from, next)}
        />
      </div>
    </div>
  );
}
