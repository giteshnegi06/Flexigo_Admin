// Builds the "Website text" forms from a short description of each part of the site (see pages/Content.tsx),
// so adding a field to the website only needs a line there, not a new form.
import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from "lucide-react";

export type Field =
  | { kind: "text"; key: string; label: string; hint?: string; long?: boolean; optional?: boolean; max?: number }
  | { kind: "markdown"; key: string; label: string; hint?: string }
  | { kind: "group"; key: string; label: string; hint?: string; fields: Field[] }
  | { kind: "list"; key: string; label: string; hint?: string; fields: Field[]; itemName: string; titleKey: string; fixed?: boolean; max?: number }
  | { kind: "strings"; key: string; label: string; hint?: string; max?: number };

type Obj = Record<string, unknown>;

const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base outline-none focus:border-forest";
const label = "block text-sm font-medium text-forest";
const hintClass = "mt-1 block text-xs font-normal text-muted";
const iconButton = "grid size-9 place-items-center rounded-full text-muted hover:bg-stone hover:text-forest disabled:opacity-30 disabled:hover:bg-transparent";

/** An empty item with the right shape, for "Add" buttons. */
function blank(fields: Field[]): Obj {
  return Object.fromEntries(fields.map((f) => [f.key, f.kind === "group" ? blank(f.fields) : f.kind === "list" || f.kind === "strings" ? [] : ""]));
}

function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function Fields({ fields, value, onChange }: { fields: Field[]; value: Obj; onChange: (v: Obj) => void }) {
  return (
    <div className="grid gap-4">
      {fields.map((f) => (
        <FieldInput key={f.key} field={f} value={value[f.key]} onChange={(v) => onChange({ ...value, [f.key]: v })} />
      ))}
    </div>
  );
}

function FieldInput({ field: f, value, onChange }: { field: Field; value: unknown; onChange: (v: unknown) => void }) {
  const id = useId();
  if (f.kind === "text") {
    const v = (value as string) ?? "";
    return (
      <label className={label} htmlFor={id}>
        {f.label}
        {!f.optional && " *"}
        {f.long ? (
          <textarea id={id} rows={3} required={!f.optional} maxLength={f.max ?? 1000} value={v} onChange={(e) => onChange(e.target.value)} className={input} />
        ) : (
          <input id={id} required={!f.optional} maxLength={f.max ?? 200} value={v} onChange={(e) => onChange(e.target.value)} className={input} />
        )}
        {f.hint && <span className={hintClass}>{f.hint}</span>}
      </label>
    );
  }
  if (f.kind === "markdown") {
    const v = (value as string) ?? "";
    return (
      <label className={label} htmlFor={id}>
        {f.label} *
        <textarea id={id} required rows={Math.min(18, Math.max(5, v.split("\n").length + 1))} maxLength={20000} value={v} onChange={(e) => onChange(e.target.value)} className={`${input} font-mono text-sm leading-relaxed`} />
        <span className={hintClass}>
          {f.hint ? `${f.hint} ` : ""}Blank line = new paragraph. Start a line with "- " for a list. **bold**, [link text](https://...) and | tables | work.
        </span>
      </label>
    );
  }
  if (f.kind === "group") {
    return (
      <fieldset className="rounded-2xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold text-forest">{f.label}</legend>
        {f.hint && <p className="-mt-1 mb-3 text-xs text-muted">{f.hint}</p>}
        <Fields fields={f.fields} value={(value as Obj) ?? {}} onChange={onChange} />
      </fieldset>
    );
  }
  if (f.kind === "strings") {
    const list = (value as string[]) ?? [];
    return (
      <fieldset className="rounded-2xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold text-forest">{f.label}</legend>
        {f.hint && <p className="-mt-1 mb-3 text-xs text-muted">{f.hint}</p>}
        <ul className="grid gap-2">
          {list.map((s, i) => (
            <li key={i} className="flex items-center gap-2">
              <input aria-label={`${f.label} ${i + 1}`} required maxLength={160} value={s} onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))} className={`${input} mt-0`} />
              <button type="button" onClick={() => onChange(list.filter((_, j) => j !== i))} aria-label={`Remove line ${i + 1}`} disabled={list.length <= 1} className={iconButton}><Trash2 size={16} aria-hidden /></button>
            </li>
          ))}
        </ul>
        {list.length < (f.max ?? 10) && (
          <button type="button" onClick={() => onChange([...list, ""])} className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-forest ring-1 ring-line hover:bg-stone"><Plus size={16} aria-hidden /> Add a line</button>
        )}
      </fieldset>
    );
  }
  return <ListInput field={f} value={(value as Obj[]) ?? []} onChange={onChange} />;
}

function ListInput({ field: f, value: list, onChange }: { field: Extract<Field, { kind: "list" }>; value: Obj[]; onChange: (v: Obj[]) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-semibold text-forest">{f.label}</legend>
      {f.hint && <p className="-mt-1 mb-1 text-xs text-muted">{f.hint}</p>}
      {list.map((item, i) => {
        const isOpen = open === i;
        const title = String(item[f.titleKey] ?? "").trim() || `New ${f.itemName.toLowerCase()}`;
        return (
          // An empty required field inside a closed item opens it, so the host can see what to fill in.
          <div key={i} onInvalidCapture={() => setOpen(i)} className="rounded-2xl border border-line bg-white">
            <div className="flex items-center gap-1 pr-2">
              <button type="button" onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 px-4 text-left">
                <ChevronDown size={17} className={`shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                <span className="shrink-0 text-xs font-semibold text-muted">{i + 1}</span>
                <span className="truncate text-sm font-medium text-ink">{title}</span>
              </button>
              {!f.fixed && (
                <>
                  <button type="button" onClick={() => { onChange(move(list, i, i - 1)); setOpen(isOpen ? i - 1 : open); }} disabled={i === 0} aria-label={`Move ${title} up`} className={iconButton}><ArrowUp size={16} aria-hidden /></button>
                  <button type="button" onClick={() => { onChange(move(list, i, i + 1)); setOpen(isOpen ? i + 1 : open); }} disabled={i === list.length - 1} aria-label={`Move ${title} down`} className={iconButton}><ArrowDown size={16} aria-hidden /></button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!window.confirm(`Remove "${title}"? It goes when you save.`)) return;
                      onChange(list.filter((_, j) => j !== i));
                      setOpen(null);
                    }}
                    disabled={list.length <= 1}
                    aria-label={`Remove ${title}`}
                    className={iconButton}
                  >
                    <Trash2 size={16} aria-hidden />
                  </button>
                </>
              )}
            </div>
            {/* Closed items stay in the page (hidden) so the browser still checks their required fields on save. */}
            <div hidden={!isOpen} className="border-t border-line p-4">
              <Fields fields={f.fields} value={item} onChange={(v) => onChange(list.map((x, j) => (j === i ? v : x)))} />
            </div>
          </div>
        );
      })}
      {!f.fixed && list.length < (f.max ?? 30) && (
        <button
          type="button"
          onClick={() => {
            onChange([...list, blank(f.fields)]);
            setOpen(list.length);
          }}
          className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-forest ring-1 ring-line hover:bg-stone"
        >
          <Plus size={16} aria-hidden /> Add {f.itemName.toLowerCase()}
        </button>
      )}
    </fieldset>
  );
}
