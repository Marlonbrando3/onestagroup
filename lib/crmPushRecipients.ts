import { crmUsers, isCrmAdmin } from "@/components/crm/users";

// Kto dostaje powiadomienia push o danym kliencie:
// – nowy, nieprzypisany lead (lista „Nowe leady”) → wszyscy administratorzy (Marek, Karolina),
// – klient przypisany do lejka → wyłącznie właściciel tego lejka.
export function crmPushRecipients(contact: { pipeline_owner?: string | null; lead_inbox?: boolean | null } | null | undefined) {
  if (!contact) return [];
  if (contact.lead_inbox) {
    return crmUsers.filter((user) => isCrmAdmin(user.email)).map((user) => user.email);
  }
  return contact.pipeline_owner ? [contact.pipeline_owner] : [];
}
