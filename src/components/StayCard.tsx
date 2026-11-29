import { CalendarDays, Phone, Users } from "lucide-react";
import { inr } from "../lib/api";
import { addDays, daysBetween, fmt, relative } from "../lib/dates";
import { barStyle, type Bar } from "./Timeline";
import { WhatsAppIcon } from "./WhatsAppIcon";

// The details of one timeline bar, for the dark panel beside the timeline.
export function StayCard({ bar, home, today, children }: { bar: Bar; home: string; today: string; children?: React.ReactNode }) {
  const nights = daysBetween(bar.from, bar.to);
  const s = bar.stay;
  // Guests arrive and leave; blocked nights just start and end. Blocks show their last night, not the morning after.
  const until = s ? bar.to : addDays(bar.to, -1);
  const when = s
    ? bar.from >= today
      ? `Arrives ${relative(bar.from, today).toLowerCase()}`
      : bar.to > today
        ? bar.to === addDays(today, 1) ? "Staying now · leaves tomorrow" : "Staying now"
        : `Left ${relative(bar.to, today).toLowerCase()}`
    : bar.from > today
      ? `Starts ${relative(bar.from, today).toLowerCase()}`
      : bar.to > today
        ? "Running now"
        : `Ended ${relative(until, today).toLowerCase()}`;
  const guests = s ? s.adults + s.children : 0;
  const phone = s?.phone.replace(/[^\d+]/g, "");
  return (
    <div className="rounded-[1.4rem] bg-white/[0.06] p-5 ring-1 ring-white/10">
      <p className="text-xs text-white/60">{when}</p>
      <p className="mt-1 text-2xl font-semibold leading-tight text-white">{bar.label}</p>
      <p className="mt-1 text-sm text-white/70">{home}</p>
      <ul className="mt-4 space-y-2 text-sm text-white/85">
        <li className="flex items-center gap-2">
          <CalendarDays size={16} aria-hidden className="text-white/50" />
          {fmt(bar.from, { day: "numeric", month: "short" })} to {fmt(until, { day: "numeric", month: "short" })} · {nights} {nights === 1 ? "night" : "nights"}
        </li>
        {s && (
          <li className="flex items-center gap-2">
            <Users size={16} aria-hidden className="text-white/50" />
            {guests} {guests === 1 ? "guest" : "guests"} · {inr(s.quotedTotal)}
          </li>
        )}
      </ul>
      <p className="mt-4 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/85">{s && s.status !== "booked" ? `Enquiry · ${s.status}` : barStyle[bar.kind].name}</p>
      {phone && (
        <div className="mt-5 flex gap-2">
          <a href={`tel:${phone}`} className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-forest hover:bg-stone">
            <Phone size={15} aria-hidden /> Call
          </a>
          <a href={`https://wa.me/${phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full bg-white/10 text-sm font-semibold text-white hover:bg-white/20">
            <WhatsAppIcon size={15} /> WhatsApp
          </a>
        </div>
      )}
      {children}
    </div>
  );
}
