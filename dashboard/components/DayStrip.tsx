import type { DayAvailability } from "@/lib/types";
import { formatAvailability, formatDate, formatDowntime } from "@/lib/format";

function barClass(day: DayAvailability): string {
  if (day.availability === null) return "day day-unknown";
  if (day.availability >= 99.9) return "day day-ok";
  if (day.availability >= 99) return "day day-warn";
  return "day day-bad";
}

export default function DayStrip({ days }: { days: DayAvailability[] }) {
  return (
    <div className="day-strip" role="img" aria-label="Daily availability for the last 30 days">
      {days.map((day) => (
        <span
          key={day.date}
          className={barClass(day)}
          title={`${formatDate(day.date)}: ${formatAvailability(day.availability)} (${formatDowntime(
            day.downtimeMinutes,
          )})`}
        />
      ))}
    </div>
  );
}
