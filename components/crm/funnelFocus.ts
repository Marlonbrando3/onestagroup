// „Wyświetl w lejku” z listy CRM → Leady: którego klienta i w czyim lejku ma pokazać strona lejka.
// Pamięć karty przeglądarki zamiast adresu URL, żeby w linku nie było adresów e-mail.
const KEY = "crmFunnelFocus";

export type CrmFunnelFocus = { contactId: string; owner: string; pipelineId: string | null; status: string };

export function setFunnelFocus(focus: CrmFunnelFocus) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(focus));
  } catch {
    // bez pamięci przeglądarki otworzy się zwykły lejek
  }
}

export function readFunnelFocus(): CrmFunnelFocus | null {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(KEY) || "null");
    return value?.contactId && value?.owner ? value : null;
  } catch {
    return null;
  }
}

export function clearFunnelFocus() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // nic do wyczyszczenia
  }
}
