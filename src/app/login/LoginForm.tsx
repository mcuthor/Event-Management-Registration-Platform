"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, btnPrimary, inputClass } from "@/components/ui";

export default function LoginForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setLoading(true);
    setErrors({});
    setFormError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors(data.errors ?? {});
        setFormError(data.error ?? null);
        return;
      }
      router.push("/dashboard");
    } catch {
      setFormError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {formError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {formError}
        </p>
      )}
      <Field label="Email" error={errors.email?.[0]}>
        <input name="email" type="email" required className={inputClass} autoComplete="email" />
      </Field>
      <Field label="Password" error={errors.password?.[0]}>
        <input name="password" type="password" required className={inputClass} autoComplete="current-password" />
      </Field>
      <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
        {loading ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
