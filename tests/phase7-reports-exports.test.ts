import { describe, expect, it } from "vitest";
import {
  buildCsvDocument,
  escapeCsvCell,
  sanitizeExportFilename,
} from "@/lib/services/export";
import { buildDeterministicEventReportMarkdown } from "@/lib/services/report-builder";

describe("Phase 7 Deterministic Reports & Safe CSV Exports", () => {
  it("builds accurate Markdown progress reports from event, task, and blocker records", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    const result = buildDeterministicEventReportMarkdown({
      clubName: "Nova Makers Club",
      event: {
        title: "Winter Robotics Expo",
        category: "Technical",
        starts_at: "2026-12-20T10:00:00Z",
        venue: "Main Auditorium",
        status: "active",
      },
      tasks: [
        {
          id: "t1",
          title: "Confirm Judge Panel",
          status: "completed",
          priority: "high",
          due_date: "2026-12-10T10:00:00Z",
          assigneeName: "Aarav Sharma",
        },
        {
          id: "t2",
          title: "Print Booth Banners",
          status: "in_progress",
          priority: "urgent",
          due_date: "2026-12-11T10:00:00Z", // overdue
          assigneeName: "Priya Nair",
        },
      ],
      blockers: [
        {
          title: "Power Strip Requisition",
          urgency: "critical",
          status: "open",
        },
      ],
      now,
    });

    expect(result.health.healthStatus).toBe("at_risk");
    expect(result.health.completionPercentage).toBe(50);
    expect(result.markdown).toContain("# Event Progress Report: Winter Robotics Expo");
    expect(result.markdown).toContain("**At Risk**");
    expect(result.markdown).toContain("Print Booth Banners");
    expect(result.markdown).toContain("Power Strip Requisition");
  });

  it("neutralizes spreadsheet formula injection in CSV cells", () => {
    expect(escapeCsvCell("=cmd|' /C calc'!A0")).toBe(`"'=cmd|' /C calc'!A0"`);
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe(`"'+SUM(A1:A2)"`);
    expect(escapeCsvCell('Hello, "World"')).toBe(`"Hello, ""World"""`);

    const csv = buildCsvDocument(["Title", "Notes"], [["Task 1", "@risk"]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'@risk"`);
  });

  it("sanitizes export filenames safely", () => {
    expect(sanitizeExportFilename("../My Club / Report!!", "csv")).toBe(
      "my-club-report.csv"
    );
  });
});
