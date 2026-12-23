export interface StatusResponse {
  generatedAt: string;
  lastRun: { at: string; okCount: number; failedCount: number } | null;
  services: ServiceView[];
}

export interface ServiceView {
  slug: string;
  name: string;
  url: string;
  indicator: "none" | "minor" | "major" | "critical";
  description: string;
  components: { name: string; status: string }[];
  availability30d: number | null;
  risk: "Low" | "Medium" | "High" | "At risk" | "Unknown";
  days: { date: string; availability: number | null; downtimeMinutes: number }[];
  incidents: {
    id: string;
    name: string;
    status: string;
    impact: string;
    startedAt: string;
    resolvedAt: string | null;
    url: string;
  }[];
}
