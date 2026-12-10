"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export type Me = {
  id: string; name: string; email: string; bio: string; theme: "system" | "light" | "dark";
  created_at: string; verified: boolean; has_avatar: boolean; photo_count: number; album_count: number;
};
type Note = { text: string; error?: boolean };

const input = "w-full rounded-md border border-mist/40 bg-transparent px-3 py-2 text-sm outline-none focus:border-amber";
const btnSolid = "rounded-full bg-ink px-4 py-1.5 text-sm text-paper disabled:opacity-50 dark:bg-paper dark:text-ink";
const btn = "rounded-full border border-mist/40 px-4 py-1.5 text-sm hover:bg-mist/10 disabled:opacity-50";

async function call(path: string, init?: RequestInit) {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Algo deu errado. Tente novamente.");
  return data;
}

export default function SettingsPanel({ initial }: { initial: Me }) {
  const router = useRouter();
  const [me, setMe] = useState(initial);
  const [name, setName] = useState(initial.name);
  const [bio, setBio] = useState(initial.bio);
  const [theme, setTheme] = useState(initial.theme);
  const [avatarV, setAvatarV] = useState(0);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [delPw, setDelPw] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const [notes, setNotes] = useState<Record<string, Note>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const say = (key: string, text: string, error = false) => setNotes(n => ({ ...n, [key]: { text, error } }));
  const noteFor = (key: string) => notes[key] && (
    <p role="status" className={`text-sm ${notes[key].error ? "text-red-700 dark:text-red-300" : "text-mist"}`}>{notes[key].text}</p>
  );

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      say(key, (err as Error).message, true);
    } finally {
      setBusy(null);
    }
  }

  function saveProfile(e: FormEvent) {
    e.preventDefault();
    run("profile", async () => {
      const d = await call("/api/me", { method: "PATCH", body: JSON.stringify({ name, bio }) });
      setMe(d.me);
      say("profile", "Perfil salvo.");
      router.refresh();
    });
  }

  function uploadAvatar(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    run("avatar", async () => {
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch("/api/me/avatar", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Não foi possível enviar a foto.");
      setMe(m => ({ ...m, has_avatar: true }));
      setAvatarV(v => v + 1);
      say("avatar", "Foto de perfil atualizada.");
    });
  }

  function removeAvatar() {
    run("avatar", async () => {
      await call("/api/me/avatar", { method: "DELETE" });
      setMe(m => ({ ...m, has_avatar: false }));
      say("avatar", "Foto de perfil removida.");
    });
  }

  function saveTheme() {
    run("theme", async () => {
      const d = await call("/api/me", { method: "PATCH", body: JSON.stringify({ theme }) });
      setMe(d.me);
      say("theme", "Tema salvo.");
      router.refresh();
    });
  }

  function changePassword(e: FormEvent) {
    e.preventDefault();
    run("password", async () => {
      await call("/api/me/password", { method: "POST", body: JSON.stringify({ currentPassword: pw.current, newPassword: pw.next }) });
      setPw({ current: "", next: "" });
      say("password", "Senha alterada. As outras sessões foram encerradas.");
    });
  }

  function deleteAccount(e: FormEvent) {
    e.preventDefault();
    run("delete", async () => {
      await call("/api/me", { method: "DELETE", body: JSON.stringify({ password: delPw }) });
      router.replace("/login");
      router.refresh();
    });
  }

  const memberSince = new Date(me.created_at).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="flex flex-col gap-12">
      <section className="space-y-5">
        <h1 className="font-display text-4xl">Ajustes</h1>
        <p className="text-sm text-mist">Membro desde {memberSince} · {me.photo_count} fotos · {me.album_count} álbuns</p>
      </section>

      <section className="space-y-5 border-t border-mist/30 pt-8">
        <h2 className="font-display text-2xl">Perfil</h2>
        <div className="flex items-center gap-5">
          {me.has_avatar ? (
            <img src={`/api/me/avatar?v=${avatarV}`} alt="Sua foto de perfil" className="h-20 w-20 rounded-full object-cover" />
          ) : (
            <div aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-full bg-mist/30 font-display text-3xl">
              {me.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <label className={`${btn} cursor-pointer`}>
              {busy === "avatar" ? "Enviando…" : "Trocar foto"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy === "avatar"}
                onChange={e => { uploadAvatar(e.target.files); e.target.value = ""; }} />
            </label>
            {me.has_avatar && <button type="button" onClick={removeAvatar} disabled={busy === "avatar"} className={btn}>Remover</button>}
          </div>
        </div>
        {noteFor("avatar")}

        <form onSubmit={saveProfile} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="s-name" className="text-sm">Nome de exibição</label>
            <input id="s-name" value={name} onChange={e => setName(e.target.value)} maxLength={80} required className={input} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="s-bio" className="text-sm">Biografia</label>
            <textarea id="s-bio" value={bio} onChange={e => setBio(e.target.value)} maxLength={300} rows={3} className={input} />
          </div>
          <p className="text-sm text-mist">E-mail: {me.email} {me.verified ? "(confirmado)" : "(não confirmado)"}</p>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={busy === "profile"} className={btnSolid}>Salvar perfil</button>
            {noteFor("profile")}
          </div>
        </form>
      </section>

      <section className="space-y-5 border-t border-mist/30 pt-8">
        <h2 className="font-display text-2xl">Aparência</h2>
        <div className="flex flex-wrap items-center gap-3">
          <select value={theme} onChange={e => setTheme(e.target.value as Me["theme"])} aria-label="Tema" className={`${input} w-auto`}>
            <option value="system">Seguir o sistema</option>
            <option value="light">Claro</option>
            <option value="dark">Escuro</option>
          </select>
          <button type="button" onClick={saveTheme} disabled={busy === "theme"} className={btnSolid}>Salvar tema</button>
          {noteFor("theme")}
        </div>
        <p className="text-sm text-mist">Suas fotos e álbuns são privados. Só você os vê.</p>
      </section>

      <section className="space-y-5 border-t border-mist/30 pt-8">
        <h2 className="font-display text-2xl">Trocar senha</h2>
        <form onSubmit={changePassword} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="pw-current" className="text-sm">Senha atual</label>
            <input id="pw-current" type="password" autoComplete="current-password" value={pw.current}
              onChange={e => setPw(p => ({ ...p, current: e.target.value }))} required maxLength={128} className={input} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pw-new" className="text-sm">Nova senha</label>
            <input id="pw-new" type="password" autoComplete="new-password" value={pw.next}
              onChange={e => setPw(p => ({ ...p, next: e.target.value }))} required minLength={8} maxLength={128} className={input} />
            <p className="text-xs text-mist">Mínimo de 8 caracteres.</p>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={busy === "password"} className={btnSolid}>Alterar senha</button>
            {noteFor("password")}
          </div>
        </form>
      </section>

      <section className="space-y-5 border-t border-mist/30 pt-8">
        <h2 className="font-display text-2xl text-red-700 dark:text-red-300">Excluir conta</h2>
        <p className="text-sm text-mist">Apaga sua conta, todas as fotos, álbuns e links de compartilhamento. Não dá para desfazer.</p>
        {!confirmDel ? (
          <button type="button" onClick={() => setConfirmDel(true)} className={btn}>Quero excluir minha conta</button>
        ) : (
          <form onSubmit={deleteAccount} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="del-pw" className="text-sm">Digite sua senha para confirmar</label>
              <input id="del-pw" type="password" autoComplete="current-password" value={delPw}
                onChange={e => setDelPw(e.target.value)} required maxLength={128} className={input} />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={busy === "delete"} className="rounded-full bg-red-800 px-4 py-1.5 text-sm text-white disabled:opacity-50">
                Excluir minha conta
              </button>
              <button type="button" onClick={() => setConfirmDel(false)} className={btn}>Cancelar</button>
              {noteFor("delete")}
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
