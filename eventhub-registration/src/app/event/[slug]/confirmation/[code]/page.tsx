import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { fmtEventDate, fmtTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ConfirmationPage({
  params,
  searchParams,
}: {
  params: { slug: string; code: string };
  searchParams: { email?: string };
}) {
  const reg = await prisma.registration.findUnique({
    where: { registrationCode: params.code },
    include: { event: true, ticketCategory: { select: { name: true } } },
  });
  if (!reg || reg.event.slug !== params.slug) notFound();
  const e = reg.event;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10">
      <div className="rounded-xl border border-ink/10 bg-white p-6">
        <h1 className="font-display text-3xl font-bold">You're registered</h1>
        <p className="mt-1 text-ink/70">See you at {e.title}, {reg.attendeeName.split(" ")[0]}.</p>

        <p className="mt-5 text-sm text-ink/60">Registration ID</p>
        <p className="rounded-lg bg-brand-soft px-4 py-3 font-display text-2xl font-bold tracking-wide text-brand-dark">
          {reg.registrationCode}
        </p>

        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-ink/60">Name</dt><dd className="text-right font-medium">{reg.attendeeName}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-ink/60">Ticket</dt><dd className="text-right font-medium">{reg.ticketCategory.name}</dd></div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink/60">When</dt>
            <dd className="text-right font-medium">{fmtEventDate(e.date)}, {fmtTime(e.startTime)} to {fmtTime(e.endTime)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink/60">Where</dt>
            <dd className="text-right font-medium">{e.mode === "ONLINE" ? "Online" : e.venue}</dd>
          </div>
        </dl>

        <p className="mt-5 text-sm text-ink/70">
          {searchParams.email === "sent"
            ? `We've emailed a confirmation to ${reg.attendeeEmail}.`
            : "Save your registration ID. We couldn't send the confirmation email."}
        </p>
        <Link href={`/event/${e.slug}`} className="mt-4 inline-block text-sm font-medium text-brand underline">
          Back to the event page
        </Link>
      </div>
    </main>
  );
}
