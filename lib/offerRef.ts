// Wyszukiwanie po numerze oferty z karty („ref. MTI-3118-115-10-115”) – parametr ?nr= w katalogu.
// Szukamy tylko po naszym numerze (external_id); numeru z feedu dewelopera publicznie nie używamy.
const PREFIXES = ["MTI", "SEC", "ASR", "OW"];
export const OFFER_REF_PATTERN = /^[A-Z0-9][A-Z0-9/-]{0,39}$/;

/** „ref. mti 3118” → „MTI-3118”; pusty wynik = brak numeru. */
export function normalizeOfferRef(value: unknown): string {
  return String(value ?? "")
    .toUpperCase()
    .replace(/^\s*(REF|NR|NUMER)\b[.:\s]*/, "")
    .trim()
    .replace(/[\s_–—-]+/g, "-")
    .replace(/[^A-Z0-9/-]/g, "")
    .replace(/^(MTI|SEC|ASR|OW)(?=\d)/, "$1-")
    .replace(/^[-/]+|[-/]+$/g, "")
    .slice(0, 40);
}

/** Warunek PostgREST (.or): cały numer albo jego początek do łącznika, więc „MTI-311” nie znajduje MTI-3118. */
export function offerRefOrFilter(value: unknown): string | null {
  const ref = normalizeOfferRef(value);
  if (!OFFER_REF_PATTERN.test(ref)) return null;
  const full = PREFIXES.some((prefix) => ref.startsWith(`${prefix}-`));
  const candidates = full ? [ref] : PREFIXES.map((prefix) => `${prefix}-${ref}`);
  return candidates
    .flatMap((item) => [item, `${item}-%`, `${item}/%`])
    .map((pattern) => `external_id.ilike."${pattern}"`)
    .join(",");
}
