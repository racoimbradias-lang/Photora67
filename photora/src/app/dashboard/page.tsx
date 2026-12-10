import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { sendVerification } from "@/lib/accountMail";
import LogoutButton from "@/components/LogoutButton";

async function resendVerification() {
  "use server";
  const u = await getCurrentUser();
  if (u && !u.verified) {
    await sendVerification(u.id, u.email, u.name).catch(err => console.error("e-mail de verificação:", err));
  }
  redirect("/dashboard?resent=1");
}

export default async function DashboardPage({ searchParams }: {
  searchParams: Promise<{ verify?: string; resent?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { verify, resent } = await searchParams;
  const firstName = user.name.split(" ")[0];
  const message =
    verify === "ok" ? "E-mail confirmado. Obrigado!"
    : verify === "invalid" ? "Este link de confirmação expirou ou já foi usado."
    : resent ? "Enviamos um novo link de confirmação para o seu e-mail."
    : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-10 p-8 md:p-14">
      <header className="flex items-center justify-between">
        <p className="font-display text-2xl">Photora</p>
        <div className="flex items-center gap-4">
          <Link href="/settings" className="text-sm text-mist hover:text-ink">Ajustes</Link>
          <LogoutButton />
        </div>
      </header>

      {message && <p role="status" className="text-sm text-mist">{message}</p>}
      {!user.verified && (
        <form action={resendVerification} className="flex flex-wrap items-center gap-3 rounded-xl border border-amber p-4">
          <p className="text-sm">Seu e-mail ainda não foi confirmado.</p>
          <button type="submit" className="rounded-full border border-mist/40 px-4 py-1.5 text-sm hover:bg-mist/10">Reenviar confirmação</button>
        </form>
      )}

      <section className="space-y-6">
        <h1 className="font-display text-5xl">Olá, {firstName}.</h1>
        <p className="max-w-md text-mist">Suas fotos e álbuns estão na galeria. Links de compartilhamento podem ser criados dentro dela.</p>
        <Link href="/gallery" className="inline-block rounded-full bg-ink px-5 py-2.5 text-paper dark:bg-paper dark:text-ink">
          Abrir galeria
        </Link>
      </section>
    </main>
  );
}
