import { notFound } from "next/navigation";
import { requireOrg } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import EventForm from "@/components/EventForm";

export default async function EditEventPage({ params }: { params: { id: string } }) {
  const org = await requireOrg();
  const event = await prisma.event.findFirst({
    where: { id: params.id, orgId: org.id }, // someone else's event looks like "not found"
    include: { ticketCategories: { orderBy: { id: "asc" }, include: { _count: { select: { registrations: true } } } } },
  });
  if (!event || event.status === "CANCELLED") notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-bold">Edit event</h1>
      <p className="mb-6 text-sm text-ink/70">The public link stays the same when you rename the event.</p>
      <EventForm
        mode="edit"
        eventId={event.id}
        initial={{
          title: event.title,
          category: event.category,
          description: event.description,
          date: event.date.toISOString().slice(0, 10),
          startTime: event.startTime,
          endTime: event.endTime,
          mode: event.mode,
          venue: event.venue ?? "",
          onlineLink: event.onlineLink ?? "",
          organizerName: event.organizerName,
          contactEmail: event.contactEmail,
          contactPhone: event.contactPhone ?? "",
          maxRegistrations: event.maxRegistrations?.toString() ?? "",
          regStart: event.regStart?.toISOString() ?? "",
          regEnd: event.regEnd?.toISOString() ?? "",
          bannerUrl: event.bannerUrl,
          logoUrl: event.logoUrl,
          tickets: event.ticketCategories.map((t) => ({
            id: t.id,
            name: t.name,
            quantity: String(t.quantity),
            registered: t._count.registrations,
          })),
        }}
      />
    </div>
  );
}
