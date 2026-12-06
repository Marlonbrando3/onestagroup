import { useEffect, useRef, useState } from "react";
import { FaChevronDown, FaTimes } from "react-icons/fa";

// Filtr „Typ nieruchomości” w panelu agenta: wiele typów naraz, checkboxami (jak regiony i miasta).
type Props = {
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
};

export default function TypeMultiSelect({ options, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (option: string) =>
    onChange(value.includes(option) ? value.filter((item) => item !== option) : [...value, option]);

  const summary = value.length
    ? value.slice(0, 2).join(", ") + (value.length > 2 ? ` +${value.length - 2}` : "")
    : "Wszystkie typy";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="agentFilterInput flex w-full items-center justify-between gap-3 text-left"
        aria-expanded={open}
      >
        <span className={`truncate ${value.length ? "font-bold text-[#182334]" : ""}`}>{summary}</span>
        <FaChevronDown className={`shrink-0 text-[10px] text-[#9b7a36] transition ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-2 w-full min-w-[220px] overflow-hidden rounded-2xl border border-[#ddd3c4] bg-white shadow-[0_20px_50px_rgba(24,35,52,0.18)]">
          <div className="p-2">
            {options.map((option) => (
              <label
                key={option}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-[#405066] hover:bg-[#f8f4ed]"
              >
                <input
                  type="checkbox"
                  checked={value.includes(option)}
                  onChange={() => toggle(option)}
                  className="h-4 w-4 cursor-pointer accent-[#182334]"
                />
                <span className={value.includes(option) ? "font-bold text-[#182334]" : ""}>{option}</span>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#eee6da] px-3 py-2.5">
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-slate-500 hover:text-[#182334]"
              disabled={!value.length}
            >
              Wyczyść
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full bg-[#182334] px-5 py-2 text-[10px] font-extrabold uppercase tracking-[0.1em] text-white hover:bg-[#b8954c]"
            >
              Gotowe
            </button>
          </div>
        </div>
      )}

      {value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {value.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => toggle(option)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#d7cbbc] bg-[#f8f4ed] px-3 py-1 text-[10px] font-bold text-[#405066]"
            >
              {option} <FaTimes aria-hidden="true" className="text-[8px]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
