export type ExportTarget = {
  computerName: string;
  status: string;
  output: string | null;
  error: string | null;
  startedAt: string | null | Date;
  finishedAt: string | null | Date;
};

export type ExportBatchRun = {
  id: string;
  scriptName: string;
};

export function parseComputerNames(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const line of raw.split("\n")) {
    const name = line.trim().toUpperCase();
    if (name.length === 0) continue;
    if (seen.has(name)) continue;
    seen.add(name);
    result.push(name);
  }
  return result;
}

export function formatExportCsv(batch: ExportBatchRun, targets: ExportTarget[]): string {
  const escape = (v: string | null | undefined) => {
    const s = v ?? "";
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const header = "batch_id,computer_name,status,output,error,started_at,finished_at";
  const rows = targets.map((t) =>
    [
      escape(batch.id),
      escape(t.computerName),
      escape(t.status),
      escape(t.output),
      escape(t.error),
      escape(t.startedAt ? new Date(t.startedAt).toISOString() : null),
      escape(t.finishedAt ? new Date(t.finishedAt).toISOString() : null),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

export function formatExportTxt(batch: ExportBatchRun, targets: ExportTarget[]): string {
  const lines: string[] = [`Batch Run: ${batch.id}`, `Script: ${batch.scriptName}`, ""];
  for (const t of targets) {
    lines.push(`=== COMPUTER: ${t.computerName} ===`);
    lines.push(`STATUS: ${t.status}`);
    if (t.startedAt) lines.push(`STARTED: ${new Date(t.startedAt).toISOString()}`);
    if (t.finishedAt) lines.push(`FINISHED: ${new Date(t.finishedAt).toISOString()}`);
    if (t.output) {
      lines.push("OUTPUT:");
      lines.push(t.output);
    }
    if (t.error) {
      lines.push("ERROR:");
      lines.push(t.error);
    }
    lines.push("");
  }
  return lines.join("\n");
}
