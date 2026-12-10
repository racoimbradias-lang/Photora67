"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <button
      onClick={logout}
      disabled={pending}
      className="text-sm text-mist underline underline-offset-4 hover:text-ink disabled:opacity-50 dark:hover:text-paper"
    >
      {pending ? "Saindo…" : "Sair"}
    </button>
  );
}
