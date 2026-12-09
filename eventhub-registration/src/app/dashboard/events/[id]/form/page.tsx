import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOrg } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import FormBuilder from "./FormBuilder";

export default async function FormBuilderPage({ params }: { params: { id: string } }) {
  const org = await requireOrg();
  const event = await prisma.event.findFirst({
    where: { id: params.id, orgId: org.id },
    include: { formFields: { orderBy: { order: "asc" } } },
  });
  if (!event || event.status === "CANCELLED") notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href={`/dashboard/events/${event.id}`} className="text-sm text-ink/60 hover:text-ink">← {event.title}</Link>
        <h1 className="mt-2 font-display text-3xl font-bold">Registration form</h1>
        <p className="text-sm text-ink/70">Choose what you ask participants. The form appears on your public event page as soon as you save.</p>
      </div>
      <FormBuilder
        eventId={event.id}
        slug={event.slug}
        initial={event.formFields.map((f) => ({
          id: f.id, label: f.label, type: f.type, required: f.required,
          placeholder: f.placeholder, options: f.options, validation: f.validation, isLocked: f.isLocked,
        }))}
      />
    </div>
  );
}
