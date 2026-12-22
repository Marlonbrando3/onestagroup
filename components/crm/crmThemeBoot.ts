// Skrypt w <head> (pages/_document.tsx): ustawia motyw CRM / strefy agenta przed narysowaniem strony,
// bez mignięcia na biało.
export const THEME_STORAGE_KEY = "crmTheme";

export function isThemedPath(pathname: string) {
  return /^\/(crm|agent)(\/|$)/.test(pathname);
}

export const CRM_THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_STORAGE_KEY}");var d=p==="dark"||(p==="system"&&window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.crmTheme=d?"dark":"light";}catch(e){}})();`;
