import { describe, it, expect } from "vitest";
import {
  formatAvailability,
  formatDowntime,
  indicatorLabel,
  riskSlug,
  formatDate,
  formatDateTime,
} from "./format";

describe("formatAvailability", () => {
  it("shows a dash when there is no data", () => {
    expect(formatAvailability(null)).toBe("—");
  });

  it("rounds to two decimals", () => {
    expect(formatAvailability(100)).toBe("100.00%");
    expect(formatAvailability(99.956)).toBe("99.96%");
  });
});

describe("formatDowntime", () => {
  it("handles zero and negatives", () => {
    expect(formatDowntime(0)).toBe("No downtime");
    expect(formatDowntime(-5)).toBe("No downtime");
  });

  it("shows minutes under an hour", () => {
    expect(formatDowntime(30)).toBe("30 min");
  });

  it("shows whole hours", () => {
    expect(formatDowntime(60)).toBe("1 h");
  });

  it("shows hours and minutes", () => {
    expect(formatDowntime(125)).toBe("2 h 5 min");
  });
});

describe("indicatorLabel", () => {
  it("maps each indicator", () => {
    expect(indicatorLabel("none")).toBe("Operational");
    expect(indicatorLabel("minor")).toBe("Minor issues");
    expect(indicatorLabel("major")).toBe("Major outage");
    expect(indicatorLabel("critical")).toBe("Critical outage");
  });
});

describe("riskSlug", () => {
  it("lowercases and hyphenates", () => {
    expect(riskSlug("Low")).toBe("low");
    expect(riskSlug("At risk")).toBe("at-risk");
  });
});

describe("formatDate", () => {
  it("formats an ISO date without timezone drift", () => {
    expect(formatDate("2026-12-23")).toBe("Dec 23");
    expect(formatDate("2026-01-01")).toBe("Jan 1");
  });
});

describe("formatDateTime", () => {
  it("returns Never for null", () => {
    expect(formatDateTime(null)).toBe("Never");
  });

  it("formats an ISO timestamp as UTC", () => {
    expect(formatDateTime("2026-12-23T06:00:00.000Z")).toBe("2026-12-23 06:00 UTC");
  });

  it("returns Unknown for an unparseable value", () => {
    expect(formatDateTime("not-a-date")).toBe("Unknown");
  });
});
