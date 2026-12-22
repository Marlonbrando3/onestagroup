import { useEffect, useLayoutEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { AGENT_THEME_CSS } from "@/components/agent/agentThemeDark";
import { CRM_THEME_CSS, CRM_THEME_OVERRIDES } from "./crmThemeTokens";
import { THEME_STORAGE_KEY } from "./crmThemeBoot";

// Motyw CRM i strefy agenta: „light” | „dark” | „system” (jak w ustawieniach komputera/telefonu).
// Wybór jest zapisany w przeglądarce (szybki start bez mignięcia) ORAZ na koncie użytkownika
// (Supabase user_metadata) – wraca po wyczyszczeniu pamięci i działa na innych urządzeniach. Wygrywa nowszy.
// Atrybut data-crm-theme na <html> jest tylko w /crm i /agent (CrmLayout, AgentHeader) – reszta strony zawsze jasna.
export type CrmThemePreference = "light" | "dark" | "system";
const CHANGED_AT_KEY = "crmThemeAt";
const USER_KEY = "crmThemeUser";
const CHANGE_EVENT = "crm-theme-changed";
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Zapas, gdy przeglądarka blokuje localStorage
let memoryPreference: CrmThemePreference | null = null;

function parsePreference(value: unknown): CrmThemePreference | null {
  return value === "light" || value === "dark" || value === "system" ? value : null;
}

function readStored(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(preference: CrmThemePreference, changedAt: number, userId?: string) {
  memoryPreference = preference;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    window.localStorage.setItem(CHANGED_AT_KEY, String(changedAt));
    if (userId) window.localStorage.setItem(USER_KEY, userId);
  } catch {
    // zostaje w pamięci karty i na koncie
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function readCrmThemePreference(): CrmThemePreference {
  return parsePreference(readStored(THEME_STORAGE_KEY)) || memoryPreference || "light";
}

function resolve(preference: CrmThemePreference) {
  if (preference === "system") {
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return preference;
}

function apply(preference: CrmThemePreference) {
  document.documentElement.dataset.crmTheme = resolve(preference);
}

async function saveToAccount(preference: CrmThemePreference, changedAt: number) {
  try {
    await supabase.auth.updateUser({ data: { panel_theme: preference, panel_theme_at: changedAt } });
  } catch {
    // brak sieci – wybór zostaje w przeglądarce i dopisze się na konto przy następnym wejściu
  }
}

export function setCrmThemePreference(preference: CrmThemePreference) {
  const changedAt = Date.now();
  store(preference, changedAt);
  void saveToAccount(preference, changedAt);
}

// Uzgodnienie przeglądarki z kontem.
async function syncWithAccount() {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return;
  const accountPreference = parsePreference(user.user_metadata?.panel_theme);
  const accountAt = Number(user.user_metadata?.panel_theme_at) || 0;
  const localUser = readStored(USER_KEY);
  // Wspólny komputer: wybór poprzedniej osoby nie przechodzi na konto następnej.
  const otherUser = Boolean(localUser && localUser !== user.id);
  const localPreference = otherUser ? null : parsePreference(readStored(THEME_STORAGE_KEY));
  const localAt = Number(readStored(CHANGED_AT_KEY)) || 0;

  if (accountPreference && (!localPreference || accountAt > localAt)) {
    store(accountPreference, accountAt, user.id);
  } else if (localPreference && (!accountPreference || localAt > accountAt)) {
    const changedAt = localAt || Date.now();
    store(localPreference, changedAt, user.id);
    await saveToAccount(localPreference, changedAt);
  } else if (otherUser) {
    store("light", 0, user.id);
  }
}

export function useCrmThemePreference() {
  const [preference, setPreference] = useState<CrmThemePreference>("light");
  useEffect(() => {
    const onChange = () => setPreference(readCrmThemePreference());
    onChange();
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  return [preference, setCrmThemePreference] as const;
}

// Zmienne kolorów + ustawienie motywu na czas pobytu w CRM lub strefie agenta.
export default function CrmThemeStyles() {
  useIsomorphicLayoutEffect(() => {
    const sync = () => apply(readCrmThemePreference());
    sync();
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    media?.addEventListener?.("change", sync);
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      media?.removeEventListener?.("change", sync);
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
      delete document.documentElement.dataset.crmTheme;
    };
  }, []);
  useEffect(() => {
    syncWithAccount().catch(() => undefined);
  }, []);
  return <style dangerouslySetInnerHTML={{ __html: CRM_THEME_CSS + CRM_THEME_OVERRIDES + AGENT_THEME_CSS }} />;
}
