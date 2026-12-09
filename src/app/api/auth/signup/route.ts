import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { signupSchema } from "@/lib/validation";
import { uploadImage } from "@/lib/upload";

export async function POST(req: Request) {
  const form = await req.formData();

  // Server-side validation: never trust the browser.
  const parsed = signupSchema.safeParse({
    name: form.get("name") ?? "",
    email: form.get("email") ?? "",
    phone: form.get("phone") ?? "",
    password: form.get("password") ?? "",
    description: form.get("description") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json({ errors: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const data = parsed.data;

  const logo = form.get("logo");

  try {
    const [passwordHash, logoResult] = await Promise.all([
      bcrypt.hash(data.password, 12),
      logo instanceof File && logo.size > 0 ? uploadImage(logo, "eventhub/logos") : Promise.resolve(null),
    ]);
    if (logoResult && !logoResult.ok) {
      return NextResponse.json({ errors: { logo: [logoResult.error] } }, { status: 400 });
    }

    const org = await prisma.organization.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        description: data.description,
        logoUrl: logoResult?.url ?? null,
        passwordHash,
      },
    });
    await createSession(org.id);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    // P2002 = unique constraint (email already taken). Also covers a signup race.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return NextResponse.json(
        { errors: { email: ["An account with this email already exists"] } },
        { status: 409 },
      );
    }
    console.error("signup failed", e);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
