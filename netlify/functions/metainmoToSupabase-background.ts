import metainmoHandler from "../../pages/api/metainmoToSupabase";
import { runBackgroundXmlImport } from "../../lib/onesariBackgroundImport";

// Import REDSP (METAINMO) w tle (do 15 min); postęp zapisywany na bieżąco w onesari_import_runs.
export async function handler(event: any) {
  return runBackgroundXmlImport(event, "metainmo", "REDSP", metainmoHandler);
}
