import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, BedDouble, Inbox, LogIn, MessageSquareText } from "lucide-react";
import { api, inr, type Enquiry, type StaysData, type Summary } from "../lib/api";
import { addDays, daysBetween, fmt, monthLength, monthStart, nowIst } from "../lib/dates";
import { ErrorNote, PageTitle, useAdmin } from "../components/Layout";
import { Legend, Timeline, toBars, type Bar } from "../components/Timeline";
import { StayCard } from "../components/StayCard";

// Overview: the numbers that matter today, who is staying over the next two weeks, and who arrives next.
const DAYS = 14;

export function DashboardPage() {
  const [today] = useState(() => nowIst().date);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [data, setData] = useState<StaysData | null>(null);
  const [latest, setLatest] = useState<Enquiry[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Staff see only the parts of the overview their sections cover.
  const { me } = useAdmin();
  const canCal = !!me?.sections.includes("calendar");
  const canEnq = !!me?.sections.includes("enquiries");

  const from = addDays(today, -2);
  const mStart = monthStart(today);
  const mDays = monthLength(today);

  useEffect(() => {
    // One request covers both this month (for the occupancy card) and the two-week timeline.
    const start = mStart < from ? mStart : from;
    const end = addDays(mStart, mDays - 1) > addDays(from, DAYS - 1) ? addDays(mStart, mDays - 1) : addDays(from, DAYS - 1);
    if (!me) return;
    const none = Promise.resolve(null);
    Promise.all([
      api<Summary>("/admin/summary"),
      canCal ? api<StaysData>(`/admin/stays?from=${start}&to=${end}`) : none,
      canEnq ? api<Enquiry[]>("/admin/enquiries") : none,
    ])
      .then(([s, d, e]) => {
        setSummary(s);
        setData(d);
        setLatest((e ?? []).slice(0, 5));
      })
      .catch((e: Error) => setError(e.message));
  }, [from, mStart, mDays, me, canCal, canEnq]);

  const bars = data ? toBars(data) : [];
  const occupying = bars.filter((b) => b.kind !== "pending");
  const homeName = (id: number) => data?.homes.find((h) => h.id === id)?.name ?? "";

  // Nights taken per day this month, across all properties.
  const perDay = Array.from({ length: mDays }, (_, i) => {
    const d = addDays(mStart, i);
    return new Set(occupying.filter((b) => b.from <= d && b.to > d).map((b) => b.homeId)).size;
  });
  const homes = data?.homes.length ?? 0;
  const taken = perDay.reduce((a, b) => a + b, 0);
  const capacity = homes * mDays;

  const booked = bars.filter((b) => b.kind === "stay" || b.kind === "airbnb" || b.kind === "booking");
  const arrivingToday = booked.filter((b) => b.from === today).length;
  const arrivingWeek = booked.filter((b) => b.from >= today && b.from <= addDays(today, 6)).length;
  const leavingToday = booked.filter((b) => b.to === today).length;
  const upcoming = booked.filter((b) => b.to > today).sort((a, b) => a.from.localeCompare(b.from));
  const featured = bars.find((b) => b.key === chosen) ?? upcoming.find((b) => b.from >= today) ?? upcoming[0] ?? null;
  const after = upcoming.filter((b) => b.from >= today && b.key !== featured?.key).slice(0, 3);

  const subtitle = (
    <>
      {fmt(today, { weekday: "long", day: "numeric", month: "long" })}
      {data && <> · {arrivingToday ? `${arrivingToday} ${arrivingToday === 1 ? "guest arrives" : "guests arrive"} today` : "No arrivals today"}</>}
      {canEnq && !!summary?.newEnquiries && (
        <>
          {" · "}
          <Link to="/enquiries" className="font-medium text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
            {summary.newEnquiries} new {summary.newEnquiries === 1 ? "enquiry" : "enquiries"} to answer
          </Link>
        </>
      )}
    </>
  );

  return (
    <>
      <PageTitle title="Overview" subtitle={subtitle} />
      <ErrorNote message={error} />
      {me && !canCal && !canEnq && <p className="card max-w-xl p-5 text-sm text-ink">Welcome, {me.name}. Use the tabs above for the parts of the admin you look after.</p>}

      <div className={`grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 ${canCal || canEnq ? "" : "hidden"}`}>
        <div className={`col-span-2 ${canCal ? "flex" : "hidden"} flex-col justify-between rounded-[1.75rem] bg-forest p-5 text-white sm:col-span-1`}>
          <p className="flex items-center gap-2 text-sm text-white/75"><BedDouble size={16} aria-hidden /> Booked this month</p>
          <p className="mt-3 text-3xl font-semibold">
            {data ? taken : "–"}
            <span className="text-lg font-normal text-white/60"> / {data ? capacity : "–"} nights</span>
          </p>
          <div className="mt-3 flex items-end justify-between gap-4">
            <p className="text-xs text-white/70">{capacity ? `${Math.round((taken / capacity) * 100)}% of ${fmt(today, { month: "long" })} is booked` : " "}</p>
            <Spark values={perDay} max={Math.max(1, homes)} />
          </div>
        </div>
        {canCal && <Stat wide icon={LogIn} label="Arriving this week" value={data ? arrivingWeek : "–"} to="/calendar" chips={data ? [`${arrivingToday} today`, `${leavingToday} leaving today`] : []} />}
        {canEnq && <Stat icon={Inbox} label="New enquiries" value={summary ? summary.newEnquiries : "–"} to="/enquiries" note="Waiting for your reply" />}
        {canEnq && <Stat icon={MessageSquareText} label="New messages" value={summary ? summary.newMessages : "–"} to="/enquiries/messages" note="From the Get in touch form" />}
      </div>

      <div className={`mt-4 gap-4 xl:grid-cols-[minmax(0,1fr)_21rem] ${canCal ? "grid" : "hidden"}`}>
        <section aria-labelledby="who-title" className="card flex min-w-0 flex-col p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 id="who-title" className="text-lg font-semibold text-forest">Who's staying</h2>
              <p className="mt-0.5 text-sm text-muted">Next two weeks · tap a stay to see it</p>
            </div>
            <Link to="/calendar" aria-label="Open the full calendar" className="grid size-10 shrink-0 place-items-center rounded-full ring-1 ring-line hover:bg-forest hover:text-white hover:ring-forest">
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
          {data ? (
            <div className="mb-5 flex flex-1 flex-col"><Timeline data={data} from={from} days={DAYS} selected={featured?.key} onSelect={(b) => setChosen(b.key)} /></div>
          ) : (
            <div className="h-48 animate-pulse rounded-2xl bg-canvas" />
          )}
          <div className="mt-auto border-t border-hairline pt-4">
            <Legend kinds={["stay", "pending", "airbnb", "manual", "past"]} />
          </div>
        </section>

        <aside aria-labelledby="next-title" className="flex flex-col rounded-[1.75rem] bg-forest p-5 text-white">
          <h2 id="next-title" className="text-lg font-semibold">{chosen ? "Selected stay" : "Next up"}</h2>
          <p className="mb-4 text-sm text-white/60">{chosen ? "Tap another stay, or" : "Your next arrival"}{chosen && <button onClick={() => setChosen(null)} className="ml-1 underline underline-offset-2 hover:text-white">show next up</button>}</p>
          {featured && data ? (
            <StayCard bar={featured} home={homeName(featured.homeId)} today={today} />
          ) : (
            <p className="rounded-[1.4rem] bg-white/[0.06] p-5 text-sm text-white/70 ring-1 ring-white/10">{data ? "No upcoming stays yet." : "Loading..."}</p>
          )}
          {after.length > 0 && (
            <>
              <p className="mb-2 mt-6 text-sm text-white/60">After that</p>
              <ul className="space-y-1">
                {after.map((b) => (
                  <li key={b.key}>
                    <button onClick={() => setChosen(b.key)} className="flex w-full items-center gap-4 rounded-2xl px-2 py-2.5 text-left hover:bg-white/[0.06]">
                      <span className="w-12 shrink-0 text-sm font-semibold">{fmt(b.from, { day: "numeric", month: "short" })}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{b.label}</span>
                        <span className="block truncate text-xs text-white/60">{homeName(b.homeId)} · {daysBetween(b.from, b.to)} nights</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>

      <section aria-labelledby="latest-title" className={`card mt-4 p-5 sm:p-6 ${canEnq ? "" : "hidden"}`}>
        <div className="flex items-center justify-between">
          <h2 id="latest-title" className="text-lg font-semibold text-forest">Latest enquiries</h2>
          <Link to="/enquiries" className="rounded-full px-3 py-1.5 text-sm font-medium text-ink ring-1 ring-line hover:bg-forest hover:text-white hover:ring-forest">See all</Link>
        </div>
        {latest.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No enquiries yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-hairline">
            {latest.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-canvas text-xs font-semibold text-forest">{initials(e.name)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink">{e.name}</span>
                  <span className="block text-muted">{e.home} · {fmt(e.checkIn, { day: "numeric", month: "short" })} to {fmt(e.checkOut, { day: "numeric", month: "short" })}</span>
                </span>
                <span className="text-ink">{inr(e.quotedTotal)}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${e.status === "new" ? "bg-forest text-white" : "bg-canvas text-ink"}`}>{e.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

function Stat({ icon: Icon, label, value, to, chips, note, wide }: { icon: typeof Inbox; label: string; value: number | string; to: string; chips?: string[]; note?: string; wide?: boolean }) {
  return (
    <Link to={to} className={`card flex flex-col justify-between p-4 transition-transform hover:-translate-y-0.5 sm:col-span-1 sm:p-5 ${wide ? "col-span-2" : ""}`}>
      <p className="flex items-center gap-2 text-sm text-muted"><Icon size={16} aria-hidden /> {label}</p>
      <p className="mt-3 text-3xl font-semibold text-forest">{value}</p>
      {chips && chips.length > 0 ? (
        <span className="mt-3 flex flex-wrap gap-2">
          {chips.map((c) => <span key={c} className="rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-ink">{c}</span>)}
        </span>
      ) : (
        <span className="mt-3 text-xs text-muted">{note}</span>
      )}
    </Link>
  );
}

/** A small line chart of how many properties are booked each day. */
function Spark({ values, max }: { values: number[]; max: number }) {
  const w = 96;
  const h = 32;
  const step = w / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="shrink-0">
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill="rgb(255 255 255 / 0.12)" />
      <polyline points={pts} fill="none" stroke="white" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
