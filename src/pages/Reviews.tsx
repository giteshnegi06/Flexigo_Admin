import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Phone, Star, Trash2 } from "lucide-react";
import { api, prettyDate, type GuestReview, type ReviewStatus } from "../lib/api";
import { ErrorNote, PageTitle } from "../components/Layout";

// Reviews guests write on the website ("Write a review" on each property's page). New ones wait here and are
// not on the website until published. Hidden ones stay here in case they are wanted later.
const tabs: { value: ReviewStatus; label: string }[] = [
  { value: "pending", label: "Waiting" },
  { value: "published", label: "On the website" },
  { value: "hidden", label: "Hidden" },
];
const who: Record<string, string> = { family: "Family", couple: "Couple", friends: "Friends", workation: "Work trip", general: "Guest" };

export function ReviewsPage() {
  const [rows, setRows] = useState<GuestReview[]>([]);
  const [tab, setTab] = useState<ReviewStatus>("pending");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api<GuestReview[]>("/admin/reviews")
      .then(setRows)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoaded(true));
  }, []);

  async function change(id: number, status: ReviewStatus) {
    setBusy(id);
    setError(null);
    try {
      await api(`/admin/reviews/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r)));
      window.dispatchEvent(new Event("admin:counts"));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove(r: GuestReview) {
    if (!window.confirm(`Delete ${r.guestName}'s review for good? This cannot be undone. Hide it instead to keep it.`)) return;
    setBusy(r.id);
    setError(null);
    try {
      await api(`/admin/reviews/${r.id}`, { method: "DELETE" });
      setRows((rs) => rs.filter((x) => x.id !== r.id));
      window.dispatchEvent(new Event("admin:counts"));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const count = (s: ReviewStatus) => rows.filter((r) => r.status === s).length;
  const shown = rows.filter((r) => r.status === tab);
  const btn = "inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold disabled:opacity-50";

  return (
    <>
      <PageTitle title="Reviews" subtitle="Written by guests with the “Write a review” button on each property's page. Publish the real ones to show them on that page." />
      <ErrorNote message={error} />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Show reviews">
        {tabs.map((t) => (
          <button key={t.value} onClick={() => setTab(t.value)} aria-pressed={tab === t.value} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${tab === t.value ? "bg-forest text-white" : "bg-white text-forest ring-1 ring-line"}`}>
            {t.label} <span className={tab === t.value ? "text-white/70" : "text-muted"}>{count(t.value)}</span>
          </button>
        ))}
      </div>
      <ul className="grid gap-3 lg:grid-cols-2">
        {shown.map((r) => (
          <li key={r.id} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-forest">{r.guestName} <span className="font-normal text-muted">· {who[r.guestType] ?? "Guest"} · stayed {r.stayMonth}</span></p>
                <p className="text-sm text-muted">{r.home ?? "Property removed"} · sent {prettyDate(r.createdAt)}</p>
              </div>
              <span className="flex shrink-0 gap-0.5 text-pine" aria-label={`${r.rating} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} aria-hidden className={n <= r.rating ? "fill-pine" : "text-line"} />)}
              </span>
            </div>
            <p className="mt-3 whitespace-pre-line text-ink">“{r.body}”</p>
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
              {r.status !== "published" && (
                <button disabled={busy === r.id} onClick={() => change(r.id, "published")} className={`${btn} bg-forest text-white hover:bg-forest-soft`}>
                  {busy === r.id ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Eye size={15} aria-hidden />} Publish
                </button>
              )}
              {r.status !== "hidden" && (
                <button disabled={busy === r.id} onClick={() => change(r.id, "hidden")} className={`${btn} text-forest ring-1 ring-line hover:bg-stone`}>
                  <EyeOff size={15} aria-hidden /> {r.status === "published" ? "Take off the website" : "Hide"}
                </button>
              )}
              {r.phone && (
                <a href={`tel:${r.phone.replace(/\s/g, "")}`} className={`${btn} bg-stone text-forest`}><Phone size={14} aria-hidden /> {r.phone}</a>
              )}
              <button disabled={busy === r.id} onClick={() => remove(r)} aria-label={`Delete ${r.guestName}'s review`} className="ml-auto grid size-10 place-items-center rounded-full text-muted hover:bg-red-50 hover:text-red-700"><Trash2 size={17} aria-hidden /></button>
            </div>
          </li>
        ))}
        {loaded && !shown.length && (
          <li className="card px-5 py-6 text-sm text-muted lg:col-span-2">
            {tab === "pending" ? "No reviews waiting. New ones from the website appear here." : tab === "published" ? "No guest reviews published yet." : "No hidden reviews."}
          </li>
        )}
      </ul>
    </>
  );
}
