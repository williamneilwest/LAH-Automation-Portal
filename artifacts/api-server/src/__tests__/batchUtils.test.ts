import { describe, it, expect } from "vitest";
import { parseComputerNames, formatExportCsv, formatExportTxt } from "../lib/batchUtils";

describe("parseComputerNames", () => {
  it("trims whitespace from each line", () => {
    const result = parseComputerNames("  LAHD001  \n  LAHD002  ");
    expect(result).toEqual(["LAHD001", "LAHD002"]);
  });

  it("uppercases all names", () => {
    const result = parseComputerNames("lahd001\nLahd002\nLAHD003");
    expect(result).toEqual(["LAHD001", "LAHD002", "LAHD003"]);
  });

  it("removes blank lines", () => {
    const result = parseComputerNames("LAHD001\n\n\nLAHD002\n\n");
    expect(result).toEqual(["LAHD001", "LAHD002"]);
  });

  it("removes duplicate names (case-insensitive)", () => {
    const result = parseComputerNames("LAHD001\nlahd001\nLAHD001\nLAHD002");
    expect(result).toEqual(["LAHD001", "LAHD002"]);
  });

  it("preserves insertion order after deduplication", () => {
    const result = parseComputerNames("LAHD003\nLAHD001\nLAHD002\nLAHD003");
    expect(result).toEqual(["LAHD003", "LAHD001", "LAHD002"]);
  });

  it("returns empty array for blank input", () => {
    expect(parseComputerNames("")).toEqual([]);
    expect(parseComputerNames("   \n  \n  ")).toEqual([]);
  });
});

describe("formatExportCsv", () => {
  const batch = { id: "abc-123", scriptName: "Get-UserInfo" };
  const targets = [
    { computerName: "LAHD001", status: "Completed", output: "Success", error: null,   startedAt: "2026-06-24T10:00:00Z", finishedAt: "2026-06-24T10:00:05Z" },
    { computerName: "LAHD002", status: "Failed",    output: null,      error: "Err",   startedAt: "2026-06-24T10:00:10Z", finishedAt: "2026-06-24T10:00:12Z" },
    { computerName: "LAHD003", status: "Skipped",   output: null,      error: null,    startedAt: null,                   finishedAt: null },
  ];

  it("includes a header row", () => {
    const csv = formatExportCsv(batch, targets);
    expect(csv.split("\n")[0]).toBe("batch_id,computer_name,status,output,error,started_at,finished_at");
  });

  it("has one data row per target", () => {
    const csv = formatExportCsv(batch, targets);
    const rows = csv.split("\n");
    expect(rows).toHaveLength(targets.length + 1);
  });

  it("quotes fields containing commas", () => {
    const t = [{ computerName: "A,B", status: "Completed", output: null, error: null, startedAt: null, finishedAt: null }];
    const csv = formatExportCsv(batch, t);
    expect(csv).toContain('"A,B"');
  });

  it("escapes double-quotes inside fields", () => {
    const t = [{ computerName: 'A"B', status: "Completed", output: null, error: null, startedAt: null, finishedAt: null }];
    const csv = formatExportCsv(batch, t);
    expect(csv).toContain('"A""B"');
  });
});

describe("formatExportTxt", () => {
  const batch = { id: "abc-123", scriptName: "Get-UserInfo" };
  const targets = [
    { computerName: "LAHD001", status: "Completed", output: "OK output", error: null, startedAt: "2026-06-24T10:00:00Z", finishedAt: "2026-06-24T10:00:05Z" },
    { computerName: "LAHD002", status: "Failed",    output: null, error: "Something failed", startedAt: null, finishedAt: null },
  ];

  it("includes a section header per computer", () => {
    const txt = formatExportTxt(batch, targets);
    expect(txt).toContain("=== COMPUTER: LAHD001 ===");
    expect(txt).toContain("=== COMPUTER: LAHD002 ===");
  });

  it("includes STATUS line for each target", () => {
    const txt = formatExportTxt(batch, targets);
    expect(txt).toContain("STATUS: Completed");
    expect(txt).toContain("STATUS: Failed");
  });

  it("includes OUTPUT section when output is present", () => {
    const txt = formatExportTxt(batch, targets);
    expect(txt).toContain("OUTPUT:");
    expect(txt).toContain("OK output");
  });

  it("includes ERROR section when error is present", () => {
    const txt = formatExportTxt(batch, targets);
    expect(txt).toContain("ERROR:");
    expect(txt).toContain("Something failed");
  });

  it("omits OUTPUT/ERROR sections when both are null", () => {
    const t = [{ computerName: "LAHD003", status: "Skipped", output: null, error: null, startedAt: null, finishedAt: null }];
    const txt = formatExportTxt(batch, t);
    expect(txt).not.toContain("OUTPUT:");
    expect(txt).not.toContain("ERROR:");
  });
});

describe("stop-on-failure behavior (pure logic)", () => {
  it("parseComputerNames returns correct count to drive batch creation", () => {
    const names = parseComputerNames("A\nB\nC");
    expect(names).toHaveLength(3);
  });

  it("stop-on-failure: remaining targets after a failure should be Skipped", () => {
    type TargetStatus = "Pending" | "Running" | "Completed" | "Failed" | "Skipped";
    const statuses: TargetStatus[] = ["Completed", "Failed", "Pending", "Pending"];
    const stopOnFailure = true;

    const result = statuses.map((s, i) => {
      if (!stopOnFailure) return s;
      const hasPriorFailure = statuses.slice(0, i).includes("Failed");
      if (hasPriorFailure && s === "Pending") return "Skipped" as TargetStatus;
      return s;
    });

    expect(result).toEqual(["Completed", "Failed", "Skipped", "Skipped"]);
  });

  it("stop-on-failure: does not skip if stopOnFailure is false", () => {
    type TargetStatus = "Pending" | "Running" | "Completed" | "Failed" | "Skipped";
    const statuses: TargetStatus[] = ["Completed", "Failed", "Pending", "Pending"];
    const stopOnFailure = false;

    const result = statuses.map((s, i) => {
      if (!stopOnFailure) return s;
      const hasPriorFailure = statuses.slice(0, i).includes("Failed");
      if (hasPriorFailure && s === "Pending") return "Skipped" as TargetStatus;
      return s;
    });

    expect(result).toEqual(["Completed", "Failed", "Pending", "Pending"]);
  });
});
