import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { HttpError, seatInfo } from "@/lib/events";
import { validateAnswers } from "@/lib/formAnswers";
import { makeRegistrationCode, registrationState } from "@/lib/registration";
import { sendRegistrationEmail } from "@/lib/email";
import { getAppBaseUrl } from "@/lib/appUrl";
import { fmtEventDate, fmtTime } from "@/lib/format";

const bodySchema = z.object({
  ticketCategoryId: z.string().min(1),
  answers: z.record(z.unknown()),
});

export async function POST(req: Request, { params }: { params: { slug: string } }) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a ticket and fill in the form" }, { status: 400 });
  }
  const { ticketCategoryId, answers: rawAnswers } = parsed.data;

  const target = await prisma.event.findUnique({ where: { slug: params.slug }, select: { id: true } });
  if (!target) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  // A retry is only ever needed if two registrations generate the same random code (practically never).
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = makeRegistrationCode(params.slug);
    try {
      const done = await prisma.$transaction(async (tx) => {
        // Lock this event's row. Concurrent registrations for the SAME event queue up here,
        // so the seat count below can't be read by two people at once. That prevents overselling.
        await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${target.id} FOR UPDATE`;

        // Everything is re-read AFTER the lock: status, dates, seats and the form definition.
        const event = await tx.event.findUnique({
          where: { id: target.id },
          include: {
            organization: { select: { isActive: true } },
            ticketCategories: { include: { _count: { select: { registrations: true } } } },
            formFields: { orderBy: { order: "asc" } },
          },
        });
        if (!event || !event.organization.isActive || event.status === "DRAFT") throw new HttpError(404, "Event not found");

        const seats = seatInfo(event.ticketCategories, event.maxRegistrations);
        const state = registrationState(event, seats.remaining);
        if (!state.open) throw new HttpError(409, state.message);

        const category = event.ticketCategories.find((c) => c.id === ticketCategoryId);
        if (!category) throw new HttpError(400, "Choose a ticket", { ticketCategoryId: ["Choose a ticket"] });
        const categoryLeft = Math.min(category.quantity - category._count.registrations, seats.remaining);
        if (categoryLeft <= 0) throw new HttpError(409, `${category.name} is sold out. Pick another ticket.`);

        // Validate against THIS event's form on the server. Never trust the browser.
        const { errors, answers } = validateAnswers(event.formFields, rawAnswers);
        if (Object.keys(errors).length) {
          throw new HttpError(
            400,
            "Fix the highlighted fields",
            Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, [v]])),
          );
        }

        // The locked fields are the attendee's name and email (denormalised for search, CSV and email).
        const nameField = event.formFields.find((f) => f.isLocked && f.type === "TEXT");
        const emailField = event.formFields.find((f) => f.isLocked && f.type === "EMAIL");
        const phoneField = event.formFields.find((f) => f.type === "PHONE");
        if (!nameField || !emailField) throw new HttpError(500, "This event's form is misconfigured");

        const attendeeName = String(answers[nameField.id].value);
        const attendeeEmail = String(answers[emailField.id].value);
        const attendeePhone = phoneField && answers[phoneField.id] ? String(answers[phoneField.id].value) : null;

        const duplicate = await tx.registration.findUnique({
          where: { eventId_attendeeEmail: { eventId: event.id, attendeeEmail } },
          select: { id: true },
        });
        if (duplicate) {
          throw new HttpError(409, "This email is already registered for this event", {
            [emailField.id]: ["This email is already registered for this event"],
          });
        }

        await tx.registration.create({
          data: {
            registrationCode: code,
            eventId: event.id,
            ticketCategoryId: category.id,
            attendeeName,
            attendeeEmail,
            attendeePhone,
            answers: answers as unknown as Prisma.InputJsonObject,
          },
        });
        return { event, category, attendeeName, attendeeEmail };
      });

      const baseUrl = getAppBaseUrl();
      const { event, category, attendeeName, attendeeEmail } = done;
      const emailSent = await sendRegistrationEmail({
        to: attendeeEmail,
        name: attendeeName,
        eventTitle: event.title,
        when: `${fmtEventDate(event.date)}, ${fmtTime(event.startTime)} to ${fmtTime(event.endTime)}`,
        where: event.mode === "ONLINE" ? (event.onlineLink ?? "Online") : (event.venue ?? ""),
        ticket: category.name,
        code,
        confirmationUrl: `${baseUrl}/event/${event.slug}/confirmation/${code}`,
      });
      return NextResponse.json({ code, emailSent }, { status: 201 });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, errors: e.errors }, { status: e.status });
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      console.error("registration failed", e);
      return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
    }
  }
  return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
}
