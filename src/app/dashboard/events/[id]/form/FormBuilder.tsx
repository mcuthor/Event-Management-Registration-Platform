"use client";

import { useRef, useState } from "react";
import { CHOICE_TYPES, FIELD_TYPES, FIELD_TYPE_LABELS, type FieldTypeName } from "@/lib/constants";
import { btnGhost, btnPrimary, inputClass } from "@/components/ui";

type BField = {
  key: number;
  id?: string;
  label: string;
  type: FieldTypeName;
  required: boolean;
  placeholder: string;
  optionsText: string;
  minLength: string;
  maxLength: string;
  min: string;
  max: string;
  isLocked: boolean;
};

export type DbField = {
  id: string;
  label: string;
  type: string;
  required: boolean;
  placeholder: string | null;
  options: unknown;
  validation: unknown;
  isLocked: boolean;
};

const PRESETS: { label: string; type: FieldTypeName; options?: string[]; min?: number; max?: number }[] = [
  { label: "College / University", type: "TEXT" },
  { label: "Course / Branch", type: "TEXT" },
  { label: "Year of study", type: "DROPDOWN", options: ["1st year", "2nd year", "3rd year", "4th year", "Other"] },
  { label: "Company", type: "TEXT" },
  { label: "Designation", type: "TEXT" },
  { label: "Age", type: "NUMBER", min: 5, max: 120 },
  { label: "Gender", type: "RADIO", options: ["Female", "Male", "Other", "Prefer not to say"] },
  { label: "Address", type: "TEXTAREA" },
];

const blank = (key: number): BField => ({
  key, label: "", type: "TEXT", required: false, placeholder: "", optionsText: "",
  minLength: "", maxLength: "", min: "", max: "", isLocked: false,
});

export default function FormBuilder({ eventId, slug, initial }: { eventId: string; slug: string; initial: DbField[] }) {
  const counter = useRef(0);
  const nextKey = () => ++counter.current;

  const fromDb = (f: DbField): BField => {
    const rules = (f.validation ?? {}) as Record<string, number | undefined>;
    return {
      key: nextKey(), id: f.id, label: f.label, type: f.type as FieldTypeName, required: f.required,
      placeholder: f.placeholder ?? "",
      optionsText: Array.isArray(f.options) ? (f.options as string[]).join("\n") : "",
      minLength: rules.minLength?.toString() ?? "", maxLength: rules.maxLength?.toString() ?? "",
      min: rules.min?.toString() ?? "", max: rules.max?.toString() ?? "", isLocked: f.isLocked,
    };
  };

  const [fields, setFields] = useState<BField[]>(() => initial.map(fromDb));
  const [error, setError] = useState<{ message: string; index: number | null } | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const patch = (i: number, p: Partial<BField>) => {
    setSaved(false);
    setFields((fs) => fs.map((f, idx) => (idx === i ? { ...f, ...p } : f)));
  };
  const move = (i: number, dir: -1 | 1) => {
    setSaved(false);
    setFields((fs) => {
      const j = i + dir;
      if (j < 0 || j >= fs.length) return fs;
      const copy = [...fs];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  };
  const remove = (i: number) => {
    setSaved(false);
    setFields((fs) => fs.filter((_, idx) => idx !== i));
  };
  const addPreset = (p: (typeof PRESETS)[number]) => {
    setSaved(false);
    setFields((fs) => [
      ...fs,
      { ...blank(nextKey()), label: p.label, type: p.type, optionsText: p.options?.join("\n") ?? "", min: p.min?.toString() ?? "", max: p.max?.toString() ?? "" },
    ]);
  };

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    const num = (s: string) => (s.trim() === "" ? undefined : Number(s));
    const payload = fields.map((f) => ({
      id: f.id,
      label: f.label,
      type: f.type,
      required: f.required,
      placeholder: f.placeholder,
      options: CHOICE_TYPES.includes(f.type) ? f.optionsText.split("\n").map((s) => s.trim()).filter(Boolean) : undefined,
      validation: { minLength: num(f.minLength), maxLength: num(f.maxLength), min: num(f.min), max: num(f.max) },
    }));
    try {
      const res = await fetch(`/api/events/${eventId}/form`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError({ message: data.error ?? "Couldn't save the form", index: data.index ?? null });
        return;
      }
      setFields((data.fields as DbField[]).map(fromDb)); // pick up the new ids so the next save updates instead of duplicating
      setSaved(true);
    } catch {
      setError({ message: "Couldn't reach the server. Check your connection and try again.", index: null });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error.message}</p>
      )}

      <ul className="space-y-3">
        {fields.map((f, i) => {
          const isChoice = CHOICE_TYPES.includes(f.type);
          const isText = f.type === "TEXT" || f.type === "TEXTAREA";
          return (
            <li key={f.key} className={`rounded-xl border bg-white p-4 ${error?.index === i ? "border-red-400" : "border-ink/10"}`}>
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-[12rem] flex-1">
                  <label className="mb-1 block text-xs font-medium text-ink/70">Label</label>
                  <input
                    value={f.label}
                    onChange={(e) => patch(i, { label: e.target.value })}
                    disabled={f.isLocked}
                    maxLength={100}
                    className={`${inputClass} disabled:bg-ink/5`}
                    placeholder="e.g. College name"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink/70">Type</label>
                  <select
                    value={f.type}
                    onChange={(e) => patch(i, { type: e.target.value as FieldTypeName })}
                    disabled={f.isLocked}
                    className={`${inputClass} disabled:bg-ink/5`}
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t} value={t}>{FIELD_TYPE_LABELS[t]}</option>
                    ))}
                  </select>
                </div>
                <label className="mt-6 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={f.required}
                    disabled={f.isLocked}
                    onChange={(e) => patch(i, { required: e.target.checked })}
                  />
                  Required
                </label>
              </div>

              {isChoice && (
                <div className="mt-3">
                  <label className="mb-1 block text-xs font-medium text-ink/70">Options (one per line)</label>
                  <textarea value={f.optionsText} onChange={(e) => patch(i, { optionsText: e.target.value })} rows={4} className={inputClass} />
                </div>
              )}
              {!isChoice && f.type !== "DATE" && (
                <div className="mt-3">
                  <label className="mb-1 block text-xs font-medium text-ink/70">Placeholder (optional)</label>
                  <input value={f.placeholder} onChange={(e) => patch(i, { placeholder: e.target.value })} maxLength={100} className={inputClass} />
                </div>
              )}
              {isText && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink/70">Minimum length (optional)</label>
                    <input type="number" min={0} value={f.minLength} onChange={(e) => patch(i, { minLength: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink/70">Maximum length (optional)</label>
                    <input type="number" min={0} value={f.maxLength} onChange={(e) => patch(i, { maxLength: e.target.value })} className={inputClass} />
                  </div>
                </div>
              )}
              {f.type === "NUMBER" && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink/70">Smallest value (optional)</label>
                    <input type="number" value={f.min} onChange={(e) => patch(i, { min: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink/70">Largest value (optional)</label>
                    <input type="number" value={f.max} onChange={(e) => patch(i, { max: e.target.value })} className={inputClass} />
                  </div>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" className={btnGhost} onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">Move up</button>
                <button type="button" className={btnGhost} onClick={() => move(i, 1)} disabled={i === fields.length - 1} aria-label="Move down">Move down</button>
                {f.isLocked ? (
                  <span className="text-xs text-ink/60">Always collected, can't be removed</span>
                ) : (
                  <button type="button" className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50" onClick={() => remove(i)}>
                    Remove field
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="rounded-xl border border-dashed border-ink/20 bg-white p-4">
        <p className="mb-2 text-sm font-medium">Add a field</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className={btnGhost} onClick={() => addPreset(p)}>{p.label}</button>
          ))}
          <button
            type="button"
            className={btnGhost}
            onClick={() => {
              setSaved(false);
              setFields((fs) => [...fs, blank(nextKey())]);
            }}
          >
            Custom field
          </button>
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-ink/10 bg-paper py-3">
        <button type="button" className={btnPrimary} onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save form"}
        </button>
        <a href={`/event/${slug}`} target="_blank" rel="noreferrer" className={btnGhost}>Open public page</a>
        {saved && <span role="status" className="text-sm text-brand-dark">Saved. The public page is updated.</span>}
      </div>
    </div>
  );
}
