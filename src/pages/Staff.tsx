import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, prettyDate, sectionLabels, type Section, type StaffMember } from "../lib/api";
import { ErrorNote, PageTitle, settingsTabs, SubTabs } from "../components/Layout";
import { Modal } from "../components/Modal";

// Staff accounts, for the owner only. Each person signs in with their email and own password and sees only the
// sections ticked here. Switching someone off or removing them signs them out straight away.
const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base outline-none focus:border-forest";
const label = "block text-sm font-medium text-forest";
const allSections = Object.keys(sectionLabels) as Section[];

type Draft = { name: string; email: string; password: string; sections: Section[]; isActive: boolean };

function StaffModal({ person, onClose, onSaved }: { person: StaffMember | null; onClose: () => void; onSaved: (message: string) => void }) {
  const [d, setD] = useState<Draft>(
    person ? { name: person.name, email: person.email, password: "", sections: person.sections, isActive: person.isActive } : { name: "", email: "", password: "", sections: ["calendar", "enquiries"], isActive: true },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = (s: Section) => setD((x) => ({ ...x, sections: x.sections.includes(s) ? x.sections.filter((y) => y !== s) : [...x.sections, s] }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!d.sections.length) return setError("Tick at least one section they can use.");
    setBusy(true);
    setError(null);
    const body = { ...d, name: d.name.trim(), email: d.email.trim() };
    try {
      if (person) await api(`/admin/staff/${person.id}`, { method: "PUT", body: JSON.stringify(body) });
      else await api("/admin/staff", { method: "POST", body: JSON.stringify(body) });
      onSaved(person ? `${body.name} saved.` : `${body.name} added. Give them their email and starting password; they can change it after signing in.`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      wide={false}
      title={person ? `Edit ${person.name}` : "Add a staff member"}
      subtitle="They sign in with this email and password."
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-3">
          <button form="staff-form" disabled={busy} className="min-h-11 rounded-full bg-forest px-6 font-semibold text-white hover:bg-forest-soft disabled:opacity-60">{busy ? "Saving..." : person ? "Save changes" : "Add staff member"}</button>
          <button type="button" onClick={onClose} className="min-h-11 rounded-full px-4 text-sm font-semibold text-forest hover:bg-stone">Cancel</button>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      }
    >
      <form id="staff-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Name *<input required minLength={2} maxLength={80} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} className={input} /></label>
        <label className={label}>Email *<input required type="email" maxLength={200} autoComplete="off" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} className={input} /></label>
        <label className={`${label} sm:col-span-2`}>
          {person ? "New password" : "Starting password *"}
          <input
            type="text"
            required={!person}
            minLength={8}
            maxLength={200}
            autoComplete="new-password"
            value={d.password}
            onChange={(e) => setD({ ...d, password: e.target.value })}
            placeholder={person ? "Leave empty to keep their password" : "At least 8 characters"}
            className={input}
          />
        </label>
        <fieldset className="sm:col-span-2">
          <legend className={label}>What they can use *</legend>
          <p className="mt-0.5 text-xs text-muted">Everyone sees the Overview. Only you can manage staff.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {allSections.map((s) => (
              <label key={s} className={`flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 ${d.sections.includes(s) ? "bg-stone ring-forest" : "ring-line hover:bg-stone"}`}>
                <input type="checkbox" checked={d.sections.includes(s)} onChange={() => toggle(s)} className="mt-1 size-4 accent-forest" />
                <span>
                  <span className="block text-sm font-semibold text-forest">{sectionLabels[s].label}</span>
                  <span className="block text-xs text-muted">{sectionLabels[s].hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {person && (
          <label className="flex items-center gap-3 text-sm font-medium text-forest sm:col-span-2">
            <input type="checkbox" checked={d.isActive} onChange={(e) => setD({ ...d, isActive: e.target.checked })} className="size-4 accent-forest" />
            Account switched on (untick to stop them signing in, without removing them)
          </label>
        )}
      </form>
    </Modal>
  );
}

export function StaffPage() {
  const [rows, setRows] = useState<StaffMember[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [open, setOpen] = useState<{ person: StaffMember | null } | null>(null);

  const load = useCallback(() => {
    api<StaffMember[]>("/admin/staff")
      .then((r) => {
        setRows(r);
        setLoaded(true);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function remove(p: StaffMember) {
    if (!window.confirm(`Remove ${p.name}? They are signed out and can no longer sign in. This cannot be undone.`)) return;
    setError(null);
    try {
      await api(`/admin/staff/${p.id}`, { method: "DELETE" });
      setDone(`${p.name} removed.`);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <SubTabs tabs={settingsTabs} />
      <PageTitle title="Staff" subtitle="People who help you run the admin, and the parts each one can use. You sign in as the owner with the admin password.">
        <button onClick={() => { setOpen({ person: null }); setDone(null); }} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-white hover:bg-forest-soft">
          <Plus size={18} aria-hidden /> Add a staff member
        </button>
      </PageTitle>
      <ErrorNote message={error} />
      {done && <p role="status" className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{done}</p>}
      <div className="overflow-hidden card max-w-5xl">
        <ul className="divide-y divide-line">
          {rows.map((p) => (
            <li key={p.id} className="flex items-start gap-4 px-4 py-4 sm:px-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-sm font-semibold text-forest">{p.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-forest">{p.name}</span>
                  {!p.isActive && <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">Switched off</span>}
                </span>
                <span className="block text-sm text-muted">{p.email} · {p.lastLoginAt ? `last signed in ${prettyDate(p.lastLoginAt)}` : "has not signed in yet"}</span>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {p.sections.map((s) => <span key={s} className="rounded-full bg-mist/60 px-2.5 py-0.5 text-xs text-forest">{sectionLabels[s]?.label ?? s}</span>)}
                </span>
              </span>
              <button onClick={() => { setOpen({ person: p }); setDone(null); }} aria-label={`Edit ${p.name}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-stone hover:text-forest"><Pencil size={17} aria-hidden /></button>
              <button onClick={() => remove(p)} aria-label={`Remove ${p.name}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-rose-50 hover:text-rose-700"><Trash2 size={17} aria-hidden /></button>
            </li>
          ))}
          {loaded && !rows.length && <li className="px-5 py-6 text-sm text-muted">No staff yet. Add someone to give them their own sign-in.</li>}
        </ul>
      </div>
      {open && (
        <StaffModal
          key={open.person?.id ?? "new"}
          person={open.person}
          onClose={() => setOpen(null)}
          onSaved={(message) => {
            setOpen(null);
            setDone(message);
            load();
          }}
        />
      )}
    </>
  );
}
