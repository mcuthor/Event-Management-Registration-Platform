import type { ReactNode } from "react";

export const inputClass =
  "w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-sm placeholder:text-ink/40 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";

export const btnPrimary =
  "inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60";

export const btnGhost =
  "inline-flex items-center justify-center rounded-lg border border-ink/20 bg-white px-4 py-2 text-sm font-medium transition hover:bg-ink/5";

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink/60">{hint}</span>}
      {error && (
        <span role="alert" className="mt-1 block text-xs text-red-700">
          {error}
        </span>
      )}
    </label>
  );
}

const statusStyles: Record<string, string> = {
  DRAFT: "bg-ink/10 text-ink",
  PUBLISHED: "bg-brand-soft text-brand-dark",
  CLOSED: "bg-amber-100 text-amber-800",
  CANCELLED: "bg-red-100 text-red-800",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[status] ?? statusStyles.DRAFT}`}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <a href="/" className="mb-8 font-display text-xl font-bold text-brand">
        EventHub
      </a>
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <p className="mb-6 mt-1 text-sm text-ink/70">{subtitle}</p>
      {children}
    </main>
  );
}
