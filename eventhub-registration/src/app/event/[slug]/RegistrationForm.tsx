"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { validateAnswers, type FieldDef } from "@/lib/formAnswers";
import { btnPrimary, inputClass } from "@/components/ui";

export type PublicField = FieldDef & { placeholder: string | null };
export type PublicTicket = { id: string; name: string; remaining: number };

type Value = string | string[];

export default function RegistrationForm({
  slug,
  fields,
  tickets,
}: {
  slug: string;
  fields: PublicField[];
  tickets: PublicTicket[];
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, Value>>({});
  const [ticketId, setTicketId] = useState(tickets.find((t) => t.remaining > 0)?.id ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (id: string, v: Value) => setValues((s) => ({ ...s, [id]: v }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    // Same rules as the server (shared code), so the messages match.
    const { errors: clientErrors } = validateAnswers(fields, values);
    if (!ticketId) clientErrors.ticketCategoryId = "Choose a ticket";
    setErrors(clientErrors);
    const first = Object.keys(clientErrors)[0];
    if (first) {
      document.getElementById(`field-${first}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/register/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketCategoryId: ticketId, answers: values }),
      });
      const data = await res.json();
      if (!res.ok) {
        const server: Record<string, string> = {};
        for (const [k, v] of Object.entries((data.errors ?? {}) as Record<string, string[]>)) server[k] = v[0];
        setErrors(server);
        setFormError(data.error ?? "Couldn't complete your registration. Try again.");
        return;
      }
      router.push(`/event/${slug}/confirmation/${data.code}?email=${data.emailSent ? "sent" : "failed"}`);
    } catch {
      setFormError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{formError}</p>
      )}

      <fieldset id="field-ticketCategoryId" className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Ticket</legend>
        {tickets.map((t) => (
          <label
            key={t.id}
            className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${
              t.remaining === 0 ? "cursor-not-allowed border-ink/10 bg-ink/5 text-ink/50" : ticketId === t.id ? "border-brand bg-brand-soft" : "border-ink/20 bg-white"
            }`}
          >
            <span className="flex items-center gap-2">
              <input type="radio" name="ticket" disabled={t.remaining === 0} checked={ticketId === t.id} onChange={() => setTicketId(t.id)} />
              {t.name}
            </span>
            <span className="text-xs">{t.remaining === 0 ? "Sold out" : `${t.remaining} left`}</span>
          </label>
        ))}
        {errors.ticketCategoryId && <p role="alert" className="text-xs text-red-700">{errors.ticketCategoryId}</p>}
      </fieldset>

      {fields.map((f) => {
        const options = Array.isArray(f.options) ? (f.options as string[]) : [];
        const rules = (f.validation ?? {}) as { min?: number; max?: number };
        const v = values[f.id];
        const label = (
          <>
            {f.label}
            {!f.required && <span className="font-normal text-ink/50"> (optional)</span>}
          </>
        );
        const error = errors[f.id] && <p role="alert" className="mt-1 text-xs text-red-700">{errors[f.id]}</p>;

        if (f.type === "RADIO" || f.type === "CHECKBOX") {
          return (
            <fieldset key={f.id} id={`field-${f.id}`}>
              <legend className="mb-1 text-sm font-medium">{label}</legend>
              <div className="space-y-1 text-sm">
                {options.map((o) =>
                  f.type === "RADIO" ? (
                    <label key={o} className="flex items-center gap-2">
                      <input type="radio" name={f.id} checked={v === o} onChange={() => set(f.id, o)} /> {o}
                    </label>
                  ) : (
                    <label key={o} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Array.isArray(v) && v.includes(o)}
                        onChange={(e) => {
                          const cur = Array.isArray(v) ? v : [];
                          set(f.id, e.target.checked ? [...cur, o] : cur.filter((x) => x !== o));
                        }}
                      />{" "}
                      {o}
                    </label>
                  ),
                )}
              </div>
              {error}
            </fieldset>
          );
        }

        const common = { id: `field-${f.id}`, className: inputClass, placeholder: f.placeholder ?? undefined };
        return (
          <div key={f.id}>
            <label htmlFor={common.id} className="mb-1 block text-sm font-medium">{label}</label>
            {f.type === "TEXTAREA" ? (
              <textarea {...common} rows={3} value={(v as string) ?? ""} onChange={(e) => set(f.id, e.target.value)} />
            ) : f.type === "DROPDOWN" ? (
              <select {...common} value={(v as string) ?? ""} onChange={(e) => set(f.id, e.target.value)}>
                <option value="">Choose…</option>
                {options.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            ) : (
              <input
                {...common}
                type={{ EMAIL: "email", PHONE: "tel", NUMBER: "number", DATE: "date" }[f.type] ?? "text"}
                min={f.type === "NUMBER" ? rules.min : undefined}
                max={f.type === "NUMBER" ? rules.max : undefined}
                autoComplete={f.type === "EMAIL" ? "email" : f.type === "PHONE" ? "tel" : undefined}
                value={(v as string) ?? ""}
                onChange={(e) => set(f.id, e.target.value)}
              />
            )}
            {error}
          </div>
        );
      })}

      <button type="submit" disabled={loading || !ticketId} className={`${btnPrimary} w-full`}>
        {loading ? "Registering…" : "Register"}
      </button>
    </form>
  );
}
