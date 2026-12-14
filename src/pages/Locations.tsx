import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, thumbSrc, type Location } from "../lib/api";
import { ErrorNote, PageTitle, propertyTabs, SubTabs } from "../components/Layout";
import { FormSection, Modal } from "../components/Modal";
import { ImageUpload } from "../components/ImageUpload";

// Locations appear as photo cards under the home page hero. Each card opens a page listing that location's homes.
// "Add a location" and "Edit" open the same form in a popup.
type Draft = { name: string; description: string; image: string; imageAlt: string; sortOrder: number; isActive: boolean };

const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base outline-none focus:border-forest";
const label = "block text-sm font-medium text-forest";

function LocationFormModal({ location, nextOrder, onClose, onSaved }: { location: Location | null; nextOrder: number; onClose: () => void; onSaved: (message: string) => void }) {
  const [d, setD] = useState<Draft>(location ?? { name: "", description: "", image: "", imageAlt: "", sortOrder: nextOrder, isActive: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const formId = "location-form";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!d.image) return setError("Upload a card photo.");
    setBusy(true);
    setError(null);
    const body = { name: d.name.trim(), description: d.description.trim(), image: d.image, imageAlt: d.imageAlt.trim() || `${d.name.trim()} view`, sortOrder: d.sortOrder, isActive: d.isActive };
    try {
      if (location) await api(`/admin/locations/${location.id}`, { method: "PUT", body: JSON.stringify(body) });
      else await api("/admin/locations", { method: "POST", body: JSON.stringify(body) });
      onSaved(`${body.name} ${location ? "saved" : "added"}. The website updates within 10 minutes.`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      wide={false}
      title={location ? `Edit ${location.name}` : "Add a location"}
      subtitle={location ? `/locations/${location.slug}` : "It appears as a card under the home page hero."}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-3">
          <button form={formId} disabled={busy} className="min-h-11 rounded-full bg-forest px-6 font-semibold text-white hover:bg-forest-soft disabled:opacity-60">{busy ? "Saving..." : location ? "Save changes" : "Add location"}</button>
          <button type="button" onClick={onClose} className="min-h-11 rounded-full px-4 text-sm font-semibold text-forest hover:bg-stone">Cancel</button>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      }
    >
      <form id={formId} onSubmit={save}>
        <FormSection title="Details">
          <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
            <label className={label}>Name *<input required minLength={2} maxLength={80} value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="For example, Kasauli" className={input} /></label>
            <label className={label}>Order<input type="number" min={0} max={999} value={d.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value))} className={input} /></label>
            <label className={`${label} sm:col-span-2`}>Intro shown on the location page<textarea rows={3} maxLength={600} value={d.description} onChange={(e) => set("description", e.target.value)} placeholder="One or two sentences about staying here." className={input} /></label>
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-forest sm:col-span-2">
              <input type="checkbox" checked={d.isActive} onChange={(e) => set("isActive", e.target.checked)} className="size-5 accent-forest" /> Shown on website
            </label>
          </div>
        </FormSection>
        <FormSection title="Card photo" hint="A tall photo of the place works best, like a view or a landmark.">
          <ImageUpload label="Photo" required aspect="aspect-[4/5]" value={d.image} onChange={(url) => set("image", url)} />
          <label className={`${label} mt-4`}>Photo description<input maxLength={200} value={d.imageAlt} onChange={(e) => set("imageAlt", e.target.value)} placeholder="For example, Kasauli hills at sunset" className={input} /></label>
        </FormSection>
      </form>
    </Modal>
  );
}

export function LocationsPage() {
  const [rows, setRows] = useState<Location[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<{ location: Location | null } | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Location[]>("/admin/locations").then(setRows).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function remove(l: Location) {
    if (!window.confirm(`Remove ${l.name}? Its card disappears from the website.`)) return;
    setError(null);
    try {
      await api(`/admin/locations/${l.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <SubTabs tabs={propertyTabs} />
      <PageTitle title="Locations" subtitle="Each location is a photo card under the home page hero. Guests tap it to see every property there.">
        <button onClick={() => { setOpen({ location: null }); setDone(null); }} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-white hover:bg-forest-soft">
          <Plus size={18} aria-hidden /> Add a location
        </button>
      </PageTitle>
      <ErrorNote message={error} />
      {done && <p role="status" className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{done}</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-5">
        {rows.map((l) => (
          <li key={l.id} className="card flex flex-col overflow-hidden p-2">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[1.4rem] bg-canvas">
              {l.image && <img src={thumbSrc(l.image)} alt="" loading="lazy" className="size-full object-cover" />}
              <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden />
              {!l.isActive && <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-ink">Hidden</span>}
              <span className="absolute inset-x-0 bottom-0 p-4 text-white">
                <span className="block text-xl font-semibold leading-tight">{l.name}</span>
                <span className="mt-0.5 block text-sm text-white/80">{l.homes ? `${l.homes} ${l.homes === 1 ? "property" : "properties"}` : "No properties yet"}</span>
              </span>
            </div>
            <div className="flex items-center gap-2 px-1 pb-1 pt-2">
              <button onClick={() => { setOpen({ location: l }); setDone(null); }} aria-label={`Edit ${l.name}`} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full text-sm font-semibold text-forest ring-1 ring-line hover:bg-forest hover:text-white hover:ring-forest">
                <Pencil size={15} aria-hidden /> Edit
              </button>
              <button onClick={() => remove(l)} aria-label={`Remove ${l.name}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-rose-50 hover:text-rose-700"><Trash2 size={17} aria-hidden /></button>
            </div>
          </li>
        ))}
      </ul>
      {open && (
        <LocationFormModal
          key={open.location?.id ?? "new"}
          location={open.location}
          nextOrder={rows.length}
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
