import { useCallback, useEffect, useState } from "react";
import { BedDouble, Images, MapPin, Pencil, Plus, Users } from "lucide-react";
import { api, inr, thumbSrc, type Home, type Location } from "../lib/api";
import { propertyTabs, ErrorNote, PageTitle, SubTabs } from "../components/Layout";
import { HomeFormModal } from "../components/HomeForm";

// Properties and prices: photo cards of every property; "Add a property" and "Edit" open the step-by-step form.

export function HomesPage() {
  const [homes, setHomes] = useState<Home[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<{ home: Home | null } | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(() => {
    Promise.all([api<Home[]>("/admin/homes"), api<Location[]>("/admin/locations")])
      .then(([h, l]) => {
        setHomes(h);
        setLocations(l);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  const place = (h: Home) => [h.area, locations.find((l) => l.id === h.locationId)?.name].filter(Boolean).join(", ") || "No location";

  return (
    <>
      <SubTabs tabs={propertyTabs} />
      <PageTitle title="Properties and prices" subtitle={homes.length ? `${homes.length} ${homes.length === 1 ? "property" : "properties"} · tap Edit to change details, prices or photos` : undefined}>
        <button onClick={() => { setOpen({ home: null }); setDone(null); }} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-white hover:bg-forest-soft">
          <Plus size={18} aria-hidden /> Add a property
        </button>
      </PageTitle>
      <ErrorNote message={error} />
      {done && <p role="status" className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{done}</p>}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {homes.map((h) => (
          <li key={h.id} className="card flex flex-col overflow-hidden p-2">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.4rem] bg-canvas">
              {h.coverPhoto && <img src={thumbSrc(h.coverPhoto)} alt="" loading="lazy" className="size-full object-cover" />}
              <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-medium capitalize text-ink">{h.propertyType}</span>
              {!h.isActive && <span className="absolute right-3 top-3 rounded-full bg-forest px-3 py-1 text-xs font-medium text-white">Hidden from website</span>}
            </div>
            <div className="flex flex-1 flex-col px-3 pb-3 pt-4">
              <p className="text-lg font-semibold leading-tight text-forest">{h.name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><MapPin size={14} aria-hidden /> {place(h)}</p>
              <ul className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-ink">
                <li className="flex items-center gap-1.5 rounded-full bg-canvas px-2.5 py-1"><Users size={13} aria-hidden /> {h.maxGuests} guests</li>
                <li className="flex items-center gap-1.5 rounded-full bg-canvas px-2.5 py-1"><BedDouble size={13} aria-hidden /> {h.bedrooms} {h.bedrooms === 1 ? "bedroom" : "bedrooms"}</li>
                <li className="flex items-center gap-1.5 rounded-full bg-canvas px-2.5 py-1"><Images size={13} aria-hidden /> {h.photos.length} photos</li>
              </ul>
              <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                <p className="text-sm text-muted"><span className="text-xl font-semibold text-forest">{inr(h.nightlyPrice)}</span> a night</p>
                <button onClick={() => { setOpen({ home: h }); setDone(null); }} aria-label={`Edit ${h.name}`} className="inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-forest ring-1 ring-line hover:bg-forest hover:text-white hover:ring-forest">
                  <Pencil size={15} aria-hidden /> Edit
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {open && (
        <HomeFormModal
          key={open.home?.id ?? "new"}
          home={open.home}
          locations={locations}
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
