import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { api, type StaysData } from "../lib/api";
import { addDays, daysBetween, fmt, nowIst } from "../lib/dates";
import { calendarTabs, ErrorNote, PageTitle, SubTabs } from "../components/Layout";
import { Legend, Timeline, toBars } from "../components/Timeline";
import { StayCard } from "../components/StayCard";

// The calendar: every property for four weeks on one timeline, starting just before today. Tap a stay to see the guest. Tap an empty
// night, then another on the same row, to pick nights to block (or free nights you blocked earlier).
type Pick = { homeId: number; from: string; to: string | null };
const DAYS = 28;
const STEP = 14;
const BEFORE = 3; // days of the past shown before today

export function CalendarPage() {
  const [today] = useState(() => nowIst().date);
  const [start, setStart] = useState(() => addDays(today, -BEFORE));
  const [data, setData] = useState<StaysData | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = addDays(start, DAYS - 1);
  const home = addDays(today, -BEFORE);
  const span = `${fmt(start, { day: "numeric", month: "short" })} – ${fmt(end, { day: "numeric", month: "short", year: "numeric" })}`;

  const load = useCallback(() => {
    api<StaysData>(`/admin/stays?from=${start}&to=${end}`)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [start, end]);
  useEffect(load, [load]);

  const go = (to: string) => {
    setStart(to);
    setPick(null);
    setChosen(null);
  };

  function pickDay(homeId: number, d: string) {
    setChosen(null);
    if (!pick || pick.to || pick.homeId !== homeId) setPick({ homeId, from: d, to: null });
    else setPick(d < pick.from ? { homeId, from: d, to: pick.from } : { homeId, from: pick.from, to: d });
  }

  async function apply(homeId: number, from: string, to: string, action: "block" | "unblock") {
    setBusy(true);
    setError(null);
    try {
      await api("/admin/blocked-dates", { method: "POST", body: JSON.stringify({ homeId, from, to, action, note: action === "block" ? "Blocked in admin" : undefined }) });
      setPick(null);
      setChosen(null);
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const homeName = (id: number) => data?.homes.find((h) => h.id === id)?.name ?? "";
  const bar = data && chosen ? toBars(data).find((b) => b.key === chosen) : null;
  const last = pick ? (pick.to ?? pick.from) : null;
  const nights = pick && last ? daysBetween(pick.from, last) + 1 : 0;
  const dark = "rounded-full px-4 min-h-10 text-sm font-semibold disabled:opacity-50";

  return (
    <>
      <SubTabs tabs={calendarTabs} />
      <PageTitle title="Calendar" subtitle="Every property, night by night. Tap a stay to see the guest, or tap empty nights to block them.">
        <div className="flex items-center gap-2">
          <button onClick={() => go(addDays(start, -STEP))} aria-label="Two weeks earlier" className="grid size-11 place-items-center rounded-full bg-white hover:bg-forest hover:text-white"><ChevronLeft size={20} aria-hidden /></button>
          <p className="min-w-44 text-center text-base font-semibold text-forest" aria-live="polite">{span}</p>
          <button onClick={() => go(addDays(start, STEP))} aria-label="Two weeks later" className="grid size-11 place-items-center rounded-full bg-white hover:bg-forest hover:text-white"><ChevronRight size={20} aria-hidden /></button>
          {start !== home && (
            <button onClick={() => go(home)} className="min-h-11 rounded-full bg-white px-4 text-sm font-medium hover:bg-forest hover:text-white">Today</button>
          )}
        </div>
      </PageTitle>
      <ErrorNote message={error} />

      <section aria-label={`Stays from ${span}`} className="card p-4 sm:p-6">
        {data ? <Timeline data={data} from={start} days={DAYS} selected={chosen} onSelect={(b) => { setPick(null); setChosen(b.key); }} pick={pick} onPickDay={pickDay} /> : <div className="h-64 animate-pulse rounded-2xl bg-canvas" />}
        <div className="mt-5 border-t border-hairline pt-4">
          <Legend kinds={["stay", "pending", "airbnb", "booking", "manual", "past"]} />
        </div>
      </section>
      <p className="mt-3 px-1 text-xs text-muted">Only nights you blocked here can be freed here. Airbnb and direct bookings change at their source.</p>

      {/* Picked nights: what to do with them */}
      {pick && last && (
        <div role="region" aria-label="Picked nights" className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-2xl flex-wrap items-center gap-3 rounded-[1.5rem] bg-forest p-3 pl-5 text-white shadow-2xl sm:rounded-full">
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">{homeName(pick.homeId)}</span>
            <span className="text-white/75"> · {fmt(pick.from, { day: "numeric", month: "short" })}{pick.to && pick.to !== pick.from ? ` to ${fmt(pick.to, { day: "numeric", month: "short" })}` : ""} · {nights} {nights === 1 ? "night" : "nights"}</span>
            {!pick.to && <span className="block text-xs text-white/60">Tap another night on this row to pick a range.</span>}
          </p>
          <button disabled={busy} onClick={() => apply(pick.homeId, pick.from, last, "block")} className={`${dark} bg-white text-forest hover:bg-stone`}>Block</button>
          <button disabled={busy} onClick={() => apply(pick.homeId, pick.from, last, "unblock")} className={`${dark} bg-white/10 hover:bg-white/20`}>Free</button>
          <button onClick={() => setPick(null)} aria-label="Clear picked nights" className="grid size-10 place-items-center rounded-full hover:bg-white/10"><X size={18} aria-hidden /></button>
        </div>
      )}

      {/* The stay that was tapped */}
      {bar && data && (
        <div role="dialog" aria-label={`${bar.label}, details`} className="fixed bottom-4 right-4 z-40 w-[min(22rem,calc(100vw-2rem))] rounded-[1.75rem] bg-forest p-3 shadow-2xl">
          <button onClick={() => setChosen(null)} aria-label="Close" className="absolute right-5 top-5 z-10 grid size-9 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"><X size={18} aria-hidden /></button>
          <StayCard bar={bar} home={homeName(bar.homeId)} today={today}>
            {bar.kind === "manual" && (
              <button disabled={busy} onClick={() => apply(bar.homeId, bar.from, addDays(bar.to, -1), "unblock")} className="mt-5 min-h-10 w-full rounded-full bg-white text-sm font-semibold text-forest hover:bg-stone disabled:opacity-50">
                Free these nights
              </button>
            )}
          </StayCard>
        </div>
      )}
    </>
  );
}
