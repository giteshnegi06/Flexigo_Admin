import { useState } from "react";
import { ArrowDown, ArrowUp, Check, MapPin, Minus, Plus, Star, X } from "lucide-react";
import { api, type AmenityGroup, type Home, type HomeAmenity, type HomeReview, type HomeRoom, type Location, type PropertyType, type StayType } from "../lib/api";
import { Modal } from "./Modal";
import { ImageUpload, PhotoManager, type Photo } from "./ImageUpload";
import { Select } from "./Select";

// "Add a property" and "Edit": one form in seven short steps, in the same order as the property's page on the
// website, so every property ends up with the same sections. Most things are picked from ready-made choices
// (tap to add), and only the name, location, prices, cover photo, tagline and summary are needed to save.

type Draft = {
  name: string;
  locationId: number | null;
  propertyType: PropertyType;
  area: string;
  isActive: boolean;
  goodFor: StayType[];
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  minNights: number;
  nightlyPrice: number | null;
  weekendPrice: number | null;
  compareAtPrice: number | null;
  coverPhoto: string;
  photos: Photo[];
  tagline: string;
  summary: string;
  highlights: string[];
  story: string;
  rooms: HomeRoom[];
  amenities: HomeAmenity[];
  checkInTime: string;
  checkOutTime: string;
  houseRules: string[];
  wifiMbps: number | null;
  pin: string;
  mapExact: boolean;
  reviews: HomeReview[];
  airbnbUrl: string;
  icalUrl: string;
};

const STEPS = [
  { title: "Basics", page: "Name, location and the Stay types pages" },
  { title: "Guests and prices", page: "The facts under the name, and the booking card" },
  { title: "Photos", page: "The photo tour at the top of the page" },
  { title: "Description", page: "The tagline, “Why guests love it” and “A day here”" },
  { title: "Rooms and amenities", page: "“The rooms” and “What the property has”" },
  { title: "Rules and map", page: "“House rules and times” and “Location”" },
  { title: "Reviews and links", page: "“Guest reviews”, and the Airbnb links" },
] as const;

// Ready-made choices. Tapping one adds it; the host can still type their own.
const AMENITIES: Record<AmenityGroup, { title: string; items: string[] }> = {
  comfort: { title: "Comfort", items: ["Room heaters", "Smart TV", "Fresh linen and towels", "Hot water (geyser)", "Washing machine", "Wardrobe", "Hair dryer", "Iron"] },
  kitchen: { title: "Kitchen", items: ["Refrigerator, induction hob and kettle", "Cookware, plates, cutlery and glasses", "Microwave", "Water purifier", "Dining table", "Home-cooked meals on request"] },
  work: { title: "Work", items: ["High-speed Wi-Fi", "Dedicated workspace"] },
  safety: { title: "Safety", items: ["Gas leakage alarm", "First aid kit", "Power backup", "Gated community with reception", "CCTV at the entrance", "Fire extinguisher"] },
  outside: { title: "Outside", items: ["Free parking", "Lift access", "Private balcony", "Shared terrace garden with gazebo", "Garden", "Children's play area in the society", "Bonfire on request"] },
};
// What a new property starts with (the same list the API uses when none is sent).
const STARTER_AMENITIES: HomeAmenity[] = [
  ["comfort", "Room heaters"], ["comfort", "Smart TV"], ["comfort", "Fresh linen and towels"],
  ["kitchen", "Refrigerator, induction hob and kettle"], ["kitchen", "Cookware, plates, cutlery and glasses"],
  ["work", "High-speed Wi-Fi"], ["work", "Dedicated workspace"],
  ["safety", "Gas leakage alarm"], ["safety", "First aid kit"], ["safety", "Power backup"], ["safety", "Gated community with reception"],
  ["outside", "Shared terrace garden with gazebo"], ["outside", "Free parking"], ["outside", "Lift access"], ["outside", "Children's play area in the society"],
].map(([group, label]) => ({ group: group as AmenityGroup, label }));
const HIGHLIGHTS = ["Valley views from the balcony", "Fully equipped kitchen", "Home-cooked meals on request", "Fast Wi-Fi for remote work", "Quiet gated community", "Free parking", "Power backup", "Close to Mall Road"];
const RULES = ["No smoking indoors", "No loud music after 10 pm", "No parties or events", "Pets allowed on request", "No pets", "Valid photo ID needed for every guest", "Unmarried couples welcome", "No outside visitors after 8 pm"];
const ROOMS = ["Bedroom", "Living room", "Kitchen", "Dining area", "Bathroom", "Balcony"];
const STAY_TYPES: { value: StayType; label: string }[] = [
  { value: "family", label: "Families" },
  { value: "couple", label: "Couples" },
  { value: "workation", label: "Workation" },
  { value: "friends", label: "Friends and groups" },
];
const GUEST_TYPES: { value: HomeReview["guestType"]; label: string }[] = [...STAY_TYPES, { value: "general", label: "Other" }];
const SOURCES = ["Airbnb", "Google", "Booking.com", "MakeMyTrip", "Direct"].map((s) => ({ value: s, label: s }));

const pretty = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};
const times = (from: number, to: number) =>
  Array.from({ length: (to - from) * 2 + 1 }, (_, i) => {
    const v = `${String(from + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
    return { value: v, label: pretty(v) };
  });

const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base outline-none focus:border-forest";
const num = (v: string) => (v === "" ? null : Number(v));
const chip = (on: boolean) =>
  `inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors ${on ? "bg-forest text-white" : "bg-white text-ink ring-1 ring-line hover:ring-forest"}`;

// Reads "31.0676, 77.1828" or a Google Maps link that contains the point (…/@31.0676,77.1828,… or ?q=31.0676,77.1828).
function parsePin(text: string): { lat: number; lng: number } | null {
  const m = text.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

function toDraft(h: Home | null, locations: Location[]): Draft {
  if (!h) {
    return {
      name: "", locationId: locations[0]?.id ?? null, propertyType: "apartment", area: "", isActive: true, goodFor: [],
      maxGuests: 4, bedrooms: 2, bathrooms: 2, minNights: 1, nightlyPrice: null, weekendPrice: null, compareAtPrice: null,
      coverPhoto: "", photos: [], tagline: "", summary: "", highlights: [], story: "",
      rooms: [], amenities: STARTER_AMENITIES, checkInTime: "13:00", checkOutTime: "11:00",
      houseRules: ["No smoking indoors", "Valid photo ID needed for every guest"], wifiMbps: null, pin: "", mapExact: false,
      reviews: [], airbnbUrl: "", icalUrl: "",
    };
  }
  return {
    name: h.name, locationId: h.locationId, propertyType: h.propertyType, area: h.area ?? "", isActive: h.isActive, goodFor: h.goodFor ?? [],
    maxGuests: h.maxGuests, bedrooms: h.bedrooms, bathrooms: h.bathrooms, minNights: h.minNights,
    nightlyPrice: h.nightlyPrice, weekendPrice: h.weekendPrice, compareAtPrice: h.compareAtPrice,
    coverPhoto: h.coverPhoto, photos: h.photos, tagline: h.tagline, summary: h.summary, highlights: h.highlights ?? [],
    // New properties used to get their summary copied here; show it empty so it is clear nothing was written yet.
    story: h.story === h.summary ? "" : h.story,
    rooms: h.rooms ?? [], amenities: h.amenities ?? [], checkInTime: h.checkInTime, checkOutTime: h.checkOutTime,
    houseRules: h.houseRules ?? [], wifiMbps: h.wifiMbps,
    pin: h.mapLat != null && h.mapLng != null ? `${h.mapLat}, ${h.mapLng}` : "", mapExact: h.mapExact,
    reviews: h.reviews ?? [], airbnbUrl: h.airbnbUrl ?? "", icalUrl: h.icalUrl ?? "",
  };
}

/** What still needs filling in before saving, with the step it is on. */
function problems(d: Draft): { step: number; message: string }[] {
  const out: { step: number; message: string }[] = [];
  const pin = parsePin(d.pin);
  if (d.name.trim().length < 2) out.push({ step: 0, message: "Give the property a name." });
  if (!d.locationId) out.push({ step: 0, message: "Choose a location. Add one on the Locations page first if the list is empty." });
  if (d.nightlyPrice == null || d.nightlyPrice < 1) out.push({ step: 1, message: "Add the weeknight price." });
  if (d.weekendPrice == null || d.weekendPrice < 1) out.push({ step: 1, message: "Add the Friday and Saturday price." });
  if (!d.coverPhoto) out.push({ step: 2, message: "Add a cover photo: upload one, or tap the star on a gallery photo." });
  if (d.tagline.trim().length < 3) out.push({ step: 3, message: "Add a tagline of a few words." });
  if (d.summary.trim().length < 10) out.push({ step: 3, message: "Add a sentence or two for “Why guests love it”." });
  if (d.rooms.some((r) => !r.name.trim())) out.push({ step: 4, message: "Give every room a name, or remove the empty one." });
  if (d.pin && !pin) out.push({ step: 5, message: "The map pin is not a point. Paste coordinates like 31.0676, 77.1828, or leave it empty." });
  if (d.airbnbUrl && !/^https:\/\/\S+$/.test(d.airbnbUrl.trim())) out.push({ step: 6, message: "The Airbnb listing link should start with https://" });
  if (d.icalUrl && !/^https:\/\/\S+$/.test(d.icalUrl.trim())) out.push({ step: 6, message: "The Airbnb calendar link should start with https://" });
  d.reviews.forEach((r, i) => {
    if (!r.guestName.trim() || r.body.trim().length < 5 || r.stayMonth.trim().length < 3) out.push({ step: 6, message: `Review ${i + 1}: add the guest's name, when they stayed and what they wrote.` });
  });
  return out;
}

/** Whether a step has its main content filled in (shown as a tick in the step list). */
function filled(d: Draft, step: number) {
  switch (step) {
    case 0: return d.name.trim().length > 1 && !!d.locationId;
    case 1: return !!d.nightlyPrice && !!d.weekendPrice;
    case 2: return !!d.coverPhoto && d.photos.length > 0;
    case 3: return d.tagline.trim().length > 2 && d.summary.trim().length > 9 && d.highlights.length > 0;
    case 4: return d.rooms.length > 0 && d.amenities.length > 0;
    case 5: return d.houseRules.length > 0 && !!parsePin(d.pin);
    default: return d.reviews.length > 0 || !!d.airbnbUrl;
  }
}

export function HomeFormModal({ home, locations, onClose, onSaved }: { home: Home | null; locations: Location[]; onClose: () => void; onSaved: (message: string) => void }) {
  const [d, setD] = useState<Draft>(() => toDraft(home, locations));
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const last = step === STEPS.length - 1;
  const issues = tried ? problems(d) : [];

  function go(to: number) {
    setStep(to);
    setError(null);
    document.getElementById("home-step")?.scrollIntoView({ block: "start" });
    // Keep the step's own button in view in the step list (it scrolls sideways on narrow screens).
    requestAnimationFrame(() => document.querySelector('[aria-current="step"]')?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  }

  async function save() {
    setTried(true);
    const found = problems(d);
    if (found.length) {
      go(found[0].step);
      return setError(found[0].message);
    }
    setBusy(true);
    setError(null);
    const pin = parsePin(d.pin);
    const body = {
      name: d.name.trim(), locationId: d.locationId, propertyType: d.propertyType, isActive: d.isActive, goodFor: d.goodFor,
      maxGuests: d.maxGuests, bedrooms: d.bedrooms, bathrooms: d.bathrooms, minNights: d.minNights,
      nightlyPrice: d.nightlyPrice, weekendPrice: d.weekendPrice, compareAtPrice: d.compareAtPrice,
      coverPhoto: d.coverPhoto, tagline: d.tagline.trim(), summary: d.summary.trim(), highlights: d.highlights.slice(0, 8), story: d.story.trim(),
      rooms: d.rooms.map((r) => ({ name: r.name.trim(), description: r.description.trim() })),
      amenities: d.amenities, checkInTime: d.checkInTime, checkOutTime: d.checkOutTime, houseRules: d.houseRules,
      wifiMbps: d.wifiMbps, mapLat: pin?.lat ?? null, mapLng: pin?.lng ?? null, mapExact: pin ? d.mapExact : false,
      reviews: d.reviews.map((r) => ({ ...r, guestName: r.guestName.trim(), body: r.body.trim(), stayMonth: r.stayMonth.trim() })),
      airbnbUrl: d.airbnbUrl.trim() || null, icalUrl: d.icalUrl.trim() || null,
    };
    const photos = d.photos.map((p) => ({ url: p.url, alt: p.alt.trim() || undefined }));
    try {
      if (home) {
        await api(`/admin/homes/${home.id}`, { method: "PUT", body: JSON.stringify({ ...body, area: d.area.trim() || null }) });
        await api(`/admin/homes/${home.id}/photos`, { method: "PUT", body: JSON.stringify({ photos }) });
        onSaved(`${body.name} saved. The website shows the changes in a minute or two.`);
      } else {
        await api("/admin/homes", { method: "POST", body: JSON.stringify({ ...body, area: d.area.trim() || undefined, photos }) });
        onSaved(`${body.name} added. It appears on the website in a minute or two.`);
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const primary = "min-h-11 rounded-full bg-forest px-6 font-semibold text-white hover:bg-forest-soft disabled:opacity-60";
  const plain = "min-h-11 rounded-full px-4 text-sm font-semibold text-forest ring-1 ring-line hover:bg-stone";

  return (
    <Modal
      title={home ? `Edit ${home.name}` : "Add a property"}
      subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step].title}`}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-3">
          {step > 0 && <button type="button" onClick={() => go(step - 1)} className={plain}>Back</button>}
          {!last && <button type="button" onClick={() => go(step + 1)} className={home ? plain : primary}>Next: {STEPS[step + 1].title}</button>}
          {(home || last) && (
            <button type="button" onClick={save} disabled={busy} className={primary}>{busy ? "Saving..." : home ? "Save changes" : "Add property"}</button>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      }
    >
      {/* The steps: tap any of them to jump there */}
      <nav aria-label="Form steps" className="no-scrollbar -mx-5 -mt-5 mb-5 flex gap-1.5 overflow-x-auto border-b border-line bg-white px-5 py-3 sm:-mx-7 sm:px-7">
        {STEPS.map((s, i) => {
          const bad = issues.some((p) => p.step === i);
          const done = filled(d, i);
          return (
            <button
              key={s.title}
              type="button"
              onClick={() => go(i)}
              aria-current={i === step ? "step" : undefined}
              className={`flex min-h-9 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-sm font-medium ${i === step ? "bg-forest text-white" : "text-ink hover:bg-stone"}`}
            >
              <span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${bad ? "bg-red-600 text-white" : i === step ? "bg-white/15" : done ? "bg-emerald-600 text-white" : "bg-canvas"}`}>
                {bad ? "!" : done && i !== step ? <Check size={13} aria-hidden /> : i + 1}
              </span>
              {s.title}
              {bad && <span className="sr-only"> (needs attention)</span>}
            </button>
          );
        })}
      </nav>

      <div id="home-step" className="scroll-mt-20">
        <p className="mb-5 rounded-2xl bg-stone px-4 py-3 text-sm text-muted">
          <span className="font-semibold text-forest">On the property page: </span>
          {STEPS[step].page}
        </p>

        {step === 0 && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field text="Property name *" className="sm:col-span-2">
              <input maxLength={120} value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="For example, Pine Cottage" className={input} />
            </Field>
            <Select
              label="Location"
              required
              placeholder="Choose a location"
              value={d.locationId}
              onChange={(v) => set("locationId", v)}
              options={locations.map((l) => ({ value: l.id, label: l.name, hint: `${l.homes} ${l.homes === 1 ? "property" : "properties"}${l.isActive ? "" : " · hidden on website"}` }))}
            />
            <Field text="Area (optional)">
              <input maxLength={80} value={d.area} onChange={(e) => set("area", e.target.value)} placeholder="For example, Panthaghati" className={input} />
            </Field>
            <Group text="Type of property" className="sm:col-span-2">
              {([["apartment", "Apartment", "A flat in a building or society"], ["villa", "Villa", "A standalone house or cottage"]] as const).map(([v, label, hint]) => (
                <button key={v} type="button" aria-pressed={d.propertyType === v} onClick={() => set("propertyType", v)} className={`min-h-14 flex-1 rounded-2xl px-4 py-2 text-left ${d.propertyType === v ? "bg-forest text-white" : "bg-white ring-1 ring-line hover:ring-forest"}`}>
                  <span className="block font-semibold">{label}</span>
                  <span className={`block text-xs ${d.propertyType === v ? "text-white/70" : "text-muted"}`}>{hint}</span>
                </button>
              ))}
            </Group>
            <Group text="Good for" hint="The property also appears on these Stay types pages." className="sm:col-span-2">
              {STAY_TYPES.map((t) => {
                const on = d.goodFor.includes(t.value);
                return (
                  <button key={t.value} type="button" aria-pressed={on} onClick={() => set("goodFor", on ? d.goodFor.filter((x) => x !== t.value) : [...d.goodFor, t.value])} className={chip(on)}>
                    {on && <Check size={14} aria-hidden />} {t.label}
                  </button>
                );
              })}
            </Group>
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-forest sm:col-span-2">
              <input type="checkbox" checked={d.isActive} onChange={(e) => set("isActive", e.target.checked)} className="size-5 accent-forest" />
              Show this property on the website
            </label>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stepper text="Guests, at most" value={d.maxGuests} min={1} max={20} onChange={(v) => set("maxGuests", v)} />
              <Stepper text="Bedrooms" value={d.bedrooms} min={0} max={20} onChange={(v) => set("bedrooms", v)} />
              <Stepper text="Bathrooms" value={d.bathrooms} min={0} max={20} onChange={(v) => set("bathrooms", v)} />
              <Stepper text="Minimum nights" value={d.minNights} min={1} max={30} onChange={(v) => set("minNights", v)} />
            </div>
            <div>
              <p className="text-sm font-medium text-forest">Prices</p>
              <p className="text-sm text-muted">For the whole property, per night, before taxes.</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <Money text="Weeknight *" value={d.nightlyPrice} onChange={(v) => setD((x) => ({ ...x, nightlyPrice: v, weekendPrice: x.weekendPrice == null || x.weekendPrice === x.nightlyPrice ? v : x.weekendPrice }))} />
                <Money text="Friday and Saturday *" value={d.weekendPrice} onChange={(v) => set("weekendPrice", v)} />
                <Money text="Was price (optional)" hint="Shown crossed out, as a saving" value={d.compareAtPrice} onChange={(v) => set("compareAtPrice", v)} />
              </div>
            </div>
            <Field text="Wi-Fi speed in Mbps (optional)" className="sm:max-w-xs">
              <input type="number" inputMode="numeric" min={0} value={d.wifiMbps ?? ""} onChange={(e) => set("wifiMbps", num(e.target.value))} placeholder="For example, 100" className={input} />
            </Field>
          </div>
        )}

        {step === 2 && (
          <div>
            <ImageUpload label="Cover photo *" value={d.coverPhoto} onChange={(url) => set("coverPhoto", url)} />
            <p className="mb-1 mt-6 text-sm font-medium text-forest">More photos</p>
            <p className="mb-3 text-sm text-muted">Add 6 or more: living room, each bedroom, kitchen, bathroom, balcony and the view. Tap the star to make one the cover.</p>
            <PhotoManager photos={d.photos} onChange={(p) => set("photos", p)} cover={d.coverPhoto} onCover={(url) => set("coverPhoto", url)} />
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-6">
            <Field text="Tagline *" hint="One line under the name.">
              <input maxLength={200} value={d.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder="For example, A bright, calm two-bedroom home with valley views" className={input} />
            </Field>
            <Field text="Why guests love it *" hint="Two or three sentences about the property.">
              <textarea rows={3} maxLength={2000} value={d.summary} onChange={(e) => set("summary", e.target.value)} placeholder="Big windows look out over the valley, the kitchen has everything for home cooking, and Mall Road is a short drive away." className={input} />
            </Field>
            <ListEditor text="Highlights" hint="Short points shown with icons. Tap a suggestion or type your own (up to 8)." items={d.highlights} onChange={(v) => set("highlights", v)} suggestions={HIGHLIGHTS} max={8} placeholder="For example, Sunset views from the terrace" />
            <Field text="A day here (optional)" hint="What a day at the property feels like, morning to night. Left empty, the summary above is shown.">
              <textarea rows={4} maxLength={3000} value={d.story} onChange={(e) => set("story", e.target.value)} placeholder="Wake up to the valley in the morning light, have tea on the balcony, spend the afternoon on Mall Road and come back to a warm dinner." className={input} />
            </Field>
          </div>
        )}

        {step === 4 && (
          <div className="grid gap-8">
            <RoomsEditor rooms={d.rooms} onChange={(v) => set("rooms", v)} />
            <AmenitiesEditor items={d.amenities} onChange={(v) => set("amenities", v)} />
          </div>
        )}

        {step === 5 && (
          <div className="grid gap-8">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Check-in from" value={d.checkInTime} onChange={(v) => set("checkInTime", v)} options={times(9, 20)} />
              <Select label="Check-out by" value={d.checkOutTime} onChange={(v) => set("checkOutTime", v)} options={times(6, 14)} />
            </div>
            <ListEditor text="House rules" hint="Tap the ones that apply, or type your own." items={d.houseRules} onChange={(v) => set("houseRules", v)} suggestions={RULES} max={15} placeholder="For example, Quiet hours after 10 pm" />
            <MapPinField d={d} set={set} />
          </div>
        )}

        {step === 6 && (
          <div className="grid gap-8">
            <ReviewsEditor reviews={d.reviews} onChange={(v) => set("reviews", v)} shared={home?.sharedReviews ?? 0} />
            <div className="grid gap-4">
              <Field text="Airbnb listing link (optional)" hint="Shows “Prefer Airbnb? This property is also listed there” under the booking card.">
                <input type="url" value={d.airbnbUrl} onChange={(e) => set("airbnbUrl", e.target.value)} placeholder="https://www.airbnb.co.in/rooms/..." className={input} />
              </Field>
              <Field text="Airbnb calendar link (optional)" hint="Private, never shown to guests. In Airbnb: Calendar > Availability > Connect calendars > Export calendar.">
                <input type="url" value={d.icalUrl} onChange={(e) => set("icalUrl", e.target.value)} placeholder="https://www.airbnb.co.in/calendar/ical/..." className={input} />
              </Field>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function Field({ text, hint, className = "", children }: { text: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block text-sm font-medium text-forest ${className}`}>
      {text}
      {hint && <span className="block text-sm font-normal text-muted">{hint}</span>}
      {children}
    </label>
  );
}

/** A label over a row of buttons (not a single input, so it is a group rather than a <label>). */
function Group({ text, hint, className = "", children }: { text: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={text} className={className}>
      <p className="text-sm font-medium text-forest">{text}</p>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Stepper({ text, value, min, max, onChange }: { text: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const btn = "grid size-10 shrink-0 place-items-center rounded-full ring-1 ring-line hover:bg-forest hover:text-white hover:ring-forest disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink";
  return (
    <div role="group" aria-label={text} className="rounded-2xl p-3 ring-1 ring-line">
      <p className="text-sm font-medium text-forest">{text}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`Fewer ${text.toLowerCase()}`} className={btn}><Minus size={16} aria-hidden /></button>
        <span className="text-xl font-semibold text-forest" aria-live="polite">{value}</span>
        <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`More ${text.toLowerCase()}`} className={btn}><Plus size={16} aria-hidden /></button>
      </div>
    </div>
  );
}

function Money({ text, hint, value, onChange }: { text: string; hint?: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <Field text={text}>
      <span className="relative mt-1 block">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">₹</span>
        <input type="number" inputMode="numeric" min={0} step={100} value={value ?? ""} onChange={(e) => onChange(num(e.target.value))} placeholder="5000" className={`${input} mt-0 pl-7`} />
      </span>
      {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </Field>
  );
}

/** A short list of lines: tap a suggestion to add it, or type one and press Enter. */
function ListEditor({ text, hint, items, onChange, suggestions, max, placeholder }: { text: string; hint: string; items: string[]; onChange: (v: string[]) => void; suggestions: string[]; max: number; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const full = items.length >= max;
  const add = (v: string) => {
    const t = v.trim();
    if (t.length < 2 || full || items.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    onChange([...items, t]);
    setDraft("");
  };
  const left = suggestions.filter((s) => !items.some((x) => x.toLowerCase() === s.toLowerCase()));
  return (
    <div>
      <p className="text-sm font-medium text-forest">{text}</p>
      <p className="text-sm text-muted">{hint}</p>
      {items.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.map((t) => (
            <li key={t} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-forest py-1 pl-3.5 pr-1 text-sm font-medium text-white">
              {t}
              <button type="button" onClick={() => onChange(items.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="grid size-7 place-items-center rounded-full hover:bg-white/15"><X size={14} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      {!full && left.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {left.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className={chip(false)}><Plus size={14} aria-hidden /> {s}</button>
          ))}
        </div>
      )}
      {!full && (
        <div className="mt-3 flex gap-2">
          <input
            value={draft}
            maxLength={160}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(draft);
              }
            }}
            aria-label={`Add to ${text.toLowerCase()}`}
            placeholder={placeholder}
            className={`${input} mt-0`}
          />
          <button type="button" onClick={() => add(draft)} disabled={draft.trim().length < 2} className="min-h-11 shrink-0 rounded-full bg-forest px-5 text-sm font-semibold text-white disabled:opacity-40">Add</button>
        </div>
      )}
    </div>
  );
}

function RoomsEditor({ rooms, onChange }: { rooms: HomeRoom[]; onChange: (v: HomeRoom[]) => void }) {
  const update = (i: number, r: Partial<HomeRoom>) => onChange(rooms.map((x, j) => (j === i ? { ...x, ...r } : x)));
  const move = (i: number, by: number) => {
    const next = [...rooms];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  function add(kind: string) {
    // Bedrooms are numbered so each gets its own row: Bedroom 1, Bedroom 2...
    const name = kind === "Bedroom" ? `Bedroom ${rooms.filter((r) => /^bedroom\b/i.test(r.name)).length + 1}` : kind;
    onChange([...rooms, { name, description: "" }]);
  }
  const iconBtn = "grid size-9 place-items-center rounded-full text-muted hover:bg-stone hover:text-forest disabled:opacity-30";
  return (
    <div>
      <p className="text-sm font-medium text-forest">The rooms</p>
      <p className="text-sm text-muted">Tap to add a room, then say what is in it: beds, view, what is special.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {ROOMS.map((r) => <button key={r} type="button" onClick={() => add(r)} disabled={rooms.length >= 20} className={chip(false)}><Plus size={14} aria-hidden /> {r}</button>)}
      </div>
      {rooms.length > 0 && (
        <ol className="mt-4 grid gap-3">
          {rooms.map((r, i) => (
            <li key={i} className="rounded-2xl p-3 ring-1 ring-line">
              <div className="flex items-center gap-1">
                <input value={r.name} maxLength={80} onChange={(e) => update(i, { name: e.target.value })} aria-label={`Room ${i + 1} name`} placeholder="Room name" className="min-h-10 min-w-0 flex-1 rounded-lg px-2 text-base font-semibold text-forest outline-none hover:bg-stone focus:bg-stone" />
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${r.name || "room"} up`} className={iconBtn}><ArrowUp size={16} aria-hidden /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === rooms.length - 1} aria-label={`Move ${r.name || "room"} down`} className={iconBtn}><ArrowDown size={16} aria-hidden /></button>
                <button type="button" onClick={() => onChange(rooms.filter((_, j) => j !== i))} aria-label={`Remove ${r.name || "room"}`} className={iconBtn}><X size={16} aria-hidden /></button>
              </div>
              <textarea rows={2} maxLength={600} value={r.description} onChange={(e) => update(i, { description: e.target.value })} aria-label={`What is in ${r.name || "this room"}`} placeholder="For example, King-size bed, wardrobe and a window onto the valley." className={`${input} mt-2`} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function AmenitiesEditor({ items, onChange }: { items: HomeAmenity[]; onChange: (v: HomeAmenity[]) => void }) {
  const [own, setOwn] = useState("");
  const [group, setGroup] = useState<AmenityGroup>("comfort");
  const has = (label: string) => items.some((a) => a.label.toLowerCase() === label.toLowerCase());
  const toggle = (g: AmenityGroup, label: string) => onChange(has(label) ? items.filter((a) => a.label.toLowerCase() !== label.toLowerCase()) : [...items, { group: g, label }]);
  const addOwn = () => {
    const t = own.trim();
    if (t.length < 2 || has(t)) return;
    onChange([...items, { group, label: t }]);
    setOwn("");
  };
  return (
    <div>
      <p className="text-sm font-medium text-forest">What the property has <span className="font-normal text-muted">· {items.length} chosen</span></p>
      <p className="text-sm text-muted">Tap to turn on or off.</p>
      <div className="mt-3 grid gap-4">
        {(Object.keys(AMENITIES) as AmenityGroup[]).map((g) => {
          const extra = items.filter((a) => a.group === g && !AMENITIES[g].items.some((x) => x.toLowerCase() === a.label.toLowerCase()));
          return (
            <div key={g} role="group" aria-label={AMENITIES[g].title}>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">{AMENITIES[g].title}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {[...AMENITIES[g].items, ...extra.map((a) => a.label)].map((label) => {
                  const on = has(label);
                  return (
                    <button key={label} type="button" aria-pressed={on} onClick={() => toggle(g, label)} className={chip(on)}>
                      {on ? <Check size={14} aria-hidden /> : <Plus size={14} aria-hidden />} {label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_11rem_auto] sm:items-end">
        <Field text="Something else?">
          <input
            value={own}
            maxLength={120}
            onChange={(e) => setOwn(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addOwn();
              }
            }}
            placeholder="For example, Board games"
            className={input}
          />
        </Field>
        <Select label="Under" value={group} onChange={setGroup} options={(Object.keys(AMENITIES) as AmenityGroup[]).map((g) => ({ value: g, label: AMENITIES[g].title }))} />
        <button type="button" onClick={addOwn} disabled={own.trim().length < 2} className="min-h-11 rounded-full bg-forest px-5 text-sm font-semibold text-white disabled:opacity-40">Add</button>
      </div>
    </div>
  );
}

function MapPinField({ d, set }: { d: Draft; set: <K extends keyof Draft>(k: K, v: Draft[K]) => void }) {
  const pin = parsePin(d.pin);
  return (
    <div>
      <Field text="Location on the map (optional)" hint="Paste a Google Maps link or the coordinates. Left empty, the map is hidden.">
        <input value={d.pin} onChange={(e) => set("pin", e.target.value)} placeholder="31.0676, 77.1828 or a Google Maps link" className={input} />
      </Field>
      <p className={`mt-1 text-xs ${d.pin && !pin ? "text-red-700" : "text-muted"}`}>
        {d.pin && !pin ? (
          "Could not find a point in that. In Google Maps, right-click the building and click the numbers at the top to copy them."
        ) : pin ? (
          <>
            <MapPin size={12} className="inline" aria-hidden /> {pin.lat}, {pin.lng}.{" "}
            <a href={`https://www.google.com/maps/search/?api=1&query=${pin.lat},${pin.lng}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-forest underline">Check it on Google Maps</a>
          </>
        ) : (
          "In Google Maps, right-click the building and click the numbers at the top to copy them."
        )}
      </p>
      <label className="mt-3 flex min-h-11 items-center gap-3 text-sm font-medium text-forest">
        <input type="checkbox" checked={d.mapExact} disabled={!pin} onChange={(e) => set("mapExact", e.target.checked)} className="size-5 accent-forest" />
        This is the exact building (shows “Get directions”). Leave off to show the area only.
      </label>
    </div>
  );
}

function ReviewsEditor({ reviews, onChange, shared }: { reviews: HomeReview[]; onChange: (v: HomeReview[]) => void; shared: number }) {
  const update = (i: number, r: Partial<HomeReview>) => onChange(reviews.map((x, j) => (j === i ? { ...x, ...r } : x)));
  const add = () => onChange([...reviews, { guestName: "", guestType: "family", rating: 5, body: "", source: "Airbnb", stayMonth: "" }]);
  return (
    <div>
      <p className="text-sm font-medium text-forest">Guest reviews of this property</p>
      <p className="text-sm text-muted">
        Copy real reviews from Airbnb or Google, word for word.
        {shared > 0 && ` ${shared} reviews of you as a host are already shown on every property.`}
      </p>
      {reviews.length > 0 && (
        <ol className="mt-4 grid gap-3">
          {reviews.map((r, i) => (
            <li key={i} className="rounded-2xl p-4 ring-1 ring-line">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-forest">Review {i + 1}</p>
                <button type="button" onClick={() => onChange(reviews.filter((_, j) => j !== i))} className="min-h-9 rounded-full px-3 text-sm font-medium text-muted hover:bg-stone hover:text-forest">Remove</button>
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <Field text="Guest's name"><input value={r.guestName} maxLength={80} onChange={(e) => update(i, { guestName: e.target.value })} placeholder="For example, Priya" className={input} /></Field>
                <Field text="When they stayed"><input value={r.stayMonth} maxLength={20} onChange={(e) => update(i, { stayMonth: e.target.value })} placeholder="For example, October 2026" className={input} /></Field>
                <Select label="Who stayed" value={r.guestType} onChange={(v) => update(i, { guestType: v })} options={GUEST_TYPES} />
                <Select label="Review from" value={r.source} onChange={(v) => update(i, { source: v })} options={SOURCES.some((s) => s.value === r.source) ? SOURCES : [...SOURCES, { value: r.source, label: r.source }]} />
              </div>
              <div role="group" aria-label="Stars" className="mt-3 flex items-center gap-1">
                <span className="mr-2 text-sm font-medium text-forest">Stars</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => update(i, { rating: n })} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} aria-pressed={r.rating === n} className="grid size-9 place-items-center rounded-full hover:bg-stone">
                    <Star size={20} aria-hidden className={n <= r.rating ? "fill-pine text-pine" : "text-line"} />
                  </button>
                ))}
              </div>
              <Field text="What they wrote" className="mt-2"><textarea rows={3} maxLength={2000} value={r.body} onChange={(e) => update(i, { body: e.target.value })} className={input} /></Field>
            </li>
          ))}
        </ol>
      )}
      <button type="button" onClick={add} disabled={reviews.length >= 40} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-forest ring-1 ring-line hover:bg-forest hover:text-white hover:ring-forest">
        <Plus size={16} aria-hidden /> Add a review
      </button>
    </div>
  );
}
