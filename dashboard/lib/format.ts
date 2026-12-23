import type { Indicator, Risk } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "99.956" -> "99.96%", null -> "—". */
export function formatAvailability(value: number | null): string {
  if (value === null) return "—";
  return `${value.toFixed(2)}%`;
}

/** Minutes of downtime as a short human string. */
export function formatDowntime(minutes: number): string {
  if (minutes <= 0) return "No downtime";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function indicatorLabel(indicator: Indicator): string {
  switch (indicator) {
    case "none":
      return "Operational";
    case "minor":
      return "Minor issues";
    case "major":
      return "Major outage";
    case "critical":
      return "Critical outage";
  }
}

/** Turn a risk label into a CSS-class-safe slug: "At risk" -> "at-risk". */
export function riskSlug(risk: Risk): string {
  return risk.toLowerCase().replace(/\s+/g, "-");
}

/** "2026-12-23" -> "Dec 23". Parsed by hand so it never shifts with the timezone. */
export function formatDate(date: string): string {
  const [, month, day] = date.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

/** An ISO timestamp as a fixed UTC string, or "Never" when there is none. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown";
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
