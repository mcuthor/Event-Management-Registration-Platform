import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentOrg } from "@/lib/auth";
import { seatInfo } from "@/lib/events";
import { registrationState } from "@/lib/registration";
import { fmtEventDate, fmtTime } from "@/lib/format";
import RegistrationForm from "./RegistrationForm";

export const dynamic = "force-dynamic"; // seat counts must always be live

const getEvent = cache((slug: string) =>
  prisma.event.findUnique({
    where: { slug },
    include: {
      organization: { select: { name: true, isActive: true } },
      sections: { orderBy: { order: "asc" } },
      formFields: { orderBy: { order: "asc" } },
      ticketCategories: { orderBy: { id: "asc" }, include: { _count: { select: { registrations: true } } } },
    },
  }),
);

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const e = await getEvent(params.slug);
  if (!e || e.status === "DRAFT") return { title: "Event" };
  return { title: `${e.title} | EventHub`, description: e.description.slice(0, 160) || undefined };
}

export default async function PublicEventPage({ params }: { params: { slug: string } }) {
  const event = await getEvent(params.slug);
  if (!event || !event.organization.isActive) notFound();

  // Drafts are only visible to the organization that owns them (preview).
  const viewer = await getCurrentOrg();
  const isOwner = viewer?.id === event.orgId;
  if (event.status === "DRAFT" && !isOwner) notFound();

  const seats = seatInfo(event.ticketCategories, event.maxRegistrations);
  const state = registrationState(event, seats.remaining);
  const overallLeft = Math.max(seats.capacity - seats.registered, 0);
  const tickets = event.ticketCategories.map((t) => ({
    id: t.id,
    name: t.name,
    remaining: Math.max(Math.min(t.quantity - t._count.registrations, overallLeft), 0),
  }));
  const fields = event.formFields.map((f) => ({
    id: f.id, label: f.label, type: f.type, required: f.required, placeholder: f.placeholder,
    options: f.options, validation: f.validation,
  }));

  const where = event.mode === "ONLINE" ? "Online" : event.venue;

  return (
    <div className="min-h-screen">
      {event.status === "DRAFT" && (
        <p className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          Draft preview. Only you can see this page until you publish.
        </p>
      )}
      {event.bannerUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={event.bannerUrl} alt="" className="h-48 w-full object-cover sm:h-72" />
      )}

      <main className="mx-auto max-w-5xl px-4 py-8">
        <header className="mb-8 flex items-start gap-4">
          {event.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={event.logoUrl} alt="" className="h-16 w-16 rounded-xl object-cover" />
          )}
          <div>
            <p className="text-sm text-ink/60">{event.category} · by {event.organization.name}</p>
            <h1 className="font-display text-3xl font-bold sm:text-4xl">{event.title}</h1>
            <p className="mt-2 text-ink/80">
              {fmtEventDate(event.date)}, {fmtTime(event.startTime)} to {fmtTime(event.endTime)} · {where}
            </p>
          </div>
        </header>

        <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
          <aside className="order-first lg:order-last">
            <div className="rounded-xl border border-ink/10 bg-white p-5 lg:sticky lg:top-6">
              <h2 className="font-display text-xl font-bold">Register</h2>
              <p className="mb-4 text-sm text-ink/70">
                Free. {seats.capacity > 0 ? `${overallLeft} of ${seats.capacity} seats left.` : ""}
              </p>
              {state.open ? (
                <RegistrationForm slug={event.slug} fields={fields} tickets={tickets} />
              ) : (
                <p className="rounded-lg bg-ink/5 px-3 py-3 text-sm">{state.message}</p>
              )}
            </div>
          </aside>

          <div className="space-y-8">
            {event.sections
              .filter((s) => s.isVisible)
              .map((s) => (
                <section key={s.id}>
                  <h2 className="mb-2 font-display text-2xl font-bold">{s.title}</h2>
                  <SectionBody
                    type={s.type}
                    content={(s.content ?? {}) as Record<string, unknown>}
                    event={event}
                  />
                </section>
              ))}
          </div>
        </div>
      </main>
    </div>
  );
}

// Basic rendering for now. The landing page builder (next step) adds the rich sections.
function SectionBody({
  type,
  content,
  event,
}: {
  type: string;
  content: Record<string, unknown>;
  event: { description: string; mode: string; venue: string | null; onlineLink: string | null; organizerName: string; contactEmail: string; contactPhone: string | null };
}) {
  if (type === "ABOUT") {
    const text = typeof content.text === "string" && content.text ? content.text : event.description;
    return <p className="whitespace-pre-line text-ink/80">{text || "Details coming soon."}</p>;
  }
  if (type === "VENUE") {
    return (
      <p className="text-ink/80">
        {event.mode === "ONLINE" ? (
          <>This is an online event. Link: <a className="text-brand underline" href={event.onlineLink ?? "#"}>{event.onlineLink}</a></>
        ) : (
          event.venue
        )}
      </p>
    );
  }
  if (type === "CONTACT") {
    return (
      <p className="text-ink/80">
        {event.organizerName}
        <br />
        <a className="text-brand underline" href={`mailto:${event.contactEmail}`}>{event.contactEmail}</a>
        {event.contactPhone && <><br />{event.contactPhone}</>}
      </p>
    );
  }
  return null;
}
