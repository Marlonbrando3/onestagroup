import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { CrmContact, CrmStatus } from "./types";

type NewContactPayload = {
  name: string;
  company: string;
  email: string;
  phone: string;
  value: number;
  country: string;
  maxBudget: number;
  bedrooms: string;
  bathrooms: string;
  coast: string;
  purchaseTimeline: string;
  note?: string;
  pipelineOwner?: string;
  pipelineId?: string | null;
  status: CrmStatus;
};

type UpdateContactPayload = Partial<NewContactPayload> & {
  id: string;
  flagIds?: string[];
  highPotential?: boolean;
  partnerRegistered?: boolean;
  presentationSignal?: boolean;
  takeLead?: boolean;
};

function normalizeCrmPhone(value: string) {
  return value.replace(/[\s\u00a0]+/g, "");
}

// Ostatnio wczytane kontakty dla danego widoku (właściciel | lejek | kontakt) – powrót do lejka pokazuje je od razu,
// a świeże dane dociągają się w tle.
const contactsCache = new Map<string, CrmContact[]>();

export function useCrmContacts(
  owner?: string | null,
  pipelineId?: string,
  contactId?: string,
  autoRefreshMs?: number,
) {
  const currentKey = `${owner ?? "null"}|${pipelineId ?? ""}|${contactId ?? ""}`;
  const [contacts, setContacts] = useState<CrmContact[]>(() => contactsCache.get(currentKey) || []);
  const [isLoading, setIsLoading] = useState(() => !contactsCache.has(currentKey));
  const [error, setError] = useState<string | null>(null);
  // Dla jakiego zestawu (właściciel | lejek | kontakt) zakończyło się ostatnie wczytanie – lejek trzyma ekran ładowania,
  // aż dane pasują do bieżącego widoku (bez mignięcia pustego lejka między kolejnymi wczytaniami).
  const [loadedKey, setLoadedKey] = useState<string | null>(() => (contactsCache.has(currentKey) ? currentKey : null));

  const getAuthHeaders = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      return null;
    }
    return {
      Authorization: `Bearer ${token}`,
    };
  }, []);

  const loadContacts = useCallback(async () => {
    if (owner === null) {
      setContacts([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    const key = `${owner ?? "null"}|${pipelineId ?? ""}|${contactId ?? ""}`;
    const cached = contactsCache.get(key);
    if (cached) {
      // Mamy dane z poprzedniego wejścia: pokaż je od razu, odśwież po cichu (bez ekranu ładowania).
      setContacts(cached);
      setLoadedKey(key);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
    setError(null);
    const authHeaders = await getAuthHeaders();
    if (!authHeaders) {
      setContacts([]);
      setError("Zaloguj sie, aby zobaczyc CRM.");
      setIsLoading(false);
      return;
    }

    const params = new URLSearchParams();
    if (owner) {
      params.set("owner", owner);
    }
    if (contactId) {
      params.set("id", contactId);
    }
    if (pipelineId) {
      params.set("pipelineId", pipelineId);
    }
    const query = params.toString() ? `?${params.toString()}` : "";
    const response = await fetch(`/api/crm/contacts${query}`, {
      headers: authHeaders,
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error || "Nie udalo sie pobrac kontaktow.");
      setIsLoading(false);
      return;
    }
    contactsCache.set(key, result.contacts || []);
    setContacts(result.contacts || []);
    setIsLoading(false);
    setLoadedKey(key);
  }, [getAuthHeaders, owner, pipelineId, contactId]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  // Zmiany na bieżąco (etap, flagi, nowe/usunięte kontakty) trafiają też do pamięci podręcznej.
  useEffect(() => {
    if (loadedKey === currentKey && owner !== null) contactsCache.set(currentKey, contacts);
  }, [contacts, loadedKey, currentKey, owner]);

  // Ciche odświeżanie (lejek): po powrocie do karty/aplikacji i co autoRefreshMs – nowe sygnały z prezentacji bez przeładowania.
  useEffect(() => {
    if (!autoRefreshMs || owner === null) return;
    let busy = false;
    async function refreshSilently() {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const authHeaders = await getAuthHeaders();
        if (!authHeaders) return;
        const params = new URLSearchParams();
        if (owner) params.set("owner", owner);
        if (pipelineId) params.set("pipelineId", pipelineId);
        const query = params.toString() ? `?${params.toString()}` : "";
        const response = await fetch(`/api/crm/contacts${query}`, { headers: authHeaders });
        if (!response.ok) return;
        const result = await response.json();
        if (Array.isArray(result.contacts)) setContacts(result.contacts);
      } catch {
        // cicho – spróbujemy przy następnym odświeżeniu
      } finally {
        busy = false;
      }
    }
    const interval = window.setInterval(refreshSilently, autoRefreshMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshSilently();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [autoRefreshMs, getAuthHeaders, owner, pipelineId]);

  async function addContact(payload: NewContactPayload) {
    setError(null);
    const authHeaders = await getAuthHeaders();
    if (!authHeaders) {
      setError("Zaloguj sie, aby dodac kontakt.");
      return null;
    }

    const normalizedPayload = {
      ...payload,
      phone: normalizeCrmPhone(payload.phone),
    };
    const response = await fetch("/api/crm/contacts", {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify(normalizedPayload),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error || "Nie udalo sie dodac kontaktu.");
      return null;
    }
    setContacts((current) => [result.contact, ...current]);
    return result.contact as CrmContact;
  }

  async function updateContactStatus(id: string, status: CrmStatus) {
    const authHeaders = await getAuthHeaders();
    if (!authHeaders) {
      setError("Zaloguj sie, aby zmienic etap.");
      return null;
    }

    const previousContacts = contacts;
    setContacts((current) =>
      current.map((contact) => (contact.id === id ? { ...contact, status } : contact)),
    );

    const response = await fetch("/api/crm/contacts", {
      method: "PATCH",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const result = await response.json();
    if (!response.ok) {
      setContacts(previousContacts);
      setError(result.error || "Nie udalo sie zmienic etapu.");
      return null;
    }
    setContacts((current) =>
      current.map((contact) => (contact.id === id ? result.contact : contact)),
    );
    return result.contact as CrmContact;
  }

  async function updateContact(payload: UpdateContactPayload) {
    const authHeaders = await getAuthHeaders();
    if (!authHeaders) {
      setError("Zaloguj sie, aby edytowac kontakt.");
      return null;
    }

    const normalizedPayload =
      typeof payload.phone === "undefined"
        ? payload
        : {
            ...payload,
            phone: normalizeCrmPhone(payload.phone),
          };
    const previousContacts = contacts;
    setContacts((current) =>
      current.map((contact) =>
        contact.id === normalizedPayload.id
          ? {
              ...contact,
              ...normalizedPayload,
              value: normalizedPayload.value ?? contact.value,
              status: normalizedPayload.status ?? contact.status,
            }
          : contact,
      ),
    );

    const response = await fetch("/api/crm/contacts", {
      method: "PATCH",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify(normalizedPayload),
    });
    const result = await response.json();
    if (!response.ok) {
      setContacts(previousContacts);
      setError(result.error || "Nie udalo sie edytowac kontaktu.");
      return null;
    }
    // Scal z dotychczasowym rekordem – odpowiedź PATCH nie zawiera pól liczonych (historia, aktywność w prezentacji).
    setContacts((current) =>
      current.map((contact) => (contact.id === payload.id ? { ...contact, ...result.contact } : contact)),
    );
    return result.contact as CrmContact;
  }

  async function deleteContact(id: string) {
    const authHeaders = await getAuthHeaders();
    if (!authHeaders) {
      setError("Zaloguj sie, aby usunac kontakt.");
      return false;
    }

    const previousContacts = contacts;
    setContacts((current) => current.filter((contact) => contact.id !== id));

    const response = await fetch("/api/crm/contacts", {
      method: "DELETE",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const result = await response.json();
    if (!response.ok) {
      setContacts(previousContacts);
      setError(result.error || "Nie udalo sie usunac kontaktu.");
      return false;
    }
    return true;
  }

  return {
    contacts,
    isLoading,
    isReady: loadedKey === currentKey,
    error,
    addContact,
    updateContact,
    updateContactStatus,
    deleteContact,
    reload: loadContacts,
  };
}
