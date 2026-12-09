import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, SESSION_MAX_AGE, signToken, verifyToken } from "@/lib/jwt";

/** Sets the session cookie (httpOnly, so JavaScript in the browser can't read it). */
export async function createSession(orgId: string) {
  const token = await signToken(orgId);
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

/** The signed-in, active organization, or null. Always reads from the DB. */
export async function getCurrentOrg() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const orgId = await verifyToken(token);
  if (!orgId) return null;
  const org = await prisma.organization.findUnique({ where: { id: orgId } });
  return org && org.isActive ? org : null;
}

/**
 * Use at the top of every organizer page and API route.
 * The returned org.id is the ONLY source of truth for "whose data is this?".
 */
export async function requireOrg() {
  const org = await getCurrentOrg();
  if (!org) redirect("/login");
  return org;
}
