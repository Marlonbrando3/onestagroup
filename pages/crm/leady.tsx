import CrmLayout from "@/components/crm/CrmLayout";
import { crmUsers, crmViewableOwners, getCrmUser, isCrmAdmin, normalizeCrmEmail } from "@/components/crm/users";
import { defaultCrmPipeline, withStagnationStage, type CrmContact, type CrmPipeline } from "@/components/crm/types";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
import { useRouter } from "next/router";
import { setFunnelFocus } from "@/components/crm/funnelFocus";
import { useCallback, useEffect, useMemo, useState } from "react";
import { startVisiblePolling } from "@/lib/visiblePolling";
import { formatPhoneDisplay } from "@/lib/phoneFormat";

// Nowe leady (np. z Facebook Lead Ads) – czekają tutaj, aż ktoś przypisze je do lejka.
// Karta klienta jest ta sama co zawsze; lista to zwykła tabela na całą szerokość.

let leadsCache: CrmContact[] | null = null;

// Źródło leadów wysłanych testowo z zakładki Lead Manager (tylko takie można usunąć z tej listy).
const TEST_LEAD_SOURCE = "Lead Manager (test)";

function formatReceived(value?: string | null) {
  if (!value) return { date: "—", ago: "" };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { date: "—", ago: "" };
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  const ago =
    minutes < 1
      ? "przed chwilą"
      : minutes < 60
        ? `${minutes} min temu`
        : minutes < 60 * 24
          ? `${Math.round(minutes / 60)} godz. temu`
          : `${Math.round(minutes / (60 * 24))} dni temu`;
  return {
    date: date.toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }),
    ago,
  };
}

// Treść zapytania: podsumowanie leada bez technicznych linii nagłówka.
function inquiryText(note: string) {
  return String(note || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" · ");
}

// Właściciel leada jest niezależny od lejka: ostatnio wybrany („Zmień właściciela”), inaczej osoba
// z pierwszego przypisania. Przerzucenie klienta do innego lejka nie zmienia właściciela.
function ownerOf(lead: CrmContact) {
  return normalizeCrmEmail(lead.leadOwner || lead.leadAssignedTo || lead.pipelineOwner);
}

// „Wyświetl w lejku”: aktywne dopiero po przypisaniu leada do właściciela.
function ShowInFunnel({ lead, disabled = false }: { lead: CrmContact; disabled?: boolean }) {
  const router = useRouter();
  const label = "Wyświetl w lejku";
  return (
    <span className="showInFunnel">
      <button
        aria-disabled={disabled}
        className={disabled ? "disabled" : ""}
        type="button"
        onClick={() => {
          if (disabled) return;
          setFunnelFocus({ contactId: lead.id, owner: lead.pipelineOwner || "", pipelineId: lead.pipelineId || null, status: lead.status });
          router.push("/crm/lejek");
        }}
      >
        {label}
      </button>
      {disabled ? <span className="hint" role="tooltip">Najpierw przypisz lead do właściciela</span> : null}
      <style jsx>{`
        .showInFunnel {
          display: inline-block;
          justify-self: start;
          margin-top: 3px;
          position: relative;
        }
        button {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 6px;
          color: rgb(var(--crm-fg-2b4fae));
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          height: 28px;
          padding: 0 10px;
          white-space: nowrap;
        }
        button:hover {
          border-color: rgb(var(--crm-bd-3c61c4));
        }
        button.disabled {
          border-color: rgb(var(--crm-bd-d5d9de));
          color: rgb(var(--crm-fg-667085));
          cursor: not-allowed;
          opacity: 0.5;
        }
        .hint {
          background: #21232c;
          border: 1px solid #4b5563;
          border-radius: 6px;
          bottom: calc(100% + 6px);
          color: #ffffff;
          font-size: 11.5px;
          font-weight: 600;
          left: 0;
          opacity: 0;
          padding: 5px 9px;
          pointer-events: none;
          position: absolute;
          transition: opacity 0.12s;
          visibility: hidden;
          white-space: nowrap;
          z-index: 5;
        }
        .showInFunnel:hover .hint,
        .showInFunnel:focus-within .hint {
          opacity: 1;
          visibility: visible;
        }
        @media (max-width: 700px) {
          button {
            height: 34px;
            padding: 0 8px;
          }
          .hint {
            bottom: auto;
            top: calc(100% + 4px);
          }
        }
      `}</style>
    </span>
  );
}

function isDuplicate(lead: CrmContact) {
  return Boolean(lead.duplicateLead || lead.leadMarkedDuplicate);
}

// Dopisek przy ostatnio przypisanym leadzie – taki sam jak w powiadomieniu (lib/leadManager/ingest.ts).
function duplicateMark(lead: CrmContact) {
  return isDuplicate(lead) ? " (dubel!)" : lead.leadDuplicateRecovered ? " (odebrany dubel)" : "";
}

type DuplicateField = "leadMarkedDuplicate" | "leadDuplicateRecovered";

// „Dubel” – lead się nie liczy; „Odebrany dubel” – lead dany w zamian. Ręczne oznaczenie i cofnięcie.
function DuplicateButton({
  lead,
  field,
  busy,
  onToggle,
}: {
  lead: CrmContact;
  field: DuplicateField;
  busy: boolean;
  onToggle: (lead: CrmContact, field: DuplicateField) => void;
}) {
  const marked = Boolean(lead[field]);
  const recovered = field === "leadDuplicateRecovered";
  const label = recovered ? "Odebrany dubel" : "Dubel";
  return (
    <button
      className={recovered ? "recovered" : ""}
      disabled={busy}
      title={marked ? "Cofnij oznaczenie" : recovered ? "Ten lead jest w zamian za wcześniejszy dubel" : "Oznacz ten lead jako dubel"}
      type="button"
      onClick={() => onToggle(lead, field)}
    >
      {marked ? `Cofnij: ${label.toLowerCase()}` : label}
      <style jsx>{`
        button {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 6px;
          color: rgb(var(--crm-fg-8a5a00));
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          height: 28px;
          justify-self: start;
          margin-top: 3px;
          padding: 0 10px;
          white-space: nowrap;
        }
        button:hover {
          border-color: rgb(var(--crm-bd-e0a800));
        }
        button.recovered {
          color: rgb(var(--crm-fg-1f7a48));
        }
        button.recovered:hover {
          border-color: #2f9e62;
        }
        button:disabled {
          opacity: 0.6;
        }
        @media (max-width: 700px) {
          button {
            height: 34px;
          }
        }
      `}</style>
    </button>
  );
}

// Kolor na tej liście: leady Karoliny różowe, pozostałych osób zielone.
function isKarolina(lead: CrmContact) {
  return Boolean(getCrmUser(ownerOf(lead))?.label.startsWith("Karolina"));
}

export default function CrmLeadsPage() {
  const [leads, setLeads] = useState<CrmContact[]>(leadsCache || []);
  const [isLoading, setIsLoading] = useState(!leadsCache);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [assignTo, setAssignTo] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const [expandedId, setExpandedId] = useState("");
  // „Zmień właściciela” przy przypisanym leadzie: otwarty wiersz i wybrana osoba
  const [ownerEditId, setOwnerEditId] = useState("");
  const [newOwner, setNewOwner] = useState("");
  // Okienko „Co dalej z tym leadem?” – wybór lejka po zmianie właściciela
  const [ownerDialog, setOwnerDialog] = useState<CrmContact | null>(null);
  const [extraPipelines, setExtraPipelines] = useState<CrmPipeline[]>([]);
  const [pipelineKey, setPipelineKey] = useState("");
  const [dialogError, setDialogError] = useState("");

  useEffect(() => {
    if (!ownerDialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOwnerDialog(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [ownerDialog]);
  const [view, setView] = useState<"pending" | "all">("all");

  const authHeaders = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    setUserEmail(normalizeCrmEmail(data.session?.user?.email));
    return token ? { Authorization: `Bearer ${token}` } : null;
  }, []);

  const load = useCallback(async () => {
    const headers = await authHeaders();
    if (!headers) return;
    try {
      const response = await fetch("/api/crm/contacts?inbox=1", { headers });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Nie udało się pobrać leadów.");
      leadsCache = result.contacts || [];
      setLeads(leadsCache || []);
      setError("");
    } catch (loadError: any) {
      setError(loadError?.message || "Nie udało się pobrać leadów.");
    } finally {
      setIsLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    return startVisiblePolling(load, 0);
  }, [load]);

  const isAdmin = isCrmAdmin(userEmail);
  const pendingCount = leads.filter((lead) => lead.leadInbox).length;
  const unseenDuplicates = leads.filter((lead) => lead.duplicateLead && !lead.duplicateSeenAt).length;
  // Ostatnio przypisany lead (pierwsze przypisanie) – podpowiedź, komu dać kolejnego.
  // Bilans dubli Marka i Karoliny (administratorzy): duble przypisane danej osobie minus leady oddane jej w zamian.
  const duplicateBalance = crmUsers
    .filter((user) => isCrmAdmin(user.email))
    .map((user) => {
      const own = leads.filter((lead) => !lead.leadInbox && !lead.duplicateWaiting && ownerOf(lead) === normalizeCrmEmail(user.email));
      const duplicates = own.filter(isDuplicate).length;
      const recovered = own.filter((lead) => !lead.duplicateLead && lead.leadDuplicateRecovered).length;
      return { email: user.email, name: user.label.split(" ")[0], duplicates, recovered, balance: duplicates - recovered };
    });
  const lastAssigned = leads
    .filter((lead) => lead.leadAssignedAt)
    .sort((a, b) => Date.parse(b.leadAssignedAt || "") - Date.parse(a.leadAssignedAt || ""))[0];
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const base = view === "pending" ? leads.filter((lead) => lead.leadInbox || (lead.duplicateLead && !lead.duplicateSeenAt)) : leads;
    if (!needle) return base;
    return base.filter((lead) =>
      [lead.name, lead.phone, lead.email, lead.note, lead.source].some((value) =>
        String(value || "").toLowerCase().includes(needle),
      ),
    );
  }, [leads, query, view]);

  async function assign(lead: CrmContact) {
    const headers = await authHeaders();
    if (!headers || busyId) return;
    const owner = isAdmin ? assignTo[lead.id] || userEmail : userEmail;
    setBusyId(lead.id);
    try {
      const response = await fetch("/api/crm/contacts", {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, takeLead: true, pipelineOwner: owner }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Nie udało się przypisać leada.");
      // Wiersz zostaje na liście jako informacja „przypisano właściciela …”.
      leadsCache = (leadsCache || leads).map((item) => (item.id === lead.id && !item.duplicateLead ? { ...item, ...result.contact } : item));
      setLeads(leadsCache);
      window.dispatchEvent(new Event("crm-leads-changed"));
    } catch (assignError: any) {
      setError(assignError?.message || "Nie udało się przypisać leada.");
    } finally {
      setBusyId("");
    }
  }

  // „Zmień właściciela”: po wyborze osoby okienko pyta, do którego lejka przenieść klienta.
  async function openOwnerDialog(lead: CrmContact) {
    if (!newOwner) return;
    setOwnerDialog(lead);
    setDialogError("");
    setPipelineKey(`${newOwner}|default`);
    const headers = await authHeaders();
    if (!headers) return;
    try {
      const response = await fetch("/api/crm/pipelines?owner=all", { headers });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setExtraPipelines(((result.pipelines || []) as CrmPipeline[]).filter((item) => !item.isDefault && item.id !== defaultCrmPipeline.id));
    } catch {
      setDialogError("Nie udało się pobrać dodatkowych lejków – widać tylko główne.");
    }
  }

  // Lejki do wyboru: najpierw nowego właściciela, potem pozostałych osób.
  const pipelineTargets = useMemo(() => {
    const main = crmUsers.map((user) => ({
      key: `${normalizeCrmEmail(user.email)}|default`,
      label: user.label,
      ownerEmail: normalizeCrmEmail(user.email),
      pipelineId: null as string | null,
      stages: withStagnationStage(defaultCrmPipeline.stages),
    }));
    const extra = extraPipelines.map((pipeline) => ({
      key: `${normalizeCrmEmail(pipeline.ownerEmail)}|${pipeline.id}`,
      label: `${getCrmUser(pipeline.ownerEmail)?.label || pipeline.ownerEmail} – ${pipeline.name}`,
      ownerEmail: normalizeCrmEmail(pipeline.ownerEmail),
      pipelineId: pipeline.id as string | null,
      stages: withStagnationStage(pipeline.stages.length ? pipeline.stages : defaultCrmPipeline.stages),
    }));
    const isNewOwner = (email: string) => (email === normalizeCrmEmail(newOwner) ? 0 : 1);
    return [...main, ...extra].sort((a, b) => isNewOwner(a.ownerEmail) - isNewOwner(b.ownerEmail));
  }, [extraPipelines, newOwner]);

  // move = true: właściciel + wybrany lejek; false: sam właściciel, klient zostaje w obecnym lejku.
  // Pierwsze przypisanie (raport) zostaje bez zmian.
  async function changeOwner(lead: CrmContact, move: boolean) {
    const headers = await authHeaders();
    if (!headers || busyId || !newOwner) return;
    const target = move ? pipelineTargets.find((item) => item.key === pipelineKey) : null;
    if (move && !target) return;
    setBusyId(lead.id);
    setDialogError("");
    try {
      const response = await fetch("/api/crm/contacts", {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          id: lead.id,
          leadOwner: newOwner,
          ...(target
            ? {
                pipelineOwner: target.ownerEmail,
                pipelineId: target.pipelineId,
                // Etap zostaje, o ile taki istnieje w docelowym lejku
                status: target.stages.includes(lead.status) ? lead.status : target.stages[0] || "Zakwalifikowano",
              }
            : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Nie udało się zmienić właściciela.");
      const { leadOwner, pipelineOwner, pipelineId, status } = result.contact;
      leadsCache = (leadsCache || leads).map((item) =>
        item.id === lead.id && !item.duplicateLead ? { ...item, leadOwner, pipelineOwner, pipelineId, status } : item,
      );
      setLeads(leadsCache);
      setOwnerDialog(null);
      setOwnerEditId("");
      window.dispatchEvent(new Event("crm-leads-changed"));
    } catch (ownerError: any) {
      setDialogError(ownerError?.message || "Nie udało się zmienić właściciela.");
    } finally {
      setBusyId("");
    }
  }

  // Ręczne oznaczenie leada jako dubel / odebrany dubel (i cofnięcie). Oznaczenia się wykluczają – pilnuje tego API.
  async function toggleDuplicate(lead: CrmContact, field: DuplicateField) {
    const headers = await authHeaders();
    if (!headers || busyId) return;
    setBusyId(lead.id);
    setError("");
    try {
      const response = await fetch("/api/crm/contacts", {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, [field]: !lead[field] }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Nie udało się oznaczyć dubla.");
      const { leadMarkedDuplicate, leadDuplicateRecovered } = result.contact;
      leadsCache = (leadsCache || leads).map((item) => (item.id === lead.id ? { ...item, leadMarkedDuplicate, leadDuplicateRecovered } : item));
      setLeads(leadsCache);
    } catch (duplicateError: any) {
      setError(duplicateError?.message || "Nie udało się oznaczyć dubla.");
    } finally {
      setBusyId("");
    }
  }

  // Dubel trafia automatycznie do obecnego właściciela – tu tylko potwierdzamy, że go odnotowano (gasi licznik).
  async function acknowledgeDuplicate(lead: CrmContact) {
    const headers = await authHeaders();
    if (!headers || busyId || !lead.duplicateLeadId) return;
    setBusyId(lead.duplicateLeadId);
    try {
      const response = await fetch("/api/crm/contacts", {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ acknowledgeDuplicate: lead.duplicateLeadId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Nie udało się potwierdzić dubla.");
      leadsCache = (leadsCache || leads).map((item) =>
        item.duplicateLeadId === lead.duplicateLeadId
          ? { ...item, duplicateSeenAt: result.duplicateSeenAt, duplicateSeenBy: result.duplicateSeenBy }
          : item,
      );
      setLeads(leadsCache);
      window.dispatchEvent(new Event("crm-leads-changed"));
    } catch (ackError: any) {
      setError(ackError?.message || "Nie udało się potwierdzić dubla.");
    } finally {
      setBusyId("");
    }
  }

  // Leady testowe (wysłane z zakładki Lead Manager) można usunąć z listy – razem z kartą klienta.
  async function removeTestLead(lead: CrmContact) {
    if (!window.confirm(`Usunąć testowego leada „${lead.name}”? Karta klienta zostanie usunięta na stałe.`)) return;
    const headers = await authHeaders();
    if (!headers || busyId) return;
    setBusyId(lead.id);
    try {
      const response = await fetch("/api/crm/contacts", {
        method: "DELETE",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Nie udało się usunąć leada.");
      leadsCache = (leadsCache || leads).filter((item) => item.id !== lead.id);
      setLeads(leadsCache);
      window.dispatchEvent(new Event("crm-leads-changed"));
    } catch (removeError: any) {
      setError(removeError?.message || "Nie udało się usunąć leada.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <CrmLayout active="leads">
      <section className="leadsPage">
        <header className="leadsHeader">
          <div>
            <div className="titleRow">
            <h1>
              Nowe leady <span className="leadsCount">{pendingCount} do przypisania</span>
              {unseenDuplicates ? <span className="leadsCount dup">{unseenDuplicates} {unseenDuplicates === 1 ? "dubel" : "duble"} do potwierdzenia</span> : null}
            </h1>
            <div className="dupBalance" aria-label="Bilans dubli">
              <strong>Duble</strong>
              {duplicateBalance.map((row) => (
                <span key={row.email} title="Bilans = duble minus odebrane, czyli ile leadów trzeba jeszcze oddać">
                  <b>{row.name}</b> {row.duplicates} · odebrane {row.recovered} ·{" "}
                  <em className={row.balance === 0 ? "even" : ""}>bilans {row.balance}</em>
                </span>
              ))}
            </div>
            </div>
            {lastAssigned ? (
              <p className="lastAssigned">
                Ostatni lead przypisano: <strong>{getCrmUser(ownerOf(lastAssigned))?.label || ownerOf(lastAssigned)}{duplicateMark(lastAssigned)}</strong>
                {" "}({lastAssigned.name}, {formatReceived(lastAssigned.leadAssignedAt).date})
              </p>
            ) : !isLoading ? (
              <p className="lastAssigned">Ostatni lead przypisano: <strong>jeszcze nikomu</strong></p>
            ) : null}
            <p>Wszystkie nowe zgłoszenia. Wybierz właściciela – lead od razu trafi do jego lejka. Później możesz osobno zmienić właściciela i lejek.</p>
          </div>
          <div className="leadsTools">
          <div className="leadsViews" role="group" aria-label="Widok listy">
            <button className={view === "all" ? "active" : ""} type="button" onClick={() => setView("all")}>
              Wszystkie ({leads.length})
            </button>
            <button className={view === "pending" ? "active" : ""} type="button" onClick={() => setView("pending")}>
              Do przypisania ({pendingCount + unseenDuplicates})
            </button>
          </div>
          <input
            aria-label="Szukaj leada"
            className="leadsSearch"
            placeholder="Szukaj: imię, telefon, e-mail, treść…"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          </div>
        </header>

        {error ? <p className="leadsError">{error}</p> : null}

        <div className="leadsTableWrap">
          <table className="leadsTable">
            <thead>
              <tr>
                <th>Data wpłynięcia</th>
                <th>Imię i nazwisko</th>
                <th>Telefon</th>
                <th>E-mail</th>
                <th>Treść zapytania</th>
                <th aria-label="Akcje" />
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({ length: 6 }).map((_, index) => (
                    <tr className="skeletonRow" key={`sk-${index}`}>
                      {[110, 150, 110, 160, 320, 140].map((width, cell) => (
                        <td key={cell}>
                          <span className="sk" style={{ width: cell === 4 ? "90%" : width }} />
                        </td>
                      ))}
                    </tr>
                  ))
                : filtered.map((lead) => {
                    const received = formatReceived(lead.leadInboxAt || lead.createdAt);
                    const inquiry = inquiryText(lead.note);
                    const rowKey = lead.duplicateLeadId || lead.id;
                    const expanded = expandedId === rowKey;
                    return (
                      <tr
                        className={`${lead.duplicateLead ? "assigned duplicate" : lead.leadInbox ? "pending" : "assigned"} ${lead.leadMarkedDuplicate ? "duplicate" : ""} ${expanded ? "open" : ""}`}
                        key={rowKey}
                      >
                        <td className="dateCell">
                          {isDuplicate(lead) ? (
                            <span className="dupBadge">🔁 Dubel</span>
                          ) : lead.leadDuplicateRecovered ? (
                            <span className="dupBadge recovered">✓ Odebrany dubel</span>
                          ) : null}
                          <strong>{received.date}</strong>
                          <small>{received.ago}</small>
                        </td>
                        <td className="nameCell">
                          <Link href={`/crm/kontakt/${lead.id}`}>{lead.name || "Bez nazwy"}</Link>
                          {lead.source ? (
                            <small className={lead.source === TEST_LEAD_SOURCE ? "testSource" : ""}>
                              {lead.source === TEST_LEAD_SOURCE ? "🧪 Lead testowy" : lead.source}
                            </small>
                          ) : null}
                        </td>
                        <td className="phoneCell">{lead.phone ? <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>{formatPhoneDisplay(lead.phone)}</a> : <span className="muted">—</span>}</td>
                        <td className="emailCell">
                          {lead.email ? <a href={`mailto:${lead.email}`}>{lead.email}</a> : <span className="muted">—</span>}
                        </td>
                        <td className="inquiryCell">
                          {inquiry ? (
                            <button
                              className={`inquiry ${expanded ? "expanded" : ""}`}
                              title={expanded ? "Zwiń" : "Rozwiń całą treść"}
                              type="button"
                              onClick={() => setExpandedId(expanded ? "" : rowKey)}
                            >
                              {expanded ? lead.note : inquiry}
                            </button>
                          ) : (
                            <span className="muted">Brak treści</span>
                          )}
                        </td>
                        <td className="actionCell">
                          {lead.duplicateLead ? (
                            <div className="assignedInfo duplicateInfo">
                              {lead.duplicateWaiting ? (
                                <strong>↻ Ponowne zgłoszenie – kontakt czeka na przypisanie</strong>
                              ) : (
                                <strong className={isKarolina(lead) ? "ownerKarolina" : ""}>
                                  ↻ Automatycznie przypisano: {getCrmUser(ownerOf(lead))?.label || ownerOf(lead) || "—"}
                                </strong>
                              )}
                              <small>
                                {lead.duplicateWaiting
                                  ? "Klient jest już na liście do przypisania"
                                  : `Właściciel klienta · karta: ${lead.duplicateOfName || lead.name}`}
                              </small>
                              {lead.duplicateSeenAt ? (
                                <small>
                                  ✓ Potwierdzono {formatReceived(lead.duplicateSeenAt).date}
                                  {lead.duplicateSeenBy ? ` · ${getCrmUser(lead.duplicateSeenBy)?.label.split(" ")[0] || lead.duplicateSeenBy}` : ""}
                                </small>
                              ) : (
                                <button
                                  className="ackButton"
                                  disabled={busyId === lead.duplicateLeadId}
                                  type="button"
                                  onClick={() => acknowledgeDuplicate(lead)}
                                >
                                  {busyId === lead.duplicateLeadId ? "Zapisuję…" : "Odnotowano ✓"}
                                </button>
                              )}
                              <ShowInFunnel disabled={lead.duplicateWaiting} lead={lead} />
                            </div>
                          ) : lead.leadInbox ? (
                            <div className="assignedInfo">
                            <div className="assignRow">
                              <select
                                aria-label="Właściciel leada"
                                value={assignTo[lead.id] || userEmail}
                                onChange={(event) => setAssignTo((current) => ({ ...current, [lead.id]: event.target.value }))}
                              >
                                {crmUsers.map((user) => (
                                  <option key={user.email} value={user.email}>
                                    {user.label}
                                  </option>
                                ))}
                              </select>
                              <button className="assignButton" disabled={busyId === lead.id} type="button" onClick={() => assign(lead)}>
                                {busyId === lead.id ? "Przypisuję…" : "Przypisz właściciela"}
                              </button>
                              {lead.source === TEST_LEAD_SOURCE ? (
                                <button
                                  className="deleteTestButton"
                                  disabled={busyId === lead.id}
                                  title="Usuń testowego leada"
                                  type="button"
                                  onClick={() => removeTestLead(lead)}
                                >
                                  Usuń
                                </button>
                              ) : null}
                            </div>
                            <div className="ownerActions">
                              <ShowInFunnel disabled lead={lead} />
                              {isAdmin ? (
                                <DuplicateButton busy={busyId === lead.id} field="leadMarkedDuplicate" lead={lead} onToggle={toggleDuplicate} />
                              ) : null}
                            </div>
                            </div>
                          ) : (
                            <div className="assignedInfo">
                              <strong className={isKarolina(lead) ? "ownerKarolina" : ""}>
                                ✓ Przypisano właściciela: {getCrmUser(ownerOf(lead))?.label || ownerOf(lead)}
                              </strong>
                              {lead.source === TEST_LEAD_SOURCE ? (
                                <button
                                  className="deleteTestButton small"
                                  disabled={busyId === lead.id}
                                  type="button"
                                  onClick={() => removeTestLead(lead)}
                                >
                                  Usuń test
                                </button>
                              ) : null}
                              <small>
                                {formatReceived(lead.leadAssignedAt).date}
                                {lead.leadAssignedBy ? ` · przypisał(a) ${getCrmUser(lead.leadAssignedBy)?.label.split(" ")[0] || lead.leadAssignedBy}` : ""}
                              </small>
                              {ownerOf(lead) !== normalizeCrmEmail(lead.pipelineOwner) ? (
                                <small>W lejku: {getCrmUser(lead.pipelineOwner)?.label || lead.pipelineOwner}</small>
                              ) : null}
                              {isAdmin && ownerEditId === lead.id ? (
                                <div className="ownerEdit">
                                  <select aria-label="Nowy właściciel" value={newOwner} onChange={(event) => setNewOwner(event.target.value)}>
                                    <option value="">Wybierz osobę…</option>
                                    {crmUsers
                                      .filter((user) => normalizeCrmEmail(user.email) !== ownerOf(lead))
                                      .map((user) => (
                                        <option key={user.email} value={user.email}>
                                          {user.label}
                                        </option>
                                      ))}
                                  </select>
                                  <button
                                    className="assignButton"
                                    disabled={!newOwner || busyId === lead.id}
                                    type="button"
                                    onClick={() => openOwnerDialog(lead)}
                                  >
                                    Zmień
                                  </button>
                                  <button className="ownerButton" type="button" onClick={() => setOwnerEditId("")}>
                                    Anuluj
                                  </button>
                                </div>
                              ) : (
                                <div className="ownerActions">
                                  {isAdmin ? (
                                    <button
                                      className="ownerButton"
                                      type="button"
                                      onClick={() => {
                                        setNewOwner("");
                                        setOwnerEditId(lead.id);
                                      }}
                                    >
                                      Zmień właściciela
                                    </button>
                                  ) : null}
                                  <ShowInFunnel lead={lead} />
                                  {isAdmin ? (
                                    <>
                                      <DuplicateButton busy={busyId === lead.id} field="leadMarkedDuplicate" lead={lead} onToggle={toggleDuplicate} />
                                      <DuplicateButton busy={busyId === lead.id} field="leadDuplicateRecovered" lead={lead} onToggle={toggleDuplicate} />
                                    </>
                                  ) : null}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        {/* Tylko telefon: e-mail i treść zapytania są schowane pod „Rozwiń” */}
                        <td className="toggleCell">
                          <button aria-expanded={expanded} type="button" onClick={() => setExpandedId(expanded ? "" : rowKey)}>
                            {expanded ? "Zwiń ▴" : "Rozwiń ▾"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
          {!isLoading && !filtered.length ? (
            <div className="leadsEmpty">
              <span aria-hidden="true">🎉</span>
              <strong>{query ? "Brak leadów pasujących do wyszukiwania" : "Wszystkie leady są przypisane"}</strong>
              <small>{query ? "Zmień wyszukiwaną frazę." : "Nowe zgłoszenia pojawią się tutaj automatycznie."}</small>
            </div>
          ) : null}
        </div>
      </section>

      {ownerDialog ? (
        <div
          className="ownerDialogBackdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOwnerDialog(null);
          }}
        >
          <section aria-labelledby="ownerDialogTitle" aria-modal="true" className="ownerDialog" role="dialog">
            <button aria-label="Zamknij" className="ownerDialogClose" type="button" onClick={() => setOwnerDialog(null)}>
              ×
            </button>
            <h2 id="ownerDialogTitle">Co dalej z tym leadem?</h2>
            <p>
              <strong>{ownerDialog.name || "Klient"}</strong> – nowy właściciel: <strong>{getCrmUser(newOwner)?.label || newOwner}</strong>
            </p>
            <label htmlFor="ownerDialogPipeline">Przenieś do lejka</label>
            <div className="ownerDialogRow">
              <select autoFocus id="ownerDialogPipeline" value={pipelineKey} onChange={(event) => setPipelineKey(event.target.value)}>
                {pipelineTargets.map((target) => (
                  <option key={target.key} value={target.key}>
                    {target.label}
                    {target.key === `${normalizeCrmEmail(ownerDialog.pipelineOwner)}|${ownerDialog.pipelineId || "default"}` ? " (obecny)" : ""}
                  </option>
                ))}
              </select>
              <button className="assignButton" disabled={busyId === ownerDialog.id} type="button" onClick={() => changeOwner(ownerDialog, true)}>
                {busyId === ownerDialog.id ? "Zapisuję…" : "Zapisz"}
              </button>
            </div>
            {dialogError ? <p className="ownerDialogError">{dialogError}</p> : null}
            <div className="ownerDialogKeep">
              <button className="keepButton" disabled={busyId === ownerDialog.id} type="button" onClick={() => changeOwner(ownerDialog, false)}>
                Zostaw tak jak jest
              </button>
              <small>
                Zmieni się tylko właściciel, klient zostanie w lejku: {getCrmUser(ownerDialog.pipelineOwner)?.label || ownerDialog.pipelineOwner}.
                {!isCrmAdmin(newOwner) && !crmViewableOwners(newOwner).includes(normalizeCrmEmail(ownerDialog.pipelineOwner))
                  ? ` Uwaga: ${getCrmUser(newOwner)?.label || newOwner} nie widzi tego lejka, więc nie zobaczy klienta w swoim CRM.`
                  : ""}
              </small>
            </div>
          </section>
        </div>
      ) : null}

      <style jsx>{`
        .ownerDialogBackdrop {
          align-items: center;
          background: rgba(15, 20, 28, 0.55);
          display: flex;
          inset: 0;
          justify-content: center;
          padding: 16px;
          position: fixed;
          z-index: 200;
        }
        .ownerDialog {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-e3e6ea));
          border-radius: 12px;
          box-shadow: 0 24px 70px rgba(15, 20, 28, 0.35);
          color: rgb(var(--crm-fg-21232c));
          font-size: 13.5px;
          max-width: 460px;
          padding: 22px;
          position: relative;
          width: 100%;
        }
        .ownerDialog h2 {
          font-size: 18px;
          font-weight: 700;
          margin: 0 34px 6px 0;
        }
        .ownerDialog p {
          color: rgb(var(--crm-fg-667085));
          margin: 0 0 16px;
        }
        .ownerDialog p strong {
          color: rgb(var(--crm-fg-21232c));
        }
        .ownerDialog label {
          display: block;
          font-weight: 700;
          margin-bottom: 6px;
        }
        .ownerDialogRow {
          display: flex;
          gap: 8px;
        }
        .ownerDialogRow select {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 6px;
          color: rgb(var(--crm-fg-21232c));
          flex: 1;
          font: inherit;
          height: 38px;
          min-width: 0;
          padding: 0 8px;
        }
        .ownerDialogRow .assignButton {
          height: 38px;
          padding: 0 18px;
        }
        .ownerDialog p.ownerDialogError {
          color: rgb(var(--crm-fg-b42318));
          margin: 10px 0 0;
        }
        .ownerDialogKeep {
          border-top: 1px solid rgb(var(--crm-bd-eef1f4));
          display: grid;
          gap: 8px;
          margin-top: 18px;
          padding-top: 16px;
        }
        .keepButton {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 6px;
          color: rgb(var(--crm-fg-3b3e45));
          cursor: pointer;
          font: inherit;
          font-weight: 700;
          height: 38px;
        }
        .keepButton:hover {
          background: rgb(var(--crm-bg-f7f8fa));
        }
        .keepButton:disabled {
          opacity: 0.6;
        }
        .ownerDialogKeep small {
          color: rgb(var(--crm-fg-667085));
          font-size: 12px;
          line-height: 1.45;
        }
        .ownerDialogClose {
          background: none;
          border: 0;
          color: rgb(var(--crm-fg-667085));
          cursor: pointer;
          font-size: 24px;
          height: 34px;
          line-height: 1;
          position: absolute;
          right: 12px;
          top: 12px;
          width: 34px;
        }
        .leadsPage {
          background: rgb(var(--crm-bg-ffffff));
          color: rgb(var(--crm-fg-21232c));
          display: flex;
          flex-direction: column;
          font-size: 13px;
          gap: 16px;
          min-height: 100vh;
          min-width: 0;
          padding: 22px 24px;
        }
        .leadsHeader {
          align-items: flex-end;
          display: flex;
          flex-wrap: wrap;
          gap: 16px;
          justify-content: space-between;
        }
        .leadsHeader h1 {
          align-items: center;
          display: flex;
          font-size: 22px;
          font-weight: 700;
          gap: 10px;
          margin: 0;
        }
        .leadsCount {
          background: rgb(var(--crm-bg-eaf0fc));
          border-radius: 999px;
          color: rgb(var(--crm-fg-2b4fae));
          font-size: 13px;
          font-weight: 700;
          padding: 3px 10px;
        }
        .leadsHeader p {
          color: rgb(var(--crm-fg-667085));
          margin: 6px 0 0;
        }
        .leadsHeader p.lastAssigned {
          background: rgb(var(--crm-bg-f2f7ff));
          border: 1px solid rgb(var(--crm-bd-d6e2fb));
          border-radius: 8px;
          color: rgb(var(--crm-fg-344054));
          display: inline-block;
          margin: 8px 0 0;
          padding: 6px 10px;
        }
        .leadsHeader p.lastAssigned strong {
          color: rgb(var(--crm-fg-2b4fae));
        }
        .leadsTools {
          align-items: center;
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }
        .leadsViews {
          display: flex;
          gap: 4px;
        }
        .leadsViews button {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 999px;
          color: rgb(var(--crm-fg-3b3e45));
          cursor: pointer;
          font: inherit;
          font-weight: 600;
          padding: 7px 12px;
        }
        .leadsViews button.active {
          background: rgb(var(--crm-bg-eaf0fc));
          border-color: rgb(var(--crm-bd-3c61c4));
          color: rgb(var(--crm-fg-2b4fae));
        }
        .assignRow {
          align-items: center;
          display: flex;
          gap: 6px;
        }
        .deleteTestButton {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-f1b5b0));
          border-radius: 6px;
          color: rgb(var(--crm-fg-b42318));
          cursor: pointer;
          font: inherit;
          font-weight: 700;
          height: 32px;
          padding: 0 10px;
        }
        .deleteTestButton:hover {
          background: rgb(var(--crm-bg-fff1f0));
          border-color: rgb(var(--crm-bd-d92d20));
        }
        .deleteTestButton.small {
          height: 26px;
          justify-self: start;
          padding: 0 8px;
          font-size: 12px;
        }
        .assignedInfo {
          display: grid;
          gap: 3px;
        }
        .assignedInfo strong {
          color: rgb(var(--crm-fg-1f7a48));
          font-weight: 700;
          white-space: nowrap;
        }
        .ownerEdit {
          align-items: center;
          display: flex;
          gap: 6px;
          margin-top: 3px;
        }
        .ownerActions {
          display: flex;
          flex-wrap: wrap;
          gap: 0 6px;
        }
        .ownerEdit select {
          margin-right: 0;
        }
        .ownerButton {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 6px;
          color: rgb(var(--crm-fg-3b3e45));
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          height: 28px;
          justify-self: start;
          margin-top: 3px;
          padding: 0 10px;
        }
        .ownerEdit .ownerButton {
          height: 32px;
          margin-top: 0;
        }
        .ownerButton:hover {
          border-color: rgb(var(--crm-bd-3c61c4));
          color: rgb(var(--crm-fg-2b4fae));
        }
        .assignedInfo small {
          color: rgb(var(--crm-fg-8a8f96));
          font-size: 11.5px;
        }
        .leadsTable tbody tr.assigned td {
          background: rgb(var(--crm-bg-fbfcfb));
        }
        .leadsTable tbody tr.assigned .nameCell :global(a),
        .leadsTable tbody tr.assigned .dateCell strong {
          color: rgb(var(--crm-fg-5b6370));
        }
        .leadsTable tbody tr.duplicate td {
          background: rgb(var(--crm-bg-fff8db));
        }
        .leadsTable tbody tr.duplicate td:first-child {
          box-shadow: inset 3px 0 0 #f0b429;
        }
        .leadsTable tbody tr.duplicate:hover td {
          background: rgb(var(--crm-bg-fff2c2));
        }
        .dupBadge {
          align-self: flex-start;
          background: #f7c948;
          border-radius: 999px;
          color: #5c4200;
          display: inline-block;
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 0.02em;
          margin-bottom: 4px;
          padding: 2px 8px;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .dupBadge.recovered {
          background: #bfe8cf;
          color: #14532d;
        }
        .titleRow {
          align-items: center;
          display: flex;
          flex-wrap: wrap;
          gap: 8px 18px;
        }
        .dupBalance {
          align-items: center;
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .dupBalance span {
          background: rgb(var(--crm-bg-fff1c2));
          border-radius: 999px;
          color: rgb(var(--crm-fg-8a5a00));
          font-size: 12.5px;
          padding: 4px 10px;
        }
        .dupBalance em {
          font-style: normal;
          font-weight: 700;
        }
        .dupBalance em.even {
          color: rgb(var(--crm-fg-1f7a48));
        }
        .leadsCount.dup {
          background: rgb(var(--crm-bg-fff1c2));
          color: rgb(var(--crm-fg-8a5a00));
        }
        .ackButton {
          background: rgb(var(--crm-bg-f7c948));
          border: 1px solid rgb(var(--crm-bd-e0a800));
          border-radius: 6px;
          color: rgb(var(--crm-fg-4a3500));
          cursor: pointer;
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          height: 28px;
          justify-self: start;
          margin-top: 3px;
          padding: 0 12px;
        }
        .ackButton:hover {
          background: rgb(var(--crm-bg-f0b429));
        }
        .ackButton:disabled {
          cursor: default;
          opacity: 0.6;
        }
        .duplicateInfo strong {
          color: rgb(var(--crm-fg-8a5a00));
        }
        .assignedInfo strong.ownerKarolina {
          color: #e75a96;
        }
        .leadsTable tbody tr.pending td:first-child {
          box-shadow: inset 3px 0 0 #3c61c4;
        }
        .leadsSearch {
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 8px;
          font: inherit;
          height: 38px;
          padding: 0 12px;
          width: min(340px, 100%);
        }
        .leadsError {
          background: rgb(var(--crm-bg-fff8f7));
          border: 1px solid rgb(var(--crm-bd-f1b5b0));
          border-radius: 8px;
          color: rgb(var(--crm-fg-b42318));
          margin: 0;
          padding: 10px 12px;
        }
        .leadsTableWrap {
          border: 1px solid rgb(var(--crm-bd-e3e6ea));
          border-radius: 10px;
          overflow-x: auto;
        }
        .leadsTable {
          border-collapse: collapse;
          min-width: 980px;
          width: 100%;
        }
        .leadsTable th {
          background: rgb(var(--crm-bg-f7f8fa));
          border-bottom: 1px solid rgb(var(--crm-bd-e3e6ea));
          color: rgb(var(--crm-fg-667085));
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 0.04em;
          padding: 10px 12px;
          text-align: left;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .leadsTable td {
          border-bottom: 1px solid rgb(var(--crm-bd-eef1f4));
          padding: 12px;
          vertical-align: top;
        }
        .leadsTable tbody tr:last-child td {
          border-bottom: 0;
        }
        .leadsTable tbody tr:hover td {
          background: rgb(var(--crm-bg-fafbfc));
        }
        .dateCell strong,
        .nameCell :global(a) {
          display: block;
          font-weight: 700;
        }
        .dateCell strong {
          white-space: nowrap;
        }
        .dateCell small,
        .nameCell small {
          color: rgb(var(--crm-fg-8a8f96));
          display: block;
          font-size: 11.5px;
          margin-top: 3px;
        }
        .nameCell :global(a) {
          color: rgb(var(--crm-fg-21232c));
          font-size: 14px;
          text-decoration: none;
        }
        .nameCell :global(a:hover) {
          color: rgb(var(--crm-fg-2b4fae));
          text-decoration: underline;
        }
        .leadsTable td a {
          color: rgb(var(--crm-fg-2b4fae));
          text-decoration: none;
          white-space: nowrap;
        }
        .emailCell {
          max-width: 220px;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .nameCell small.testSource {
          color: rgb(var(--crm-fg-b26a00));
          font-weight: 600;
        }
        .muted {
          color: rgb(var(--crm-fg-a0a6ad));
        }
        .inquiryCell {
          width: 38%;
        }
        .inquiry {
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 3;
          background: none;
          border: 0;
          color: rgb(var(--crm-fg-344054));
          cursor: pointer;
          display: -webkit-box;
          font: inherit;
          line-height: 1.5;
          overflow: hidden;
          padding: 0;
          text-align: left;
        }
        .inquiry.expanded {
          -webkit-line-clamp: unset;
          display: block;
          white-space: pre-line;
        }
        .actionCell {
          white-space: nowrap;
        }
        .actionCell select {
          border: 1px solid rgb(var(--crm-bd-d5d9de));
          border-radius: 6px;
          font: inherit;
          height: 32px;
          margin-right: 6px;
          padding: 0 6px;
        }
        .assignButton {
          background: rgb(var(--crm-bg-2f9e62));
          border: 0;
          border-radius: 6px;
          color: rgb(var(--crm-fg-ffffff));
          cursor: pointer;
          font: inherit;
          font-weight: 700;
          height: 32px;
          padding: 0 12px;
        }
        .assignButton:hover {
          background: rgb(var(--crm-bg-27875a));
        }
        .assignButton:disabled {
          opacity: 0.6;
        }
        .toggleCell {
          display: none;
        }
        .leadsEmpty {
          align-items: center;
          color: rgb(var(--crm-fg-667085));
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 48px 16px;
          text-align: center;
        }
        .leadsEmpty span {
          font-size: 34px;
        }
        .leadsEmpty strong {
          color: rgb(var(--crm-fg-21232c));
          font-size: 15px;
        }
        .sk {
          animation: leadsShimmer 1.4s ease-in-out infinite;
          background: linear-gradient(90deg, rgb(var(--crm-bg-eef1f4)) 0%, rgb(var(--crm-bg-f7f8fa)) 40%, rgb(var(--crm-bg-e6eaee)) 60%, rgb(var(--crm-bg-eef1f4)) 100%);
          background-size: 300% 100%;
          border-radius: 6px;
          display: block;
          height: 14px;
          max-width: 100%;
        }
        @keyframes leadsShimmer {
          0% {
            background-position: 100% 0;
          }
          100% {
            background-position: -100% 0;
          }
        }
        @media (max-width: 700px) {
          .leadsPage {
            padding: 16px 12px;
          }
          .leadsSearch {
            font-size: 16px;
            width: 100%;
          }
          .leadsTools {
            width: 100%;
          }
          /* Telefon: każdy lead to kafelek. 1. linia: data, imię, telefon; 2. linia: właściciel i „Rozwiń”. */
          .leadsTableWrap {
            overflow: hidden;
          }
          .leadsTable {
            display: block;
            min-width: 0;
          }
          .leadsTable thead {
            display: none;
          }
          .leadsTable tbody {
            display: block;
          }
          .leadsTable tbody tr {
            border-bottom: 1px solid rgb(var(--crm-bd-e3e6ea));
            column-gap: 10px;
            display: grid;
            grid-template-areas:
              "date name phone phone"
              "action action action toggle"
              "email email email email"
              "inquiry inquiry inquiry inquiry";
            grid-template-columns: auto minmax(0, 1fr) auto auto;
            padding: 12px;
            row-gap: 8px;
          }
          .leadsTable tbody tr:last-child {
            border-bottom: 0;
          }
          .leadsTable tbody tr td {
            background: none !important;
            border: 0;
            box-shadow: none !important;
            min-width: 0;
            padding: 0;
          }
          .leadsTable tbody tr.assigned {
            background: rgb(var(--crm-bg-fbfcfb));
          }
          .leadsTable tbody tr.duplicate {
            background: rgb(var(--crm-bg-fff8db));
            box-shadow: inset 3px 0 0 #f0b429;
          }
          .leadsTable tbody tr.pending {
            box-shadow: inset 3px 0 0 #3c61c4;
          }
          .dupBadge.recovered {
            border-radius: 8px;
            line-height: 1.25;
            white-space: normal;
          }
          .leadsTable .dateCell {
            font-size: 12px;
            max-width: 108px;
            grid-area: date;
          }
          .leadsTable .nameCell {
            grid-area: name;
            overflow-wrap: anywhere;
          }
          .leadsTable .nameCell :global(a) {
            white-space: normal;
          }
          .leadsTable .phoneCell {
            grid-area: phone;
            text-align: right;
          }
          .leadsTable .actionCell {
            grid-area: action;
            white-space: normal;
          }
          .leadsTable .toggleCell {
            align-self: end;
            display: block;
            grid-area: toggle;
            justify-self: end;
          }
          .toggleCell button {
            background: none;
            border: 0;
            color: rgb(var(--crm-fg-2b4fae));
            cursor: pointer;
            font: inherit;
            font-weight: 700;
            height: 36px;
            padding: 0 0 0 8px;
            white-space: nowrap;
          }
          .leadsTable .emailCell,
          .leadsTable .inquiryCell {
            display: none;
          }
          .leadsTable tr.open .emailCell,
          .leadsTable tr.open .inquiryCell {
            display: block;
            max-width: none;
            width: auto;
          }
          .leadsTable tr.open .emailCell {
            border-top: 1px solid rgb(var(--crm-bd-e3e6ea));
            grid-area: email;
            padding-top: 10px;
          }
          .leadsTable tr.open .inquiryCell {
            grid-area: inquiry;
          }
          .inquiry.expanded {
            overflow-wrap: anywhere;
          }
          .assignedInfo strong {
            white-space: normal;
          }
          .assignRow,
          .ownerEdit {
            flex-wrap: wrap;
          }
          .actionCell select {
            flex: 1 1 150px;
            font-size: 16px;
            height: 36px;
            margin-right: 0;
            min-width: 0;
          }
          .assignRow .assignButton,
          .ownerEdit .assignButton,
          .ownerEdit .ownerButton,
          .assignRow .deleteTestButton {
            height: 36px;
          }
          .ownerActions .ownerButton {
            height: 34px;
            padding: 0 8px;
          }
          .ownerDialogRow select {
            font-size: 16px;
          }
          .leadsTable .skeletonRow td:nth-child(1) {
            grid-area: date;
          }
          .leadsTable .skeletonRow td:nth-child(2) {
            grid-area: name;
          }
          .leadsTable .skeletonRow td:nth-child(3) {
            grid-area: phone;
          }
          .leadsTable .skeletonRow td:nth-child(4) {
            grid-area: action;
          }
          .leadsTable .skeletonRow td:nth-child(n + 5) {
            display: none;
          }
        }
      `}</style>
    </CrmLayout>
  );
}
