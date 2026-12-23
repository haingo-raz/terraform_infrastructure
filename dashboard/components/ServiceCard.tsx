import type { ServiceView } from "@/lib/types";
import { formatAvailability, indicatorLabel, riskSlug } from "@/lib/format";
import DayStrip from "./DayStrip";
import IncidentList from "./IncidentList";

export default function ServiceCard({ service }: { service: ServiceView }) {
  return (
    <section className="card">
      <header className="card-head">
        <h2 className="card-title">
          <a href={service.url} target="_blank" rel="noreferrer">
            {service.name}
          </a>
        </h2>
        <span className={`badge indicator-${service.indicator}`}>
          {indicatorLabel(service.indicator)}
        </span>
      </header>

      <div className="card-stats">
        <div>
          <span className="stat-value">{formatAvailability(service.availability30d)}</span>
          <span className="stat-label">30-day uptime</span>
        </div>
        <div>
          <span className={`badge risk-${riskSlug(service.risk)}`}>{service.risk}</span>
          <span className="stat-label">risk</span>
        </div>
      </div>

      <DayStrip days={service.days} />

      <IncidentList incidents={service.incidents} />
    </section>
  );
}
