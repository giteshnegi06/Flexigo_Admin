import { BedDouble, Check, Globe, Hourglass, Lock } from "lucide-react";
import { imgSrc, type Block, type Stay, type StaysData } from "../lib/api";
import { addDays, daysBetween, fmt, isWeekend, nowIst } from "../lib/dates";

// The stay timeline: one row per property, one column per day, and each guest's stay as a pill from
// check-in (2 pm) to check-out (11 am). A line marks right now. Used on Overview and on the Calendar page,
// where the day cells can also be tapped to pick nights to block.

export type BarKind = "stay" | "past" | "pending" | "airbnb" | "booking" | "manual";
export type Bar = { key: string; homeId: number; from: string; to: string; kind: BarKind; label: string; stay?: Stay; block?: Block };

const CHECK_IN = 14 / 24;
const CHECK_OUT = 11 / 24;

export const barStyle: Record<BarKind, { pill: string; dot: string; icon: typeof Check; name: string }> = {
  stay: { pill: "bg-forest text-white", dot: "bg-white/15", icon: BedDouble, name: "Booked stay" },
  past: { pill: "bg-[#dedfda] text-ink/75", dot: "bg-white/70", icon: Check, name: "Stayed" },
  pending: { pill: "bg-white text-ink ring-1 ring-[#d6d3cc]", dot: "bg-canvas", icon: Hourglass, name: "Enquiry, not confirmed" },
  airbnb: { pill: "bg-rose-700 text-white", dot: "bg-white/15", icon: Globe, name: "Airbnb booking" },
  booking: { pill: "bg-forest-soft text-white", dot: "bg-white/15", icon: BedDouble, name: "Direct booking" },
  manual: {
    pill: "text-ink ring-1 ring-[#d6d3cc] bg-[repeating-linear-gradient(135deg,#f3f2ee_0_6px,#e7e6e1_6px_12px)]",
    dot: "bg-white",
    icon: Lock,
    name: "Blocked by you",
  },
};

/** Turns stays and blocked nights into timeline bars. Blocks that sit inside a booked stay are left out. */
export function toBars(data: StaysData): Bar[] {
  const bars: Bar[] = data.stays.map((s) => ({
    key: `s${s.id}`,
    homeId: s.homeId,
    from: s.checkIn,
    to: s.checkOut,
    kind: s.status !== "booked" ? "pending" : s.checkOut <= data.today ? "past" : "stay",
    label: s.name,
    stay: s,
  }));
  const booked = data.stays.filter((s) => s.status === "booked");
  for (const b of data.blocks) {
    if (booked.some((s) => s.homeId === b.homeId && s.checkIn <= b.from && s.checkOut >= b.to)) continue;
    const label = b.source === "airbnb" ? "Airbnb guest" : b.source === "booking" ? "Direct booking" : b.note && b.note !== "Blocked in admin" ? b.note : "Blocked";
    bars.push({ key: `b${b.homeId}-${b.source}-${b.from}`, homeId: b.homeId, from: b.from, to: b.to, kind: b.source, label, block: b });
  }
  return bars.sort((a, b) => a.from.localeCompare(b.from));
}

type Pick = { homeId: number; from: string; to: string | null };

type Props = {
  data: StaysData;
  from: string;
  days: number;
  selected?: string | null;
  onSelect?: (bar: Bar) => void;
  /** Calendar page only: lets the day cells be tapped to pick nights. */
  pick?: Pick | null;
  onPickDay?: (homeId: number, day: string) => void;
};

export function Timeline({ data, from, days, selected, onSelect, pick, onPickDay }: Props) {
  const bars = toBars(data);
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
  const now = nowIst();
  const nowAt = (daysBetween(from, now.date) + now.part) / days;
  const showNow = nowAt > 0 && nowAt < 1;
  const pct = (day: string, part: number) => Math.min(100, Math.max(0, ((daysBetween(from, day) + part) / days) * 100));
  const picked = (homeId: number, d: string) => !!pick && pick.homeId === homeId && (pick.to ? d >= pick.from && d <= pick.to : d === pick.from);

  if (!data.homes.length) return <p className="py-10 text-center text-sm text-muted">Add a property to see its stays here.</p>;

  return (
    <div className="no-scrollbar flex flex-1 flex-col overflow-x-auto">
      <div className="relative flex flex-1 flex-col [--name:7.5rem] sm:[--name:12rem]" style={{ minWidth: `calc(var(--name) + ${days} * ${onPickDay ? 2.5 : 3.25}rem)` }}>
        {/* Day labels */}
        <div className="flex items-end pb-2">
          <div className="sticky left-0 z-20 w-[var(--name)] shrink-0 bg-white pl-1 text-xs font-medium text-muted">Property</div>
          <div className="relative flex flex-1">
            {showNow && <span aria-hidden className="absolute -bottom-2 z-10 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-forest" style={{ left: `${nowAt * 100}%` }} />}
            {dates.map((d) => {
              const today = d === now.date;
              return (
                <div key={d} className="flex flex-1 justify-center">
                  <span className={`flex flex-col items-center rounded-full px-2 py-1 text-xs leading-tight ${today ? "bg-forest text-white" : isWeekend(d) ? "text-ink" : "text-muted"}`}>
                    <span className={today ? "text-white/70" : ""}>{fmt(d, { weekday: "short" }).slice(0, 2)}</span>
                    <span className="font-semibold">{fmt(d, { day: "numeric" })}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {data.homes.map((h) => {
          // Stack overlapping bars into lanes so none hide each other.
          const lanes: string[] = [];
          const mine = bars.filter((b) => b.homeId === h.id && b.to > from && b.from < addDays(from, days)).map((b) => {
            let lane = lanes.findIndex((end) => end <= b.from);
            if (lane < 0) lane = lanes.length;
            lanes[lane] = b.to;
            return { ...b, lane };
          });
          // Rows share some spare height, so a short list still fills its card; bars stay centred in the row.
          const stack = Math.max(1, lanes.length) * 2.75 - 0.5;
          return (
            <div key={h.id} className="flex max-h-[6.5rem] flex-1 border-t border-[#ecebe7]">
              <div className="sticky left-0 z-20 flex w-[var(--name)] shrink-0 items-center gap-2 bg-white py-2 pr-2 sm:gap-2.5">
                {h.coverPhoto ? (
                  <img src={imgSrc(h.coverPhoto)} alt="" className="size-8 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-canvas text-xs font-semibold">{h.name[0]}</span>
                )}
                <span className="line-clamp-2 min-w-0 text-xs font-medium leading-snug text-ink sm:line-clamp-1 sm:text-sm" title={h.name}>{h.name}</span>
              </div>
              <div className="relative flex flex-1" style={{ minHeight: `${stack + 1.5}rem` }}>
                {dates.map((d) =>
                  onPickDay ? (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onPickDay(h.id, d)}
                      aria-label={`${h.name}, night of ${fmt(d, { day: "numeric", month: "long" })}`}
                      aria-pressed={picked(h.id, d)}
                      className={`flex-1 border-l border-[#ecebe7] transition-colors ${picked(h.id, d) ? "bg-pine/40" : isWeekend(d) ? "bg-[#f7f7f4] hover:bg-canvas" : "hover:bg-canvas"}`}
                    />
                  ) : (
                    <div key={d} className={`flex-1 border-l border-[#ecebe7] ${isWeekend(d) ? "bg-[#f7f7f4]" : ""}`} />
                  ),
                )}
                <div className="pointer-events-none absolute inset-0">
                  {mine.map((b) => {
                    const left = pct(b.from, CHECK_IN);
                    const right = pct(b.to, CHECK_OUT);
                    const s = barStyle[b.kind];
                    const Icon = s.icon;
                    const range = `${fmt(b.from, { day: "numeric", month: "short" })} to ${fmt(b.to, { day: "numeric", month: "short" })}`;
                    return (
                      <button
                        key={b.key}
                        type="button"
                        onClick={() => onSelect?.(b)}
                        title={`${b.label} · ${s.name} · ${range}`}
                        aria-label={`${b.label}, ${s.name}, ${range}`}
                        aria-pressed={selected === b.key}
                        className={`pointer-events-auto absolute flex h-9 items-center gap-1.5 overflow-hidden rounded-full pl-1 pr-3 text-left text-sm font-medium shadow-[0_1px_2px_rgb(0_0_0/0.08)] transition-transform hover:-translate-y-px ${s.pill} ${
                          selected === b.key ? "ring-2 ring-pine ring-offset-2" : ""
                        }`}
                        style={{ left: `${left}%`, width: `max(2.25rem, ${right - left}%)`, top: `calc(50% - ${stack / 2 - b.lane * 2.75}rem)` }}
                      >
                        <span className={`grid size-7 shrink-0 place-items-center rounded-full ${s.dot}`}><Icon size={14} aria-hidden /></span>
                        <span className="truncate">{b.label}</span>
                      </button>
                    );
                  })}
                </div>
                {showNow && <div aria-hidden className="pointer-events-none absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-forest" style={{ left: `${nowAt * 100}%` }} />}
              </div>
            </div>
          );
        })}

      </div>
    </div>
  );
}

export function Legend({ kinds }: { kinds: BarKind[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
      {kinds.map((k) => (
        <li key={k} className="flex items-center gap-2">
          <span className={`h-3 w-5 rounded-full ${barStyle[k].pill}`} /> {barStyle[k].name}
        </li>
      ))}
    </ul>
  );
}
