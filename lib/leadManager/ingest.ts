import { supabaseServer } from "@/lib/supabaseClient";
import { sendCrmPush } from "@/lib/crmPush";
import { crmUsers, isCrmAdmin } from "@/components/crm/users";
import type { LmFormAnswer, LmIncomingLead } from "./meta";
import { addLmLog, readLmSettings } from "./settings";
import { renderTemplate, sendLmSms } from "./sms";
import { createTrackedOfferLinks } from "./tracking";
import { recordConsent } from "@/lib/consents";

// Lead z Meta → szansa sprzedaży w lejku Marka (etap „Zakwalifikowano”):
// imię i nazwisko, telefon, e-mail do pól kontaktu, reszta ankiety do „Podsumowania informacji o kliencie”.
// SMS powitalny idzie do klienta, właściciel dostaje push w aplikacji CRM (bez SMS-a).

const FIRST_STAGE = "Zakwalifikowano";

// Format telefonu jak w CRM: „+48576652525” (bez spacji, zawsze z kierunkowym)
export function toCrmPhone(value: string) {
  const raw = String(value || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (raw.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (digits.length === 9) return `+48${digits}`;
  return `+${digits}`;
}

function formatDate(date: Date) {
  return date.toLocaleDateString("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatLeadSummary(lead: LmIncomingLead, receivedAt = new Date()) {
  const header = [
    `Lead z Facebooka (${formatDate(receivedAt)})`,
    lead.formName ? `Formularz: ${lead.formName}` : "",
    lead.campaignName ? `Kampania: ${lead.campaignName}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const answers = lead.formAnswers.length
    ? lead.formAnswers.map((answer: LmFormAnswer) => `${answer.label}: ${answer.values.join(", ")}`).join("\n")
    : "Brak dodatkowych odpowiedzi w ankiecie.";
  return `${header}\n\n${answers}`;
}

async function findContactByPhone(phone: string) {
  if (!supabaseServer || !phone) return null;
  const digits = phone.replace(/\D/g, "");
  const tail = digits.slice(-9);
  if (tail.length < 7) return null;
  const { data } = await supabaseServer
    .from("crm_contacts")
    .select("id,name,phone,note,pipeline_owner,lead_inbox")
    .neq("phone", "");
  return (data || []).find((row) => String(row.phone || "").replace(/\D/g, "").endsWith(tail)) || null;
}

export type LmIngestResult = {
  created: boolean;
  duplicateLead: boolean;
  existingContact: boolean;
  leadId?: string;
  contactId?: string;
  sms?: { status: string; error?: string };
};

export async function ingestLead(input: LmIncomingLead): Promise<LmIngestResult> {
  if (!supabaseServer) throw new Error("Brak SUPABASE_SERVICE_ROLE_KEY w konfiguracji.");
  const settings = await readLmSettings();
  const phone = toCrmPhone(input.phone);
  if (!phone) throw new Error("Lead nie zawiera numeru telefonu.");
  const name = input.name.trim() || "Nowy kontakt z Facebooka";
  const now = new Date();

  // 1. Zapis leada (deduplikacja po Meta Lead ID – Meta potrafi wysłać ten sam webhook kilka razy)
  const { data: leadRow, error: leadError } = await supabaseServer
    .from("lm_leads")
    .insert({
      source: input.source,
      meta_lead_id: input.metaLeadId || null,
      meta_form_id: input.metaFormId || null,
      meta_page_id: input.metaPageId || null,
      campaign_name: input.campaignName || null,
      form_name: input.formName || null,
      name,
      phone,
      email: input.email || null,
      form_answers: input.formAnswers,
      consents: input.consents || [],
    })
    .select("id")
    .single();
  if (leadError?.code === "23505") return { created: false, duplicateLead: true, existingContact: false };
  if (leadError || !leadRow) throw leadError || new Error("Nie zapisano leada.");
  const leadId = leadRow.id as string;

  // 2. Kontakt w CRM: istniejący (ten sam telefon) albo nowa szansa sprzedaży w lejku właściciela
  const summary = formatLeadSummary({ ...input, name }, now);
  const existing = await findContactByPhone(phone);
  let contactId: string;
  if (existing) {
    contactId = existing.id;
    const previous = String(existing.note || "").trim();
    await supabaseServer
      .from("crm_contacts")
      .update({
        note: previous ? `${previous}\n\n— Ponowne zgłoszenie —\n${summary}` : summary,
        last_contact: now.toISOString().slice(0, 10),
      })
      .eq("id", contactId);
  } else {
    const { data: contactRow, error: contactError } = await supabaseServer
      .from("crm_contacts")
      .insert({
        name,
        company: "Bez firmy",
        email: input.email || "",
        phone,
        owner: "Marco",
        value: 0,
        country: "",
        max_budget: 0,
        bedrooms: "",
        bathrooms: "",
        coast: "",
        purchase_timeline: "",
        note: summary,
        pipeline_owner: settings.leadOwnerEmail,
        pipeline_id: null,
        status: FIRST_STAGE,
        // Nowy lead trafia na listę „Nowe leady”, a nie od razu do lejka.
        lead_inbox: true,
        lead_inbox_at: now.toISOString(),
        source: input.source === "diagnostic" ? "Lead Manager (test)" : "Facebook Lead Ads",
        last_contact: now.toISOString().slice(0, 10),
      })
      .select("id")
      .single();
    if (contactError || !contactRow) throw contactError || new Error("Nie utworzono kontaktu w CRM.");
    contactId = contactRow.id as string;
  }
  await supabaseServer
    .from("lm_leads")
    .update({ crm_contact_id: contactId, duplicate_of_existing: Boolean(existing) })
    .eq("id", leadId);

  // 2b. Zgody z formularza (checkboxy Meta) → rejestr zgód klienta
  const consentFor = (key: string) => {
    if (input.source === "diagnostic") return true; // lead testowy tworzy Marek na własny numer
    if (!key) return null;
    const found = (input.consents || []).find((item) => item.key === key);
    return found ? found.checked : false;
  };
  const smsConsent = consentFor(settings.consents.smsKey);
  const phoneConsent = consentFor(settings.consents.phoneKey);
  const consentSource = input.source === "diagnostic" ? "diagnostic" : "meta_form";
  if (smsConsent !== null) {
    await recordConsent({
      contactId,
      leadId,
      kind: "sms",
      granted: smsConsent,
      source: consentSource,
      wording: input.source === "diagnostic" ? "Lead testowy" : `Formularz Meta – pole „${settings.consents.smsKey}”`,
    });
  }
  if (phoneConsent !== null) {
    await recordConsent({
      contactId,
      leadId,
      kind: "phone",
      granted: phoneConsent,
      source: consentSource,
      wording: input.source === "diagnostic" ? "Lead testowy" : `Formularz Meta – pole „${settings.consents.phoneKey}”`,
    });
  }

  // 3. Push: nowy (nieprzypisany) lead → administratorzy (lista „Nowe leady”);
  //    ponowne zgłoszenie klienta, który jest już w czyimś lejku → właściciel tego lejka.
  const pushOwner = existing?.pipeline_owner || settings.leadOwnerEmail;
  const inInbox = !existing || Boolean((existing as any).lead_inbox);
  const adminEmails = crmUsers.filter((user) => isCrmAdmin(user.email)).map((user) => user.email);
  // Dubel: właściciel klienta + administratorzy (raport na liście „Nowe leady”).
  const pushRecipients = inInbox ? adminEmails : Array.from(new Set([pushOwner, ...adminEmails]));
  // Podpowiedź w pierwszym powiadomieniu: komu przypisano poprzedniego leada (jego właściciel, niezależnie od lejka).
  let lastAssignedNote = "";
  if (inInbox || existing) {
    const { data: lastAssigned } = await supabaseServer
      .from("crm_contacts")
      .select("lead_owner,lead_assigned_to,pipeline_owner,lead_assigned_at,lead_marked_duplicate,lead_duplicate_recovered")
      .not("lead_assigned_at", "is", null)
      .order("lead_assigned_at", { ascending: false })
      .limit(1);
    let lastEmail = lastAssigned?.[0]?.lead_owner || lastAssigned?.[0]?.lead_assigned_to || lastAssigned?.[0]?.pipeline_owner;
    // Dopisek do kolejki: „(dubel!)” – ostatni lead się nie liczy; „(odebrany dubel)” – był w zamian za wcześniejszy dubel.
    let lastMark = lastAssigned?.[0]?.lead_marked_duplicate
      ? " (dubel!)"
      : lastAssigned?.[0]?.lead_duplicate_recovered
        ? " (odebrany dubel)"
        : "";
    // Ponowne zgłoszenie (dubel) też liczy się jako przypisany lead – automatycznie u obecnego właściciela.
    const { data: lastDuplicate } = await supabaseServer
      .from("lm_leads")
      .select("created_at,crm_contact_id")
      .eq("duplicate_of_existing", true)
      .not("crm_contact_id", "is", null)
      .neq("source", "diagnostic")
      .neq("id", leadId)
      .order("created_at", { ascending: false })
      .limit(1);
    const duplicate = lastDuplicate?.[0];
    const lastAssignedAt = (lastAssigned?.[0] as any)?.lead_assigned_at;
    if (duplicate && (!lastAssignedAt || Date.parse(duplicate.created_at) > Date.parse(lastAssignedAt))) {
      const { data: dupContact } = await supabaseServer
        .from("crm_contacts")
        .select("lead_owner,lead_assigned_to,pipeline_owner,lead_inbox")
        .eq("id", duplicate.crm_contact_id)
        .maybeSingle();
      if (dupContact && !dupContact.lead_inbox && dupContact.pipeline_owner) {
        lastEmail = dupContact.lead_owner || dupContact.lead_assigned_to || dupContact.pipeline_owner;
        lastMark = " (dubel!)";
      }
    }
    const lastLabel = lastEmail ? crmUsers.find((user) => user.email === lastEmail)?.label || lastEmail : "";
    lastAssignedNote = lastLabel ? `Ostatni lead przypisano: ${lastLabel}${lastMark}` : "Ostatni lead przypisano: jeszcze nikomu";
  }
  await Promise.all(
    pushRecipients.map((email) =>
      sendCrmPush(email, {
        title: existing ? `🔁 Ponowne zgłoszenie z Facebooka: ${name}` : `🆕 Nowy lead z Facebooka: ${name}`,
        body: [[phone, input.formName].filter(Boolean).join(" • "), lastAssignedNote].filter(Boolean).join("\n"),
        url: inInbox || (email !== pushOwner && adminEmails.includes(email)) ? "/crm/leady" : `/crm/kontakt/${contactId}`,
        tag: `lead-${contactId}-${Date.now()}`,
      }).catch((error) => console.error("lead manager: push", email, error)),
    ),
  );

  // 4. SMS powitalny do klienta z linkiem do czatu ofertowego (najwyżej jeden na lead).
  // Formularz Meta obiecuje „wstępne propozycje przed pierwszą rozmową” – SMS realizuje prośbę klienta.
  const withOffers = true;
  // Test przepływu bez SMS-a: dotyczy wyłącznie leadów testowych (source „diagnostic”), nigdy leadów z Meta.
  const skipTestSms = input.source === "diagnostic" && input.skipSms === true;
  if (skipTestSms) {
    await addLmLog("info", "Lead testowy – SMS pominięty", `${name} • test przepływu bez SMS-a`, leadId);
  }
  const { data: claimed } = skipTestSms
    ? { data: [] as Array<{ id: string }> }
    : await supabaseServer
    .from("lm_leads")
    .update({ welcome_sms_claimed_at: now.toISOString() })
    .eq("id", leadId)
    .is("welcome_sms_claimed_at", null)
    .select("id");
  let sms: LmIngestResult["sms"] = skipTestSms ? { status: "skipped" } : undefined;
  if (claimed?.length) {
    let links = { cbTop: "", costaBlanca: "", chat: "" };
    if (withOffers) {
      try {
        links = await createTrackedOfferLinks(leadId, contactId, !settings.sms.simulationMode);
      } catch (error) {
        console.error("lead manager: link śledzący", error);
      }
    }
    const message = renderTemplate(withOffers ? settings.sms.clientTemplate : settings.sms.basicTemplate, {
      name,
      firstName: name.split(/\s+/)[0],
      phone,
      company: settings.companyName,
      cbTopLink: links.cbTop,
      costaBlancaLink: links.costaBlanca,
      chatLink: links.chat,
    });
    const delivery = await sendLmSms({
      recipient: phone,
      message,
      settings: settings.sms,
      deduplicationKey: `leadwelcome${leadId}`,
    });
    await supabaseServer.from("lm_sms_deliveries").insert({
      lead_id: leadId,
      crm_contact_id: contactId,
      audience: "lead",
      provider: delivery.provider,
      recipient: delivery.recipient,
      message: delivery.message,
      status: delivery.status,
      provider_message_id: delivery.providerMessageId || null,
      error: delivery.error || null,
    });
    sms = { status: delivery.status, error: delivery.error };
    if (delivery.status === "failed") {
      // Właściciel od razu wie, że klient nie dostał SMS-a (np. brak środków w SMSAPI)
      await sendCrmPush(pushOwner, {
        title: `⚠️ SMS do ${name} nie został wysłany`,
        body: delivery.error || "Sprawdź Lead Manager → Wysłane SMS-y.",
        url: "/crm/leadmanager",
        tag: `sms-failed-${leadId}`,
      }).catch(() => 0);
    }
    await addLmLog(
      delivery.status === "sent" ? "success" : delivery.status === "simulated" ? "info" : "error",
      delivery.status === "sent" ? "SMS powitalny wysłany" : delivery.status === "simulated" ? "SMS powitalny – symulacja" : "SMS powitalny niewysłany",
      `${name} • ${delivery.recipient}${delivery.error ? ` • ${delivery.error}` : ""}`,
      leadId,
    );
  }

  await addLmLog(
    "success",
    existing ? "Ponowne zgłoszenie – dopisano do istniejącego kontaktu" : "Nowy lead w CRM",
    `${name} • ${phone}${input.formName ? ` • ${input.formName}` : ""}${input.source === "diagnostic" ? " • TEST" : ""}`,
    leadId,
  );

  return { created: true, duplicateLead: false, existingContact: Boolean(existing), leadId, contactId, sms };
}
