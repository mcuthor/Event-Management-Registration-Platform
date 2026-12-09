import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StatusBadge, btnPrimary } from "@/components/ui";

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default async function DashboardPage() {
  const org = await requireOrg();
  const orgId = org.id; // every query below is scoped by this id

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const eventInclude = { _count: { select: { registrations: true } } } as const;

  const [totalEvents, activeEvents, totalRegs, upcoming, past, recent] = await Promise.all([
    prisma.event.count({ where: { orgId } }),
    prisma.event.count({ where: { orgId, status: "PUBLISHED" } }),
    prisma.registration.count({ where: { event: { orgId } } }),
    prisma.event.findMany({
      where: { orgId, date: { gte: today }, status: { not: "CANCELLED" } },
      orderBy: { date: "asc" },
      take: 5,
      include: eventInclude,
    }),
    prisma.event.findMany({
      where: { orgId, date: { lt: today } },
      orderBy: { date: "desc" },
      take: 5,
      include: eventInclude,
    }),
    prisma.registration.findMany({
      where: { event: { orgId } },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { event: { select: { title: true } }, ticketCategory: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Hello, {org.name}</h1>
          <p className="text-sm text-ink/70">Here's how your events are doing.</p>
        </div>
        <Link href="/dashboard/events/new" className={btnPrimary}>
          Create event
        </Link>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <Stat label="Events created" value={totalEvents} />
        <Stat label="Active events" value={activeEvents} hint="Published and open to the public" />
        <Stat label="Total registrations" value={totalRegs} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <EventList title="Upcoming events" events={upcoming} empty="No upcoming events. Create one to get started." />
        <EventList title="Past events" events={past} empty="Past events will show up here." />
      </div>

      <section className="rounded-xl border border-ink/10 bg-white">
        <h2 className="border-b border-ink/10 px-4 py-3 font-display text-lg font-bold">Recent registrations</h2>
        {recent.length === 0 ? (
          <p className="px-4 py-8 text-sm text-ink/60">No registrations yet. They'll appear here as people sign up.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-ink/60">
                <tr>
                  <th className="px-4 py-2 font-medium">Name</th>
                  <th className="px-4 py-2 font-medium">Event</th>
                  <th className="px-4 py-2 font-medium">Ticket</th>
                  <th className="px-4 py-2 font-medium">Registered</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={r.id} className="border-t border-ink/5">
                    <td className="px-4 py-2">
                      <div className="font-medium">{r.attendeeName}</div>
                      <div className="text-xs text-ink/60">{r.attendeeEmail}</div>
                    </td>
                    <td className="px-4 py-2">{r.event.title}</td>
                    <td className="px-4 py-2">{r.ticketCategory.name}</td>
                    <td className="px-4 py-2 whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-xl border border-ink/10 bg-white p-5">
      <p className="text-sm text-ink/70">{label}</p>
      <p className="mt-1 font-display text-4xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/50">{hint}</p>}
    </div>
  );
}

type EventRow = {
  id: string;
  title: string;
  date: Date;
  status: string;
  _count: { registrations: number };
};

function EventList({ title, events, empty }: { title: string; events: EventRow[]; empty: string }) {
  return (
    <section className="rounded-xl border border-ink/10 bg-white">
      <h2 className="border-b border-ink/10 px-4 py-3 font-display text-lg font-bold">{title}</h2>
      {events.length === 0 ? (
        <p className="px-4 py-8 text-sm text-ink/60">{empty}</p>
      ) : (
        <ul>
          {events.map((e) => (
            <li key={e.id} className="border-t border-ink/5 first:border-t-0">
              <Link
                href={`/dashboard/events/${e.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-ink/5"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{e.title}</p>
                  <p className="text-xs text-ink/60">
                    {fmtDate(e.date)} · {e._count.registrations} registered
                  </p>
                </div>
                <StatusBadge status={e.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
