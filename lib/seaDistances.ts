// Odległość od morza mamy tylko dla ofert z rynku pierwotnego (feed dewelopera).
// „powyżej 5 km” (?seaMin=5000) obejmuje też oferty z rynku pierwotnego bez podanej odległości.
export const SEA_OVER = "5000+";
export const SEA_DISTANCES = [
  { value: "100", label: "do 100 m", labelEn: "up to 100 m" },
  { value: "300", label: "do 300 m", labelEn: "up to 300 m" },
  { value: "500", label: "do 500 m", labelEn: "up to 500 m" },
  { value: "1000", label: "do 1 km", labelEn: "up to 1 km" },
  { value: "2000", label: "do 2 km", labelEn: "up to 2 km" },
  { value: "5000", label: "do 5 km", labelEn: "up to 5 km" },
  { value: SEA_OVER, label: "powyżej 5 km", labelEn: "over 5 km" },
];

/** Wartość z listy → parametry adresu („500” → seaMax, „5000+” → seaMin). */
export const seaToQuery = (value: string) =>
  value.endsWith("+") ? { seaMin: value.slice(0, -1), seaMax: "" } : { seaMin: "", seaMax: value };
/** Parametry adresu → wartość z listy. */
export const seaFromQuery = (seaMax: string, seaMin: string) => seaMax || (seaMin ? `${seaMin}+` : "");
