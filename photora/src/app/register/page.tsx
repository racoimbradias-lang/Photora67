import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <AuthShell>
      <AuthForm mode="register" />
    </AuthShell>
  );
}
