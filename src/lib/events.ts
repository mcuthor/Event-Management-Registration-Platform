import type { Prisma } from "@prisma/client";
import { eventInputSchema, type EventInput } from "@/lib/validation";
import { uploadImage } from "@/lib/upload";

/** Throw inside a route/transaction to send a clean JSON error. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export function parseEventForm(form: FormData) {
  const str = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  let tickets: unknown = [];
  try {
    tickets = JSON.parse(str("tickets") || "[]");
  } catch {
    /* leave empty: validation will report it */
  }
  return eventInputSchema.safeParse({
    title: str("title"),
    category: str("category"),
    description: str("description"),
    date: str("date"),
    startTime: str("startTime"),
    endTime: str("endTime"),
    mode: str("mode"),
    venue: str("venue"),
    onlineLink: str("onlineLink"),
    organizerName: str("organizerName"),
    contactEmail: str("contactEmail"),
    contactPhone: str("contactPhone"),
    maxRegistrations: str("maxRegistrations"),
    regStart: str("regStart"),
    regEnd: str("regEnd"),
    tickets,
  });
}

/** Today's date (YYYY-MM-DD) in IST. The server runs in UTC, so shift by +5:30. */
export const todayIST = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

/** Validated input -> columns on the Event table (without images, slug, org). */
export function toEventData(d: EventInput) {
  return {
    title: d.title,
    category: d.category,
    description: d.description,
    date: new Date(`${d.date}T00:00:00.000Z`),
    startTime: d.startTime,
    endTime: d.endTime,
    mode: d.mode,
    venue: d.mode === "OFFLINE" ? d.venue ?? null : null,
    onlineLink: d.mode === "ONLINE" ? d.onlineLink ?? null : null,
    organizerName: d.organizerName,
    contactEmail: d.contactEmail,
    contactPhone: d.contactPhone ?? null,
    maxRegistrations: d.maxRegistrations ?? null,
    regStart: d.regStart ? new Date(d.regStart) : null,
    regEnd: d.regEnd ? new Date(d.regEnd) : null,
  };
}

/** Uploads banner/logo if the form includes new files. Missing keys mean "keep what's there". */
export async function readImages(
  form: FormData,
): Promise<{ errors?: Record<string, string[]>; bannerUrl?: string; logoUrl?: string }> {
  const out: { bannerUrl?: string; logoUrl?: string } = {};
  const fields = [
    ["banner", "bannerUrl", 5],
    ["logo", "logoUrl", 2],
  ] as const;
  const results = await Promise.all(
    fields.map(async ([field, key, maxMb]) => {
      const file = form.get(field);
      if (!(file instanceof File) || file.size === 0) return null;
      return { field, key, result: await uploadImage(file, "eventhub/events", maxMb) };
    }),
  );
  for (const item of results) {
    if (!item) continue;
    if (!item.result.ok) return { errors: { [item.field]: [item.result.error] } };
    if (item.result.url) out[item.key] = item.result.url;
  }
  return out;
}

/** Every new event starts with the seven sections so the landing page builder has something to edit. */
export function defaultSections(description: string): Prisma.EventSectionCreateWithoutEventInput[] {
  return [
    { type: "ABOUT", title: "About the event", isVisible: true, content: { text: description } },
    { type: "SCHEDULE", title: "Event schedule", isVisible: false, content: {} },
    { type: "SPEAKERS", title: "Speakers and guests", isVisible: false, content: {} },
    { type: "SPONSORS", title: "Sponsors", isVisible: false, content: {} },
    { type: "VENUE", title: "Venue details", isVisible: true, content: {} },
    { type: "FAQ", title: "FAQs", isVisible: false, content: {} },
    { type: "CONTACT", title: "Contact us", isVisible: true, content: {} },
  ].map((s, i) => ({ ...s, order: i })) as Prisma.EventSectionCreateWithoutEventInput[];
}

/** Name and email are always collected (locked); the organizer can edit the rest later. */
export function defaultFormFields(): Prisma.FormFieldCreateWithoutEventInput[] {
  return [
    { label: "Full name", type: "TEXT", required: true, order: 0, isLocked: true },
    { label: "Email", type: "EMAIL", required: true, order: 1, isLocked: true },
    { label: "Phone", type: "PHONE", required: false, order: 2 },
  ];
}

/** Seats: capped by the sum of ticket quantities and, if set, the overall event limit. */
export function seatInfo(
  tickets: { quantity: number; _count: { registrations: number } }[],
  maxRegistrations: number | null,
) {
  const total = tickets.reduce((s, t) => s + t.quantity, 0);
  const registered = tickets.reduce((s, t) => s + t._count.registrations, 0);
  const capacity = maxRegistrations ? Math.min(maxRegistrations, total) : total;
  return { capacity, registered, remaining: Math.max(capacity - registered, 0) };
}
