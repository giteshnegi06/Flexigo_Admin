import { useCallback, useEffect, useState } from "react";
import { Car, Pencil, Plus, Trash2 } from "lucide-react";
import { api, thumbSrc, type Location, type Place, type PlaceCategory } from "../lib/api";
import { propertyTabs, ErrorNote, PageTitle, SubTabs } from "../components/Layout";
import { Modal } from "../components/Modal";

// Places to visit, grouped by location. The website is the Shimla guide: Shimla's places fill /guide, its first six
// also appear under "Around you" on the home page and its first five in the footer, so order matters there.
// Places under other locations are kept ready for when those locations get properties.
const categoryLabel: Record<PlaceCategory, string> = { sight: "Sights", walk: "Walks", "day-trip": "Day trips", cafe: "Cafes", essentials: "Essentials" };
const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base outline-none focus:border-forest";
const label = "block text-sm font-medium text-forest";

type Draft = { name: string; category: PlaceCategory; description: string; minutesByCar: string; sortOrder: number; locationId: string };

function PlaceModal({ place, locationId, locations, nextOrder, onClose, onSaved }: { place: Place | null; locationId: number | null; locations: Location[]; nextOrder: (locationId: number | null) => number; onClose: () => void; onSaved: (message: string) => void }) {
  const [d, setD] = useState<Draft>(
    place
      ? { ...place, minutesByCar: place.minutesByCar ? String(place.minutesByCar) : "", locationId: place.locationId ? String(place.locationId) : "" }
      : { name: "", category: "sight", description: "", minutesByCar: "", sortOrder: nextOrder(locationId), locationId: locationId ? String(locationId) : "" },
  );
  const where = locations.find((l) => String(l.id) === d.locationId)?.name;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = { name: d.name.trim(), category: d.category, description: d.description.trim(), minutesByCar: d.minutesByCar ? Number(d.minutesByCar) : null, sortOrder: d.sortOrder, locationId: d.locationId ? Number(d.locationId) : null };
    try {
      if (place) await api(`/admin/places/${place.id}`, { method: "PUT", body: JSON.stringify(body) });
      else await api("/admin/places", { method: "POST", body: JSON.stringify(body) });
      onSaved(`${body.name} ${place ? "saved" : "added"}. The website shows it within a minute.`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      wide={false}
      title={place ? `Edit ${place.name}` : "Add a place"}
      subtitle={where ? `Shown in the ${where} guide.` : "Choose the location it belongs to."}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-3">
          <button form="place-form" disabled={busy} className="min-h-11 rounded-full bg-forest px-6 font-semibold text-white hover:bg-forest-soft disabled:opacity-60">{busy ? "Saving..." : place ? "Save changes" : "Add place"}</button>
          <button type="button" onClick={onClose} className="min-h-11 rounded-full px-4 text-sm font-semibold text-forest hover:bg-stone">Cancel</button>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      }
    >
      <form id="place-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <label className={`${label} sm:col-span-2`}>
          Location *
          <select
            required
            value={d.locationId}
            onChange={(e) => setD((x) => ({ ...x, locationId: e.target.value, sortOrder: place && String(place.locationId ?? "") === e.target.value ? place.sortOrder : nextOrder(e.target.value ? Number(e.target.value) : null) }))}
            className={input}
          >
            <option value="">Choose a location</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <label className={`${label} sm:col-span-2`}>Name *<input required minLength={2} maxLength={120} value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="For example, Jakhoo Temple" className={input} /></label>
        <label className={label}>
          Type
          <select value={d.category} onChange={(e) => set("category", e.target.value as PlaceCategory)} className={input}>
            {Object.entries(categoryLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className={label}>Minutes by car<input type="number" min={1} max={600} value={d.minutesByCar} onChange={(e) => set("minutesByCar", e.target.value)} placeholder="Leave empty if not sure" className={input} /></label>
        <label className={`${label} sm:col-span-2`}>Description *<textarea required minLength={5} maxLength={600} rows={3} value={d.description} onChange={(e) => set("description", e.target.value)} className={input} /></label>
        <label className={label}>Order<input type="number" min={0} max={10000} value={d.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value))} className={input} /></label>
      </form>
    </Modal>
  );
}

function PlaceRow({ p, n, onEdit, onRemove }: { p: Place; n: number; onEdit: () => void; onRemove: () => void }) {
  return (
    <li className="flex items-start gap-4 px-4 py-3">
      <span className="w-6 shrink-0 pt-0.5 text-sm font-semibold text-muted">{n}</span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-forest">{p.name}</span>
          <span className="rounded-full bg-canvas px-2.5 py-0.5 text-xs text-ink">{categoryLabel[p.category] ?? p.category}</span>
          {p.minutesByCar && <span className="inline-flex items-center gap-1 text-xs text-muted"><Car size={13} aria-hidden /> {p.minutesByCar} min</span>}
        </span>
        <span className="mt-1 block text-sm text-muted">{p.description}</span>
      </span>
      <button onClick={onEdit} aria-label={`Edit ${p.name}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-stone hover:text-forest"><Pencil size={17} aria-hidden /></button>
      <button onClick={onRemove} aria-label={`Remove ${p.name}`} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-rose-50 hover:text-rose-700"><Trash2 size={17} aria-hidden /></button>
    </li>
  );
}

export function PlacesPage() {
  const [rows, setRows] = useState<Place[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [chosen, setChosen] = useState<number | "none" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [open, setOpen] = useState<{ place: Place | null; locationId: number | null } | null>(null);

  const load = useCallback(() => {
    Promise.all([api<{ places: Place[] }>("/admin/places"), api<Location[]>("/admin/locations")])
      .then(([r, l]) => {
        setRows(r.places);
        setLocations(l);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const shimla = locations.find((l) => l.slug === "shimla");
  // An API from before places had locations sends no locationId; every place then was Shimla's.
  const locOf = (p: Place) => (p.locationId === undefined ? (shimla?.id ?? null) : p.locationId);
  const inLocation = (id: number | null) => rows.filter((p) => locOf(p) === id);
  const nextOrder = (id: number | null) => {
    const list = inLocation(id);
    return list.length ? Math.max(...list.map((r) => r.sortOrder)) + 1 : 0;
  };
  const orphans = inLocation(null);
  const current: number | "none" | null = chosen ?? shimla?.id ?? locations[0]?.id ?? null;
  const currentLoc = typeof current === "number" ? locations.find((l) => l.id === current) : undefined;
  const list = current === "none" ? orphans : typeof current === "number" ? inLocation(current) : [];
  const add = (locationId: number | null) => { setOpen({ place: null, locationId }); setDone(null); };

  async function remove(p: Place) {
    const where = locations.find((l) => l.id === locOf(p))?.name;
    if (!window.confirm(`Remove ${p.name}${where ? ` from the ${where} guide` : ""}?`)) return;
    setError(null);
    try {
      await api(`/admin/places/${p.id}`, { method: "DELETE" });
      setDone(`${p.name} removed.`);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const card = (selected: boolean) =>
    `group relative block w-full overflow-hidden rounded-[1.4rem] text-left ring-offset-2 ring-offset-canvas transition ${selected ? "ring-4 ring-forest" : "ring-1 ring-line hover:ring-2 hover:ring-forest-soft"}`;

  return (
    <>
      <SubTabs tabs={propertyTabs} />
      <PageTitle title="Places" subtitle="Pick a location to see and edit the places guests can visit from there." />
      <ErrorNote message={error} />
      {done && <p role="status" className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{done}</p>}

      <ul className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {locations.map((l) => {
          const n = inLocation(l.id).length;
          return (
            <li key={l.id}>
              <button type="button" onClick={() => { setChosen(l.id); setDone(null); }} aria-pressed={current === l.id} className={card(current === l.id)}>
                <span className="block aspect-[4/5] bg-canvas">{l.image && <img src={thumbSrc(l.image, 400)} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-[1.03]" />}</span>
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest/90 via-forest/50 to-transparent p-3 pt-10 text-white">
                  <span className="block font-semibold">{l.name}</span>
                  <span className="block text-xs text-white/85">{n ? `${n} ${n === 1 ? "place" : "places"}` : "No places yet"}</span>
                </span>
              </button>
            </li>
          );
        })}
        {orphans.length > 0 && (
          <li>
            <button type="button" onClick={() => setChosen("none")} aria-pressed={current === "none"} className={`${card(current === "none")} grid aspect-[4/5] place-items-center bg-white p-3 text-center`}>
              <span>
                <span className="block font-semibold text-forest">No location</span>
                <span className="block text-xs text-muted">{orphans.length} {orphans.length === 1 ? "place" : "places"}</span>
              </span>
            </button>
          </li>
        )}
      </ul>

      {current !== null && (
        <section aria-labelledby="chosen-title">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="chosen-title" className="text-2xl font-semibold tracking-tight text-forest">
                {currentLoc ? `Places in ${currentLoc.name}` : "Places without a location"}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {currentLoc?.slug === "shimla"
                  ? "Shown on the website: the Shimla guide page, “Around you” on the home page (first six) and the footer (first five)."
                  : currentLoc
                    ? `Kept ready for when ${currentLoc.name} gets properties. The website shows Shimla's places for now.`
                    : "Their location was removed. Edit each place to move it to a location."}
              </p>
            </div>
            {currentLoc && (
              <button onClick={() => add(currentLoc.id)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-white hover:bg-forest-soft">
                <Plus size={18} aria-hidden /> Add a place to {currentLoc.name}
              </button>
            )}
          </div>
          <div className="overflow-hidden card">
            <ul className="divide-y divide-line">
              {list.map((p, i) => (
                <PlaceRow key={p.id} p={p} n={i + 1} onEdit={() => { setOpen({ place: p, locationId: locOf(p) }); setDone(null); }} onRemove={() => remove(p)} />
              ))}
              {!list.length && <li className="px-4 py-6 text-sm text-muted">No places yet{currentLoc ? ` for ${currentLoc.name}` : ""}. Use “Add a place” to start its guide.</li>}
            </ul>
          </div>
        </section>
      )}

      {open && (
        <PlaceModal
          key={open.place?.id ?? `new-${open.locationId}`}
          place={open.place ? { ...open.place, locationId: open.locationId } : null}
          locationId={open.locationId}
          locations={locations}
          nextOrder={nextOrder}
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
