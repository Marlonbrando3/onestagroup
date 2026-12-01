import secondaryHandler from "../../pages/api/secondaryToSupabase";
import { runBackgroundXmlImport } from "../../lib/onesariBackgroundImport";

// Import Secondary MLS w tle (do 15 min); postęp zapisywany na bieżąco w onesari_import_runs.
export async function handler(event: any) {
  return runBackgroundXmlImport(event, "secondary", "Secondary MLS", secondaryHandler);
}
