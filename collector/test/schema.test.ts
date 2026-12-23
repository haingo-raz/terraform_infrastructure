import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, it, expect } from "vitest";

import { PROVIDERS } from "../src/providers";
import { summaryUrl, incidentsUrl } from "../src/fetch";
import { SummarySchema, IncidentsSchema } from "../src/schema";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function loadFixture(name: string): unknown {
  return JSON.parse(readFileSync(join(fixturesDir, name), "utf8"));
}

describe("fetch URL builders", () => {
  it("builds the Statuspage endpoints for every provider", () => {
    for (const provider of PROVIDERS) {
      expect(summaryUrl(provider)).toBe(`${provider.baseUrl}/api/v2/summary.json`);
      expect(incidentsUrl(provider)).toBe(`${provider.baseUrl}/api/v2/incidents.json`);
    }
  });
});

describe("SummarySchema", () => {
  for (const provider of PROVIDERS) {
    it(`parses ${provider.slug}.summary.json`, () => {
      const result = SummarySchema.safeParse(loadFixture(`${provider.slug}.summary.json`));
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status.indicator).toBeTypeOf("string");
        expect(Array.isArray(result.data.components)).toBe(true);
      }
    });
  }
});

describe("IncidentsSchema", () => {
  for (const provider of PROVIDERS) {
    it(`parses ${provider.slug}.incidents.json`, () => {
      const result = IncidentsSchema.safeParse(loadFixture(`${provider.slug}.incidents.json`));
      expect(result.success).toBe(true);
      if (result.success) {
        expect(Array.isArray(result.data.incidents)).toBe(true);
        for (const incident of result.data.incidents) {
          expect(incident.id).toBeTypeOf("string");
          expect(incident.impact).toBeTypeOf("string");
          expect(incident.created_at).toBeTypeOf("string");
        }
      }
    });
  }
});
