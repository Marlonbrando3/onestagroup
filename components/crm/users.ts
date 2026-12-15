// superadmin = admin + konfiguracja techniczna (Lead Manager, integracje)
export type CrmUserRole = "superadmin" | "admin" | "user";

export type CrmUser = {
  email: string;
  label: string;
  role: CrmUserRole;
};

export const crmUsers: CrmUser[] = [
  {
    email: "marek.marszalek@onesta.com.pl",
    label: "Marek Marszałek",
    role: "superadmin",
  },
  {
    email: "p.krzywanski@onesta.com.pl",
    label: "Przemek Krzywański",
    role: "user",
  },
  {
    email: "karolina@fenomen.nieruchomosci.pl",
    label: "Karolina Bakowicz",
    role: "admin",
  },
  {
    email: "j.romaniec@onesta.com.pl",
    label: "Julia Romaniec",
    role: "user",
  },
];

export const crmAdminEmail = "marek.marszalek@onesta.com.pl";

// Wyjątki: zwykli użytkownicy, którzy widzą też lejki wskazanych osób (i mogą w nich pracować).
const crmSharedOwners: Record<string, string[]> = {
  "p.krzywanski@onesta.com.pl": ["j.romaniec@onesta.com.pl"],
  "j.romaniec@onesta.com.pl": ["p.krzywanski@onesta.com.pl"],
};

// Czyje lejki widzi użytkownik (bez admina – admin widzi wszystkich).
export function crmViewableOwners(email?: string | null) {
  const self = normalizeCrmEmail(email);
  return [self, ...(crmSharedOwners[self] || [])];
}

export function normalizeCrmEmail(email?: string | null) {
  return (email || "").trim().toLowerCase();
}

export function getCrmUser(email?: string | null) {
  const normalizedEmail = normalizeCrmEmail(email);
  return crmUsers.find((user) => normalizeCrmEmail(user.email) === normalizedEmail) || null;
}

export function isCrmAdmin(email?: string | null) {
  const role = getCrmUser(email)?.role;
  return role === "admin" || role === "superadmin";
}

export function isCrmSuperadmin(email?: string | null) {
  return getCrmUser(email)?.role === "superadmin";
}

// Do czyich lejków użytkownik może przerzucić kontakt, który teraz jest w lejku `fromOwner`.
// - administratorzy: wszędzie,
// - własny kontakt: każdy może oddać każdemu,
// - kontakt z udostępnionego lejka (crmSharedOwners, obecnie Przemek ↔ Julia): tylko między tymi osobami.
// Nikt poza tym nie zabierze kontaktu z cudzego lejka.
export function crmTransferTargetsFor(email: string | null | undefined, fromOwner?: string | null) {
  const self = normalizeCrmEmail(email);
  const from = normalizeCrmEmail(fromOwner);
  const everyone = crmUsers.map((user) => normalizeCrmEmail(user.email));
  if (!self) return [];
  if (isCrmAdmin(self) || from === self) return everyone;
  const viewable = crmViewableOwners(self);
  return viewable.includes(from) ? viewable : [];
}

export function canTransferCrmContact(email: string | null | undefined, fromOwner: string, toOwner: string) {
  return crmTransferTargetsFor(email, fromOwner).includes(normalizeCrmEmail(toOwner));
}

export function canAccessCrm(email?: string | null) {
  return Boolean(getCrmUser(email));
}

export function getVisibleCrmOwner(userEmail: string, requestedOwner?: string | string[]) {
  if (!isCrmAdmin(userEmail)) {
    const requested = normalizeCrmEmail(Array.isArray(requestedOwner) ? requestedOwner[0] : requestedOwner);
    return crmViewableOwners(userEmail).includes(requested) ? requested : normalizeCrmEmail(userEmail);
  }

  const owner = Array.isArray(requestedOwner) ? requestedOwner[0] : requestedOwner;
  const normalizedOwner = normalizeCrmEmail(owner);
  if (!normalizedOwner || normalizedOwner === "all") {
    return "all";
  }

  return crmUsers.some((user) => normalizeCrmEmail(user.email) === normalizedOwner)
    ? normalizedOwner
    : "all";
}
