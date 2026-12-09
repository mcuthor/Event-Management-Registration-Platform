import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOrg } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { seatInfo } from "@/lib/events";
import { getAppBaseUrl } from "@/lib/appUrl";
import { fmtDateTime, fmtEventDate, fmtTime } from "@/lib/format";
import { StatusBadge, btnGhost } from "@/components/ui";
import StatusActions from "./StatusActions";

export default async function EventOverviewPage({ params }: { params: { id: string } }) {
  const org = await requireOrg();

  // Scoped by orgId: opening another organization's event id gives a 404, not their data.
  const event = await prisma.event.findFirst({
    where: { id: params.id, orgId: org.id },
    include: { ticketCategories: { orderBy: { id: "asc" }, include: { _count: { select: { registrations: true } } } } },
  });
  if (!event) notFound();

  const seats = seatInfo(event.ticketCategories, event.maxRegistrations);
  const baseUrl = getAppBaseUrl();
  const publicUrl = `${baseUrl}/event/${event.slug}`;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/events" className="text-sm text-ink/60 hover:text-ink">← All events</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="font-display text-3xl font-bold">{event.title}</h1>
              <StatusBadge status={event.status} />
            </div>
            <p className="mt-1 text-sm text-ink/70">
              {fmtEventDate(event.date)}, {fmtTime(event.startTime)} to {fmtTime(event.endTime)} ·{" "}
              {event.mode === "ONLINE" ? "Online" : event.venue} · {event.category}
            </p>
          </div>
          {event.status !== "CANCELLED" && (
            <Link href={`/dashboard/events/${event.id}/edit`} className={btnGhost}>Edit details</Link>
          )}
        </div>
      </div>

      <StatusActions eventId={event.id} status={event.status} />

      <section className="rounded-xl border border-ink/10 bg-white p-4">
        <h2 className="font-display text-lg font-bold">Public link</h2>
        <p className="mt-1 break-all text-sm">{publicUrl}</p>
        <p className="mt-1 text-xs text-ink/60">
          {event.status === "PUBLISHED"
            ? "Anyone with this link can view the page and register."
            : event.status === "CLOSED"
              ? "The page is visible, but registrations are closed."
              : "The link will work once you publish the event."}
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Stat label="Registered" value={seats.registered} />
        <Stat label="Total seats" value={seats.capacity} />
        <Stat label="Seats remaining" value={seats.remaining} />
      </section>

      <section className="rounded-xl border border-ink/10 bg-white">
        <div className="border-b border-ink/10 px-4 py-3">
          <h2 className="font-display text-lg font-bold">Ticket categories</h2>
          <p className="text-xs text-ink/60">
            Registration opens: {event.regStart ? fmtDateTime(event.regStart) : "as soon as the event is published"}
            {" · "}closes: {event.regEnd ? fmtDateTime(event.regEnd) : "when seats run out or you close it"}
            {event.maxRegistrations ? ` · event limit: ${event.maxRegistrations}` : ""}
          </p>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="text-ink/60">
            <tr>
              <th className="px-4 py-2 font-medium">Category</th>
              <th className="px-4 py-2 font-medium">Seats</th>
              <th className="px-4 py-2 font-medium">Registered</th>
              <th className="px-4 py-2 font-medium">Remaining</th>
            </tr>
          </thead>
          <tbody>
            {event.ticketCategories.map((t) => (
              <tr key={t.id} className="border-t border-ink/5">
                <td className="px-4 py-2 font-medium">{t.name}</td>
                <td className="px-4 py-2">{t.quantity}</td>
                <td className="px-4 py-2">{t._count.registrations}</td>
                <td className="px-4 py-2">{Math.max(t.quantity - t._count.registrations, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link href={`/dashboard/events/${event.id}/form`} className="rounded-xl border border-ink/10 bg-white p-4 transition hover:border-brand">
          <p className="font-medium">Registration form</p>
          <p className="text-sm text-ink/60">Choose what to ask participants.</p>
        </Link>
        <a href={`/event/${event.slug}`} target="_blank" rel="noreferrer" className="rounded-xl border border-ink/10 bg-white p-4 transition hover:border-brand">
          <p className="font-medium">{event.status === "DRAFT" ? "Preview public page" : "Open public page"}</p>
          <p className="text-sm text-ink/60">See what visitors see.</p>
        </a>
      </section>
      <p className="text-sm text-ink/50">Coming next: landing page builder, participants and CSV export.</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-ink/10 bg-white p-5">
      <p className="text-sm text-ink/70">{label}</p>
      <p className="mt-1 font-display text-4xl font-bold">{value}</p>
    </div>
  );
}
