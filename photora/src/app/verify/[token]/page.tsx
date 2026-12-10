import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { consumeToken } from "@/lib/tokens";

export default async function VerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  // A confirmação acontece só ao clicar no botão, para que leitores de link não gastem o token.
  async function confirm(formData: FormData) {
    "use server";
    const userId = await consumeToken("verify", String(formData.get("token") ?? ""));
    if (userId) await pool.query("UPDATE users SET email_verified_at = now() WHERE id = $1 AND email_verified_at IS NULL", [userId]);
    redirect(`/dashboard?verify=${userId ? "ok" : "invalid"}`);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-8">
      <h1 className="font-display text-4xl">Confirmar e-mail</h1>
      <p className="text-mist">Clique no botão para confirmar que este endereço é seu.</p>
      <form action={confirm}>
        <input type="hidden" name="token" value={token} />
        <button type="submit" className="rounded-full bg-ink px-5 py-2.5 text-paper dark:bg-paper dark:text-ink">
          Confirmar meu e-mail
        </button>
      </form>
    </main>
  );
}
