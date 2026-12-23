import type { APIGatewayProxyResultV2 } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

import { PROVIDERS, type Provider } from "./providers";
import { makeStore, type Store } from "./store";
import { overallAvailability, riskLabel } from "./compute";
import { normalizeIndicator } from "./normalize";
import type { StatusResponse, ServiceView } from "./types";

export interface ApiDeps {
  store: Store;
  now?: number;
}

const JSON_HEADERS = {
  "content-type": "application/json",
  "cache-control": "no-store",
};

async function buildServiceView(provider: Provider, store: Store): Promise<ServiceView> {
  const [summary, days, incidents] = await Promise.all([
    store.loadSummary(provider.slug),
    store.loadDays(provider.slug),
    store.loadIncidents(provider.slug),
  ]);

  const availability30d = overallAvailability(days);
  const indicator = normalizeIndicator(summary?.indicator ?? "none");

  return {
    slug: provider.slug,
    name: summary?.name ?? provider.name,
    url: summary?.url ?? provider.baseUrl,
    indicator,
    description: summary?.description ?? "",
    components: summary?.components ?? [],
    availability30d,
    risk: riskLabel(indicator, availability30d),
    days: days.map((d) => ({
      date: d.date,
      availability: d.availability,
      downtimeMinutes: d.downtimeMinutes,
    })),
    incidents: incidents.map((i) => ({
      id: i.id,
      name: i.name,
      status: i.status,
      impact: i.impact,
      startedAt: i.startedAt,
      resolvedAt: i.resolvedAt,
      url: i.url,
    })),
  };
}

export async function buildStatus(deps: ApiDeps): Promise<StatusResponse> {
  const services = await Promise.all(PROVIDERS.map((p) => buildServiceView(p, deps.store)));
  const lastRun = await deps.store.loadLastRun();
  return {
    generatedAt: new Date(deps.now ?? Date.now()).toISOString(),
    lastRun: lastRun
      ? { at: lastRun.at, okCount: lastRun.ok.length, failedCount: lastRun.failed.length }
      : null,
    services,
  };
}

export async function respond(deps: ApiDeps): Promise<APIGatewayProxyResultV2> {
  try {
    const body = await buildStatus(deps);
    return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify(body) };
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return { statusCode: 500, headers: JSON_HEADERS, body: JSON.stringify({ error: "internal error" }) };
  }
}

export async function handler(): Promise<APIGatewayProxyResultV2> {
  const table = process.env.TABLE_NAME;
  if (!table) {
    return respond({ store: brokenStore("TABLE_NAME is not set") });
  }
  const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  return respond({ store: makeStore(ddb, table) });
}

function brokenStore(message: string): Store {
  const fail = async (): Promise<never> => {
    throw new Error(message);
  };
  return {
    upsertSummary: fail,
    putIncidents: fail,
    putDays: fail,
    putRun: fail,
    loadSummary: fail,
    loadDays: fail,
    loadIncidents: fail,
    loadLastRun: fail,
  };
}
