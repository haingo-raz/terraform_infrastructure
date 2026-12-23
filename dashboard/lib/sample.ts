import type { ServiceView, StatusResponse } from "./types";

// Development-only fixture so `npm run dev` shows a populated board before the
// API is deployed. StatusBoard imports this behind a NODE_ENV check, so a
// production build drops it.

const PROVIDERS: { slug: string; name: string; url: string }[] = [
  { slug: "openai", name: "OpenAI", url: "https://status.openai.com" },
  { slug: "claude", name: "Claude", url: "https://status.anthropic.com" },
  { slug: "github", name: "GitHub", url: "https://www.githubstatus.com" },
  { slug: "vercel", name: "Vercel", url: "https://www.vercel-status.com" },
];

function buildDays(seed: number): ServiceView["days"] {
  const days: ServiceView["days"] = [];
  const today = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    const date = d.toISOString().slice(0, 10);
    // A couple of deterministic dips so the strip is not all green.
    const dip = (i + seed) % 11 === 0;
    const downtimeMinutes = dip ? 25 + ((i * seed) % 40) : 0;
    const availability = Number((100 * (1 - downtimeMinutes / 1440)).toFixed(3));
    days.push({ date, availability, downtimeMinutes });
  }
  return days;
}

export function sampleStatus(): StatusResponse {
  const now = new Date().toISOString();
  const services: ServiceView[] = PROVIDERS.map((p, index) => {
    const days = buildDays(index + 1);
    const avg = days.reduce((sum, day) => sum + (day.availability ?? 0), 0) / days.length;
    return {
      slug: p.slug,
      name: p.name,
      url: p.url,
      indicator: index === 1 ? "minor" : "none",
      description: "All systems operational",
      components: [],
      availability30d: Number(avg.toFixed(3)),
      risk: index === 1 ? "Medium" : "Low",
      days,
      incidents:
        index === 1
          ? [
              {
                id: "sample-1",
                name: "Elevated error rates on API",
                status: "resolved",
                impact: "minor",
                startedAt: new Date(Date.now() - 86_400_000).toISOString(),
                resolvedAt: new Date(Date.now() - 82_800_000).toISOString(),
                url: p.url,
              },
            ]
          : [],
    };
  });

  return {
    generatedAt: now,
    lastRun: { at: now, okCount: 4, failedCount: 0 },
    services,
  };
}
