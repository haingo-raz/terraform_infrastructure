import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

const DAY_SECONDS = 86_400;

export interface SummaryRecord {
  name: string;
  url: string;
  indicator: string;
  description: string;
  components: { name: string; status: string }[];
  fetchedAt: string;
}

export interface IncidentRecord {
  id: string;
  createdAt: string;
  name: string;
  status: string;
  impact: string;
  startedAt: string;
  resolvedAt: string | null;
  url: string;
  components: string[];
}

export interface DayRecord {
  date: string;
  availability: number | null;
  downtimeMinutes: number;
  degradedMinutes: number;
  incidentCount: number;
}

export interface RunRecord {
  at: string;
  ok: string[];
  failed: { slug: string; error: string }[];
  durationMs: number;
}

export interface Store {
  upsertSummary(slug: string, summary: SummaryRecord): Promise<void>;
  putIncidents(slug: string, incidents: IncidentRecord[]): Promise<void>;
  putDays(slug: string, days: DayRecord[]): Promise<void>;
  putRun(run: RunRecord): Promise<void>;
  loadSummary(slug: string): Promise<SummaryRecord | null>;
  loadDays(slug: string): Promise<DayRecord[]>;
  loadIncidents(slug: string): Promise<IncidentRecord[]>;
  loadLastRun(): Promise<RunRecord | null>;
}

function serviceKey(slug: string): string {
  return `SERVICE#${slug}`;
}

function epochSeconds(ms = Date.now()): number {
  return Math.floor(ms / 1000);
}

export function makeStore(ddb: DynamoDBDocumentClient, table: string): Store {
  return {
    async upsertSummary(slug, summary) {
      await ddb.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: serviceKey(slug), sk: "SUMMARY" },
          // firstSeenAt is written only on the first run, then preserved.
          UpdateExpression:
            "SET #name = :name, #url = :url, #indicator = :indicator, #description = :description, components = :components, fetchedAt = :fetchedAt, firstSeenAt = if_not_exists(firstSeenAt, :fetchedAt)",
          ExpressionAttributeNames: {
            "#name": "name",
            "#url": "url",
            "#indicator": "indicator",
            "#description": "description",
          },
          ExpressionAttributeValues: {
            ":name": summary.name,
            ":url": summary.url,
            ":indicator": summary.indicator,
            ":description": summary.description,
            ":components": summary.components,
            ":fetchedAt": summary.fetchedAt,
          },
        }),
      );
    },

    async putIncidents(slug, incidents) {
      const ttl = epochSeconds() + 365 * DAY_SECONDS;
      for (const incident of incidents) {
        await ddb.send(
          new PutCommand({
            TableName: table,
            Item: {
              pk: serviceKey(slug),
              sk: `INCIDENT#${incident.createdAt}#${incident.id}`,
              ...incident,
              ttl,
            },
          }),
        );
      }
    },

    async putDays(slug, days) {
      const ttl = epochSeconds() + 90 * DAY_SECONDS;
      const updatedAt = new Date().toISOString();
      for (const day of days) {
        await ddb.send(
          new PutCommand({
            TableName: table,
            Item: {
              pk: serviceKey(slug),
              sk: `DAY#${day.date}`,
              ...day,
              updatedAt,
              ttl,
            },
          }),
        );
      }
    },

    async putRun(run) {
      const ttl = epochSeconds() + 30 * DAY_SECONDS;
      await ddb.send(
        new PutCommand({
          TableName: table,
          Item: { pk: "RUN", sk: run.at, ...run, ttl },
        }),
      );
    },

    async loadSummary(slug) {
      const out = await ddb.send(
        new GetCommand({
          TableName: table,
          Key: { pk: serviceKey(slug), sk: "SUMMARY" },
        }),
      );
      return (out.Item as SummaryRecord | undefined) ?? null;
    },

    async loadDays(slug) {
      const out = await ddb.send(
        new QueryCommand({
          TableName: table,
          KeyConditionExpression: "pk = :pk AND begins_with(sk, :prefix)",
          ExpressionAttributeValues: { ":pk": serviceKey(slug), ":prefix": "DAY#" },
          ScanIndexForward: false,
          Limit: 30,
        }),
      );
      const items = (out.Items as DayRecord[] | undefined) ?? [];
      // Queried newest-first for the Limit; the dashboard wants oldest-first.
      return items.reverse();
    },

    async loadIncidents(slug) {
      const out = await ddb.send(
        new QueryCommand({
          TableName: table,
          KeyConditionExpression: "pk = :pk AND begins_with(sk, :prefix)",
          ExpressionAttributeValues: { ":pk": serviceKey(slug), ":prefix": "INCIDENT#" },
          ScanIndexForward: false,
          Limit: 20,
        }),
      );
      return (out.Items as IncidentRecord[] | undefined) ?? [];
    },

    async loadLastRun() {
      const out = await ddb.send(
        new QueryCommand({
          TableName: table,
          KeyConditionExpression: "pk = :pk",
          ExpressionAttributeValues: { ":pk": "RUN" },
          ScanIndexForward: false,
          Limit: 1,
        }),
      );
      const items = (out.Items as RunRecord[] | undefined) ?? [];
      return items[0] ?? null;
    },
  };
}
