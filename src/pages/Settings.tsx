import { useEffect, useState } from "react";
import { api, type Settings } from "../lib/api";
import { ErrorNote, PageTitle, settingsTabs, SubTabs } from "../components/Layout";

// Contact details shown across the website (header, footer, WhatsApp buttons, policies) and the tax and
// advance used for every price quote. Changing tax or advance affects new quotes straight away.
const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base outline-none focus:border-forest";
const label = "block text-sm font-medium text-forest";
const hint = "mt-1 block text-xs font-normal text-muted";

export function SettingsPage() {
  const [saved, setSaved] = useState<Settings | null>(null);
  const [d, setD] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Settings>("/admin/settings")
      .then((s) => {
        setSaved(s);
        setD(s);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setD((x) => (x ? { ...x, [k]: v } : x));
  const changed = !!d && !!saved && JSON.stringify(d) !== JSON.stringify(saved);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!d) return;
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const s = await api<Settings>("/admin/settings", { method: "PUT", body: JSON.stringify(d) });
      setSaved(s);
      setD(s);
      setNote("Saved. The website shows the new details within a minute.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SubTabs tabs={settingsTabs} />
      <PageTitle title="Settings" subtitle="Contact details used across the website, and the tax and advance used in every price quote." />
      <ErrorNote message={error} />
      {d && (
        <form onSubmit={save} className="card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-forest">Contact details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <label className={label}>
              Host name
              <input maxLength={60} value={d.hostName} onChange={(e) => set("hostName", e.target.value)} className={input} />
              <span className={hint}>Fills in {"{host}"} in website text, for example "Message {"{host}"} on WhatsApp".</span>
            </label>
            <label className={label}>
              Email *
              <input type="email" required maxLength={120} value={d.email} onChange={(e) => set("email", e.target.value)} className={input} />
            </label>
            <label className={label}>
              Phone number *
              <input required minLength={6} maxLength={30} value={d.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 98765 43210" className={input} />
              <span className={hint}>Shown on the website and used by the Call buttons.</span>
            </label>
            <label className={label}>
              WhatsApp number *
              <input required inputMode="numeric" maxLength={20} value={d.whatsappNumber} onChange={(e) => set("whatsappNumber", e.target.value)} placeholder="919876543210" className={input} />
              <span className={hint}>With the country code, no + or spaces. Used by every WhatsApp button.</span>
            </label>
          </div>

          <h2 className="mt-8 text-lg font-semibold text-forest">Prices</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <label className={label}>
              Tax (%) *
              <input type="number" required min={0} max={40} step="0.01" value={d.taxPercent} onChange={(e) => set("taxPercent", Number(e.target.value))} className={input} />
              <span className={hint}>Added to every quote and shown separately. Check the GST rate with your accountant.</span>
            </label>
            <label className={label}>
              Advance to confirm a booking (%) *
              <input type="number" required min={0} max={100} step="1" value={d.advancePercent} onChange={(e) => set("advancePercent", Number(e.target.value))} className={input} />
              <span className={hint}>Shown in quotes and in the cancellation policy and terms.</span>
            </label>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button disabled={busy || !changed} className="min-h-11 rounded-full bg-forest px-6 font-semibold text-white hover:bg-forest-soft disabled:opacity-50">{busy ? "Saving..." : "Save settings"}</button>
            {note && <p role="status" className="text-sm text-emerald-800">{note}</p>}
            {!note && changed && <p className="text-xs text-muted">Not saved yet.</p>}
          </div>
        </form>
      )}
    </>
  );
}
