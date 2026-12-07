// Udogodnienia w wyszukiwarce ofert. Feedy (REDSP, rynek wtórny) nazywają te same cechy różnie,
// więc każde udogodnienie to lista znanych wariantów z kolumny features (jsonb, tablica tekstów).
// „Basen” korzysta z kolumny pool (prywatny lub wspólny – bez rozróżnienia).
export type Amenity = { id: string; label: string; labelEn: string; variants?: string[] };

const parkingSpaces = [1, 2, 3, 4, 5, 6, 10].map((n) => `Number of Parking Spaces: ${n}`);

export const AMENITIES: Amenity[] = [
  { id: "pool", label: "Basen", labelEn: "Pool" },
  {
    id: "seaview",
    label: "Widok na morze",
    labelEn: "Sea views",
    variants: ["Views: Sea", "Sea views", "sea views", "Sea Views", "widok na morze"],
  },
  {
    id: "garden",
    label: "Ogród",
    labelEn: "Garden",
    variants: [
      "Garden", "garden", "Garden - Communal", "Garden - Private", "Landscaped Gardens", "ogród",
      "Garden - Easy Maintenance", "prywatny ogród", "Private garden", "Communal garden", "community garden",
      "Landscaped gardens", "Garden - Landscaped", "Tiled garden", "Private Garden", "beautiful garden",
      "Communal Garden", "Garden private", "mature garden", "Mature Garden", "Community Garden", "Roof garden",
    ],
  },
  { id: "gated", label: "Osiedle zamknięte", labelEn: "Gated community", variants: ["Gated"] },
  {
    id: "golf",
    label: "Blisko pola golfowego",
    labelEn: "Near golf",
    variants: [
      "Near Golf / Golf Resort Property", "Near golf", "Close to Golf Course", "Category-Golf", "Golf views",
      "golf", "Setting - Close To Golf", "Golf", "Frontline Golf", "near the golf course", "golf views",
      "Near Golf", "First Line Golf",
    ],
  },
  {
    id: "solarium",
    label: "Solarium",
    labelEn: "Solarium",
    variants: ["Solarium: Yes", "Solarium", "Features - Solarium", "solarium", "Private Solarium", "features - solarium"],
  },
  {
    id: "parking",
    label: "Garaż lub parking",
    labelEn: "Garage or parking",
    variants: [
      "Parking - Space", ...parkingSpaces, "Garage", "Parking", "Parking - Off Road", "parking",
      "Parking - Space - Garage - Double Garage", "Parking - Underground", "garage", "Parking - Space - Garage",
      "Parking - Garage", "GARAŻ", "Parking - More Than One", "Double Garage", "Parking Underground", "garaż",
      "Garage: Yes", "Parking - Covered", "Private Parking", "Parking - Communal", "Private garage", "Outdoor Parking",
    ],
  },
  { id: "gym", label: "Siłownia na osiedlu", labelEn: "Gym", variants: ["Gym", "Features - Gym"] },
  {
    id: "storage",
    label: "Komórka lokatorska",
    labelEn: "Storage room",
    variants: ["Storage / Trastero", "Storage", "Features - Storage Room", "Trastero", "Storage room"],
  },
];

export const AMENITY_IDS = AMENITIES.map((amenity) => amenity.id);

export function parseAmenities(value: unknown): string[] {
  const raw = Array.isArray(value) ? value.join(",") : String(value || "");
  return Array.from(new Set(raw.split(",").map((item) => item.trim()).filter((item) => AMENITY_IDS.includes(item))));
}

// Warunek PostgREST .or(): oferta ma którykolwiek wariant cechy (jsonb @> ["…"]).
export function amenityOrFilter(id: string): string | null {
  const amenity = AMENITIES.find((item) => item.id === id);
  if (!amenity?.variants?.length) return null;
  return amenity.variants
    .map((variant) => `features.cs.${JSON.stringify(JSON.stringify([variant]))}`)
    .join(",");
}
