import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentOrg } from "@/lib/auth";
import { AuthShell } from "@/components/ui";
import SignupForm from "./SignupForm";

export default async function SignupPage() {
  if (await getCurrentOrg()) redirect("/dashboard");
  return (
    <AuthShell title="Create your organization" subtitle="You'll land on your dashboard right after.">
      <SignupForm />
      <p className="mt-6 text-sm text-ink/70">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
