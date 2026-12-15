import { DragEvent, useEffect, useState } from "react";
import { CrmContact, CrmPipeline, CrmStatus, defaultCrmPipeline, withStagnationStage } from "@/components/crm/types";
import { crmTransferTargetsFor, crmViewableOwners, getCrmUser, isCrmAdmin, normalizeCrmEmail } from "@/components/crm/users";
import { supabase } from "@/lib/supabaseClient";

type MoveTarget = {
  key: string;
  label: string;
  ownerEmail: string;
  pipelineId: string | null;
  stages: CrmStatus[];
};

export type CrmMovePayload = { pipelineOwner: string; pipelineId: string | null; status: CrmStatus };

// Karta klienta: uchwyt „Przenieś” obok flag. Przeciągnięcie pokazuje na dole (jak w lejku)
// strefy „Usuń kontakt” i „Przenieś do innego lejka”; kliknięcie od razu otwiera wybór lejka.
export default function CrmContactMover({
  contact,
  onDelete,
  onMove,
}: {
  contact: CrmContact;
  onDelete: () => Promise<boolean>;
  onMove: (payload: CrmMovePayload) => Promise<boolean>;
}) {
  const [currentEmail, setCurrentEmail] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [over, setOver] = useState<"delete" | "move" | null>(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [targets, setTargets] = useState<MoveTarget[]>([]);
  const [targetKey, setTargetKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setCurrentEmail(normalizeCrmEmail(data.session?.user?.email)));
  }, []);
  const userIsAdmin = isCrmAdmin(currentEmail);
  const currentKey = `${normalizeCrmEmail(contact.pipelineOwner)}|${contact.pipelineId || "default"}`;

  async function loadTargets() {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    // Gdzie wolno przerzucić ten kontakt (własny – każdemu; Przemek ↔ Julia – między sobą; admin – wszędzie).
    const owners = crmTransferTargetsFor(currentEmail, contact.pipelineOwner);
    const canListPipelines = (owner: string) => userIsAdmin || crmViewableOwners(currentEmail).includes(owner);
    const lists = await Promise.all(
      owners.map(async (owner) => {
        // Lejki dodatkowe innych osób są niewidoczne – oddajemy do ich głównego lejka.
        if (!canListPipelines(owner)) {
          return [
            {
              key: `${owner}|${defaultCrmPipeline.id}`,
              label: getCrmUser(owner)?.label || owner,
              ownerEmail: owner,
              pipelineId: null,
              stages: withStagnationStage(defaultCrmPipeline.stages),
            },
          ] as MoveTarget[];
        }
        const response = await fetch(`/api/crm/pipelines?owner=${encodeURIComponent(owner)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) return [] as MoveTarget[];
        const result = await response.json();
        const ownerLabel = getCrmUser(owner)?.label || owner;
        return ((result.pipelines || []) as CrmPipeline[]).map((pipeline) => {
          const isDefault = pipeline.isDefault || pipeline.id === defaultCrmPipeline.id;
          // lejek dodatkowy należy do swojego właściciela (admin dostaje wszystkie lejki przy każdym zapytaniu)
          const pipelineOwner = isDefault ? owner : pipeline.ownerEmail || owner;
          return {
          key: `${normalizeCrmEmail(pipelineOwner)}|${pipeline.id}`,
          label: isDefault ? ownerLabel : `${getCrmUser(pipelineOwner)?.label || pipelineOwner} – ${pipeline.name}`,
          ownerEmail: pipelineOwner,
          pipelineId: pipeline.isDefault || pipeline.id === defaultCrmPipeline.id ? null : pipeline.id,
          stages: withStagnationStage(pipeline.stages.length ? pipeline.stages : defaultCrmPipeline.stages),
          };
        });
      }),
    );
    const seen = new Set<string>();
    const all = lists.flat().filter((target) => (seen.has(target.key) ? false : (seen.add(target.key), true)));
    setTargets(all);
    setTargetKey(all.find((target) => target.key !== currentKey)?.key || "");
  }

  function openPopup() {
    setError("");
    setIsPopupOpen(true);
    loadTargets();
  }

  function endDrag() {
    setIsDragging(false);
    setOver(null);
  }

  async function handleDeleteDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    endDrag();
    await onDelete();
  }

  function handleMoveDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    endDrag();
    openPopup();
  }

  async function move() {
    const target = targets.find((item) => item.key === targetKey);
    if (!target) return;
    setBusy(true);
    setError("");
    const status = target.stages.includes(contact.status) ? contact.status : target.stages[0] || "Zakwalifikowano";
    const ok = await onMove({ pipelineOwner: target.ownerEmail, pipelineId: target.pipelineId, status });
    setBusy(false);
    if (!ok) {
      setError("Nie udało się przenieść kontaktu.");
      return;
    }
    setIsPopupOpen(false);
  }

  return (
    <>
      <button
        className={`crmMoverHandle ${isDragging ? "dragging" : ""}`}
        draggable
        title="Przeciągnij w dół, aby usunąć lub przenieść do innego lejka (albo kliknij, aby przenieść)"
        type="button"
        onClick={openPopup}
        onDragEnd={endDrag}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", contact.id);
          setIsDragging(true);
        }}
      >
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="14">
          <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
        </svg>
        Przenieś
      </button>

      <section aria-hidden={!isDragging} aria-label="Akcje przeciągania" className={`crmMoverActions ${isDragging ? "isDragging" : ""}`}>
        <div
          className={`crmMoverDelete ${over === "delete" ? "active" : ""}`}
          onDragLeave={() => setOver(null)}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setOver("delete");
          }}
          onDrop={handleDeleteDrop}
        >
          Usuń kontakt
        </div>
        <div
          className={`crmMoverMove ${over === "move" ? "active" : ""}`}
          onDragLeave={() => setOver(null)}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setOver("move");
          }}
          onDrop={handleMoveDrop}
        >
          Przenieś do innego lejka
        </div>
      </section>

      {isPopupOpen ? (
        <section className="crmMoverPopup" aria-label="Przenieś kontakt">
          <button aria-label="Zamknij przenoszenie" type="button" onClick={() => setIsPopupOpen(false)}>
            ×
          </button>
          <strong>Przenieś do lejka</strong>
          {targets.length ? (
            <select value={targetKey} onChange={(event) => setTargetKey(event.target.value)}>
              {targets.map((target) => (
                <option key={target.key} value={target.key} disabled={target.key === currentKey}>
                  {target.label}
                  {target.key === currentKey ? " (obecny)" : ""}
                </option>
              ))}
            </select>
          ) : (
            <small>Wczytuję lejki…</small>
          )}
          {error ? <p>{error}</p> : null}
          <button disabled={busy || !targetKey || targetKey === currentKey} type="button" onClick={move}>
            {busy ? "Przenoszenie..." : "Przenieś"}
          </button>
        </section>
      ) : null}

      <style jsx>{`
        .crmMoverHandle {
          align-items: center;
          background: rgb(var(--crm-bg-ffffff));
          border: 1px dashed rgb(var(--crm-bd-98a2b3));
          border-radius: 999px;
          color: rgb(var(--crm-fg-475467));
          cursor: grab;
          display: inline-flex;
          font: inherit;
          font-size: 11px;
          font-weight: 800;
          gap: 5px;
          height: 28px;
          padding: 0 10px;
        }
        .crmMoverHandle:hover {
          background: rgb(var(--crm-bg-f2f4f7));
          color: rgb(var(--crm-fg-21232c));
        }
        .crmMoverHandle.dragging {
          cursor: grabbing;
          opacity: 0.6;
        }
        .crmMoverActions {
          bottom: 18px;
          display: grid;
          gap: 12px;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          left: 82px;
          opacity: 0;
          pointer-events: none;
          position: fixed;
          right: 18px;
          transform: translateY(calc(100% + 24px));
          transition: opacity 0.16s ease, transform 0.16s ease;
          z-index: 70;
        }
        .crmMoverActions.isDragging {
          opacity: 1;
          pointer-events: auto;
          transform: translateY(0);
        }
        .crmMoverDelete,
        .crmMoverMove {
          align-items: center;
          border-radius: 8px;
          display: flex;
          font-size: 13px;
          font-weight: 900;
          height: 52px;
          justify-content: center;
          transition: transform 0.12s ease, box-shadow 0.12s ease;
        }
        .crmMoverDelete {
          background: rgb(var(--crm-bg-fff1f0));
          border: 2px dashed rgb(var(--crm-bd-d92d20));
          color: rgb(var(--crm-fg-b42318));
        }
        .crmMoverDelete.active {
          background: rgb(var(--crm-bg-fee4e2));
          box-shadow: 0 16px 34px rgba(180, 35, 24, 0.18);
          transform: translateY(-2px);
        }
        .crmMoverMove {
          background: rgb(var(--crm-bg-f2f4f7));
          border: 2px dashed rgb(var(--crm-bd-98a2b3));
          color: rgb(var(--crm-fg-475467));
        }
        .crmMoverMove.active {
          background: rgb(var(--crm-bg-e4e7ec));
          box-shadow: 0 16px 34px rgba(52, 64, 84, 0.16);
          transform: translateY(-2px);
        }
        .crmMoverPopup {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-d8dee7));
          border-radius: 8px;
          bottom: 108px;
          box-shadow: 0 22px 60px rgba(21, 32, 43, 0.2);
          color: rgb(var(--crm-fg-17202a));
          display: grid;
          gap: 10px;
          left: 50%;
          min-width: 320px;
          padding: 14px;
          position: fixed;
          transform: translateX(-50%);
          z-index: 80;
        }
        .crmMoverPopup > button:first-child {
          align-items: center;
          background: rgb(var(--crm-bg-f4f6f8));
          border: 1px solid rgb(var(--crm-bd-d8dee7));
          border-radius: 6px;
          color: rgb(var(--crm-fg-4b5563));
          display: flex;
          font-size: 20px;
          font-weight: 900;
          height: 28px;
          justify-content: center;
          line-height: 1;
          padding: 0;
          position: absolute;
          right: 8px;
          top: 8px;
          width: 28px;
        }
        .crmMoverPopup strong {
          font-size: 16px;
          padding-right: 34px;
        }
        .crmMoverPopup select {
          background: rgb(var(--crm-bg-f9fafb));
          border: 1px solid rgb(var(--crm-bd-d8dee7));
          border-radius: 6px;
          color: rgb(var(--crm-fg-17202a));
          font: inherit;
          min-height: 38px;
          padding: 0 10px;
        }
        .crmMoverPopup small {
          color: rgb(var(--crm-fg-667085));
          font-size: 12px;
        }
        .crmMoverPopup p {
          color: rgb(var(--crm-fg-b42318));
          font-size: 12px;
          font-weight: 800;
          margin: 0;
        }
        .crmMoverPopup > button:last-child {
          background: rgb(var(--crm-bg-475467));
          border: 0;
          border-radius: 6px;
          color: rgb(var(--crm-fg-ffffff));
          font: inherit;
          font-weight: 900;
          min-height: 38px;
        }
        .crmMoverPopup > button:last-child:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }
        @media (max-width: 900px) {
          .crmMoverActions {
            left: 12px;
            right: 12px;
          }
        }
      `}</style>
    </>
  );
}
