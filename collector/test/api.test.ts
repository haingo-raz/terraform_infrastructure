import { describe, it, expect, vi } from "vitest";

import { buildStatus, respond } from "../src/api";
import { PROVIDERS } from "../src/providers";
import type { Store, SummaryRecord, DayRecord, IncidentRecord, RunRecord } from "../src/store";

const summary: SummaryRecord = {
  name: "OpenAI",
  url: "https://status.openai.com",
  indicator: "none",
  description: "All Systems Operational",
  components: [{ name: "API", status: "operational" }],
  fetchedAt: "2026-12-23T00:00:00Z",
};

const days: DayRecord[] = [
  { date: "2026-12-22", availability: 100, downtimeMinutes: 0, degradedMinutes: 0, incidentCount: 0 },
  { date: "2026-12-23", availability: 99.5, downtimeMinutes: 7.2, degradedMinutes: 0, incidentCount: 1 },
];

const incidents: IncidentRecord[] = [
  {
    id: "abc",
    createdAt: "2026-12-23T01:00:00Z",
    name: "Elevated errors",
    status: "resolved",
    impact: "major",
    startedAt: "2026-12-23T01:00:00Z",
    resolvedAt: "2026-12-23T01:07:12Z",
    url: "https://stspg.io/x",
    components: ["API"],
  },
];

const lastRun: RunRecord = {
  at: "2026-12-23T06:00:00Z",
  ok: ["openai", "claude", "github", "vercel"],
  failed: [],
  durationMs: 1234,
};

function stubStore(): Store {
  return {
    upsertSummary: vi.fn(),
    putIncidents: vi.fn(),
    putDays: vi.fn(),
    putRun: vi.fn(),
    loadSummary: vi.fn().mockResolvedValue(summary),
    loadDays: vi.fn().mockResolvedValue(days),
    loadIncidents: vi.fn().mockResolvedValue(incidents),
    loadLastRun: vi.fn().mockResolvedValue(lastRun),
  };
}

describe("buildStatus", () => {
  it("assembles one view per provider with a derived risk label", async () => {
    const status = await buildStatus({ store: stubStore(), now: Date.parse("2026-12-23T12:00:00Z") });

    expect(status.services).toHaveLength(PROVIDERS.length);
    expect(status.lastRun).toEqual({ at: "2026-12-23T06:00:00Z", okCount: 4, failedCount: 0 });

    const view = status.services[0];
    expect(view.availability30d).toBeCloseTo(99.75, 2);
    expect(view.risk).toBe("Medium");
    expect(view.days).toHaveLength(2);
    expect(view.incidents[0].id).toBe("abc");
  });
});

describe("respond", () => {
  it("returns 200 with no-store caching on success", async () => {
    const result = await respond({ store: stubStore() });
    expect(result).toMatchObject({ statusCode: 200 });
    if (typeof result === "object" && result && "headers" in result) {
      expect(result.headers?.["cache-control"]).toBe("no-store");
    }
  });

  it("returns a generic 500 when the store throws", async () => {
    const store = stubStore();
    store.loadLastRun = vi.fn().mockRejectedValue(new Error("boom"));
    store.loadSummary = vi.fn().mockRejectedValue(new Error("boom"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await respond({ store });

    expect(result).toMatchObject({ statusCode: 500 });
    if (typeof result === "object" && result && "body" in result) {
      expect(String(result.body)).not.toContain("boom");
    }
    errorSpy.mockRestore();
  });
});
