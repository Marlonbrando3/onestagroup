import CrmLayout from "@/components/crm/CrmLayout";
import { crmUsers, getCrmUser, isCrmAdmin, normalizeCrmEmail } from "@/components/crm/users";
import { defaultCrmPipeline, withStagnationStage, type CrmContact } from "@/components/crm/types";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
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
      // Wiersz zostaje na liście jako informacja „dodano do lejka …”.
      leadsCache = (leadsCache || leads).map((item) => (item.id === lead.id && !item.duplicateLead ? { ...item, ...result.contact } : item));
      setLeads(leadsCache);
      window.dispatchEvent(new Event("crm-leads-changed"));
    } catch (assignError: any) {
      setError(assignError?.message || "Nie udało się przypisać leada.");
    } finally {
      setBusyId("");
    }
  }

  // Przypisany lead → lejek innej osoby. Pierwsze przypisanie (raport) zostaje bez zmian; nowy właściciel dostaje push.
  async function changeOwner(lead: CrmContact) {
    const headers = await authHeaders();
    if (!headers || busyId || !newOwner) return;
    setBusyId(lead.id);
    try {
      // Trafia do głównego lejka tej osoby; etap zostaje, o ile taki tam istnieje.
      const status = withStagnationStage(defaultCrmPipeline.stages).includes(lead.status) ? lead.status : "Zakwalifikowano";
      const response = await fetch("/api/crm/contacts", {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, pipelineOwner: newOwner, pipelineId: null, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Nie udało się zmienić właściciela.");
      leadsCache = (leadsCache || leads).map((item) =>
        item.id === lead.id && !item.duplicateLead
          ? { ...item, pipelineOwner: result.contact.pipelineOwner, pipelineId: result.contact.pipelineId, status: result.contact.status }
          : item,
      );
      setLeads(leadsCache);
      setOwnerEditId("");
      setError("");
      window.dispatchEvent(new Event("crm-leads-changed"));
    } catch (ownerError: any) {
      setError(ownerError?.message || "Nie udało się zmienić właściciela.");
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
            <h1>
              Nowe leady <span className="leadsCount">{pendingCount} do przypisania</span>
              {unseenDuplicates ? <span className="leadsCount dup">{unseenDuplicates} {unseenDuplicates === 1 ? "dubel" : "duble"} do potwierdzenia</span> : null}
            </h1>
            {lastAssigned ? (
              <p className="lastAssigned">
                Ostatni lead przypisano: <strong>{getCrmUser(lastAssigned.leadAssignedTo || lastAssigned.pipelineOwner)?.label || lastAssigned.leadAssignedTo}</strong>
                {" "}({lastAssigned.name}, {formatReceived(lastAssigned.leadAssignedAt).date})
              </p>
            ) : !isLoading ? (
              <p className="lastAssigned">Ostatni lead przypisano: <strong>jeszcze nikomu</strong></p>
            ) : null}
            <p>Wszystkie nowe zgłoszenia. Wybierz osobę i dodaj leada do jej lejka – na liście zostanie informacja, komu i kiedy go przypisano.</p>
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
                      <tr className={lead.duplicateLead ? "assigned duplicate" : lead.leadInbox ? "pending" : "assigned"} key={rowKey}>
                        <td className="dateCell">
                          {lead.duplicateLead ? <span className="dupBadge">🔁 Dubel</span> : null}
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
                        <td>{lead.phone ? <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>{formatPhoneDisplay(lead.phone)}</a> : <span className="muted">—</span>}</td>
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
                                <strong>
                                  ↻ Automatycznie przypisano: {getCrmUser(lead.leadAssignedTo)?.label || lead.leadAssignedTo || "—"}
                                </strong>
                              )}
                              <small>
                                {lead.duplicateWaiting
                                  ? "Klient jest już na liście do przypisania"
                                  : `Obecny właściciel klienta · karta: ${lead.duplicateOfName || lead.name}`}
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
                            </div>
                          ) : lead.leadInbox ? (
                            <div className="assignRow">
                              <select
                                aria-label="Do czyjego lejka"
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
                                {busyId === lead.id ? "Dodaję…" : "Dodaj do lejka"}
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
                          ) : (
                            <div className="assignedInfo">
                              <strong>
                                ✓ Dodano do lejka: {getCrmUser(lead.leadAssignedTo || lead.pipelineOwner)?.label || lead.leadAssignedTo || lead.pipelineOwner}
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
                              {lead.leadAssignedTo && normalizeCrmEmail(lead.pipelineOwner) !== normalizeCrmEmail(lead.leadAssignedTo) ? (
                                <span className="currentOwner">
                                  → Obecny właściciel: {getCrmUser(lead.pipelineOwner)?.label || lead.pipelineOwner}
                                </span>
                              ) : null}
                              {isAdmin && ownerEditId === lead.id ? (
                                <div className="ownerEdit">
                                  <select aria-label="Nowy właściciel" value={newOwner} onChange={(event) => setNewOwner(event.target.value)}>
                                    <option value="">Wybierz osobę…</option>
                                    {crmUsers
                                      .filter((user) => normalizeCrmEmail(user.email) !== normalizeCrmEmail(lead.pipelineOwner))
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
                                    onClick={() => changeOwner(lead)}
                                  >
                                    {busyId === lead.id ? "Zmieniam…" : "Zmień"}
                                  </button>
                                  <button className="ownerButton" type="button" onClick={() => setOwnerEditId("")}>
                                    Anuluj
                                  </button>
                                </div>
                              ) : isAdmin ? (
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
                            </div>
                          )}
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

      <style jsx>{`
        .leadsPage {
          background: rgb(var(--crm-bg-ffffff));
          color: rgb(var(--crm-fg-21232c));
          display: flex;
          flex-direction: column;
          font-size: 13px;
          gap: 16px;
          min-height: 100vh;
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
        .currentOwner {
          color: rgb(var(--crm-fg-2b4fae));
          font-size: 12.5px;
          font-weight: 700;
        }
        .ownerEdit {
          align-items: center;
          display: flex;
          gap: 6px;
          margin-top: 3px;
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
          background: rgb(var(--crm-bg-f7c948));
          border-radius: 999px;
          color: rgb(var(--crm-fg-5c4200));
          display: inline-block;
          font-size: 10.5px;
          font-weight: 800;
          letter-spacing: 0.02em;
          margin-bottom: 4px;
          padding: 2px 8px;
          text-transform: uppercase;
          white-space: nowrap;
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
            padding: 16px;
          }
        }
      `}</style>
    </CrmLayout>
  );
}
