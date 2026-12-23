export interface Interval {
  start: number;
  end: number;
}

export interface IncidentInput {
  impact: string;
  startedAt: number;
  resolvedAt: number | null;
}

export interface DayAvailability {
  date: string;
  availability: number | null;
  downtimeMinutes: number;
  degradedMinutes: number;
}

export type Risk = "Low" | "Medium" | "High" | "At risk" | "Unknown";

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTES_PER_DAY = 1440;

const DOWNTIME_IMPACTS = new Set(["major", "critical"]);
const DEGRADED_IMPACTS = new Set(["minor"]);

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

function utcDayStart(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function toDateString(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function mergeIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const last = merged[merged.length - 1];
    if (current.start <= last.end) {
      last.end = Math.max(last.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }
  return merged;
}

function minutesInDay(
  incidents: IncidentInput[],
  impacts: Set<string>,
  dayStart: number,
  nowMs: number,
): number {
  const dayEnd = dayStart + DAY_MS;
  const clipped: Interval[] = [];
  for (const incident of incidents) {
    if (!impacts.has(incident.impact)) continue;
    const start = Math.max(incident.startedAt, dayStart);
    const end = Math.min(incident.resolvedAt ?? nowMs, dayEnd);
    if (end > start) clipped.push({ start, end });
  }
  const totalMs = mergeIntervals(clipped).reduce((sum, i) => sum + (i.end - i.start), 0);
  return totalMs / 60_000;
}

export function dayDowntime(
  incidents: IncidentInput[],
  dayStart: number,
  nowMs: number,
): { downtimeMinutes: number; degradedMinutes: number } {
  return {
    downtimeMinutes: minutesInDay(incidents, DOWNTIME_IMPACTS, dayStart, nowMs),
    degradedMinutes: minutesInDay(incidents, DEGRADED_IMPACTS, dayStart, nowMs),
  };
}

export function buildDays(
  incidents: IncidentInput[],
  nowMs: number,
  days = 30,
  coverageStart: number | null = null,
): DayAvailability[] {
  const todayStart = utcDayStart(nowMs);
  const result: DayAvailability[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const dayStart = todayStart - offset * DAY_MS;
    const { downtimeMinutes, degradedMinutes } = dayDowntime(incidents, dayStart, nowMs);
    const hasData = coverageStart === null || dayStart + DAY_MS > coverageStart;
    result.push({
      date: toDateString(dayStart),
      availability: hasData
        ? round3(clampPercent(100 * (1 - downtimeMinutes / MINUTES_PER_DAY)))
        : null,
      downtimeMinutes: round3(downtimeMinutes),
      degradedMinutes: round3(degradedMinutes),
    });
  }
  return result;
}

export function overallAvailability(days: DayAvailability[]): number | null {
  const values = days
    .map((d) => d.availability)
    .filter((v): v is number => v !== null);
  if (values.length === 0) return null;
  return round3(values.reduce((a, b) => a + b, 0) / values.length);
}

export function riskLabel(indicator: string, availability30d: number | null): Risk {
  if (indicator !== "none") return "At risk";
  if (availability30d === null) return "Unknown";
  if (availability30d >= 99.9) return "Low";
  if (availability30d >= 99) return "Medium";
  return "High";
}
