import groups from "@/data/costaBlancaExamples.json";
import { publicAvailability } from "./publicListings";
import { propertyPath } from "./publicSeo";
import { propertyImages } from "./propertySchema";
import { supabaseServer } from "./supabaseClient";

// Keep the editorial selection separate from availability and current prices.
export async function getExamples() {
  if (!supabaseServer) return {};
  const ids = Object.values(groups).flatMap(({ cards }) => cards.map(c => c.id));
  const { data, error } = await publicAvailability(
    supabaseServer.from("properties")
      .select("external_id,country,town,type,title,images,price,beds,surface_built,new_build")
  ).in("external_id", ids).eq("new_build", true).gte("price", 300000);
  if (error || !data) {
    // Bez kafelków artykuł nadal się buduje; ISR spróbuje ponownie przy następnym odświeżeniu.
    console.error("Przykłady Costa Blanca: nie udało się pobrać ofert", error);
    return {};
  }
  const byId = new Map(data.map(row => [row.external_id, row]));
  return Object.fromEntries(Object.entries(groups).map(([key, group]) => {
    const cards = group.cards.flatMap(({ id, town, label, imageIndex }) => {
      const row = byId.get(id);
      if (!row || row.town !== town || !row.new_build || !(row.price >= 300000)) return [];
      const href = propertyPath(row);
      const images = propertyImages(row);
      const image = images[imageIndex] || images[0];
      if (!href || !image || !row.beds || !row.surface_built) return [];
      return [{ href, label, image, beds: Number(row.beds), area: Number(row.surface_built), price: Number(row.price) }];
    });
    return [key, { name: group.name, cards }];
  }));
}
