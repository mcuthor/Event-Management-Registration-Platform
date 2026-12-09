"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EVENT_CATEGORIES } from "@/lib/constants";
import { Field, btnGhost, btnPrimary, inputClass } from "@/components/ui";

export type TicketRow = { id?: string; name: string; quantity: string; registered?: number };

export type EventFormValues = {
  title: string;
  category: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: "ONLINE" | "OFFLINE";
  venue: string;
  onlineLink: string;
  organizerName: string;
  contactEmail: string;
  contactPhone: string;
  maxRegistrations: string;
  regStart: string; // ISO string or ""
  regEnd: string;
  bannerUrl: string | null;
  logoUrl: string | null;
  tickets: TicketRow[];
};

type Errors = Record<string, string[] | undefined>;

const STEPS = ["Details", "Media", "Tickets"];
const FIELD_STEP: Record<string, number> = {
  title: 0, category: 0, description: 0, date: 0, startTime: 0, endTime: 0, mode: 0,
  venue: 0, onlineLink: 0, organizerName: 0, contactEmail: 0, contactPhone: 0,
  banner: 1, logo: 1,
  tickets: 2, maxRegistrations: 2, regStart: 2, regEnd: 2,
};

// ISO (UTC) -> value for <input type="datetime-local"> in the browser's timezone
function toLocalInput(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function EventForm({
  mode,
  eventId,
  initial,
}: {
  mode: "create" | "edit";
  eventId?: string;
  initial: EventFormValues;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [step, setStep] = useState(0);
  const [eventMode, setEventMode] = useState(initial.mode);
  const [tickets, setTickets] = useState<TicketRow[]>(initial.tickets);
  const [regStart, setRegStart] = useState("");
  const [regEnd, setRegEnd] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Converted after mount so the server and browser timezones can't cause a hydration mismatch.
  useEffect(() => {
    setRegStart(toLocalInput(initial.regStart));
    setRegEnd(toLocalInput(initial.regEnd));
  }, [initial.regStart, initial.regEnd]);

  const err = (k: string) => errors[k]?.[0];

  function validateStep(n: number): boolean {
    const root = stepRefs.current[n];
    const form = formRef.current;
    if (!root || !form) return true;

    // Built-in browser checks (required, email, url, min...).
    const controls = root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      "input, select, textarea",
    );
    for (const el of Array.from(controls)) {
      if (!el.checkValidity()) {
        el.reportValidity();
        return false;
      }
    }

    // Rules the browser can't express.
    const fd = new FormData(form);
    const problems: Errors = {};
    if (n === 0 && String(fd.get("endTime")) <= String(fd.get("startTime"))) {
      problems.endTime = ["End time must be after the start time"];
    }
    if (n === 2) {
      const names = tickets.map((t) => t.name.trim().toLowerCase());
      if (new Set(names).size !== names.length) problems.tickets = ["Ticket names must be different from each other"];
      if (regStart && regEnd && new Date(regEnd) <= new Date(regStart)) {
        problems.regEnd = ["Registration must close after it opens"];
      }
    }
    setErrors(problems);
    return Object.keys(problems).length === 0;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (step < STEPS.length - 1) {
      if (validateStep(step)) setStep(step + 1);
      return;
    }
    for (let n = 0; n < STEPS.length; n++) {
      if (!validateStep(n)) {
        setStep(n);
        return;
      }
    }

    const fd = new FormData(formRef.current!);
    fd.set("regStart", regStart ? new Date(regStart).toISOString() : "");
    fd.set("regEnd", regEnd ? new Date(regEnd).toISOString() : "");
    fd.set(
      "tickets",
      JSON.stringify(tickets.map((t) => ({ id: t.id, name: t.name.trim(), quantity: Number(t.quantity) }))),
    );

    setLoading(true);
    try {
      const res = await fetch(mode === "create" ? "/api/events" : `/api/events/${eventId}`, {
        method: mode === "create" ? "POST" : "PUT",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        const serverErrors: Errors = data.errors ?? {};
        setErrors(serverErrors);
        setFormError(data.error ?? "Fix the highlighted fields and try again.");
        const firstKey = Object.keys(serverErrors)[0];
        if (firstKey && firstKey in FIELD_STEP) setStep(FIELD_STEP[firstKey]);
        return;
      }
      router.push(`/dashboard/events/${data.id}`);
      router.refresh();
    } catch {
      setFormError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const updateTicket = (i: number, patch: Partial<TicketRow>) =>
    setTickets((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const last = step === STEPS.length - 1;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-6">
      <ol className="flex gap-2 text-sm">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1">
            <button
              type="button"
              disabled={i > step}
              onClick={() => setStep(i)}
              className={`w-full rounded-lg border px-3 py-2 text-left transition ${
                i === step
                  ? "border-brand bg-brand-soft font-medium text-brand-dark"
                  : i < step
                    ? "border-ink/20 bg-white"
                    : "border-ink/10 bg-white text-ink/40"
              }`}
            >
              {i + 1}. {label}
            </button>
          </li>
        ))}
      </ol>

      {formError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {formError}
        </p>
      )}

      {/* Step 1: details */}
      <div ref={(el) => { stepRefs.current[0] = el; }} hidden={step !== 0} className="space-y-4 rounded-xl border border-ink/10 bg-white p-5">
        <Field label="Event name" error={err("title")}>
          <input name="title" required defaultValue={initial.title} className={inputClass} maxLength={120} />
        </Field>
        <Field label="Category" error={err("category")}>
          <select name="category" required defaultValue={initial.category} className={inputClass}>
            <option value="" disabled>Choose a category</option>
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Description" error={err("description")} hint="A short summary. You can write the full page later in the landing page builder.">
          <textarea name="description" rows={4} defaultValue={initial.description} className={inputClass} maxLength={5000} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date" error={err("date")}>
            <input name="date" type="date" required defaultValue={initial.date} className={inputClass} />
          </Field>
          <Field label="Start time" error={err("startTime")}>
            <input name="startTime" type="time" required defaultValue={initial.startTime} className={inputClass} />
          </Field>
          <Field label="End time" error={err("endTime")}>
            <input name="endTime" type="time" required defaultValue={initial.endTime} className={inputClass} />
          </Field>
        </div>

        <fieldset>
          <legend className="mb-1 text-sm font-medium">Format</legend>
          <div className="flex gap-4 text-sm">
            {(["OFFLINE", "ONLINE"] as const).map((m) => (
              <label key={m} className="flex items-center gap-2">
                <input type="radio" name="mode" value={m} checked={eventMode === m} onChange={() => setEventMode(m)} />
                {m === "OFFLINE" ? "In person" : "Online"}
              </label>
            ))}
          </div>
          {err("mode") && <p role="alert" className="mt-1 text-xs text-red-700">{err("mode")}</p>}
        </fieldset>

        {eventMode === "OFFLINE" ? (
          <Field label="Venue" error={err("venue")}>
            <input name="venue" required defaultValue={initial.venue} className={inputClass} maxLength={200} placeholder="Hall name, address, city" />
          </Field>
        ) : (
          <Field label="Meeting link" error={err("onlineLink")}>
            <input name="onlineLink" type="url" required defaultValue={initial.onlineLink} className={inputClass} placeholder="https://meet.google.com/..." />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organizer name" error={err("organizerName")}>
            <input name="organizerName" required defaultValue={initial.organizerName} className={inputClass} />
          </Field>
          <Field label="Contact email" error={err("contactEmail")}>
            <input name="contactEmail" type="email" required defaultValue={initial.contactEmail} className={inputClass} />
          </Field>
          <Field label="Contact phone (optional)" error={err("contactPhone")}>
            <input name="contactPhone" type="tel" defaultValue={initial.contactPhone} className={inputClass} />
          </Field>
        </div>
      </div>

      {/* Step 2: media */}
      <div ref={(el) => { stepRefs.current[1] = el; }} hidden={step !== 1} className="space-y-4 rounded-xl border border-ink/10 bg-white p-5">
        <Field label="Event banner" error={err("banner")} hint="Wide image, PNG, JPG or WebP, up to 5 MB. Optional.">
          {initial.bannerUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={initial.bannerUrl} alt="Current banner" className="mb-2 h-32 w-full rounded-lg object-cover" />
          )}
          <input name="banner" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-sm" />
        </Field>
        <Field label="Event logo" error={err("logo")} hint="Square image, up to 2 MB. Optional.">
          {initial.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={initial.logoUrl} alt="Current logo" className="mb-2 h-16 w-16 rounded-lg object-cover" />
          )}
          <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-sm" />
        </Field>
        {mode === "edit" && <p className="text-xs text-ink/60">Choosing a new file replaces the current one.</p>}
      </div>

      {/* Step 3: tickets and registration window */}
      <div ref={(el) => { stepRefs.current[2] = el; }} hidden={step !== 2} className="space-y-5 rounded-xl border border-ink/10 bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold">Ticket categories</h2>
          <p className="mb-3 text-sm text-ink/70">Registration is free. Categories decide who can register and how many seats each gets.</p>
          <div className="space-y-2">
            {tickets.map((t, i) => (
              <div key={t.id ?? i} className="flex items-start gap-2">
                <input
                  aria-label={`Ticket ${i + 1} name`}
                  required
                  value={t.name}
                  onChange={(e) => updateTicket(i, { name: e.target.value })}
                  placeholder="e.g. General, Student Pass, VIP"
                  className={inputClass}
                  maxLength={50}
                />
                <input
                  aria-label={`Ticket ${i + 1} seats`}
                  required
                  type="number"
                  min={Math.max(1, t.registered ?? 0)}
                  step={1}
                  value={t.quantity}
                  onChange={(e) => updateTicket(i, { quantity: e.target.value })}
                  placeholder="Seats"
                  className={`${inputClass} max-w-[7rem]`}
                />
                <button
                  type="button"
                  className={btnGhost}
                  disabled={tickets.length === 1 || (t.registered ?? 0) > 0}
                  title={(t.registered ?? 0) > 0 ? "Has registrations, so it can't be removed" : "Remove"}
                  onClick={() => setTickets((rows) => rows.filter((_, idx) => idx !== i))}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          {err("tickets") && <p role="alert" className="mt-2 text-xs text-red-700">{err("tickets")}</p>}
          <button
            type="button"
            className={`${btnGhost} mt-3`}
            disabled={tickets.length >= 10}
            onClick={() => setTickets((rows) => [...rows, { name: "", quantity: "" }])}
          >
            Add ticket category
          </button>
        </div>

        <Field
          label="Maximum registrations for the whole event (optional)"
          error={err("maxRegistrations")}
          hint="Leave empty to use the total of all ticket seats."
        >
          <input name="maxRegistrations" type="number" min={1} step={1} defaultValue={initial.maxRegistrations} className={inputClass} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Registration opens (optional)" error={err("regStart")} hint="Times are in your browser's timezone.">
            <input type="datetime-local" value={regStart} onChange={(e) => setRegStart(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Registration closes (optional)" error={err("regEnd")}>
            <input type="datetime-local" value={regEnd} onChange={(e) => setRegEnd(e.target.value)} className={inputClass} />
          </Field>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <button type="button" className={btnGhost} disabled={step === 0 || loading} onClick={() => setStep(step - 1)}>
          Back
        </button>
        <button type="submit" className={btnPrimary} disabled={loading}>
          {last
            ? loading
              ? mode === "create" ? "Creating…" : "Saving…"
              : mode === "create" ? "Create event" : "Save changes"
            : "Next"}
        </button>
      </div>
    </form>
  );
}
