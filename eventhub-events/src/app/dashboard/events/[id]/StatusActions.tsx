"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { btnGhost, btnPrimary } from "@/components/ui";

type Action = { action: string; label: string; primary?: boolean; confirm?: string };

const BY_STATUS: Record<string, Action[]> = {
  DRAFT: [
    { action: "publish", label: "Publish", primary: true },
    { action: "cancel", label: "Cancel event", confirm: "Cancel this event? It can't be reopened afterwards." },
  ],
  PUBLISHED: [
    { action: "close", label: "Close registrations", confirm: "Stop accepting new registrations?" },
    { action: "unpublish", label: "Unpublish", confirm: "Unpublish? The public link will stop working until you publish again." },
    { action: "cancel", label: "Cancel event", confirm: "Cancel this event? It can't be reopened afterwards." },
  ],
  CLOSED: [
    { action: "reopen", label: "Reopen registrations", primary: true },
    { action: "unpublish", label: "Unpublish", confirm: "Unpublish? The public link will stop working until you publish again." },
    { action: "cancel", label: "Cancel event", confirm: "Cancel this event? It can't be reopened afterwards." },
  ],
  CANCELLED: [],
};

export default function StatusActions({ eventId, status }: { eventId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function call(url: string, init: RequestInit, key: string, after: () => void) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(url, init);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        return;
      }
      after();
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  function run(a: Action) {
    if (a.confirm && !window.confirm(a.confirm)) return;
    call(
      `/api/events/${eventId}/status`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: a.action }) },
      a.action,
      () => router.refresh(),
    );
  }

  function remove() {
    if (!window.confirm("Delete this event for good? All its registrations will be deleted too.")) return;
    call(`/api/events/${eventId}`, { method: "DELETE" }, "delete", () => {
      router.push("/dashboard/events");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {BY_STATUS[status]?.map((a) => (
          <button
            key={a.action}
            type="button"
            disabled={busy !== null}
            onClick={() => run(a)}
            className={a.primary ? btnPrimary : btnGhost}
          >
            {busy === a.action ? "Working…" : a.label}
          </button>
        ))}
        <button
          type="button"
          disabled={busy !== null}
          onClick={remove}
          className="inline-flex items-center rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60"
        >
          {busy === "delete" ? "Deleting…" : "Delete"}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
