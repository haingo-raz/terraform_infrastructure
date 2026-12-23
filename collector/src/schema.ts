import { z } from "zod";

const ComponentSchema = z.looseObject({
  name: z.string(),
  status: z.string(),
});

export const SummarySchema = z.looseObject({
  page: z.looseObject({
    name: z.string(),
    url: z.string(),
  }),
  status: z.looseObject({
    indicator: z.string(),
    description: z.string(),
  }),
  components: z.array(ComponentSchema).default([]),
});

export const IncidentSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  impact: z.string(),
  created_at: z.string(),
  updated_at: z.string().optional(),
  resolved_at: z.string().nullable().optional(), // null while open, absent on some feeds
  started_at: z.string().optional(), // absent on the OpenAI feed
  shortlink: z.string().optional(),
  components: z.array(ComponentSchema).optional(),
});

export const IncidentsSchema = z.looseObject({
  page: z.looseObject({
    name: z.string(),
    url: z.string(),
  }),
  incidents: z.array(IncidentSchema).default([]),
});

export type Summary = z.infer<typeof SummarySchema>;
export type Incidents = z.infer<typeof IncidentsSchema>;
export type Incident = z.infer<typeof IncidentSchema>;
export type Component = z.infer<typeof ComponentSchema>;
