import { useState } from "react";
import { Navigate } from "react-router";
import { api, sectionLabels } from "../lib/api";
import { PageTitle, settingsTabs, SubTabs, useAdmin } from "../components/Layout";

// Changing your own password. Staff do it on their account page (the person button in the header); the owner
// does it under Settings, Password.
const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base outline-none focus:border-forest";
const label = "block text-sm font-medium text-forest";

function ChangePasswordForm({ intro, footer, wide = false }: { intro?: string; footer?: string; wide?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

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
    <form onSubmit={change} className="card p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-forest">Change your password</h2>
      {intro && <p className="mt-1 text-sm text-muted">{intro}</p>}
      <div className={`mt-4 grid gap-4 ${wide ? "lg:grid-cols-3" : ""}`}>
        <label className={label}>Current password<input name="current" type="password" required autoComplete="current-password" className={input} /></label>
        <label className={label}>New password<input name="next" type="password" required minLength={8} maxLength={200} autoComplete="new-password" placeholder="At least 8 characters" className={input} /></label>
        <label className={label}>New password again<input name="again" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className={input} /></label>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button disabled={busy} className="min-h-11 rounded-full bg-forest px-6 font-semibold text-white hover:bg-forest-soft disabled:opacity-60">{busy ? "Saving..." : "Change password"}</button>
        {note && <p role="status" className={`text-sm ${note.ok ? "text-emerald-800" : "text-red-700"}`}>{note.text}</p>}
      </div>
      {footer && <p className="mt-4 text-xs text-muted">{footer}</p>}
    </form>
  );
}

/** Settings, Password: the owner's sign-in password. */
export function OwnerPasswordPage() {
  return (
    <>
      <SubTabs tabs={settingsTabs} />
      <PageTitle title="Password" subtitle="The password you sign in with as the owner, leaving the email empty. Staff passwords are not affected." />
      <ChangePasswordForm wide footer="Forgot it later? Your developer can put back the server password (ADMIN_PASSWORD)." />
    </>
  );
}

/** A staff member's own page: what they can use, and their password. */
export function AccountPage() {
  const { me } = useAdmin();
  if (!me) return null;
  if (me.role === "owner") return <Navigate to="/settings/password" replace />;

  return (
    <>
      <PageTitle title="Your account" subtitle={`Signed in as ${me.name} (${me.email}).`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-forest">What you can use</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="text-ink">Overview</li>
            {me.sections.map((s) => (
              <li key={s}>
                <span className="font-medium text-ink">{sectionLabels[s].label}</span> <span className="text-muted">· {sectionLabels[s].hint}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">Need something else? Ask the owner to change your access.</p>
        </section>
        <ChangePasswordForm />
      </div>
    </>
  );
}
