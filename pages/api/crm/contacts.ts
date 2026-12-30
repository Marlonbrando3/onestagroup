import type { NextApiRequest, NextApiResponse } from "next";
import { supabaseServer } from "@/lib/supabaseClient";
import { sendCrmPush } from "@/lib/crmPush";
import { crmLegacyStatusMap, crmStatuses } from "@/components/crm/types";
import {
  canAccessCrm,
  crmViewableOwners,
  getVisibleCrmOwner,
  isCrmAdmin,
  normalizeCrmEmail,
  getCrmUser,
  canTransferCrmContact,
} from "@/components/crm/users";

const tableName = "crm_contacts";
const missingTableMessage =
  "Tabela crm_contacts nie istnieje w Supabase. Uruchom SQL z scripts/crm_contacts_schema.sql w Supabase SQL Editor.";

function handleSupabaseError(res: NextApiResponse, error: { message: string }) {
  const isMissingTable =
    error.message.includes("Could not find the table") || error.message.includes(tableName);
  return res.status(500).json({ error: isMissingTable ? missingTableMessage : error.message });
}

function normalizePhone(value: unknown) {
  return String(value || "").replace(/[\s\u00a0]+/g, "");
}

async function findDuplicatePhone(phone: string, ignoredContactId?: string) {
  if (!supabaseServer) return null;

  const { data, error } = await supabaseServer
    .from(tableName)
    .select("id, phone")
    .neq("phone", "");

  if (error) {
    throw error;
  }

  return (data || []).find((contact) => {
    if (ignoredContactId && contact.id === ignoredContactId) return false;
    return normalizePhone(contact.phone) === phone;
  }) || null;
}

async function validatePhone(
  res: NextApiResponse,
  rawPhone: unknown,
  ignoredContactId?: string,
) {
  const phone = normalizePhone(rawPhone);
  if (!phone) {
    res.status(400).json({ error: "Numer telefonu jest wymagany." });
    return null;
  }
  if (!phone.startsWith("+")) {
    res.status(400).json({ error: "Numer telefonu musi zaczynac sie od prefixu +." });
    return null;
  }

  try {
    const duplicate = await findDuplicatePhone(phone, ignoredContactId);
    if (duplicate) {
      res.status(409).json({ error: "Kontakt z tym numerem telefonu juz istnieje w CRM." });
      return null;
    }
  } catch (error: any) {
    handleSupabaseError(res, error);
    return null;
  }

  return phone;
}

function mapContact(row: any) {
  const rawStatus = row.status || "Zakwalifikowano";
  return {
    id: row.id,
    name: row.name || "",
    company: row.company || "",
    email: row.email || "",
    phone: row.phone || "",
    owner: row.owner || "",
    value: Number(row.value || 0),
    country: row.country || "",
    maxBudget: Number(row.max_budget || 0),
    bedrooms: row.bedrooms || "",
    bathrooms: row.bathrooms || "",
    coast: row.coast || "",
    purchaseTimeline: row.purchase_timeline || "",
    note: row.note || "",
    pipelineOwner: row.pipeline_owner || "",
    pipelineId: row.pipeline_id || null,
    status: crmStatuses.includes(rawStatus)
      ? rawStatus
      : crmLegacyStatusMap[rawStatus] || rawStatus || "Zakwalifikowano",
    source: row.source || "",
    lastContact: row.last_contact || "",
    createdAt: row.created_at,
    flagIds: Array.isArray(row.flag_ids) ? row.flag_ids : [],
    highPotential: Boolean(row.high_potential),
    partnerRegistered: Boolean(row.partner_registered),
    partnerRegisteredAt: row.partner_registered_at || null,
    leadInbox: Boolean(row.lead_inbox),
    leadInboxAt: row.lead_inbox_at || null,
    leadAssignedAt: row.lead_assigned_at || null,
    leadAssignedBy: row.lead_assigned_by || null,
    leadAssignedTo: row.lead_assigned_to || null,
    leadOwner: row.lead_owner || null,
    leadMarkedDuplicate: Boolean(row.lead_marked_duplicate),
    leadDuplicateRecovered: Boolean(row.lead_duplicate_recovered),
  };
}

async function requireCrmAuth(req: NextApiRequest, res: NextApiResponse) {
  if (!supabaseServer) {
    res.status(500).json({ error: "Brak SUPABASE_SERVICE_ROLE_KEY w konfiguracji." });
    return null;
  }

  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";
  if (!token) {
    res.status(401).json({ error: "Brak autoryzacji. Zaloguj sie, aby korzystac z CRM." });
    return null;
  }

  const { data, error } = await supabaseServer.auth.getUser(token);
  if (error || !data.user) {
    res.status(401).json({ error: "Sesja wygasla albo jest nieprawidlowa." });
    return null;
  }

  if (!canAccessCrm(data.user.email)) {
    res.status(403).json({ error: "Brak dostepu do CRM dla tego konta." });
    return null;
  }

  return {
    email: normalizeCrmEmail(data.user.email),
    isAdmin: isCrmAdmin(data.user.email),
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const crmUser = await requireCrmAuth(req, res);
  if (!crmUser) {
    return;
  }
  if (!supabaseServer) {
    return res.status(500).json({ error: "Brak SUPABASE_SERVICE_ROLE_KEY w konfiguracji." });
  }

  if (req.method === "GET") {
    const owner = getVisibleCrmOwner(crmUser.email, req.query.owner);
    const pipelineId = String(req.query.pipelineId || "");
    const contactId = String(req.query.id || "");
    const inbox = req.query.inbox === "1";
    if (inbox && !crmUser.isAdmin) {
      return res.status(403).json({ error: "Lista nowych leadów jest dostępna dla administratorów." });
    }
    let query = supabaseServer
      .from(tableName)
      .select("*")
      .order("created_at", { ascending: false });

    if (inbox && req.query.countOnly === "1") {
      const { count, error: countError } = await supabaseServer
        .from(tableName)
        .select("id", { count: "exact", head: true })
        .eq("lead_inbox", true);
      if (countError) return handleSupabaseError(res, countError);
      // Niepotwierdzone ponowne zgłoszenia (duble) też podbijają licznik przy ikonie „Nowe leady”.
      const { count: duplicateCount } = await supabaseServer
        .from("lm_leads")
        .select("id", { count: "exact", head: true })
        .eq("duplicate_of_existing", true)
        .not("crm_contact_id", "is", null)
        .neq("source", "diagnostic")
        .is("duplicate_seen_at", null);
      return res.status(200).json({ count: (count || 0) + (duplicateCount || 0), pending: count || 0, duplicates: duplicateCount || 0 });
    }

    if (inbox) {
      // Nowe leady: nieprzypisane + już przypisane (raport „przypisano właściciela …”), najnowsze na górze.
      query = supabaseServer
        .from(tableName)
        .select("*")
        .not("lead_inbox_at", "is", null)
        .order("lead_inbox_at", { ascending: false })
        .limit(500);
    } else if (contactId) {
      // Karta klienta: własne kontakty albo nowy lead z listy „Nowe leady”.
      query = query.eq("id", contactId);
      if (owner !== "all") query = crmUser.isAdmin ? query.or(`pipeline_owner.eq."${owner}",lead_inbox.eq.true`) : query.in("pipeline_owner", crmViewableOwners(crmUser.email));
    } else {
      // Lejek: bez nowych leadów (te czekają na liście „Nowe leady”).
      if (owner !== "all") query = query.eq("pipeline_owner", owner);
      query = query.eq("lead_inbox", false);
      if (pipelineId && pipelineId !== "default") {
        query = query.eq("pipeline_id", pipelineId);
      } else {
        query = query.is("pipeline_id", null);
      }
    }

    const { data, error } = await query;

    if (error) {
      return handleSupabaseError(res, error);
    }

    const rows = data || [];
    const ids = rows.map((row) => row.id);
    const withHistory = new Set<string>();
    // „Przeniesiony” gaśnie, gdy ktokolwiek doda klientowi zadanie (aktywność) po przeniesieniu
    const transferredRows = new Map(rows.filter((row) => row.transferred_at).map((row) => [row.id, row]));
    const transferHandled = new Set<string>();
    const checkTransfer = (row: { contact_id: string; created_at?: string; created_by?: string }) => {
      const contact = transferredRows.get(row.contact_id);
      if (!contact || !row.created_at) return;
      if (Date.parse(row.created_at) > Date.parse(contact.transferred_at)) {
        transferHandled.add(row.contact_id);
      }
    };
    if (ids.length) {
      const [activitiesResult, notesResult] = await Promise.all([
        supabaseServer.from("crm_activities").select("contact_id,created_at,created_by").in("contact_id", ids),
        supabaseServer.from("crm_notes").select("contact_id,created_at,created_by").in("contact_id", ids),
      ]);
      (activitiesResult.data || []).forEach((row) => {
        withHistory.add(row.contact_id);
        checkTransfer(row);
      });
      (notesResult.data || []).forEach((row) => withHistory.add(row.contact_id));
    }

    // Ostatnia aktywność klienta w powiązanych prezentacjach (sygnał w lejku)
    const lastPresentationEvent = new Map<string, string>();
    if (ids.length) {
      const { data: linkedLists } = await supabaseServer
        .from("agent_offer_lists")
        .select("id,crm_contact_id")
        .in("crm_contact_id", ids);
      const contactByList = new Map((linkedLists || []).map((row) => [row.id, row.crm_contact_id]));
      if (contactByList.size) {
        const { data: eventRows } = await supabaseServer
          .from("presentation_events")
          .select("list_id,created_at")
          .in("list_id", Array.from(contactByList.keys()))
          .order("created_at", { ascending: false })
          .limit(1000);
        (eventRows || []).forEach((row) => {
          const contactId = contactByList.get(row.list_id);
          if (contactId && !lastPresentationEvent.has(contactId)) {
            lastPresentationEvent.set(contactId, row.created_at);
          }
        });
      }
      // Wzorce prezentacji z czatu (aktywność przypisana po linku leada)
      const { data: leadPresentationRows } = await supabaseServer
        .from("presentation_events")
        .select("crm_contact_id,created_at")
        .in("crm_contact_id", ids)
        .order("created_at", { ascending: false })
        .limit(1000);
      (leadPresentationRows || []).forEach((row) => {
        const current = lastPresentationEvent.get(row.crm_contact_id);
        if (!current || Date.parse(row.created_at) > Date.parse(current)) {
          lastPresentationEvent.set(row.crm_contact_id, row.created_at);
        }
      });
      // Aktywność leada na /cbtop (link z SMS-a Lead Managera) też zapala sygnał
      const { data: trackingRows } = await supabaseServer
        .from("lm_tracking_events")
        .select("crm_contact_id,created_at")
        .in("crm_contact_id", ids)
        .order("created_at", { ascending: false })
        .limit(1000);
      (trackingRows || []).forEach((row) => {
        const current = lastPresentationEvent.get(row.crm_contact_id);
        if (!current || Date.parse(row.created_at) > Date.parse(current)) {
          lastPresentationEvent.set(row.crm_contact_id, row.created_at);
        }
      });
    }

    // „!” w lejku: prezentacja przypisana do klienta ≥30 godz. temu i link ani razu nie otwarty.
    const unopenedSince = new Map<string, string>();
    if (ids.length) {
      const threshold = new Date(Date.now() - 30 * 3600 * 1000).toISOString();
      // Tylko prezentacje przypisane do klienta (nie wzorce z czatu/SMS-a), każda oceniana osobno.
      const { data: unopenedRows } = await supabaseServer
        .from("agent_offer_lists")
        .select("id,crm_contact_id,crm_linked_at")
        .in("crm_contact_id", ids)
        .eq("is_template", false)
        .is("deleted_at", null)
        .is("first_opened_at", null)
        .not("crm_linked_at", "is", null)
        .lte("crm_linked_at", threshold);
      const unopenedIds = (unopenedRows || []).map((row: any) => row.id);
      const listsWithActivity = new Set<string>();
      if (unopenedIds.length) {
        const { data: activityRows } = await supabaseServer
          .from("presentation_events")
          .select("list_id")
          .in("list_id", unopenedIds);
        (activityRows || []).forEach((row: any) => listsWithActivity.add(row.list_id));
      }
      (unopenedRows || []).forEach((row: any) => {
        const contactId = row.crm_contact_id as string;
        // Na tej konkretnej prezentacji coś się działo – nie oznaczamy.
        if (listsWithActivity.has(row.id)) return;
        const current = unopenedSince.get(contactId);
        if (!current || Date.parse(row.crm_linked_at) < Date.parse(current)) unopenedSince.set(contactId, row.crm_linked_at);
      });
    }

    // Ponowne zgłoszenia (dublujące się leady z Facebooka): klient był już w czyimś lejku,
    // więc lead trafił automatycznie do obecnego właściciela – na liście „Nowe leady” też musi być widać,
    // żeby liczył się do kolejki przypisań.
    const duplicateRows: any[] = [];
    if (inbox) {
      const { data: dupLeads } = await supabaseServer
        .from("lm_leads")
        .select("id,created_at,name,phone,email,form_name,campaign_name,form_answers,crm_contact_id,source,duplicate_seen_at,duplicate_seen_by")
        .eq("duplicate_of_existing", true)
        .not("crm_contact_id", "is", null)
        .neq("source", "diagnostic")
        .order("created_at", { ascending: false })
        .limit(200);
      const dupContactIds = Array.from(new Set((dupLeads || []).map((lead: any) => lead.crm_contact_id)));
      if (dupContactIds.length) {
        const { data: dupContacts } = await supabaseServer.from(tableName).select("*").in("id", dupContactIds);
        const contactById = new Map((dupContacts || []).map((row: any) => [row.id, row]));
        (dupLeads || []).forEach((lead: any) => {
          const contact = contactById.get(lead.crm_contact_id);
          if (!contact) return;
          const answers = Array.isArray(lead.form_answers)
            ? lead.form_answers.map((answer: any) => `${answer.label}: ${(answer.values || []).join(", ")}`).join("\n")
            : "";
          const received = new Date(lead.created_at).toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", year: "numeric" });
          const note = [
            `Ponowne zgłoszenie z Facebooka (${received})`,
            lead.form_name ? `Formularz: ${lead.form_name}` : "",
            lead.campaign_name ? `Kampania: ${lead.campaign_name}` : "",
            answers,
          ].filter(Boolean).join("\n");
          const waiting = Boolean(contact.lead_inbox);
          duplicateRows.push({
            ...mapContact(contact),
            name: lead.name || contact.name,
            phone: lead.phone || contact.phone || "",
            email: lead.email || contact.email || "",
            note,
            source: "Facebook Lead Ads",
            leadInbox: false,
            leadInboxAt: lead.created_at,
            leadAssignedAt: waiting ? null : lead.created_at,
            leadAssignedBy: null,
            leadAssignedTo: waiting ? null : contact.lead_owner || contact.lead_assigned_to || contact.pipeline_owner || null,
            duplicateLead: true,
            duplicateLeadId: lead.id,
            duplicateOfName: contact.name || "",
            duplicateWaiting: waiting,
            duplicateSeenAt: lead.duplicate_seen_at || null,
            duplicateSeenBy: lead.duplicate_seen_by || null,
          });
        });
      }
    }

    const mappedContacts = rows.map((row) => ({
        ...mapContact(row),
        hasHistory: withHistory.has(row.id),
        transferredAt: row.transferred_at && !transferHandled.has(row.id) ? row.transferred_at : null,
        transferredFrom: row.transferred_at && !transferHandled.has(row.id) ? row.transferred_from || null : null,
        lastPresentationEventAt: lastPresentationEvent.get(row.id) || null,
        presentationSeenAt: row.presentation_seen_at || null,
        presentationUnopenedSince: unopenedSince.get(row.id) || null,
      }));
    const contacts = duplicateRows.length
      ? [...mappedContacts, ...duplicateRows].sort(
          (a: any, b: any) => Date.parse(b.leadInboxAt || b.createdAt || "") - Date.parse(a.leadInboxAt || a.createdAt || ""),
        )
      : mappedContacts;
    return res.status(200).json({ contacts });
  }

  if (req.method === "POST") {
    const name = String(req.body?.name || "").trim();
    if (!name) {
      return res.status(400).json({ error: "Imie i nazwisko jest wymagane." });
    }

    const phone = await validatePhone(res, req.body?.phone);
    if (!phone) {
      return;
    }

    const pipelineId = String(req.body?.pipelineId || "");
    const status = String(req.body?.status || "").trim() || "Zakwalifikowano";
    const requestedOwner = normalizeCrmEmail(req.body?.pipelineOwner);
    const pipelineOwner =
      crmUser.isAdmin && requestedOwner ? getVisibleCrmOwner(crmUser.email, requestedOwner) : crmUser.email;
    const payload = {
      name,
      company: String(req.body?.company || "").trim() || "Bez firmy",
      email: String(req.body?.email || "").trim(),
      phone,
      owner: "Marco",
      value: Number(req.body?.value || 0),
      country: String(req.body?.country || "").trim(),
      max_budget: Number(req.body?.maxBudget || 0),
      bedrooms: String(req.body?.bedrooms || "").trim(),
      bathrooms: String(req.body?.bathrooms || "").trim(),
      coast: String(req.body?.coast || "").trim(),
      purchase_timeline: String(req.body?.purchaseTimeline || "").trim(),
      note: String(req.body?.note || "").trim(),
      pipeline_owner: pipelineOwner === "all" ? crmUser.email : pipelineOwner,
      pipeline_id: pipelineId && pipelineId !== "default" ? pipelineId : null,
      status,
      source: "CRM",
      last_contact: new Date().toISOString().slice(0, 10),
    };

    const { data, error } = await supabaseServer
      .from(tableName)
      .insert(payload)
      .select("*")
      .single();

    if (error) {
      return handleSupabaseError(res, error);
    }

    return res.status(201).json({ contact: mapContact(data) });
  }

  if (req.method === "PATCH" && req.body?.acknowledgeDuplicate) {
    // Potwierdzenie dubla na liście „Nowe leady” – gasi licznik przy ikonie.
    if (!crmUser.isAdmin) return res.status(403).json({ error: "Tylko administrator może potwierdzać duble." });
    const leadId = String(req.body.acknowledgeDuplicate);
    const seenAt = new Date().toISOString();
    const { error: ackError } = await supabaseServer
      .from("lm_leads")
      .update({ duplicate_seen_at: seenAt, duplicate_seen_by: crmUser.email })
      .eq("id", leadId)
      .eq("duplicate_of_existing", true)
      .is("duplicate_seen_at", null);
    if (ackError) return handleSupabaseError(res, ackError);
    return res.status(200).json({ duplicateSeenAt: seenAt, duplicateSeenBy: crmUser.email });
  }

  if (req.method === "PATCH") {
    const id = String(req.body?.id || "");
    if (!id) {
      return res.status(400).json({ error: "Brak ID kontaktu." });
    }

    // Same flagi / „wysoki potencjał” nie są kontaktem z klientem – nie przesuwamy daty ostatniego kontaktu.
    const flagOnlyKeys = new Set(["id", "flagIds", "highPotential", "partnerRegistered", "presentationSignal", "leadOwner", "leadMarkedDuplicate", "leadDuplicateRecovered"]);
    const isFlagOnly = Object.keys(req.body || {}).every((key) => flagOnlyKeys.has(key));
    const payload: Record<string, string | number | boolean | string[] | null> = isFlagOnly
      ? {}
      : { last_contact: new Date().toISOString().slice(0, 10) };

    if (typeof req.body?.flagIds !== "undefined") {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const flagIds: string[] = Array.isArray(req.body.flagIds) ? req.body.flagIds.map(String) : [];
      payload.flag_ids = Array.from(new Set(flagIds.filter((flagId) => uuid.test(flagId)))).slice(0, 30);
    }

    if (typeof req.body?.highPotential !== "undefined") {
      payload.high_potential = Boolean(req.body.highPotential);
    }

    // „Przypisz do lejka” z listy Nowe leady: kontakt trafia do lejka wybranej osoby (admin) albo do własnego.
    if (req.body?.takeLead === true) {
      if (!crmUser.isAdmin) return res.status(403).json({ error: "Leady przypisują administratorzy." });
      const requestedOwner = getVisibleCrmOwner(crmUser.email, req.body?.pipelineOwner);
      payload.lead_inbox = false;
      payload.pipeline_owner = requestedOwner === "all" ? crmUser.email : requestedOwner;
      payload.lead_assigned_at = new Date().toISOString();
      payload.lead_assigned_by = crmUser.email;
      // Pierwsze przypisanie zostaje na zawsze (raport), nawet gdy klient później zmieni lejek.
      payload.lead_assigned_to = payload.pipeline_owner;
      payload.pipeline_id = null;
      payload.status = "Zakwalifikowano";
    }

    // „Zmień właściciela” z listy Nowe leady: sam właściciel leada; lejek zmienia się tylko, gdy przyszedł też pipelineOwner.
    if (typeof req.body?.leadOwner !== "undefined") {
      if (!crmUser.isAdmin) return res.status(403).json({ error: "Właściciela leada zmieniają administratorzy." });
      const leadOwner = normalizeCrmEmail(req.body.leadOwner);
      if (!getCrmUser(leadOwner)) return res.status(400).json({ error: "Nieznany właściciel." });
      payload.lead_owner = leadOwner;
    }

    // Przycisk „Dubel” z listy Nowe leady (oznaczenie i cofnięcie).
    if (typeof req.body?.leadMarkedDuplicate !== "undefined") {
      if (!crmUser.isAdmin) return res.status(403).json({ error: "Duble oznaczają administratorzy." });
      payload.lead_marked_duplicate = req.body.leadMarkedDuplicate === true;
      if (payload.lead_marked_duplicate) payload.lead_duplicate_recovered = false;
    }

    // „Odebrany dubel”: lead w zamian za wcześniejszy dubel. Jeden lead nie może być jednocześnie dublem i odebranym.
    if (typeof req.body?.leadDuplicateRecovered !== "undefined") {
      if (!crmUser.isAdmin) return res.status(403).json({ error: "Duble oznaczają administratorzy." });
      payload.lead_duplicate_recovered = req.body.leadDuplicateRecovered === true;
      if (payload.lead_duplicate_recovered) payload.lead_marked_duplicate = false;
    }

    // Ponowne włączenie sygnału „klient oglądał prezentację” (gaśnie po wejściu w kartę).
    if (typeof req.body?.presentationSignal !== "undefined") {
      payload.presentation_seen_at = req.body.presentationSignal ? null : new Date().toISOString();
    }

    if (typeof req.body?.partnerRegistered !== "undefined") {
      payload.partner_registered = Boolean(req.body.partnerRegistered);
      payload.partner_registered_at = req.body.partnerRegistered ? new Date().toISOString() : null;
    }

    if (typeof req.body?.name !== "undefined") {
      const name = String(req.body.name || "").trim();
      if (!name) {
        return res.status(400).json({ error: "Imie i nazwisko jest wymagane." });
      }
      payload.name = name;
    }

    if (typeof req.body?.company !== "undefined") {
      payload.company = String(req.body.company || "").trim() || "Bez firmy";
    }

    if (typeof req.body?.email !== "undefined") {
      payload.email = String(req.body.email || "").trim();
    }

    if (typeof req.body?.phone !== "undefined") {
      const phone = await validatePhone(res, req.body.phone, id);
      if (!phone) {
        return;
      }
      payload.phone = phone;
    }

    if (typeof req.body?.value !== "undefined") {
      payload.value = Number(req.body.value || 0);
    }

    if (typeof req.body?.country !== "undefined") {
      payload.country = String(req.body.country || "").trim();
    }

    if (typeof req.body?.maxBudget !== "undefined") {
      payload.max_budget = Number(req.body.maxBudget || 0);
    }

    if (typeof req.body?.bedrooms !== "undefined") {
      payload.bedrooms = String(req.body.bedrooms || "").trim();
    }

    if (typeof req.body?.bathrooms !== "undefined") {
      payload.bathrooms = String(req.body.bathrooms || "").trim();
    }

    if (typeof req.body?.coast !== "undefined") {
      payload.coast = String(req.body.coast || "").trim();
    }

    if (typeof req.body?.purchaseTimeline !== "undefined") {
      payload.purchase_timeline = String(req.body.purchaseTimeline || "").trim();
    }

    if (typeof req.body?.note !== "undefined") {
      payload.note = String(req.body.note || "").trim();
    }

    if (typeof req.body?.status !== "undefined") {
      const status = String(req.body.status || "").trim();
      if (!status) {
        return res.status(400).json({ error: "Nieprawidlowy etap." });
      }
      payload.status = status;
    }

    if (typeof req.body?.pipelineId !== "undefined") {
      const pipelineId = String(req.body.pipelineId || "");
      payload.pipeline_id = pipelineId && pipelineId !== "default" ? pipelineId : null;
    }

    // Nowy właściciel po przerzuceniu kontaktu do lejka innej osoby (do powiadomienia push).
    let transferredTo = "";
    if (typeof req.body?.pipelineOwner !== "undefined" && req.body?.takeLead !== true) {
      const requestedOwner = normalizeCrmEmail(req.body.pipelineOwner);
      // Docelowy lejek = wskazana osoba z CRM (uprawnienia sprawdza canTransferCrmContact niżej).
      const owner = requestedOwner && requestedOwner !== "all" && getCrmUser(requestedOwner) ? requestedOwner : "all";
      if (requestedOwner && requestedOwner !== "all" && owner === "all") {
        return res.status(400).json({ error: "Nieznany lejek docelowy." });
      }
      const { data: before } = owner !== "all"
        ? await supabaseServer.from(tableName).select("pipeline_owner").eq("id", id).maybeSingle()
        : { data: null };
      const previousOwner = normalizeCrmEmail(before?.pipeline_owner);
      if (before && previousOwner !== normalizeCrmEmail(owner) && !canTransferCrmContact(crmUser.email, previousOwner, owner)) {
        return res.status(403).json({ error: "Nie możesz przenieść tego kontaktu do tego lejka." });
      }
      if (owner !== "all" && before) {
        payload.pipeline_owner = owner;
        // Przeniesienie do lejka innej osoby: oznacz „Przeniesiony”, jeśli klient ma już historię
        if (previousOwner !== normalizeCrmEmail(owner)) {
          const [activityCount, noteCount] = await Promise.all([
            supabaseServer.from("crm_activities").select("id", { count: "exact", head: true }).eq("contact_id", id),
            supabaseServer.from("crm_notes").select("id", { count: "exact", head: true }).eq("contact_id", id),
          ]);
          const hasHistory = (activityCount.count || 0) + (noteCount.count || 0) > 0;
          payload.transferred_at = hasHistory ? new Date().toISOString() : null;
          payload.transferred_from = hasHistory ? previousOwner : null;
          transferredTo = normalizeCrmEmail(owner);
        }
      }
    }

    let updateQuery = supabaseServer
      .from(tableName)
      .update(payload)
      .eq("id", id);

    // Przypisanie z listy „Nowe leady” tylko raz – potem wiersz jest już tylko informacją.
    if (req.body?.takeLead === true) updateQuery = updateQuery.eq("lead_inbox", true);

    if (!crmUser.isAdmin) {
      updateQuery = updateQuery.in("pipeline_owner", crmViewableOwners(crmUser.email));
    }

    const { data, error } = await updateQuery.select("*").single();

    if (error) {
      return handleSupabaseError(res, error);
    }

    // Push dla osoby, której przypisano leada z listy „Nowe leady” (kto przypisał + kto to klient).
    // Przypisanie samemu sobie – bez powiadomienia.
    if (req.body?.takeLead === true && data?.pipeline_owner && normalizeCrmEmail(data.pipeline_owner) !== crmUser.email) {
      const assignedBy = getCrmUser(crmUser.email)?.label || crmUser.email;
      await sendCrmPush(data.pipeline_owner, {
        title: `🎯 Nowy lead dla Ciebie: ${data.name || "klient"}`,
        body: [`Przypisał(a): ${assignedBy}`, data.phone || ""].filter(Boolean).join(" • "),
        url: `/crm/kontakt/${data.id}`,
        tag: `lead-assigned-${data.id}`,
      }).catch((pushError) => console.error("crm: push przypisania leada", pushError));
    }

    // Push dla osoby, której przerzucono kontakt z lejka kogoś innego (bez powiadomienia, gdy przerzucasz do siebie).
    if (transferredTo && transferredTo !== crmUser.email && normalizeCrmEmail(data?.pipeline_owner) === transferredTo) {
      const movedBy = getCrmUser(crmUser.email)?.label || crmUser.email;
      await sendCrmPush(transferredTo, {
        title: `🔀 Przekazano Ci kontakt: ${data.name || "klient"}`,
        body: [`Przekazał(a): ${movedBy}`, data.phone || ""].filter(Boolean).join(" • "),
        url: `/crm/kontakt/${data.id}`,
        tag: `contact-transferred-${data.id}-${Date.now()}`,
      }).catch((pushError) => console.error("crm: push przekazania kontaktu", pushError));
    }

    return res.status(200).json({
      contact: {
        ...mapContact(data),
        presentationSeenAt: data.presentation_seen_at || null,
        transferredAt: data.transferred_at || null,
        transferredFrom: data.transferred_from || null,
      },
    });
  }

  if (req.method === "DELETE") {
    const id = String(req.body?.id || "");
    if (!id) {
      return res.status(400).json({ error: "Brak ID kontaktu." });
    }

    let deleteQuery = supabaseServer.from(tableName).delete().eq("id", id);

    if (!crmUser.isAdmin) {
      deleteQuery = deleteQuery.eq("pipeline_owner", crmUser.email);
    }

    const { error } = await deleteQuery;

    if (error) {
      return handleSupabaseError(res, error);
    }

    return res.status(200).json({ deleted: true, id });
  }

  res.setHeader("Allow", "GET, POST, PATCH, DELETE");
  return res.status(405).json({ error: "Method not allowed" });
}
