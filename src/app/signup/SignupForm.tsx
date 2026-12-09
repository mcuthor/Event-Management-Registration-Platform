"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, btnPrimary, inputClass } from "@/components/ui";

type Errors = Record<string, string[] | undefined>;

export default function SignupForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const form = new FormData(e.currentTarget);

    // Client-side check (the server validates everything again).
    if (form.get("password") !== form.get("confirmPassword")) {
      setErrors({ confirmPassword: ["Passwords don't match"] });
      return;
    }
    form.delete("confirmPassword");

    setLoading(true);
    setErrors({});
    try {
      const res = await fetch("/api/auth/signup", { method: "POST", body: form });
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
      <Field label="Organization name" error={errors.name?.[0]}>
        <input name="name" required className={inputClass} autoComplete="organization" />
      </Field>
      <Field label="Email" error={errors.email?.[0]}>
        <input name="email" type="email" required className={inputClass} autoComplete="email" />
      </Field>
      <Field label="Phone" error={errors.phone?.[0]} hint="Include country code if outside India">
        <input name="phone" type="tel" required className={inputClass} autoComplete="tel" />
      </Field>
      <Field label="Password" error={errors.password?.[0]} hint="At least 8 characters, with a letter and a number">
        <input name="password" type="password" required className={inputClass} autoComplete="new-password" />
      </Field>
      <Field label="Confirm password" error={errors.confirmPassword?.[0]}>
        <input name="confirmPassword" type="password" required className={inputClass} autoComplete="new-password" />
      </Field>
      <Field label="Description (optional)" error={errors.description?.[0]}>
        <textarea name="description" rows={3} className={inputClass} />
      </Field>
      <Field label="Logo (optional)" error={errors.logo?.[0]} hint="PNG, JPG or WebP, up to 2 MB">
        <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-sm" />
      </Field>
      <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
        {loading ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
