import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

import { PROVIDERS, type Provider } from "./providers";
import { fetchJson, summaryUrl, incidentsUrl } from "./fetch";
import { SummarySchema, IncidentsSchema } from "./schema";
import { buildDays } from "./compute";
import { makeStore, type Store, type RunRecord, type DayRecord } from "./store";
import { toSummaryRecord, toIncidentRecords, toIncidentInputs } from "./normalize";

export interface CollectDeps {
  store: Store;
  fetchJson: (url: string) => Promise<unknown>;
  now?: number;
}

function countForDay(startedAtMs: number[], date: string): number {
  return startedAtMs.filter((ms) => new Date(ms).toISOString().slice(0, 10) === date).length;
}

async function collectProvider(provider: Provider, deps: CollectDeps): Promise<void> {
  const now = deps.now ?? Date.now();
  const fetchedAt = new Date(now).toISOString();

  const summary = SummarySchema.parse(await deps.fetchJson(summaryUrl(provider)));
  const incidents = IncidentsSchema.parse(await deps.fetchJson(incidentsUrl(provider)));

  const incidentInputs = toIncidentInputs(incidents);
  const startedAtMs = incidentInputs.map((i) => i.startedAt);
  const dayRecords: DayRecord[] = buildDays(incidentInputs, now, 30).map((day) => ({
    date: day.date,
    availability: day.availability,
    downtimeMinutes: day.downtimeMinutes,
    degradedMinutes: day.degradedMinutes,
    incidentCount: countForDay(startedAtMs, day.date),
  }));

  await deps.store.upsertSummary(provider.slug, toSummaryRecord(summary, fetchedAt));
  await deps.store.putIncidents(provider.slug, toIncidentRecords(incidents));
  await deps.store.putDays(provider.slug, dayRecords);
}

export async function collect(deps: CollectDeps): Promise<RunRecord> {
  const start = deps.now ?? Date.now();
  const results = await Promise.allSettled(PROVIDERS.map((p) => collectProvider(p, deps)));

  const ok: string[] = [];
  const failed: { slug: string; error: string }[] = [];
  results.forEach((result, i) => {
    const slug = PROVIDERS[i].slug;
    if (result.status === "fulfilled") {
      ok.push(slug);
      console.log(JSON.stringify({ provider: slug, ok: true }));
    } else {
      const error =
        result.reason instanceof Error ? result.reason.message : String(result.reason);
      failed.push({ slug, error });
      console.log(JSON.stringify({ provider: slug, ok: false, error }));
    }
  });

  const run: RunRecord = {
    at: new Date(start).toISOString(),
    ok,
    failed,
    durationMs: Date.now() - start,
  };
  await deps.store.putRun(run);
  return run;
}

export async function handler(): Promise<RunRecord> {
  const table = process.env.TABLE_NAME;
  if (!table) throw new Error("TABLE_NAME is not set");

  const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  const run = await collect({ store: makeStore(ddb, table), fetchJson });

  // Fail the invocation only if every provider failed, so CloudWatch alarms fire
  // on a total outage but not on one flaky feed.
  if (run.ok.length === 0) throw new Error("all providers failed");
  return run;
}
