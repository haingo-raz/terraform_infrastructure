"use client";

import { useEffect, useState } from "react";
import type { StatusResponse } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import ServiceCard from "./ServiceCard";

// In production the site and the API share one domain, so a relative path works.
// For `npm run dev` against a deployed API, set NEXT_PUBLIC_API_BASE in .env.local.
const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "";
const REFRESH_MS = 5 * 60 * 1000;

async function loadStatus(signal: AbortSignal): Promise<StatusResponse> {
  const res = await fetch(`${API_BASE}/api/status`, { signal, cache: "no-store" });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return (await res.json()) as StatusResponse;
}

export default function StatusBoard() {
  const [data, setData] = useState<StatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function refresh() {
      try {
        const next = await loadStatus(controller.signal);
        setData(next);
        setError(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        // Before the API is deployed, fall back to a sample so the page renders.
        if (process.env.NODE_ENV !== "production") {
          const { sampleStatus } = await import("@/lib/sample");
          setData(sampleStatus());
          setError(null);
          return;
        }
        setError(err instanceof Error ? err.message : "Could not load status");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    refresh();
    const timer = setInterval(refresh, REFRESH_MS);

    // Stop the timer and drop the in-flight request when the component unmounts.
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, []);

  if (loading) return <p className="state">Loading status…</p>;
  if (error && !data) return <p className="state state-error">Could not load status: {error}</p>;
  if (!data) return <p className="state">No data.</p>;

  return (
    <>
      <p className="meta">
        Updated {formatDateTime(data.generatedAt)}
        {data.lastRun
          ? ` · last collection ${formatDateTime(data.lastRun.at)} (${data.lastRun.okCount} ok, ${data.lastRun.failedCount} failed)`
          : ""}
      </p>

      <div className="board">
        {data.services.map((service) => (
          <ServiceCard key={service.slug} service={service} />
        ))}
      </div>
    </>
  );
}
