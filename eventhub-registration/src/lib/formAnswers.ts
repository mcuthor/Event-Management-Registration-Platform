// Validates a registration against the event's own form definition.
// Safe to import in the browser too (no database code), so the client and server share one set of rules.
import { phone } from "@/lib/validation";
import { z } from "zod";

export type FieldDef = {
  id: string;
  label: string;
  type: string;
  required: boolean;
  options: unknown;
  validation: unknown;
};

export type SavedAnswer = { label: string; value: string | string[] | number };
type Rules = { minLength?: number; maxLength?: number; min?: number; max?: number };

const emailCheck = z.string().email();

export function validateAnswers(fields: FieldDef[], raw: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  const answers: Record<string, SavedAnswer> = {};

  for (const f of fields) {
    const v = raw[f.id];
    const rules = (f.validation ?? {}) as Rules;
    const options = Array.isArray(f.options) ? (f.options as string[]) : [];
    const empty = v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

    if (empty) {
      if (f.required) errors[f.id] = `${f.label} is required`;
      continue;
    }
    const fail = (msg: string) => {
      errors[f.id] = msg;
    };

    switch (f.type) {
      case "TEXT":
      case "TEXTAREA": {
        if (typeof v !== "string") return fail("Enter some text"), { errors, answers };
        const s = v.trim();
        const max = rules.maxLength ?? (f.type === "TEXT" ? 200 : 2000);
        if (rules.minLength && s.length < rules.minLength) fail(`Use at least ${rules.minLength} characters`);
        else if (s.length > max) fail(`Use at most ${max} characters`);
        else if (!s && f.required) fail(`${f.label} is required`);
        else answers[f.id] = { label: f.label, value: s };
        break;
      }
      case "EMAIL": {
        const s = typeof v === "string" ? v.trim().toLowerCase() : "";
        if (!emailCheck.safeParse(s).success) fail("Enter a valid email address");
        else answers[f.id] = { label: f.label, value: s };
        break;
      }
      case "PHONE": {
        const r = phone.safeParse(typeof v === "string" ? v : "");
        if (!r.success) fail("Enter a valid phone number (10–15 digits)");
        else answers[f.id] = { label: f.label, value: r.data };
        break;
      }
      case "NUMBER": {
        const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
        if (!Number.isFinite(n)) fail("Enter a number");
        else if (rules.min !== undefined && n < rules.min) fail(`Enter ${rules.min} or more`);
        else if (rules.max !== undefined && n > rules.max) fail(`Enter ${rules.max} or less`);
        else answers[f.id] = { label: f.label, value: n };
        break;
      }
      case "DROPDOWN":
      case "RADIO": {
        if (typeof v !== "string" || !options.includes(v)) fail("Choose one of the options");
        else answers[f.id] = { label: f.label, value: v };
        break;
      }
      case "CHECKBOX": {
        if (!Array.isArray(v) || !v.every((x) => typeof x === "string" && options.includes(x))) {
          fail("Choose from the listed options");
        } else {
          answers[f.id] = { label: f.label, value: [...new Set(v as string[])] };
        }
        break;
      }
      case "DATE": {
        if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) {
          fail("Pick a valid date");
        } else {
          answers[f.id] = { label: f.label, value: v };
        }
        break;
      }
      default:
        fail("Unsupported field");
    }
  }
  return { errors, answers };
}
