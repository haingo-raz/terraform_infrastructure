"use client";

import { useState } from "react";
import type { Incident } from "@/lib/types";
import { formatDateTime } from "@/lib/format";

const MAX_INCIDENTS = 20;

export default function IncidentList({ incidents }: { incidents: Incident[] }) {
  const [open, setOpen] = useState(false);

  if (incidents.length === 0) {
    return <p className="incidents-empty">No incidents in the last 30 days.</p>;
  }

  const shown = incidents.slice(0, MAX_INCIDENTS);

  return (
    <div className="incidents">
      <button type="button" className="incidents-toggle" onClick={() => setOpen((v) => !v)}>
        {open ? "Hide" : "Show"} {incidents.length} incident
        {incidents.length === 1 ? "" : "s"}
      </button>

      {open && (
        <ul className="incident-list">
          {shown.map((incident) => (
            <li key={incident.id} className="incident">
              <a href={incident.url} target="_blank" rel="noreferrer">
                {incident.name}
              </a>
              <span className={`incident-impact impact-${incident.impact}`}>{incident.impact}</span>
              <span className="incident-time">
                {formatDateTime(incident.startedAt)} &rarr; {formatDateTime(incident.resolvedAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
