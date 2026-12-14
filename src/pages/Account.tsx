import { useState } from "react";
import { api, sectionLabels } from "../lib/api";
import { PageTitle, useAdmin } from "../components/Layout";

// The signed-in person's own account: what they can use and, for staff, changing their password.
const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base outline-none focus:border-forest";
const label = "block text-sm font-medium text-forest";

export function AccountPage() {
  const { me } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  if (!me) return null;

  async function change(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    if (f.get("next") !== f.get("again")) return setNote({ ok: false, text: "The new passwords do not match." });
    setBusy(true);
    setNote(null);
    try {
      await api("/admin/me/password", { method: "PUT", body: JSON.stringify({ current: f.get("current"), next: f.get("next") }) });
      formEl.reset();
      setNote({ ok: true, text: "Password changed. Use it next time you sign in." });
    } catch (err) {
      setNote({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle title="Your account" subtitle={me.role === "owner" ? "You are signed in as the owner, with access to everything." : `Signed in as ${me.name} (${me.email}).`} />
      <div className="grid max-w-4xl gap-4 lg:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-forest">What you can use</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="text-ink">Overview</li>
            {me.sections.map((s) => (
              <li key={s}>
                <span className="font-medium text-ink">{sectionLabels[s].label}</span> <span className="text-muted">· {sectionLabels[s].hint}</span>
              </li>
            ))}
            {me.role === "owner" && <li className="font-medium text-ink">Staff accounts</li>}
          </ul>
          {me.role === "staff" && <p className="mt-4 text-xs text-muted">Need something else? Ask the owner to change your access.</p>}
        </section>
        {me.role === "staff" ? (
          <form onSubmit={change} className="card space-y-4 p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-forest">Change your password</h2>
            <label className={label}>Current password<input name="current" type="password" required autoComplete="current-password" className={input} /></label>
            <label className={label}>New password<input name="next" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className={input} /></label>
            <label className={label}>New password again<input name="again" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className={input} /></label>
            <div className="flex flex-wrap items-center gap-3">
              <button disabled={busy} className="min-h-11 rounded-full bg-forest px-6 font-semibold text-white hover:bg-forest-soft disabled:opacity-60">{busy ? "Saving..." : "Change password"}</button>
              {note && <p role="status" className={`text-sm ${note.ok ? "text-emerald-800" : "text-red-700"}`}>{note.text}</p>}
            </div>
          </form>
        ) : (
          <section className="card p-5 text-sm text-ink sm:p-6">
            <h2 className="text-lg font-semibold text-forest">Owner password</h2>
            <p className="mt-2">The owner password is the ADMIN_PASSWORD setting on the backend server. Change it there (in Vercel's environment variables) and redeploy.</p>
          </section>
        )}
      </div>
    </>
  );
}
