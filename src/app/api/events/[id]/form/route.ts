import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentOrg } from "@/lib/auth";
import { HttpError } from "@/lib/events";
import { CHOICE_TYPES } from "@/lib/constants";
import { formBuilderSchema } from "@/lib/formSchema";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const org = await getCurrentOrg();
  if (!org) return NextResponse.json({ error: "Log in to continue" }, { status: 401 });

  const parsed = formBuilderSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const index = typeof issue.path[1] === "number" ? issue.path[1] : null;
    return NextResponse.json({ error: issue.message, index }, { status: 400 });
  }
  const incoming = parsed.data.fields;

  try {
    const saved = await prisma.$transaction(async (tx) => {
      const event = await tx.event.findFirst({
        where: { id: params.id, orgId: org.id }, // ownership
        include: { formFields: true },
      });
      if (!event) throw new HttpError(404, "Event not found");
      if (event.status === "CANCELLED") throw new HttpError(409, "Cancelled events can't be edited");

      const existing = new Map(event.formFields.map((f) => [f.id, f]));
      const incomingIds = new Set<string>();
      for (const f of incoming) {
        if (f.id) {
          if (!existing.has(f.id)) throw new HttpError(400, "Unknown field"); // an id from another event
          incomingIds.add(f.id);
        }
      }
      if (event.formFields.some((f) => f.isLocked && !incomingIds.has(f.id))) {
        throw new HttpError(400, "Full name and Email are always collected and can't be removed");
      }

      await tx.formField.deleteMany({ where: { eventId: event.id, isLocked: false, id: { notIn: [...incomingIds] } } });

      for (const [order, f] of incoming.entries()) {
        const isChoice = CHOICE_TYPES.includes(f.type);
        const v = f.validation ?? {};
        const rules =
          f.type === "TEXT" || f.type === "TEXTAREA"
            ? { minLength: v.minLength, maxLength: v.maxLength }
            : f.type === "NUMBER"
              ? { min: v.min, max: v.max }
              : {};
        const cleanRules = Object.fromEntries(Object.entries(rules).filter(([, x]) => x !== undefined));
        const shared = {
          placeholder: f.placeholder || null,
          options: isChoice ? (f.options ?? []) : Prisma.DbNull,
          validation: Object.keys(cleanRules).length ? cleanRules : Prisma.DbNull,
          order,
        };
        const current = f.id ? existing.get(f.id) : undefined;
        if (current) {
          // Locked fields keep their label, type and required flag.
          await tx.formField.update({
            where: { id: current.id },
            data: current.isLocked ? { placeholder: shared.placeholder, order } : { ...shared, label: f.label, type: f.type, required: f.required },
          });
        } else {
          await tx.formField.create({ data: { ...shared, eventId: event.id, label: f.label, type: f.type, required: f.required } });
        }
      }
      return tx.formField.findMany({ where: { eventId: event.id }, orderBy: { order: "asc" } });
    });
    return NextResponse.json({ fields: saved });
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("save form failed", e);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
