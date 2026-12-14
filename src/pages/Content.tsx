import { useEffect, useState } from "react";
import { api, type ContentKey, type ContentResponse, type SiteImage } from "../lib/api";
import { ErrorNote, PageTitle } from "../components/Layout";
import { Fields, type Field } from "../components/ContentEditor";
import { ImageUpload } from "../components/ImageUpload";

// Every piece of website text that is not part of a property, location or review.
// The forms are described below; the backend checks the same shape (backend/src/lib/content.ts).

const heading = (key: string, label: string, hint?: string): Field => ({
  kind: "group",
  key,
  label,
  hint,
  fields: [
    { kind: "text", key: "eyebrow", label: "Small label above the heading", max: 60 },
    { kind: "text", key: "title", label: "Heading", max: 160 },
    { kind: "text", key: "intro", label: "Text under the heading", long: true, max: 600 },
  ],
});
const titleOnly = (key: string, label: string): Field => ({
  kind: "group",
  key,
  label,
  fields: [
    { kind: "text", key: "eyebrow", label: "Small label above the heading", max: 60 },
    { kind: "text", key: "title", label: "Heading", max: 160 },
  ],
});

const policyFields = (key: string, label: string, path: string): Field => ({
  kind: "group",
  key,
  label: `${label} (${path})`,
  fields: [
    { kind: "text", key: "title", label: "Page title", max: 80 },
    { kind: "text", key: "summary", label: "One-line summary", hint: "Shown on the Policies page and in “Other policies” links.", max: 200 },
    { kind: "text", key: "intro", label: "Introduction", long: true, max: 600 },
    { kind: "text", key: "updated", label: "Last updated", hint: "For example, 27 November 2026. Change it when you change the policy.", max: 40 },
    { kind: "text", key: "note", label: "Highlighted note (optional)", long: true, optional: true, max: 400 },
    {
      kind: "list",
      key: "sections",
      label: "Sections",
      hint: "Numbered automatically, and listed in the “On this page” menu.",
      itemName: "Section",
      titleKey: "title",
      fields: [
        { kind: "text", key: "title", label: "Section title", max: 120 },
        { kind: "markdown", key: "body", label: "Text" },
      ],
    },
  ],
});

// photos: which website photo groups (site_images.section) belong to this part; they show above its text.
type PartBase = { key: ContentKey; tab: string; where: string; photos?: string[] };
type Part = (PartBase & { root: "object"; fields: Field[] }) | (PartBase & { root: "list"; field: Extract<Field, { kind: "list" }> });

const parts: Part[] = [
  {
    key: "home",
    tab: "Home page",
    where: "The home page, top to bottom.",
    photos: ["hero", "collection"],
    root: "object",
    fields: [
      { kind: "text", key: "heroNote", label: "Note under the search bar", hint: "Shown when no holiday is coming up.", max: 200 },
      {
        kind: "list",
        key: "highlights",
        label: "Four highlights under the photo",
        itemName: "Highlight",
        titleKey: "title",
        fixed: true,
        fields: [
          { kind: "text", key: "title", label: "Title", max: 60 },
          { kind: "text", key: "text", label: "Text", max: 100 },
        ],
      },
      { kind: "text", key: "locationsTitle", label: "Heading above the location cards", max: 80 },
      heading("collection", "The FlexiGo collection"),
      { kind: "group", key: "guideCard", label: "Collection: Shimla guide panel", hint: "Its points are the first four places on the Places page.", fields: [{ kind: "text", key: "title", label: "Title", max: 60 }, { kind: "text", key: "badge", label: "Badge", max: 60 }] },
      {
        kind: "group",
        key: "tripsCard",
        label: "Collection: trips panel",
        fields: [
          { kind: "text", key: "title", label: "Title", max: 60 },
          { kind: "text", key: "badge", label: "Badge", max: 60 },
          { kind: "strings", key: "points", label: "Points", max: 6 },
          { kind: "text", key: "link", label: "Link (opens in a new tab)", hint: "A full address starting with https://", max: 300 },
        ],
      },
      heading("homes", "Properties"),
      titleOnly("day", "A day here"),
      titleOnly("goodFor", "Good for"),
      {
        kind: "group",
        key: "reviews",
        label: "Guest reviews",
        fields: [
          { kind: "text", key: "eyebrow", label: "Small label above the heading", max: 60 },
          { kind: "text", key: "title", label: "Heading", max: 160 },
          { kind: "text", key: "description", label: "Text under the heading", hint: "{count} is replaced by the number of reviews.", max: 200 },
        ],
      },
      heading("around", "Around you"),
      heading("seasons", "Seasons"),
      titleOnly("faq", "Questions guests ask"),
      { kind: "group", key: "contact", label: "Questions before you book? (last box)", fields: [{ kind: "text", key: "title", label: "Heading", max: 160 }, { kind: "text", key: "text", label: "Text", long: true, max: 300 }] },
    ],
  },
  {
    key: "dayStory",
    tab: "A day here",
    where: "The five steps of “A day here” on the home page.",
    photos: ["day"],
    root: "list",
    field: {
      kind: "list",
      key: "dayStory",
      label: "Steps",
      itemName: "Step",
      titleKey: "title",
      fixed: true,
      fields: [
        { kind: "text", key: "time", label: "Time", max: 12 },
        { kind: "text", key: "title", label: "Title", max: 80 },
        { kind: "text", key: "text", label: "Text", long: true, max: 300 },
      ],
    },
  },
  {
    key: "seasons",
    tab: "Seasons",
    where: "The four seasons on the home page and in the Shimla guide.",
    photos: ["season"],
    root: "list",
    field: {
      kind: "list",
      key: "seasons",
      label: "Seasons",
      itemName: "Season",
      titleKey: "name",
      fixed: true,
      fields: [
        { kind: "text", key: "name", label: "Name", max: 40 },
        { kind: "text", key: "months", label: "Months", max: 60 },
        { kind: "text", key: "temp", label: "Temperature", max: 40 },
        { kind: "text", key: "text", label: "Text", long: true, max: 300 },
      ],
    },
  },
  {
    key: "stayTypes",
    tab: "Good for",
    where: "The four “Good for” cards on the home page, their pages (/stays/...) and the footer. Which properties match is set on each property.",
    root: "list",
    field: {
      kind: "list",
      key: "stayTypes",
      label: "Stay types",
      itemName: "Stay type",
      titleKey: "title",
      fixed: true,
      fields: [
        { kind: "text", key: "title", label: "Name", max: 40 },
        { kind: "text", key: "text", label: "Text", long: true, max: 300 },
      ],
    },
  },
  {
    key: "faqs",
    tab: "FAQs",
    where: "Questions and answers on the home page and the About page.",
    root: "list",
    field: {
      kind: "list",
      key: "faqs",
      label: "Questions",
      itemName: "Question",
      titleKey: "q",
      max: 30,
      fields: [
        { kind: "text", key: "q", label: "Question", max: 200 },
        { kind: "text", key: "a", label: "Answer", long: true, max: 1000 },
      ],
    },
  },
  {
    key: "about",
    tab: "About",
    where: "The About your host page (/about). Its questions come from the FAQs tab.",
    root: "object",
    fields: [
      { kind: "text", key: "eyebrow", label: "Small label above the heading", max: 60 },
      { kind: "text", key: "title", label: "Heading", max: 160 },
      { kind: "markdown", key: "body", label: "Text" },
    ],
  },
  {
    key: "guide",
    tab: "Shimla guide",
    where: "The Shimla guide page (/guide). Its places are under Properties, Places in the guide; its seasons on the Seasons tab.",
    root: "object",
    fields: [
      { kind: "text", key: "eyebrow", label: "Small label above the heading", max: 60 },
      { kind: "text", key: "title", label: "Heading", max: 160 },
      { kind: "text", key: "intro", label: "Text under the heading", long: true, max: 600 },
      { kind: "text", key: "gettingHereTitle", label: "“Getting here” heading", max: 80 },
      {
        kind: "list",
        key: "gettingHere",
        label: "Ways to get here",
        itemName: "Way",
        titleKey: "title",
        max: 6,
        fields: [
          { kind: "text", key: "title", label: "Title", hint: "Shown in bold, for example “By road.”", max: 60 },
          { kind: "text", key: "text", label: "Text", long: true, max: 400 },
        ],
      },
      { kind: "text", key: "seasonsTitle", label: "Seasons heading", max: 80 },
    ],
  },
  {
    key: "policies",
    tab: "Policies",
    where: "The Policies page and the three policy pages.",
    root: "object",
    fields: [
      { kind: "text", key: "title", label: "Policies page heading", max: 80 },
      { kind: "text", key: "intro", label: "Policies page text", long: true, max: 600 },
      policyFields("privacy", "Privacy policy", "/privacy-policy"),
      policyFields("cancellation", "Cancellation and refunds", "/cancellation-policy"),
      policyFields("terms", "Terms of stay", "/terms"),
    ],
  },
];

// The Website tab follows the website itself: pick a page, then edit its sections top to bottom, each with its
// photos and its text side by side. Nothing is saved until "Save changes", which saves every changed section and
// photo together. A text part used on two pages (seasons, FAQs) is the same text on both.
type Source = { key: ContentKey; fields?: string[] };
type Block = { id: string; title: string; hint: string; photos?: string[]; text: Source[] };
type WebPage = { id: string; label: string; path: string; blocks: Block[] };

const webPages: WebPage[] = [
  {
    id: "home",
    label: "Home page",
    path: "/",
    blocks: [
      { id: "hero", title: "Hero", hint: "The big photo at the top, the note under the search bar and the four highlights below it.", photos: ["hero"], text: [{ key: "home", fields: ["heroNote", "highlights"] }] },
      { id: "locations", title: "Locations", hint: "The heading above the location cards. The cards themselves are under Properties, Locations.", text: [{ key: "home", fields: ["locationsTitle"] }] },
      { id: "collection", title: "The FlexiGo collection", hint: "The heading and the two panels: the Shimla guide and trips and cabs.", photos: ["collection-guide", "collection-trips"], text: [{ key: "home", fields: ["collection", "guideCard", "tripsCard"] }] },
      { id: "homes", title: "Properties", hint: "The heading above the property cards. The properties are under Properties.", text: [{ key: "home", fields: ["homes"] }] },
      { id: "day", title: "A day here", hint: "Five moments of a stay, each with its photo. Photos are in the same order as the steps.", photos: ["day"], text: [{ key: "home", fields: ["day"] }, { key: "dayStory" }] },
      { id: "goodFor", title: "Good for", hint: "The four dark cards. Each opens its own page (/stays/...). Which properties match is set on each property.", text: [{ key: "home", fields: ["goodFor"] }, { key: "stayTypes" }] },
      { id: "reviews", title: "Guest reviews", hint: "The heading above the reviews. The reviews themselves are on the Reviews tab.", text: [{ key: "home", fields: ["reviews"] }] },
      { id: "around", title: "Around you", hint: "The heading next to the nearby places. The places are under Properties, Places in the guide (Shimla).", text: [{ key: "home", fields: ["around"] }] },
      { id: "seasons", title: "Seasons", hint: "The four seasons, each with its photo. Also shown in the Shimla guide.", photos: ["season"], text: [{ key: "home", fields: ["seasons"] }, { key: "seasons" }] },
      { id: "faq", title: "Questions guests ask", hint: "Also shown on the About page.", text: [{ key: "home", fields: ["faq"] }, { key: "faqs" }] },
      { id: "contact", title: "Questions before you book?", hint: "The last box, with the WhatsApp and Call buttons.", text: [{ key: "home", fields: ["contact"] }] },
    ],
  },
  {
    id: "guide",
    label: "Shimla guide",
    path: "/guide",
    blocks: [
      { id: "top", title: "Top of the page", hint: "The heading and introduction.", text: [{ key: "guide", fields: ["eyebrow", "title", "intro"] }] },
      { id: "getting", title: "Getting here", hint: "By road, by train and so on.", text: [{ key: "guide", fields: ["gettingHereTitle", "gettingHere"] }] },
      { id: "seasons", title: "Seasons", hint: "The heading only. The seasons themselves are edited on the Home page, Seasons.", text: [{ key: "guide", fields: ["seasonsTitle"] }] },
    ],
  },
  {
    id: "about",
    label: "About",
    path: "/about",
    blocks: [{ id: "about", title: "About your host", hint: "The questions under it are edited on the Home page, Questions guests ask.", text: [{ key: "about" }] }],
  },
  {
    id: "policies",
    label: "Policies",
    path: "/policies",
    blocks: [
      { id: "list", title: "Policies page", hint: "The page that lists the three policies.", text: [{ key: "policies", fields: ["title", "intro"] }] },
      { id: "privacy", title: "Privacy policy", hint: "/privacy-policy", text: [{ key: "policies", fields: ["privacy"] }] },
      { id: "cancellation", title: "Cancellation and refunds", hint: "/cancellation-policy", text: [{ key: "policies", fields: ["cancellation"] }] },
      { id: "terms", title: "Terms of stay", hint: "/terms", text: [{ key: "policies", fields: ["terms"] }] },
    ],
  },
];

type Obj = Record<string, unknown>;
type Photo = { url: string; alt: string };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const pick = (o: unknown, keys: string[]) => Object.fromEntries(keys.map((k) => [k, (o as Obj)?.[k]]));
// A photo group ("day") or a single photo ("collection-guide").
const photosFor = (images: SiteImage[], groups: string[]) => images.filter((i) => groups.includes(i.section) || groups.includes(i.key));

function PhotoField({ image, value, onChange }: { image: SiteImage; value: Photo; onChange: (v: Photo) => void }) {
  return (
    <div className="rounded-2xl bg-stone p-3 ring-1 ring-line">
      <ImageUpload label={image.label.replace(/^[^:]+:\s*(.)/, (_, c: string) => c.toUpperCase())} value={value.url} onChange={(url) => onChange({ ...value, url })} compact />
      <label className="mt-2 block text-xs font-medium text-forest">
        Short description of the photo
        <input required minLength={3} maxLength={200} value={value.alt} onChange={(e) => onChange({ ...value, alt: e.target.value })} className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-forest" />
      </label>
    </div>
  );
}

export function ContentPage() {
  const [data, setData] = useState<ContentResponse | null>(null);
  const [images, setImages] = useState<SiteImage[]>([]);
  const [drafts, setDrafts] = useState<Partial<Record<ContentKey, unknown>>>({});
  const [photoDrafts, setPhotoDrafts] = useState<Record<string, Photo>>({});
  const [pageId, setPageId] = useState("home");
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<ContentResponse>("/admin/content").then(setData).catch((e: Error) => setError(e.message));
    api<{ images: SiteImage[] }>("/admin/images").then((r) => setImages(r.images)).catch((e: Error) => setError(e.message));
  }, []);

  const value = (key: ContentKey) => drafts[key] ?? data?.content[key];
  const photo = (img: SiteImage): Photo => photoDrafts[img.key] ?? { url: img.url, alt: img.alt };
  const changedKeys = contentKeysOf(drafts).filter((k) => !same(drafts[k], data?.content[k]));
  const changedPhotos = images.filter((i) => photoDrafts[i.key] && !same(photoDrafts[i.key], { url: i.url, alt: i.alt }));
  const dirty = changedKeys.length + changedPhotos.length;

  const blockDirty = (b: Block) =>
    b.text.some((s) => changedKeys.includes(s.key) && (!s.fields || !same(pick(drafts[s.key], s.fields), pick(data?.content[s.key], s.fields)))) ||
    (b.photos ? photosFor(changedPhotos, b.photos).length > 0 : false);
  const pageDirty = (p: WebPage) => p.blocks.some(blockDirty);

  // Warn before leaving the admin with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function setText(key: ContentKey, v: unknown) {
    setDrafts((x) => ({ ...x, [key]: v }));
    setNote(null);
  }

  // Puts the original text of one section back into the form (saved only with "Save changes").
  function original(b: Block) {
    if (!data || !window.confirm(`Put back the original text of “${b.title}”? It is saved when you press Save changes.`)) return;
    for (const s of b.text) {
      const def = data.defaults[s.key];
      setText(s.key, s.fields ? { ...(value(s.key) as Obj), ...pick(def, s.fields) } : def);
    }
  }

  async function saveAll(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      for (const key of changedKeys) {
        const label = parts.find((p) => p.key === key)?.tab ?? key;
        const r = await api<{ value: unknown }>(`/admin/content/${key}`, { method: "PUT", body: JSON.stringify(drafts[key]) }).catch((err: Error) => {
          throw new Error(`${label}: ${err.message}`);
        });
        setData((d) => (d ? { ...d, content: { ...d.content, [key]: r.value }, saved: { ...d.saved, [key]: new Date().toISOString() } } : d));
        setDrafts((x) => {
          const n = { ...x };
          delete n[key];
          return n;
        });
      }
      for (const img of changedPhotos) {
        const saved = await api<SiteImage>(`/admin/images/${img.key}`, { method: "PATCH", body: JSON.stringify({ url: photoDrafts[img.key].url.trim(), alt: photoDrafts[img.key].alt.trim() }) }).catch((err: Error) => {
          throw new Error(`${img.label}: ${err.message}`);
        });
        setImages((all) => all.map((x) => (x.key === saved.key ? saved : x)));
        setPhotoDrafts((x) => {
          const n = { ...x };
          delete n[img.key];
          return n;
        });
      }
      setNote("Saved. The website shows the changes within a few minutes.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function undo() {
    if (!window.confirm("Undo every change you have not saved?")) return;
    setDrafts({});
    setPhotoDrafts({});
    setNote(null);
  }

  const page = webPages.find((p) => p.id === pageId)!;

  return (
    <>
      <PageTitle title="Website" subtitle="Change the text and photos guests see. Pick a page, then go down it section by section, the way it looks on the website." />

      <nav aria-label="Website pages" className="no-scrollbar mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-line">
        {webPages.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => { setPageId(p.id); window.scrollTo({ top: 0 }); }}
            aria-current={p.id === pageId ? "page" : undefined}
            className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium ${p.id === pageId ? "bg-forest text-white" : "text-ink hover:bg-canvas"}`}
          >
            {p.label}
            {pageDirty(p) && <span className={`size-2 rounded-full ${p.id === pageId ? "bg-white" : "bg-pine"}`} aria-label="has unsaved changes" />}
          </button>
        ))}
      </nav>

      <ErrorNote message={error} />
      {(!data || !images.length) && !error && <p className="text-sm text-muted">Loading...</p>}

      {data && (
        <form onSubmit={saveAll} className="pb-28">
          <p className="mb-4 text-sm text-muted">
            Tip: write <code className="rounded bg-white px-1">{"{host}"}</code>, <code className="rounded bg-white px-1">{"{phone}"}</code>, <code className="rounded bg-white px-1">{"{email}"}</code>,{" "}
            <code className="rounded bg-white px-1">{"{advance_percent}"}</code> or <code className="rounded bg-white px-1">{"{tax_percent}"}</code> in any text and the website fills in the value from Settings.
          </p>
          <ol className="space-y-5">
            {page.blocks.map((b, n) => {
              const pics = b.photos ? photosFor(images, b.photos) : [];
              const side = pics.length === 1;
              return (
                <li key={`${page.id}-${b.id}`} className="card p-5 sm:p-7">
                  <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
                    <div className="flex items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-forest text-sm font-semibold text-white">{n + 1}</span>
                      <div>
                        <h2 className="flex items-center gap-2 text-xl font-semibold text-forest">
                          {b.title}
                          {blockDirty(b) && <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-medium text-forest">Not saved</span>}
                        </h2>
                        <p className="mt-0.5 text-sm text-muted">{b.hint}</p>
                      </div>
                    </div>
                    <button type="button" onClick={() => original(b)} className="min-h-9 rounded-full px-3 text-xs font-semibold text-muted ring-1 ring-line hover:bg-stone hover:text-forest">
                      Put back original text
                    </button>
                  </div>
                  <div className={side ? "grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]" : "grid gap-6"}>
                    {pics.length > 0 && (
                      <div className={side ? "" : `grid gap-3 sm:grid-cols-2 ${pics.length > 4 ? "lg:grid-cols-3 2xl:grid-cols-5" : pics.length > 2 ? "lg:grid-cols-4" : "lg:grid-cols-2 xl:max-w-3xl"}`}>
                        {pics.map((img) => (
                          <PhotoField key={img.key} image={img} value={photo(img)} onChange={(v) => { setPhotoDrafts((x) => ({ ...x, [img.key]: v })); setNote(null); }} />
                        ))}
                      </div>
                    )}
                    <div className="grid min-w-0 gap-5">
                      {b.text.map((s) => {
                        const part = parts.find((p) => p.key === s.key)!;
                        if (part.root === "list") return <Fields key={s.key} fields={[part.field]} value={{ [part.field.key]: value(s.key) }} onChange={(v) => setText(s.key, v[part.field.key])} />;
                        const defs = s.fields ? part.fields.filter((f) => s.fields!.includes(f.key)) : part.fields;
                        return <Fields key={s.key + (s.fields ?? []).join()} fields={defs} value={value(s.key) as Obj} onChange={(v) => setText(s.key, v)} />;
                      })}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur">
            <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <button disabled={busy || !dirty} className="min-h-11 rounded-full bg-forest px-6 font-semibold text-white hover:bg-forest-soft disabled:opacity-50">{busy ? "Saving..." : "Save changes"}</button>
              {dirty > 0 && !busy && (
                <button type="button" onClick={undo} className="min-h-11 rounded-full px-4 text-sm font-semibold text-forest hover:bg-stone">Undo changes</button>
              )}
              <p role="status" className="text-sm">
                {note ? <span className="text-emerald-800">{note}</span> : dirty ? <span className="text-ink">Unsaved changes on {webPages.filter(pageDirty).map((p) => p.label).join(", ")}.</span> : <span className="text-muted">Everything is saved.</span>}
              </p>
            </div>
          </div>
        </form>
      )}
    </>
  );
}

const contentKeysOf = (o: Partial<Record<ContentKey, unknown>>) => Object.keys(o) as ContentKey[];
