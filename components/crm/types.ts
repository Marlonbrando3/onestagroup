export type CrmStatus = string;
export type CrmActivityType =
  | "Wyślij oferty"
  | "Follow up"
  | "Zadzwoń"
  | "Mail"
  | "Wiadomość"
  | "Zadanie"
  | "Spotkanie"
  | "Prezentacja"
  | "Brak kontaktu";
export type CrmActivityStatus = "planned" | "done";

export type CrmContact = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  owner: string;
  value: number;
  country: string;
  maxBudget: number;
  bedrooms: string;
  bathrooms: string;
  coast: string;
  purchaseTimeline: string;
  note: string;
  pipelineOwner: string;
  pipelineId?: string | null;
  status: CrmStatus;
  source: string;
  lastContact: string;
  createdAt?: string;
  hasHistory?: boolean;
  // Przeniesiony z lejka innej osoby (z historią) – znaczek „Przeniesiony”, aż ktoś doda klientowi zadanie
  transferredAt?: string | null;
  transferredFrom?: string | null;
  lastPresentationEventAt?: string | null;
  presentationSeenAt?: string | null;
  // Prezentacja przypisana ≥30 godz. temu i link nieotwarty (od kiedy czeka)
  presentationUnopenedSince?: string | null;
  flagIds?: string[];
  highPotential?: boolean;
  partnerRegistered?: boolean;
  partnerRegisteredAt?: string | null;
  leadInbox?: boolean;
  leadInboxAt?: string | null;
  leadAssignedAt?: string | null;
  leadAssignedBy?: string | null;
  leadAssignedTo?: string | null;
  // Właściciel leada zmieniony na liście „Nowe leady”; brak = leadAssignedTo (niezależny od lejka)
  leadOwner?: string | null;
  // Oznaczony ręcznie jako dubel (przycisk „Dubel” na liście „Nowe leady”)
  leadMarkedDuplicate?: boolean;
  // „Odebrany dubel”: lead dany w zamian za wcześniejszy dubel (wyklucza się z leadMarkedDuplicate)
  leadDuplicateRecovered?: boolean;
  // Wiersz listy „Nowe leady” dla ponownego zgłoszenia (dubla) – automatycznie u obecnego właściciela.
  duplicateLead?: boolean;
  duplicateLeadId?: string;
  duplicateOfName?: string;
  duplicateWaiting?: boolean;
  duplicateSeenAt?: string | null;
  duplicateSeenBy?: string | null;
};

export type CrmFlag = {
  id: string;
  label: string;
  color: string;
  ownerEmail: string | null;
  isSystem: boolean;
};

export const crmStatuses: CrmStatus[] = [
  "Zakwalifikowano",
  "Brak kontaktu",
  "Nawiązano kontakt",
  "Wyślij oferty",
  "Wysłano pierwsze oferty",
  "Rozmowy po ofertach",
  "Deklaracja/termin przylotu",
  "Etap prezentacji",
  "Zakup w perspektywie",
  "Stagnacja / weryfikacja",
];

// Ostatni, ukrywany etap lejka – klienci „uśpieni” i do weryfikacji (dawniej dwa etapy). Dostępny w każdym lejku (także własnych).
export const CRM_STAGNATION_STAGE: CrmStatus = "Stagnacja / weryfikacja";
// Etapy chowane razem przyciskiem „Inne / zakup w perspektywie”
export const CRM_HIDDEN_STAGES: CrmStatus[] = ["Zakup w perspektywie", CRM_STAGNATION_STAGE];
export function withStagnationStage(stages: CrmStatus[]) {
  const merged = stages.filter((stage) => stage !== "Do weryfikacji" && stage !== "Stagnacja");
  const visible = merged.filter((stage) => !CRM_HIDDEN_STAGES.includes(stage));
  // „Zakup w perspektywie” (jeśli jest w lejku) i „Stagnacja / weryfikacja” zawsze na końcu
  return [...visible, ...CRM_HIDDEN_STAGES.filter((stage) => stage === CRM_STAGNATION_STAGE || merged.includes(stage))];
}

export const crmStageProbabilities: Partial<Record<CrmStatus, number | null>> = {
  Zakwalifikowano: 5,
  "Brak kontaktu": 5,
  "Nawiązano kontakt": 10,
  "Wyślij oferty": 15,
  "Zakup w perspektywie": 15,
  "Wysłano pierwsze oferty": 20,
  "Rozmowy po ofertach": 50,
  "Deklaracja/termin przylotu": 70,
  "Etap prezentacji": 90,
  "Stagnacja / weryfikacja": null,
};

export const crmLegacyStatusMap: Record<string, CrmStatus> = {
  Nowy: "Zakwalifikowano",
  Kontakt: "Nawiązano kontakt",
  Oferta: "Wysłano pierwsze oferty",
  Negocjacje: "Rozmowy po ofertach",
  Wygrany: "Stagnacja / weryfikacja",
  "Do weryfikacji": "Stagnacja / weryfikacja",
  Stagnacja: "Stagnacja / weryfikacja",
};
export const crmActivityTypes: CrmActivityType[] = [
  "Wyślij oferty",
  "Follow up",
  "Zadzwoń",
  "Mail",
  "Wiadomość",
  "Spotkanie",
  "Prezentacja",
  "Zadanie",
  "Brak kontaktu",
];

// Bieżąca godzina (zaokrąglona w górę do 5 min) – domyślny czas nowej aktywności.
export function crmNowTime() {
  const now = new Date();
  let minutes = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5;
  if (minutes > 23 * 60 + 55) minutes = 23 * 60 + 55;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

// „Brak kontaktu” to odnotowanie faktu – zawsze od razu jako wykonane.
export const CRM_NO_CONTACT_TYPE: CrmActivityType = "Brak kontaktu";

export type CrmPipeline = {
  id: string;
  name: string;
  ownerEmail: string;
  stages: CrmStatus[];
  isDefault?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export const defaultCrmPipeline: CrmPipeline = {
  id: "default",
  name: "Lejek podstawowy",
  ownerEmail: "global",
  stages: crmStatuses,
  isDefault: true,
};

export const customCrmPipelineDraftStages: CrmStatus[] = [
  "Zakwalifikowano",
  "Nawiązano kontakt",
  "Złożono ofertę",
  "Rozmowy po ofertach",
  "Negocjacje",
];

export type CrmActivity = {
  id: string;
  contactId: string;
  type: CrmActivityType;
  title: string;
  note: string;
  dueDate: string | null;
  dueTime: string | null;
  status: CrmActivityStatus;
  createdBy: string;
  createdAt: string;
  completedAt: string | null;
};

export const crmCurrency = new Intl.NumberFormat("pl-PL", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export type CrmNote = {
  id: string;
  contactId: string;
  body: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type CrmPresentation = {
  id: string;
  name: string;
  clientName: string;
  agentName: string;
  createdAt: string;
  token: string;
  offersCount: number;
  crmContactId: string | null;
};

export type CrmPresentationEvent = {
  id: string;
  type: "open" | "offer_view" | "interest" | "lead" | "tracking";
  // Dla zdarzeń Lead Managera (lead / tracking): gotowy opis
  verb?: string;
  offerId: string | null;
  offerTitle: string;
  createdAt: string;
  presentationId?: string;
  presentationName: string;
  token: string;
  contactId?: string;
  contactName?: string;
  unread?: boolean;
};
