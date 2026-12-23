import { describe, it, expect } from "vitest";
import {
  type DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

import { makeStore, type SummaryRecord, type IncidentRecord } from "../src/store";

interface Recorded {
  name: string;
  input: Record<string, unknown>;
}

function fakeDdb(responder: (cmd: unknown) => unknown = () => ({})) {
  const sent: Recorded[] = [];
  const ddb = {
    send(cmd: { constructor: { name: string }; input: Record<string, unknown> }) {
      sent.push({ name: cmd.constructor.name, input: cmd.input });
      return Promise.resolve(responder(cmd));
    },
  };
  return { ddb: ddb as unknown as DynamoDBDocumentClient, sent };
}

const summary: SummaryRecord = {
  name: "OpenAI",
  url: "https://status.openai.com",
  indicator: "none",
  description: "All Systems Operational",
  components: [{ name: "API", status: "operational" }],
  fetchedAt: "2026-12-23T00:00:00Z",
};

describe("makeStore writes", () => {
  it("upsertSummary uses UpdateCommand with if_not_exists on firstSeenAt", async () => {
    const { ddb, sent } = fakeDdb();
    await makeStore(ddb, "T").upsertSummary("openai", summary);
    expect(sent).toHaveLength(1);
    expect(sent[0].name).toBe(UpdateCommand.name);
    expect(sent[0].input.Key).toEqual({ pk: "SERVICE#openai", sk: "SUMMARY" });
    expect(String(sent[0].input.UpdateExpression)).toContain("if_not_exists(firstSeenAt, :fetchedAt)");
  });

  it("putIncidents writes one PutCommand per incident keyed by createdAt and id", async () => {
    const { ddb, sent } = fakeDdb();
    const incidents: IncidentRecord[] = [
      {
        id: "abc",
        createdAt: "2026-12-20T01:00:00Z",
        name: "Outage",
        status: "resolved",
        impact: "major",
        startedAt: "2026-12-20T01:00:00Z",
        resolvedAt: "2026-12-20T02:00:00Z",
        url: "https://stspg.io/x",
        components: ["API"],
      },
    ];
    await makeStore(ddb, "T").putIncidents("openai", incidents);
    expect(sent).toHaveLength(1);
    expect(sent[0].name).toBe(PutCommand.name);
    const item = sent[0].input.Item as Record<string, unknown>;
    expect(item.sk).toBe("INCIDENT#2026-12-20T01:00:00Z#abc");
    expect(item.ttl).toBeTypeOf("number");
  });
});

describe("makeStore reads", () => {
  it("loadDays queries with begins_with, descending, and returns oldest-first", async () => {
    const { ddb, sent } = fakeDdb(() => ({ Items: [{ date: "2026-12-23" }, { date: "2026-12-22" }] }));
    const days = await makeStore(ddb, "T").loadDays("openai");
    expect(sent[0].name).toBe(QueryCommand.name);
    expect(sent[0].input.ScanIndexForward).toBe(false);
    expect(String(sent[0].input.KeyConditionExpression)).toContain("begins_with(sk, :prefix)");
    expect(days.map((d) => d.date)).toEqual(["2026-12-22", "2026-12-23"]);
  });

  it("loadSummary returns null when the item is missing", async () => {
    const { ddb } = fakeDdb(() => ({}));
    expect(await makeStore(ddb, "T").loadSummary("openai")).toBeNull();
  });

  it("loadLastRun returns the single newest run", async () => {
    const { ddb, sent } = fakeDdb(() => ({ Items: [{ at: "2026-12-23T06:00:00Z", ok: [], failed: [] }] }));
    const run = await makeStore(ddb, "T").loadLastRun();
    expect(sent[0].input.Limit).toBe(1);
    expect(run?.at).toBe("2026-12-23T06:00:00Z");
  });
});
