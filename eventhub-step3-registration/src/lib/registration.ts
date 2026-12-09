import { randomInt } from "crypto";
import { fmtDateTime } from "@/lib/format";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I, easier to read out loud

/** "techfest-2027" -> "TECH-7K3M9QXA" */
export function makeRegistrationCode(slug: string) {
  const prefix = slug.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase().padEnd(3, "E");
  let suffix = "";
  for (let i = 0; i < 8; i++) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}-${suffix}`;
}

export type RegistrationState =
  | { open: true }
  | { open: false; reason: "draft" | "cancelled" | "closed" | "not_started" | "ended" | "sold_out"; message: string };

/** The single source of truth for "can someone register right now?" (used by the page AND the API). */
export function registrationState(
  e: { status: string; regStart: Date | null; regEnd: Date | null },
  seatsRemaining: number,
  now = new Date(),
): RegistrationState {
  if (e.status === "DRAFT") return { open: false, reason: "draft", message: "This event isn't published yet. Publish it to open registration." };
  if (e.status === "CANCELLED") return { open: false, reason: "cancelled", message: "This event has been cancelled." };
  if (e.status === "CLOSED") return { open: false, reason: "closed", message: "Registrations are closed." };
  if (e.regStart && now < e.regStart) {
    return { open: false, reason: "not_started", message: `Registration opens on ${fmtDateTime(e.regStart)}.` };
  }
  if (e.regEnd && now > e.regEnd) return { open: false, reason: "ended", message: "Registration has ended." };
  if (seatsRemaining <= 0) return { open: false, reason: "sold_out", message: "This event is full." };
  return { open: true };
}
