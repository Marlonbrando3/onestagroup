import { triggerOnesariXmlImport } from "../../lib/onesariCronTrigger";

// Codziennie ok. 4:40 czasu polskiego (zimą; latem 5:40): automatyczny import XML Secondary MLS
// (pół godziny po REDSP, żeby oba importy nie obciążały bazy jednocześnie).
export default async () => {
  const result = await triggerOnesariXmlImport("secondary");
  console.log("xml-import-secondary-daily", JSON.stringify(result));
  return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
};

export const config = {
  schedule: "40 3 * * *",
};
