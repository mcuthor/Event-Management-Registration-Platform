import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentOrg } from "@/lib/auth";
import { btnGhost, btnPrimary } from "@/components/ui";

export default async function Home() {
  if (await getCurrentOrg()) redirect("/dashboard");

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4">
      <p className="font-display text-xl font-bold text-brand">EventHub</p>
      <h1 className="mt-6 font-display text-4xl font-bold leading-tight sm:text-5xl">
        Publish an event page. Collect registrations. Keep track of who is coming.
      </h1>
      <p className="mt-4 max-w-xl text-ink/70">
        Build your event page without code, choose what to ask participants, set seats per ticket
        type and share one link.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/signup" className={btnPrimary}>
          Create an organization
        </Link>
        <Link href="/login" className={btnGhost}>
          Log in
        </Link>
      </div>
    </main>
  );
}
