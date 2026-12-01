import crypto from "crypto";
import { upsertImportRun, type OnesariImportKind } from "./onesariImportRuns";

type ApiHandler = (req: any, res: any) => Promise<unknown> | unknown;

// Uruchamia import XML w funkcji tła Netlify i na bieżąco zapisuje postęp (procenty, etap) do onesari_import_runs,
// żeby panel Onesari mógł pokazać prawdziwy pasek postępu.
export async function runBackgroundXmlImport(event: any, kind: OnesariImportKind, label: string, importHandler: ApiHandler) {
  const runId = String(event?.queryStringParameters?.runId || "").trim() || crypto.randomUUID();
  const trigger = String(event?.queryStringParameters?.trigger || "manual");
  const prefix = trigger === "cron" ? `${label} (automatycznie)` : label;
  let finalPayload: any = null;
  let finalStatusCode = 200;
  let chain: Promise<unknown> = Promise.resolve();
  let lastSaved = 0;
  let lastPercent = -1;

  const queue = (task: () => Promise<unknown>) => {
    chain = chain.then(task).catch((error) => console.error("import progress save failed", error));
  };

  await upsertImportRun(runId, kind, { status: "running", message: `${prefix}: uruchamiam import…`, progressPercent: 2 });

  const handleEvent = (payload: any) => {
    if (!payload || typeof payload !== "object") return;
    if (payload.type === "progress") {
      const percent = Math.max(0, Math.min(99, Number(payload.percent ?? 0)));
      const now = Date.now();
      // Zapis co ~1,5 s lub przy wyraźnej zmianie – baza nie jest zasypywana tysiącami aktualizacji.
      if (now - lastSaved < 1500 && Math.abs(percent - lastPercent) < 3) return;
      lastSaved = now;
      lastPercent = percent;
      queue(() =>
        upsertImportRun(runId, kind, {
          status: "running",
          message: `${prefix}: ${String(payload.message || "import w toku…")}`,
          progressPercent: percent,
          processed: typeof payload.processed === "number" ? payload.processed : null,
          total: typeof payload.total === "number" ? payload.total : null,
        }),
      );
      return;
    }
    if (payload.type === "result") {
      finalPayload = payload.data ?? payload;
      finalStatusCode = 200;
      return;
    }
    if (payload.type === "error") {
      finalPayload = payload;
      finalStatusCode = Number(payload.status) || 500;
    }
  };

  let buffer = "";
  const res: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    writeHead(statusCode: number, headers?: Record<string, string>) {
      res.statusCode = statusCode;
      res.headers = { ...res.headers, ...(headers || {}) };
      return res;
    },
    setHeader(name: string, value: string) {
      res.headers[name] = value;
      return res;
    },
    write(chunk: unknown) {
      buffer += String(chunk);
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          handleEvent(JSON.parse(line));
        } catch {
          console.log(line);
        }
      }
      return true;
    },
    end() {
      if (buffer.trim()) {
        try {
          handleEvent(JSON.parse(buffer));
        } catch {
          console.log(buffer);
        }
        buffer = "";
      }
      return res;
    },
    status(statusCode: number) {
      res.statusCode = statusCode;
      finalStatusCode = statusCode;
      return res;
    },
    json(payload: unknown) {
      finalPayload = payload;
      finalStatusCode = res.statusCode;
      return res;
    },
  };

  const headers = event?.headers || {};
  const req: any = {
    method: "POST",
    headers: {
      authorization: headers.authorization || headers.Authorization || "",
      "x-onesari-cron": headers["x-onesari-cron"] || "",
      "x-import-progress": "1",
      "x-onesari-run": runId,
    },
  };

  try {
    await importHandler(req, res);
    await chain;
    if (finalStatusCode >= 400 || finalPayload?.error || finalPayload?.ok === false) {
      const errorMessage = finalPayload?.error || finalPayload?.details || `Import ${label} nie powiódł się`;
      await upsertImportRun(runId, kind, {
        status: "failed",
        message: `${prefix}: błąd – ${errorMessage}`,
        progressPercent: 100,
        result: finalPayload,
        error: String(errorMessage),
        completedAt: new Date().toISOString(),
      });
    } else {
      await upsertImportRun(runId, kind, {
        status: "completed",
        message: `${prefix}: import zakończony.`,
        progressPercent: 100,
        processed: finalPayload?.total_saved ?? null,
        total: finalPayload?.total_mapped ?? finalPayload?.total_xml ?? null,
        result: finalPayload,
        completedAt: new Date().toISOString(),
      });
    }
  } catch (error: any) {
    await chain;
    const errorMessage = error?.message || `Import ${label} nie powiódł się`;
    await upsertImportRun(runId, kind, {
      status: "failed",
      message: `${prefix}: błąd – ${errorMessage}`,
      progressPercent: 100,
      error: errorMessage,
      completedAt: new Date().toISOString(),
    });
    throw error;
  }

  return { statusCode: 202, body: JSON.stringify({ runId }) };
}
