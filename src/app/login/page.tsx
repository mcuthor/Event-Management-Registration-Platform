import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentOrg } from "@/lib/auth";
import { AuthShell } from "@/components/ui";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  if (await getCurrentOrg()) redirect("/dashboard");
  return (
    <AuthShell title="Log in" subtitle="Welcome back. Pick up where you left off.">
      <LoginForm />
      <p className="mt-6 text-sm text-ink/70">
        New here?{" "}
        <Link href="/signup" className="font-medium text-brand underline">
          Create an organization
        </Link>
      </p>
    </AuthShell>
  );
}
