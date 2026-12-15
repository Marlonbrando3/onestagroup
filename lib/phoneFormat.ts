// Numer telefonu do WYŚWIETLANIA: „+48 576 652 525”. Tylko wygląd – zapis w bazie i pola edycji bez zmian.
// Nawiasy, myślniki i spacje są ignorowane; jeśli numeru nie da się bezpiecznie rozpoznać, zwracamy go bez zmian.
const ONE_DIGIT_CODES = new Set(["1", "7"]);
const TWO_DIGIT_CODES = new Set([
  "20", "27", "30", "31", "32", "33", "34", "36", "39", "40", "41", "43", "44", "45", "46", "47", "48", "49",
  "51", "52", "53", "54", "55", "56", "57", "58", "60", "61", "62", "63", "64", "65", "66",
  "81", "82", "84", "86", "90", "91", "92", "93", "94", "95", "98",
]);

function groupNational(digits: string) {
  const sizes: Record<number, number[]> = {
    6: [3, 3],
    7: [3, 2, 2],
    8: [4, 4],
    9: [3, 3, 3],
    10: [4, 3, 3],
    11: [3, 4, 4],
  };
  const pattern = sizes[digits.length];
  if (!pattern) return digits.replace(/(\d{3})(?=\d)/g, "$1 ");
  const parts: string[] = [];
  let index = 0;
  for (const size of pattern) {
    parts.push(digits.slice(index, index + size));
    index += size;
  }
  return parts.join(" ");
}

export function formatPhoneDisplay(value?: string | null) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  // Litery (np. „wew.”), kilka numerów naraz itp. – nie ruszamy.
  if (/[^\d\s+()\-./]/.test(raw)) return raw;
  let digits = raw.replace(/\D/g, "");
  let international = raw.startsWith("+");
  if (!international && digits.startsWith("00")) {
    digits = digits.slice(2);
    international = true;
  }
  if (digits.length < 6 || digits.length > 15) return raw;
  if (!international) {
    // Krajowy numer 9-cyfrowy bez kierunkowego = Polska.
    return digits.length === 9 ? `+48 ${groupNational(digits)}` : groupNational(digits);
  }
  let code = "";
  if (ONE_DIGIT_CODES.has(digits.slice(0, 1))) code = digits.slice(0, 1);
  else if (TWO_DIGIT_CODES.has(digits.slice(0, 2))) code = digits.slice(0, 2);
  else code = digits.slice(0, 3);
  const national = digits.slice(code.length);
  if (national.length < 4) return raw;
  // USA/Kanada: „+1 305 555 0123”.
  if (code === "1" && national.length === 10) return `+1 ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
  return `+${code} ${groupNational(national)}`;
}
