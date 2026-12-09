import Link from "next/link";
import type { EventStatus } from "@prisma/client";
import { requireOrg } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fmtEventDate, fmtTime } from "@/lib/format";
import { StatusBadge, btnPrimary } from "@/components/ui";

const FILTERS = ["ALL", "DRAFT", "PUBLISHED", "CLOSED", "CANCELLED"] as const;

export default async function EventsPage({ searchParams }: { searchParams: { status?: string } }) {
  const org = await requireOrg();
  const status = FILTERS.includes(searchParams.status as (typeof FILTERS)[number]) ? searchParams.status : "ALL";

  const events = await prisma.event.findMany({
    where: { orgId: org.id, ...(status !== "ALL" ? { status: status as EventStatus } : {}) },
    orderBy: { date: "desc" },
    include: { _count: { select: { registrations: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">Events</h1>
        <Link href="/dashboard/events/new" className={btnPrimary}>Create event</Link>
      </div>

      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "ALL" ? "/dashboard/events" : `/dashboard/events?status=${f}`}
            className={`rounded-full border px-3 py-1 ${
              status === f ? "border-brand bg-brand-soft font-medium text-brand-dark" : "border-ink/15 bg-white hover:bg-ink/5"
            }`}
          >
            {f === "ALL" ? "All" : f.charAt(0) + f.slice(1).toLowerCase()}
          </Link>
        ))}
      </nav>

      {events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-ink/20 bg-white px-6 py-12 text-center">
          <p className="font-medium">{status === "ALL" ? "You haven't created an event yet" : "No events with this status"}</p>
          <p className="mb-4 mt-1 text-sm text-ink/70">
            {status === "ALL" ? "Create your first event and share its page in minutes." : "Try another filter."}
          </p>
          {status === "ALL" && <Link href="/dashboard/events/new" className={btnPrimary}>Create event</Link>}
        </div>
      ) : (
        <ul className="divide-y divide-ink/5 rounded-xl border border-ink/10 bg-white">
          {events.map((e) => (
            <li key={e.id}>
              <Link href={`/dashboard/events/${e.id}`} className="flex items-center justify-between gap-3 px-4 py-4 hover:bg-ink/5">
                <div className="min-w-0">
                  <p className="truncate font-medium">{e.title}</p>
                  <p className="text-sm text-ink/60">
                    {fmtEventDate(e.date)}, {fmtTime(e.startTime)} · {e.mode === "ONLINE" ? "Online" : e.venue} · {e._count.registrations} registered
                  </p>
                </div>
                <StatusBadge status={e.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
