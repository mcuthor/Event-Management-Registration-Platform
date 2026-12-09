import { NextResponse } from "next/server";
import type { EventStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentOrg } from "@/lib/auth";

// Allowed moves: which statuses an action may start from, and where it ends up.
const ACTIONS: Record<string, { from: EventStatus[]; to: EventStatus }> = {
  publish: { from: ["DRAFT"], to: "PUBLISHED" },
  unpublish: { from: ["PUBLISHED", "CLOSED"], to: "DRAFT" },
  close: { from: ["PUBLISHED"], to: "CLOSED" },
  reopen: { from: ["CLOSED"], to: "PUBLISHED" },
  cancel: { from: ["DRAFT", "PUBLISHED", "CLOSED"], to: "CANCELLED" },
};

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const org = await getCurrentOrg();
  if (!org) return NextResponse.json({ error: "Log in to continue" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const action = typeof body?.action === "string" ? body.action : "";
  const rule = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : null;
  if (!rule) return NextResponse.json({ error: "Unknown action" }, { status: 400 });

  // One atomic statement: only updates if the event is ours AND is in an allowed starting status.
  const { count } = await prisma.event.updateMany({
    where: {
      id: params.id,
      orgId: org.id,
      status: { in: rule.from },
      ...(rule.to === "PUBLISHED" ? { ticketCategories: { some: {} } } : {}),
    },
    data: { status: rule.to },
  });
  if (count === 0) {
    const exists = await prisma.event.findFirst({
      where: { id: params.id, orgId: org.id },
      select: { status: true, _count: { select: { ticketCategories: true } } },
    });
    if (!exists) return NextResponse.json({ error: "Event not found" }, { status: 404 });
    if (rule.to === "PUBLISHED" && exists._count.ticketCategories === 0) {
      return NextResponse.json({ error: "Add at least one ticket category before publishing" }, { status: 400 });
    }
    return NextResponse.json({ error: `You can't ${action} an event that is ${exists.status.toLowerCase()}` }, { status: 409 });
  }
  return NextResponse.json({ status: rule.to });
}
