// Szybki wybór terminu: Dzisiaj / Jutro / Pojutrze – podstawia datę jednym kliknięciem.
export function crmDateInDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const QUICK_DATES = [
  { label: "Dzisiaj", days: 0 },
  { label: "Jutro", days: 1 },
  { label: "Pojutrze", days: 2 },
];

export function CrmQuickDates({
  value,
  onChange,
  accent = "#3c61c4",
  compact = false,
}: {
  value: string;
  onChange: (date: string) => void;
  accent?: string;
  compact?: boolean;
}) {
  return (
    <div className={`crmQuickDates ${compact ? "compact" : ""}`} role="group" aria-label="Szybki wybór daty">
      {QUICK_DATES.map((item) => {
        const date = crmDateInDays(item.days);
        const active = value === date;
        return (
          <button
            aria-pressed={active}
            className={active ? "active" : ""}
            key={item.label}
            type="button"
            onClick={() => onChange(date)}
          >
            {item.label}
          </button>
        );
      })}
      <style jsx>{`
        .crmQuickDates {
          display: inline-flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .compact {
          flex-wrap: nowrap;
          gap: 5px;
        }
        .compact button {
          font-size: 12px;
          padding: 6px 8px;
        }
        button {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 6px;
          color: rgb(var(--crm-fg-3b3e45));
          cursor: pointer;
          font: inherit;
          font-size: 13px;
          font-weight: 600;
          line-height: 1.2;
          min-height: 35px;
          padding: 8px 12px;
          white-space: nowrap;
        }
        button:hover {
          background: rgb(var(--crm-bg-f4f6f8));
          border-color: rgb(var(--crm-bd-b9bfc7));
        }
        button.active {
          background: color-mix(in srgb, ${accent} 10%, rgb(var(--crm-bg-ffffff)));
          border-color: ${accent};
          box-shadow: 0 0 0 1px ${accent};
          color: ${accent};
        }
        /* Ciemny motyw: tło zostaje ciemne (jak przy typach zadań), zmienia się obwódka i jaśniejszy tekst */
        :global(html[data-crm-theme="dark"]) button.active {
          background: color-mix(in srgb, ${accent} 16%, rgb(var(--crm-bg-ffffff)));
          border-color: color-mix(in srgb, ${accent} 70%, #ffffff);
          box-shadow: 0 0 0 1px color-mix(in srgb, ${accent} 70%, #ffffff);
          color: color-mix(in srgb, ${accent} 45%, #ffffff);
        }
      `}</style>
    </div>
  );
}

// Szybki wybór godziny: 12:00 / 15:00 / 17:00 – ten sam wygląd co Dzisiaj / Jutro / Pojutrze.
const QUICK_TIMES = ["12:00", "15:00", "17:00"];

export function CrmQuickTimes({
  value,
  onChange,
  accent = "#3c61c4",
  compact = false,
}: {
  value: string;
  onChange: (time: string) => void;
  accent?: string;
  compact?: boolean;
}) {
  return (
    <div className={`crmQuickTimes ${compact ? "compact" : ""}`} role="group" aria-label="Szybki wybór godziny">
      {QUICK_TIMES.map((time) => {
        const active = (value || "").slice(0, 5) === time;
        return (
          <button aria-pressed={active} className={active ? "active" : ""} key={time} type="button" onClick={() => onChange(time)}>
            {time}
          </button>
        );
      })}
      <style jsx>{`
        .crmQuickTimes {
          display: inline-flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .compact {
          flex-wrap: nowrap;
          gap: 5px;
        }
        .compact button {
          font-size: 12px;
          padding: 6px 8px;
        }
        button {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 6px;
          color: rgb(var(--crm-fg-3b3e45));
          cursor: pointer;
          font: inherit;
          font-size: 13px;
          font-weight: 600;
          line-height: 1.2;
          min-height: 35px;
          padding: 8px 12px;
          white-space: nowrap;
        }
        button:hover {
          background: rgb(var(--crm-bg-f4f6f8));
          border-color: rgb(var(--crm-bd-b9bfc7));
        }
        button.active {
          background: color-mix(in srgb, ${accent} 10%, rgb(var(--crm-bg-ffffff)));
          border-color: ${accent};
          box-shadow: 0 0 0 1px ${accent};
          color: ${accent};
        }
        /* Ciemny motyw: tło zostaje ciemne (jak przy typach zadań), zmienia się obwódka i jaśniejszy tekst */
        :global(html[data-crm-theme="dark"]) button.active {
          background: color-mix(in srgb, ${accent} 16%, rgb(var(--crm-bg-ffffff)));
          border-color: color-mix(in srgb, ${accent} 70%, #ffffff);
          box-shadow: 0 0 0 1px color-mix(in srgb, ${accent} 70%, #ffffff);
          color: color-mix(in srgb, ${accent} 45%, #ffffff);
        }
      `}</style>
    </div>
  );
}
