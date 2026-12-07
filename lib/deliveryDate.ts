// Termin oddania z feedu REDSP v4 (<delivery_date>, <key_ready>) – tylko rynek pierwotny.
type DeliveryInput = { new_build?: boolean | null; delivery_date?: string | null; key_ready?: boolean | null };

export function offerDelivery(p: DeliveryInput, locale: "pl" | "en" = "pl") {
  if (!p?.new_build) return null;
  const en = locale === "en";
  if (p.key_ready) {
    return {
      short: en ? "Key ready" : "Gotowe",
      long: en ? "Completion: the property is ready to move in (key ready)." : "Termin oddania: nieruchomość jest gotowa do odbioru.",
    };
  }
  const match = String(p.delivery_date || "").match(/^(\d{4})-(\d{2})/);
  if (!match || Number(match[1]) < 2000) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  const monthYear = date.toLocaleDateString(en ? "en-GB" : "pl-PL", { month: "long", year: "numeric" });
  return {
    short: `${match[2]}.${match[1]}`,
    long: en ? `Expected completion: ${monthYear}.` : `Planowany termin oddania: ${monthYear}.`,
  };
}
