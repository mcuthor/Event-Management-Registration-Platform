import { z } from "zod";
import { EVENT_CATEGORIES } from "@/lib/constants";

// Strip spaces and dashes first so "98765 43210" and "98765-43210" both pass.
export const phone = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^\+?[0-9]{10,15}$/, "Enter a valid phone number (10–15 digits)"));

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter the organization name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone,
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(72, "Use at most 72 characters")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/[0-9]/, "Include at least one number"),
  description: z.string().trim().max(1000, "Keep it under 1000 characters"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

// ---------- events ----------

/** Forms send "" for empty inputs. Treat that as "not provided". */
const opt = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (v === "" || v === null || v === undefined ? undefined : v), schema.optional());

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a time");

export const ticketSchema = z.object({
  id: z.string().nullish(),
  name: z.string().trim().min(1, "Give every ticket a name").max(50, "Ticket names can be up to 50 characters"),
  quantity: z.coerce
    .number({ invalid_type_error: "Enter a number of seats" })
    .int("Seats must be a whole number")
    .min(1, "Each ticket needs at least 1 seat")
    .max(100000),
});

export const eventInputSchema = z
  .object({
    title: z.string().trim().min(3, "Enter at least 3 characters").max(120, "Keep the name under 120 characters"),
    category: z.enum(EVENT_CATEGORIES, { errorMap: () => ({ message: "Choose a category" }) }),
    description: z.string().trim().max(5000, "Keep it under 5000 characters"),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
      .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "Pick a valid date"),
    startTime: time,
    endTime: time,
    mode: z.enum(["ONLINE", "OFFLINE"], { errorMap: () => ({ message: "Choose online or offline" }) }),
    venue: opt(z.string().trim().max(200)),
    onlineLink: opt(z.string().trim().url("Enter a full link, starting with https://").max(500)),
    organizerName: z.string().trim().min(2, "Enter the organizer's name").max(100),
    contactEmail: z.string().trim().toLowerCase().email("Enter a valid email address"),
    contactPhone: opt(phone),
    maxRegistrations: opt(
      z.coerce.number({ invalid_type_error: "Enter a number" }).int("Use a whole number").min(1, "Use at least 1").max(1000000),
    ),
    regStart: opt(z.string().datetime({ message: "Enter a valid date and time" })),
    regEnd: opt(z.string().datetime({ message: "Enter a valid date and time" })),
    tickets: z.array(ticketSchema).min(1, "Add at least one ticket category").max(10, "Use at most 10 ticket categories"),
  })
  .superRefine((v, ctx) => {
    const add = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });

    if (v.endTime <= v.startTime) add("endTime", "End time must be after the start time");
    if (v.mode === "OFFLINE" && !v.venue) add("venue", "Enter the venue");
    if (v.mode === "ONLINE" && !v.onlineLink) add("onlineLink", "Add the meeting link");
    if (v.regStart && v.regEnd && new Date(v.regEnd) <= new Date(v.regStart)) {
      add("regEnd", "Registration must close after it opens");
    }
    const names = v.tickets.map((t) => t.name.toLowerCase());
    if (new Set(names).size !== names.length) add("tickets", "Ticket names must be different from each other");
  });

export type EventInput = z.output<typeof eventInputSchema>;
