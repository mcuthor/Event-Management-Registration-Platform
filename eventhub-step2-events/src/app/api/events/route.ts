import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentOrg } from "@/lib/auth";
import { slugify, availableSlug } from "@/lib/slug";
import { defaultFormFields, defaultSections, parseEventForm, readImages, todayIST, toEventData } from "@/lib/events";

export async function POST(req: Request) {
  const org = await getCurrentOrg();
  if (!org) return NextResponse.json({ error: "Log in to continue" }, { status: 401 });

  const form = await req.formData();
  const parsed = parseEventForm(form);
  if (!parsed.success) {
    return NextResponse.json({ errors: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const data = parsed.data;
  if (data.date < todayIST()) {
    return NextResponse.json({ errors: { date: ["Pick today or a later date"] } }, { status: 400 });
  }

  const images = await readImages(form);
  if (images.errors) return NextResponse.json({ errors: images.errors }, { status: 400 });

  const base = slugify(data.title);
  // The slug column is unique. If two events grab the same slug at once, retry with a random suffix.
  for (let attempt = 0; attempt < 4; attempt++) {
    const slug = await availableSlug(base, attempt);
    try {
      const event = await prisma.event.create({
        data: {
          ...toEventData(data),
          slug,
          orgId: org.id, // always from the session, never from the request body
          bannerUrl: images.bannerUrl,
          logoUrl: images.logoUrl,
          sections: { create: defaultSections(data.description) },
          formFields: { create: defaultFormFields() },
          ticketCategories: { create: data.tickets.map((t) => ({ name: t.name, quantity: t.quantity })) },
        },
      });
      return NextResponse.json({ id: event.id }, { status: 201 });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      console.error("create event failed", e);
      return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
    }
  }
  return NextResponse.json({ error: "Couldn't create a unique link. Try again." }, { status: 500 });
}
