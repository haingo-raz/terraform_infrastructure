import { describe, it, expect } from "vitest";

import {
  mergeIntervals,
  dayDowntime,
  buildDays,
  overallAvailability,
  riskLabel,
  type IncidentInput,
} from "../src/compute";

const DAY_MS = 24 * 60 * 60 * 1000;
const dec20 = Date.UTC(2026, 11, 20);
const dec21 = dec20 + DAY_MS;
const at = (iso: string) => Date.parse(iso);

describe("mergeIntervals", () => {
  it("merges overlapping and touching intervals, keeps disjoint ones", () => {
    expect(
      mergeIntervals([
        { start: 0, end: 10 },
        { start: 5, end: 15 },
        { start: 15, end: 20 },
        { start: 30, end: 40 },
      ]),
    ).toEqual([
      { start: 0, end: 20 },
      { start: 30, end: 40 },
    ]);
  });

  it("returns empty for no intervals", () => {
    expect(mergeIntervals([])).toEqual([]);
  });
});

describe("dayDowntime", () => {
  const now = at("2026-12-21T00:30:00Z");

  it("no incidents means no downtime", () => {
    expect(dayDowntime([], dec20, now)).toEqual({ downtimeMinutes: 0, degradedMinutes: 0 });
  });

  it("counts one major incident inside the day", () => {
    const incidents: IncidentInput[] = [
      { impact: "major", startedAt: at("2026-12-20T02:00:00Z"), resolvedAt: at("2026-12-20T03:00:00Z") },
    ];
    expect(dayDowntime(incidents, dec20, now).downtimeMinutes).toBe(60);
  });

  it("splits an incident that crosses midnight across both days", () => {
    const incidents: IncidentInput[] = [
      { impact: "critical", startedAt: at("2026-12-20T23:00:00Z"), resolvedAt: at("2026-12-21T01:00:00Z") },
    ];
    expect(dayDowntime(incidents, dec20, now).downtimeMinutes).toBe(60);
    expect(dayDowntime(incidents, dec21, now).downtimeMinutes).toBe(60);
  });

  it("does not double-count two overlapping incidents", () => {
    const incidents: IncidentInput[] = [
      { impact: "major", startedAt: at("2026-12-20T02:00:00Z"), resolvedAt: at("2026-12-20T03:00:00Z") },
      { impact: "critical", startedAt: at("2026-12-20T02:30:00Z"), resolvedAt: at("2026-12-20T03:30:00Z") },
    ];
    expect(dayDowntime(incidents, dec20, now).downtimeMinutes).toBe(90);
  });

  it("clips an unresolved incident to now", () => {
    const incidents: IncidentInput[] = [
      { impact: "major", startedAt: at("2026-12-20T23:00:00Z"), resolvedAt: null },
    ];
    // Open from 23:00; clipped to end of Dec 20 => 60 minutes that day.
    expect(dayDowntime(incidents, dec20, now).downtimeMinutes).toBe(60);
  });

  it("treats a minor incident as degraded, not downtime", () => {
    const incidents: IncidentInput[] = [
      { impact: "minor", startedAt: at("2026-12-20T02:00:00Z"), resolvedAt: at("2026-12-20T03:00:00Z") },
    ];
    expect(dayDowntime(incidents, dec20, now)).toEqual({ downtimeMinutes: 0, degradedMinutes: 60 });
  });
});

describe("buildDays", () => {
  const now = at("2026-12-21T12:00:00Z");

  it("returns `days` entries, oldest first, newest last", () => {
    const days = buildDays([], now, 30);
    expect(days).toHaveLength(30);
    expect(days[0].date < days[29].date).toBe(true);
    expect(days[29].date).toBe("2026-12-21");
  });

  it("reports 100% availability on a day with no incidents", () => {
    const days = buildDays([], now, 3);
    expect(days.every((d) => d.availability === 100)).toBe(true);
  });

  it("marks days before coverage as null", () => {
    const coverageStart = at("2026-12-20T00:00:00Z");
    const days = buildDays([], now, 5, coverageStart);
    expect(days[0].availability).toBeNull();
    expect(days[days.length - 1].availability).toBe(100);
  });
});

describe("overallAvailability", () => {
  it("averages the days that have data, ignoring null days", () => {
    const days = buildDays([], now0(), 2);
    expect(overallAvailability(days)).toBe(100);
  });

  it("returns null when no day has data", () => {
    expect(overallAvailability([{ date: "2026-12-20", availability: null, downtimeMinutes: 0, degradedMinutes: 0 }])).toBeNull();
  });
});

describe("riskLabel", () => {
  it("is At risk whenever the provider is currently degraded", () => {
    expect(riskLabel("minor", 100)).toBe("At risk");
  });
  it("maps availability to Low / Medium / High when not degraded", () => {
    expect(riskLabel("none", 99.95)).toBe("Low");
    expect(riskLabel("none", 99.5)).toBe("Medium");
    expect(riskLabel("none", 98)).toBe("High");
  });
  it("is Unknown with no data", () => {
    expect(riskLabel("none", null)).toBe("Unknown");
  });
});

function now0() {
  return Date.UTC(2026, 11, 21, 12);
}
