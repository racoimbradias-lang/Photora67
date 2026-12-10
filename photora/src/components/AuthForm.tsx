"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type InputHTMLAttributes } from "react";

const copy = {
  login: {
    title: "Entrar",
    button: "Entrar",
    alt: "Ainda não tem conta?",
    altHref: "/register",
    altText: "Criar conta",
  },
  register: {
    title: "Criar conta",
    button: "Criar conta",
    alt: "Já tem uma conta?",
    altHref: "/login",
    altText: "Entrar",
  },
};

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const t = copy[mode];
  const isRegister = mode === "register";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      const body = Object.fromEntries(new FormData(event.currentTarget));
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? "Não foi possível concluir. Tente novamente.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Sem conexão com o servidor. Verifique sua internet e tente de novo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-sm space-y-6">
      <h1 className="font-display text-4xl">{t.title}</h1>

      {isRegister && (
        <Field label="Nome" name="name" autoComplete="name" required minLength={2} />
      )}
      <Field label="E-mail" name="email" type="email" autoComplete="email" required />
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete={isRegister ? "new-password" : "current-password"}
        required
        minLength={isRegister ? 8 : 1}
        hint={isRegister ? "Mínimo de 8 caracteres." : undefined}
      />

      {error && (
        <p role="alert" className="shake text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-ink py-2.5 text-paper transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-paper dark:text-ink"
      >
        {pending ? "Aguarde…" : t.button}
      </button>

      {mode === "login" && (
        <p className="text-sm">
          <Link href="/forgot" className="text-mist underline underline-offset-4">Esqueci a senha</Link>
        </p>
      )}
      <p className="text-sm text-mist">
        {t.alt}{" "}
        <Link
          href={t.altHref}
          className="text-ink underline underline-offset-4 dark:text-paper"
        >
          {t.altText}
        </Link>
      </p>
    </form>
  );
}

function Field({
  label,
  hint,
  ...inputProps
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputProps.name} className="block text-sm">
        {label}
      </label>
      <input
        id={inputProps.name}
        className="w-full rounded-md border border-mist/50 bg-transparent px-3 py-2.5 outline-none transition-colors duration-200 focus:border-amber"
        {...inputProps}
      />
      {hint && <p className="text-xs text-mist">{hint}</p>}
    </div>
  );
}
