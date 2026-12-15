import { useEffect, useState } from "react";
import { CRM_THEME_CSS, CRM_THEME_OVERRIDES } from "./crmThemeTokens";

// Motyw CRM: „light” | „dark” | „system” (jak w ustawieniach komputera/telefonu).
// Wybór zapamiętywany w tej przeglądarce (localStorage „crmTheme”); atrybut data-crm-theme na <html>
// ustawiany tylko w CRM – po wyjściu z CRM znika, więc reszta strony zawsze jest jasna.
export type CrmThemePreference = "light" | "dark" | "system";
const STORAGE_KEY = "crmTheme";
const CHANGE_EVENT = "crm-theme-changed";

export function readCrmThemePreference(): CrmThemePreference {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "dark" || value === "system" ? value : "light";
  } catch {
    return "light";
  }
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

export function setCrmThemePreference(preference: CrmThemePreference) {
  try {
    window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // bez zapamiętywania
  }
  apply(preference);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useCrmThemePreference() {
  const [preference, setPreference] = useState<CrmThemePreference>("light");
  useEffect(() => {
    setPreference(readCrmThemePreference());
    const onChange = () => setPreference(readCrmThemePreference());
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CHANGE_EVENT, onChange);
  }, []);
  return [preference, setCrmThemePreference] as const;
}

// Skrypt w <head>: ustawia motyw przed narysowaniem strony (bez mignięcia na biało).
export const CRM_THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem("${STORAGE_KEY}");var d=p==="dark"||(p==="system"&&window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.crmTheme=d?"dark":"light";}catch(e){}})();`;

// Zmienne kolorów + ustawienie motywu na czas pobytu w CRM.
export default function CrmThemeStyles() {
  useEffect(() => {
    const sync = () => apply(readCrmThemePreference());
    sync();
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    media?.addEventListener?.("change", sync);
    window.addEventListener(CHANGE_EVENT, sync);
    return () => {
      media?.removeEventListener?.("change", sync);
      window.removeEventListener(CHANGE_EVENT, sync);
      delete document.documentElement.dataset.crmTheme;
    };
  }, []);
  return <style dangerouslySetInnerHTML={{ __html: CRM_THEME_CSS + CRM_THEME_OVERRIDES }} />;
}
