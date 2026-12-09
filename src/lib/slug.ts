import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

/** "TechFest 2027!" -> "techfest-2027" */
export function slugify(title: string) {
  const s = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/g, "");
  return s || "event";
}

/**
 * attempt 0: base, then base-2, base-3 ...
 * attempt > 0 (only after a lost race on the unique index): base-<random>
 */
export async function availableSlug(base: string, attempt = 0) {
  if (attempt > 0) return `${base}-${randomBytes(2).toString("hex")}`;
  let candidate = base;
  for (let n = 2; n < 50; n++) {
    const taken = await prisma.event.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
  }
  return `${base}-${randomBytes(2).toString("hex")}`;
}
