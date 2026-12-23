import type { Summary, Incidents, Incident } from "./schema";
import type { SummaryRecord, IncidentRecord } from "./store";
import type { IncidentInput } from "./compute";

const KNOWN_INDICATORS = new Set(["none", "minor", "major", "critical"]);

export type Indicator = "none" | "minor" | "major" | "critical";

export function normalizeIndicator(indicator: string): Indicator {
  return (KNOWN_INDICATORS.has(indicator) ? indicator : "none") as Indicator;
}

export function toSummaryRecord(summary: Summary, fetchedAt: string): SummaryRecord {
  return {
    name: summary.page.name,
    url: summary.page.url,
    indicator: normalizeIndicator(summary.status.indicator),
    description: summary.status.description,
    components: summary.components.map((c) => ({ name: c.name, status: c.status })),
    fetchedAt,
  };
}

export function toIncidentRecords(incidents: Incidents): IncidentRecord[] {
  return incidents.incidents.map((i) => toIncidentRecord(i, incidents.page.url));
}

function toIncidentRecord(incident: Incident, pageUrl: string): IncidentRecord {
  return {
    id: incident.id,
    createdAt: incident.created_at,
    name: incident.name,
    status: incident.status,
    impact: incident.impact,
    startedAt: incident.started_at ?? incident.created_at,
    resolvedAt: incident.resolved_at ?? null,
    url: incident.shortlink ?? pageUrl,
    components: (incident.components ?? []).map((c) => c.name),
  };
}

export function toIncidentInputs(incidents: Incidents): IncidentInput[] {
  return incidents.incidents.map((i) => ({
    impact: i.impact,
    startedAt: Date.parse(i.started_at ?? i.created_at),
    resolvedAt: i.resolved_at ? Date.parse(i.resolved_at) : null,
  }));
}
