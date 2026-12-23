// Mirrors the shape returned by GET /api/status (see collector/src/types.ts).
// The dashboard is a separate project, so the contract is duplicated here rather
// than imported across package boundaries.

export type Indicator = "none" | "minor" | "major" | "critical";
export type Risk = "Low" | "Medium" | "High" | "At risk" | "Unknown";

export interface DayAvailability {
  date: string;
  availability: number | null;
  downtimeMinutes: number;
}

export interface Incident {
  id: string;
  name: string;
  status: string;
  impact: string;
  startedAt: string;
  resolvedAt: string | null;
  url: string;
}

export interface ServiceView {
  slug: string;
  name: string;
  url: string;
  indicator: Indicator;
  description: string;
  components: { name: string; status: string }[];
  availability30d: number | null;
  risk: Risk;
  days: DayAvailability[];
  incidents: Incident[];
}

export interface StatusResponse {
  generatedAt: string;
  lastRun: { at: string; okCount: number; failedCount: number } | null;
  services: ServiceView[];
}
