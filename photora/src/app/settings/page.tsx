import { redirect } from "next/navigation";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ME_SQL } from "@/lib/profile";
import SettingsPanel from "@/components/SettingsPanel";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { rows } = await pool.query(ME_SQL, [user.id]);
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-6 py-10 md:py-14">
      <header className="mb-10 flex items-center justify-between">
        <a href="/dashboard" className="font-display text-2xl">Photora</a>
        <a href="/gallery" className="text-sm text-mist hover:text-ink">Galeria</a>
      </header>
      <SettingsPanel initial={rows[0]} />
    </main>
  );
}
