import type { Provider } from "./providers";

export const USER_AGENT = "ai-status-monitor/1.0 (portfolio project)";
export const FETCH_TIMEOUT_MS = 10_000;

export function summaryUrl(provider: Provider): string {
  return `${provider.baseUrl}/api/v2/summary.json`;
}

export function incidentsUrl(provider: Provider): string {
  return `${provider.baseUrl}/api/v2/incidents.json`;
}

export async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`GET ${url} failed with HTTP ${response.status}`);
  }

  return response.json();
}
