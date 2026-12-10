import Link from "next/link";
import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { sendReset } from "@/lib/accountMail";
import { headers } from "next/headers";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import AuthShell from "@/components/AuthShell";

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ sent?: string; expired?: string }> }) {
  const { sent, expired } = await searchParams;

  async function request(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const rl = rateLimit(`forgot:${clientIp(await headers())}:${email}`, 3, 60 * 60_000);
    if (rl.ok && email.length <= 254 && /^\S+@\S+\.\S+$/.test(email)) {
      const { rows } = await pool.query("SELECT id, name, email FROM users WHERE email = $1", [email]);
      // Não aguarda o envio: a resposta tem o mesmo tempo, exista ou não a conta.
      if (rows[0]) void sendReset(rows[0].id, rows[0].email, rows[0].name).catch(err => console.error("e-mail de redefinição:", err));
    }
    redirect("/forgot?sent=1");
  }

  return (
    <AuthShell>
      <section className="w-full max-w-sm space-y-6">
        <h1 className="font-display text-4xl">Recuperar senha</h1>
        {expired && <p role="alert" className="text-sm text-red-700 dark:text-red-300">Este link expirou ou já foi usado. Peça um novo.</p>}
        {sent ? (
          <p className="text-mist">Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha em alguns minutos.</p>
        ) : (
          <form action={request} className="space-y-6">
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-sm">E-mail</label>
              <input id="email" name="email" type="email" required autoComplete="email"
                className="w-full rounded-md border border-mist/50 bg-transparent px-3 py-2.5 outline-none focus:border-amber" />
            </div>
            <button type="submit" className="w-full rounded-md bg-ink py-2.5 text-paper dark:bg-paper dark:text-ink">Enviar link</button>
          </form>
        )}
        <p className="text-sm">
          <Link href="/login" className="text-ink underline underline-offset-4 dark:text-paper">Voltar para o login</Link>
        </p>
      </section>
    </AuthShell>
  );
}
