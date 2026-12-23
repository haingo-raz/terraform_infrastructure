import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { collect } from "../src/collector";
import { PROVIDERS } from "../src/providers";
import type { Store } from "../src/store";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const readFixture = (name: string) => JSON.parse(readFileSync(join(fixturesDir, name), "utf8"));

function fakeStore(): Store {
  return {
    upsertSummary: vi.fn().mockResolvedValue(undefined),
    putIncidents: vi.fn().mockResolvedValue(undefined),
    putDays: vi.fn().mockResolvedValue(undefined),
    putRun: vi.fn().mockResolvedValue(undefined),
    loadSummary: vi.fn(),
    loadDays: vi.fn(),
    loadIncidents: vi.fn(),
    loadLastRun: vi.fn(),
  };
}

// Serve the matching fixture based on which provider and endpoint the URL names.
function fixtureFetch(url: string): Promise<unknown> {
  const provider = PROVIDERS.find((p) => url.startsWith(p.baseUrl));
  if (!provider) throw new Error(`no provider for ${url}`);
  const kind = url.endsWith("summary.json") ? "summary" : "incidents";
  return Promise.resolve(readFixture(`${provider.slug}.${kind}.json`));
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("collect", () => {
  it("writes every provider and records a run when all succeed", async () => {
    const store = fakeStore();
    const run = await collect({ store, fetchJson: fixtureFetch, now: Date.now() });

    expect(run.ok.sort()).toEqual(PROVIDERS.map((p) => p.slug).sort());
    expect(run.failed).toEqual([]);
    expect(store.upsertSummary).toHaveBeenCalledTimes(PROVIDERS.length);
    expect(store.putDays).toHaveBeenCalledTimes(PROVIDERS.length);
    expect(store.putRun).toHaveBeenCalledTimes(1);
  });

  it("records a failure for one bad feed but still writes the others and the run", async () => {
    const store = fakeStore();
    const fetchWithOneFailure = (url: string) => {
      if (url.startsWith("https://status.openai.com")) {
        return Promise.reject(new Error("timeout"));
      }
      return fixtureFetch(url);
    };

    const run = await collect({ store, fetchJson: fetchWithOneFailure, now: Date.now() });

    expect(run.ok).not.toContain("openai");
    expect(run.ok).toHaveLength(PROVIDERS.length - 1);
    expect(run.failed).toEqual([{ slug: "openai", error: "timeout" }]);
    expect(store.putRun).toHaveBeenCalledTimes(1);
  });
});
