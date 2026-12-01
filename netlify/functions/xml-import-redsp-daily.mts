import { triggerOnesariXmlImport } from "../../lib/onesariCronTrigger";

// Codziennie ok. 4:10 czasu polskiego (zimą; latem 5:10): automatyczny import XML REDSP.
export default async () => {
  const result = await triggerOnesariXmlImport("metainmo");
  console.log("xml-import-redsp-daily", JSON.stringify(result));
  return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
};

export const config = {
  schedule: "10 3 * * *",
};
