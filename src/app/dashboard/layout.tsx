import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { btnGhost } from "@/components/ui";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const org = await requireOrg();

  return (
    <div className="min-h-screen">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="font-display text-lg font-bold text-brand">
              EventHub
            </Link>
            <nav className="hidden gap-4 text-sm sm:flex">
              <Link href="/dashboard" className="font-medium">Dashboard</Link>
              <Link href="/dashboard/events" className="text-ink/70 hover:text-ink">Events</Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              {org.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={org.logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-dark">
                  {org.name.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="hidden max-w-[10rem] truncate text-sm font-medium sm:block">{org.name}</span>
            </div>
            <form action="/api/auth/logout" method="post">
              <button type="submit" className={btnGhost}>Log out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
