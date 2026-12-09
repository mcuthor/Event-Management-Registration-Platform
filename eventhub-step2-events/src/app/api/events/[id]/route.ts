import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentOrg } from "@/lib/auth";
import { HttpError, parseEventForm, readImages, toEventData } from "@/lib/events";

type Ctx = { params: { id: string } };

// Edit event details, media and ticket categories.
export async function PUT(req: Request, { params }: Ctx) {
  const org = await getCurrentOrg();
  if (!org) return NextResponse.json({ error: "Log in to continue" }, { status: 401 });

  const form = await req.formData();
  const parsed = parseEventForm(form);
  if (!parsed.success) {
    return NextResponse.json({ errors: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const data = parsed.data;

  const images = await readImages(form);
  if (images.errors) return NextResponse.json({ errors: images.errors }, { status: 400 });

  try {
    await prisma.$transaction(async (tx) => {
      // Ownership check: the event must belong to the logged-in organization.
      const event = await tx.event.findFirst({
        where: { id: params.id, orgId: org.id },
        include: { ticketCategories: { include: { _count: { select: { registrations: true } } } } },
      });
      if (!event) throw new HttpError(404, "Event not found");
      if (event.status === "CANCELLED") throw new HttpError(409, "Cancelled events can't be edited");

      const registered = event.ticketCategories.reduce((s, c) => s + c._count.registrations, 0);
      if (data.maxRegistrations && data.maxRegistrations < registered) {
        throw new HttpError(409, "The limit is lower than the registrations you already have", {
          maxRegistrations: [`${registered} people have already registered`],
        });
      }

      const incomingIds = new Set(data.tickets.map((t) => t.id).filter((id): id is string => !!id));

      for (const c of event.ticketCategories) {
        if (!incomingIds.has(c.id) && c._count.registrations > 0) {
          throw new HttpError(409, "A ticket category with registrations can't be removed", {
            tickets: [`"${c.name}" already has ${c._count.registrations} registration(s)`],
          });
        }
      }
      for (const t of data.tickets) {
        if (!t.id) continue;
        const current = event.ticketCategories.find((c) => c.id === t.id);
        if (!current) throw new HttpError(400, "Unknown ticket category"); // an id from someone else's event
        if (t.quantity < current._count.registrations) {
          throw new HttpError(409, "Too few seats", {
            tickets: [`"${current.name}" has ${current._count.registrations} registrations. Seats can't go below that.`],
          });
        }
      }

      await tx.event.update({
        where: { id: event.id },
        data: {
          ...toEventData(data),
          ...(images.bannerUrl ? { bannerUrl: images.bannerUrl } : {}),
          ...(images.logoUrl ? { logoUrl: images.logoUrl } : {}),
        },
      });

      await tx.ticketCategory.deleteMany({ where: { eventId: event.id, id: { notIn: [...incomingIds] } } });
      for (const t of data.tickets) {
        if (t.id) {
          await tx.ticketCategory.update({ where: { id: t.id }, data: { name: t.name, quantity: t.quantity } });
        } else {
          await tx.ticketCategory.create({ data: { eventId: event.id, name: t.name, quantity: t.quantity } });
        }
      }
    });
    return NextResponse.json({ id: params.id });
  } catch (e) {
    if (e instanceof HttpError) {
      return NextResponse.json({ error: e.message, errors: e.errors }, { status: e.status });
    }
    console.error("update event failed", e);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}

// Permanently delete an event (registrations, sections, form and tickets go with it).
export async function DELETE(_req: Request, { params }: Ctx) {
  const org = await getCurrentOrg();
  if (!org) return NextResponse.json({ error: "Log in to continue" }, { status: 401 });

  const { count } = await prisma.event.deleteMany({ where: { id: params.id, orgId: org.id } });
  if (count === 0) return NextResponse.json({ error: "Event not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
