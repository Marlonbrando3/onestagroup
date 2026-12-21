import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { FiCheck, FiChevronDown } from "react-icons/fi";
import styles from "@/styles/polishAgencyHero.module.css";

/** `short` = krótsza nazwa na przycisku (np. „200 000”), gdy na liście jest pełna („od 200 000 €”). */
export type PickerOption = { value: string; label: string; short?: string; group?: string };

const fold = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");

/** Rozwijana lista w stylu wyszukiwarki (zamiast systemowego selecta). Obsługuje klawiaturę i grupy. */
export default function SelectPicker({
  label,
  value,
  options,
  onChange,
  name,
  disabled = false,
  searchPlaceholder,
  emptyLabel = "Brak wyników",
  align = "left",
  describedBy,
}: {
  /** Nazwa pola dla czytników ekranu. */
  label: string;
  value: string;
  /** Pierwsza opcja z pustą wartością = brak filtra. */
  options: PickerOption[];
  onChange: (value: string) => void;
  name?: string;
  disabled?: boolean;
  /** Podany = na górze listy jest pole do szukania. */
  searchPlaceholder?: string;
  emptyLabel?: string;
  align?: "left" | "right";
  describedBy?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [search, setSearch] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const current = options.find((option) => option.value === value) || options[0];
  const visible = useMemo(() => {
    const needle = fold(search.trim());
    return needle ? options.filter((option) => option.value && fold(option.label).includes(needle)) : options;
  }, [options, search]);

  const close = (focusButton = true) => {
    setOpen(false);
    if (focusButton) button.current?.focus();
  };
  const show = () => {
    setSearch("");
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    setOpen(true);
  };
  const pick = (option?: PickerOption) => {
    if (!option) return;
    if (option.value !== value) onChange(option.value);
    close();
  };

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    // Na telefonie nie otwieramy klawiatury od razu – zasłoniłaby listę.
    if (window.matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  // Podświetlona pozycja zawsze widoczna; przewijamy samą listę, nie stronę.
  useEffect(() => {
    const box = list.current;
    const item = box?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!open || !box || !item) return;
    if (item.offsetTop < box.scrollTop) box.scrollTop = item.offsetTop - 34;
    else if (item.offsetTop + item.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = item.offsetTop + item.offsetHeight - box.clientHeight;
  }, [active, open]);

  function onKeyDown(event: KeyboardEvent) {
    const { key } = event;
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp") { event.preventDefault(); show(); }
      return;
    }
    const last = visible.length - 1;
    if (key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    else if (key === "Tab") setOpen(false);
    else if (key === "ArrowDown") { event.preventDefault(); setActive(Math.min(last, active + 1)); }
    else if (key === "ArrowUp") { event.preventDefault(); setActive(Math.max(0, active - 1)); }
    else if (key === "Enter" || (key === " " && !searchPlaceholder)) { event.preventDefault(); pick(visible[active]); }
    else if (!searchPlaceholder && key === "Home") { event.preventDefault(); setActive(0); }
    else if (!searchPlaceholder && key === "End") { event.preventDefault(); setActive(last); }
    else if (!searchPlaceholder && key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + key, at: now };
      const found = visible.findIndex((option) => fold(option.label).startsWith(fold(typed.current.text)));
      if (found >= 0) setActive(found);
    }
  }

  const listId = `${id}-list`;
  const activeId = open && visible[active] ? `${id}-${active}` : undefined;
  return (
    <div ref={root} className={styles.select} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        role="combobox"
        className={styles.pickerButton}
        aria-label={`${label}: ${current?.label ?? ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={searchPlaceholder ? undefined : activeId}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
      >
        {current?.short ?? current?.label}
      </button>
      <FiChevronDown aria-hidden="true" className={open ? styles.pickerChevronOpen : undefined} />
      {open && (
        <div className={`${styles.pickerPanel} ${styles.pickerListPanel} ${align === "right" ? styles.pickerPanelRight : ""}`}>
          {searchPlaceholder && (
            <input
              ref={input}
              type="text"
              className={styles.pickerSearch}
              value={search}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              aria-controls={listId}
              aria-activedescendant={activeId}
              autoComplete="off"
              onChange={(event) => { setSearch(event.target.value); setActive(0); }}
            />
          )}
          <div ref={list} id={listId} role="listbox" aria-label={label} className={styles.pickerList}>
            {visible.map((option, index) => (
              <div key={`${option.group || ""}-${option.value}`} role="presentation">
                {option.group && option.group !== visible[index - 1]?.group ? (
                  <div className={styles.pickerGroup} role="presentation">{option.group}</div>
                ) : null}
                <div
                  id={`${id}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={option.value === value}
                  className={`${styles.pickerItem} ${index === active ? styles.pickerItemActive : ""} ${option.value === value ? styles.pickerItemSelected : ""}`}
                  onPointerMove={() => { if (index !== active) setActive(index); }}
                  onClick={() => pick(option)}
                >
                  <span>{option.label}</span>
                  {option.value === value ? <FiCheck aria-hidden="true" /> : null}
                </div>
              </div>
            ))}
            {!visible.length && <p className={styles.pickerEmpty}>{emptyLabel}</p>}
          </div>
        </div>
      )}
      {name ? <input type="hidden" name={name} value={value} disabled={!value || disabled} /> : null}
    </div>
  );
}
