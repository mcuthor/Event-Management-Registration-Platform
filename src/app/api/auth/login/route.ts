import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";

// Compared against when the email doesn't exist, so response time doesn't reveal which emails are registered.
const DUMMY_HASH = "$2a$12$QQP3q/qmwLFjE1PJ26jYa.vPF2oPS2JeG7M2FPr7WcedUrPbwl8Ha";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errors: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const { email, password } = parsed.data;

  const org = await prisma.organization.findUnique({ where: { email } });
  const valid = await bcrypt.compare(password, org?.passwordHash ?? DUMMY_HASH);

  if (!org || !valid) {
    return NextResponse.json({ error: "Incorrect email or password" }, { status: 401 });
  }
  if (!org.isActive) {
    return NextResponse.json(
      { error: "This account has been deactivated. Contact the platform admin." },
      { status: 403 },
    );
  }

  await createSession(org.id);
  return NextResponse.json({ ok: true });
}
