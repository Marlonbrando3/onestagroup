import { useCallback, useEffect, useRef, useState } from "react";

// Lejek: na dole długiej kolumny pokazuje, ile kart jest jeszcze niżej (poza widokiem, po przewinięciu),
// z podziałem na stan zadania – brak zadania (!), zaległe (czerwone), dzisiaj (zielone), później (szare).
// Karty mają atrybut data-task-tone; kliknięcie ikonki przewija do pierwszej ukrytej karty z tym stanem.
type Tone = "none" | "overdue" | "today" | "future";
const TONES: { tone: Tone; label: string }[] = [
  { tone: "none", label: "bez zadania" },
  { tone: "overdue", label: "z zaległym zadaniem" },
  { tone: "today", label: "z zadaniem na dziś" },
  { tone: "future", label: "z zadaniem na później" },
];

type Counts = Record<Tone, number>;
const EMPTY: Counts = { none: 0, overdue: 0, today: 0, future: 0 };

function hiddenBelow(container: HTMLElement) {
  const limit = container.getBoundingClientRect().bottom;
  return Array.from(container.querySelectorAll<HTMLElement>(":scope > [data-task-tone]")).filter(
    // Karta liczy się jako ukryta, gdy widać z niej mniej niż połowę.
    (card) => {
      const box = card.getBoundingClientRect();
      return box.top + box.height / 2 > limit;
    },
  );
}

export default function CrmHiddenBelow() {
  const selfRef = useRef<HTMLDivElement>(null);
  const [counts, setCounts] = useState<Counts>(EMPTY);

  const container = useCallback(
    () => selfRef.current?.parentElement?.querySelector<HTMLElement>(".crmPipelineCards") || null,
    [],
  );

  useEffect(() => {
    const cards = container();
    if (!cards) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = { ...EMPTY };
        for (const card of hiddenBelow(cards)) {
          const tone = card.dataset.taskTone as Tone;
          if (tone in next) next[tone] += 1;
        }
        setCounts((prev) =>
          TONES.every(({ tone }) => prev[tone] === next[tone]) ? prev : next,
        );
      });
    };
    update();
    cards.addEventListener("scroll", update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(cards);
    const mutations = new MutationObserver(update);
    mutations.observe(cards, { attributes: true, attributeFilter: ["data-task-tone"], childList: true, subtree: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      cards.removeEventListener("scroll", update);
      resize.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [container]);

  const total = TONES.reduce((sum, { tone }) => sum + counts[tone], 0);

  useEffect(() => {
    const row = selfRef.current;
    const pill = row?.querySelector<HTMLElement>(".crmHiddenBelowPill");
    if (!row || !pill) return;

    const resize = new ResizeObserver(() => {
      const scale = Math.min(1, (row.clientWidth - 8) / pill.offsetWidth);
      pill.style.setProperty("--counter-scale", String(scale));
    });
    resize.observe(row);
    resize.observe(pill);
    return () => resize.disconnect();
  }, [total > 0]);

  const scrollTo = (tone: Tone) => {
    const cards = container();
    if (!cards) return;
    const target = hiddenBelow(cards).find((card) => card.dataset.taskTone === tone);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className={`crmHiddenBelow ${total ? "visible" : ""}`} ref={selfRef} aria-hidden={!total}>
      {total ? (
        <div className="crmHiddenBelowPill" title={`Niżej w tym etapie: ${total} (przewiń, aby zobaczyć)`}>
          <span className="crmHiddenBelowArrow" aria-hidden="true">↓</span>
          {TONES.map(({ tone, label }) => (
            <button
              aria-label={`Niżej: ${counts[tone]} ${label}${counts[tone] ? " – przewiń do pierwszej" : ""}`}
              disabled={!counts[tone]}
              className="crmHiddenBelowItem"
              key={tone}
              title={`Niżej: ${counts[tone]} ${label}${counts[tone] ? " – kliknij, aby przewinąć" : ""}`}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                scrollTo(tone);
              }}
            >
              {tone === "none" ? (
                <span className="crmHiddenBelowMissing">!</span>
              ) : (
                <span className={`crmHiddenBelowDot ${tone}`}>
                  <svg aria-hidden="true" fill="none" height="9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.6" viewBox="0 0 24 24" width="9">
                    <path d={tone === "overdue" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
                  </svg>
                </span>
              )}
              <span className="crmHiddenBelowCount">{counts[tone]}</span>
            </button>
          ))}
        </div>
      ) : null}
      <style jsx>{`
        .crmHiddenBelow {
          bottom: 8px;
          display: flex;
          justify-content: center;
          left: 0;
          pointer-events: none;
          position: absolute;
          right: 0;
          z-index: 3;
        }
        .crmHiddenBelowPill {
          align-items: center;
          background: rgb(var(--crm-bg-ffffff) / 0.96);
          border: 1px solid rgb(var(--crm-bd-d8dee7));
          border-radius: 999px;
          box-shadow: 0 4px 14px rgb(15 23 42 / 0.14);
          display: flex;
          flex-wrap: wrap;
          gap: 0 2px;
          justify-content: center;
          max-width: calc(100% - 8px);
          padding: 3px 6px;
          pointer-events: auto;
        }
        .crmHiddenBelowArrow {
          color: rgb(var(--crm-fg-1f2937) / 0.55);
          font-size: 12px;
          font-weight: 700;
          margin-right: 2px;
        }
        .crmHiddenBelowItem {
          align-items: center;
          background: transparent;
          border: 0;
          border-radius: 999px;
          color: rgb(var(--crm-fg-1f2937));
          cursor: pointer;
          display: flex;
          gap: 4px;
          padding: 2px 4px;
        }
        @media (min-width: 901px) {
          .crmHiddenBelowPill {
            flex: none;
            flex-wrap: nowrap;
            max-width: none;
            transform: scale(var(--counter-scale, 1));
            transform-origin: bottom center;
            padding-inline: 3px;
          }
          .crmHiddenBelowItem {
            gap: 2px;
            padding-inline: 2px;
          }
        }
        .crmHiddenBelowItem:disabled {
          cursor: default;
          opacity: 0.65;
        }
        @media (max-width: 900px) {
          .crmHiddenBelowItem:disabled {
            display: none;
          }
        }
        .crmHiddenBelowItem:enabled:hover {
          background: rgb(var(--crm-bd-d8dee7) / 0.6);
        }
        .crmHiddenBelowCount {
          font-size: 12px;
          font-variant-numeric: tabular-nums;
          font-weight: 700;
        }
        .crmHiddenBelowDot {
          align-items: center;
          border-radius: 999px;
          color: rgb(var(--crm-fg-ffffff));
          display: flex;
          height: 14px;
          justify-content: center;
          width: 14px;
        }
        .crmHiddenBelowDot.overdue {
          background: rgb(var(--crm-bg-e5484d));
        }
        .crmHiddenBelowDot.today {
          background: rgb(var(--crm-bg-08a742));
        }
        .crmHiddenBelowDot.future {
          background: rgb(var(--crm-bg-b4b8be));
        }
        .crmHiddenBelowMissing {
          align-items: center;
          background: rgb(var(--crm-bg-f7c948));
          clip-path: polygon(50% 0, 100% 92%, 0 92%);
          color: rgb(var(--crm-fg-7a4a00));
          display: flex;
          font-size: 9px;
          font-weight: 900;
          height: 15px;
          justify-content: center;
          line-height: 1;
          padding-top: 4px;
          width: 16px;
        }
      `}</style>
    </div>
  );
}
