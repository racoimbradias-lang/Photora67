import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { revokeAllSessions } from "@/lib/auth";
import { consumeToken } from "@/lib/tokens";
import AuthShell from "@/components/AuthShell";

export default async function ResetPage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const { error } = await searchParams;

  async function reset(formData: FormData) {
    "use server";
    const t = String(formData.get("token") ?? "");
    const password = String(formData.get("password") ?? "");
    if (password.length < 8 || password.length > 128) redirect(`/reset/${t}?error=short`);

    const userId = await consumeToken("reset", t);
    if (!userId) redirect("/forgot?expired=1");

    await pool.query("UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1", [userId, await hashPassword(password)]);
    await revokeAllSessions(userId); // derruba sessões antigas, inclusive a de quem pediu a troca
    redirect("/login");
  }

  return (
    <AuthShell>
      <form action={reset} className="w-full max-w-sm space-y-6">
        <h1 className="font-display text-4xl">Nova senha</h1>
        <input type="hidden" name="token" value={token} />
        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-sm">Nova senha</label>
          <input id="password" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password"
            className="w-full rounded-md border border-mist/50 bg-transparent px-3 py-2.5 outline-none focus:border-amber" />
          <p className="text-xs text-mist">Mínimo de 8 caracteres.</p>
        </div>
        {error === "short" && <p role="alert" className="text-sm text-red-700 dark:text-red-300">A senha precisa ter entre 8 e 128 caracteres.</p>}
        <button type="submit" className="w-full rounded-md bg-ink py-2.5 text-paper dark:bg-paper dark:text-ink">Salvar nova senha</button>
      </form>
    </AuthShell>
  );
}
