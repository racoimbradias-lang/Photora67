"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import LogoutButton from "@/components/LogoutButton";

type Photo = {
  id: string; title: string; description: string; mime: string; size_bytes: number;
  favorite: boolean; created_at: string; album_ids: string[];
};
type Album = { id: string; name: string; photo_count: number };
type ShareLink = { id: string; created_at: string; expires_at: string | null };

const input = "w-full rounded-md border border-mist/40 bg-transparent px-3 py-2 text-sm outline-none focus:border-amber";
const btn = "rounded-full border border-mist/40 px-4 py-1.5 text-sm hover:bg-mist/10 disabled:opacity-50";
const btnSolid = "rounded-full bg-ink px-4 py-1.5 text-sm text-paper disabled:opacity-50 dark:bg-paper dark:text-ink";
const MB = (n: number) => `${(n / 1048576).toFixed(1).replace(".", ",")} MB`;
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Algo deu errado. Tente novamente.");
  return data as T;
}

export default function Gallery() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [newAlbum, setNewAlbum] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [albumPick, setAlbumPick] = useState("");
  const [confirmBulkDel, setConfirmBulkDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  function exitSelecting() {
    setSelecting(false);
    setSelected(new Set());
    setConfirmBulkDel(false);
  }

  const PAGE = 60;
  async function load(offset = 0) {
    const sp = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
    if (filter === "fav") sp.set("favorite", "1");
    else if (filter !== "all") sp.set("album", filter);
    if (query.trim()) sp.set("q", query.trim());
    try {
      if (offset === 0) {
        const [p, a] = await Promise.all([
          api<{ photos: Photo[] }>(`/api/photos?${sp}`),
          api<{ albums: Album[] }>("/api/albums"),
        ]);
        setPhotos(p.photos);
        setHasMore(p.photos.length === PAGE);
        setAlbums(a.albums);
      } else {
        const p = await api<{ photos: Photo[] }>(`/api/photos?${sp}`);
        setPhotos(ps => [...ps, ...p.photos]);
        setHasMore(p.photos.length === PAGE);
      }
    } catch (err) {
      setNotice({ text: (err as Error).message, error: true });
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    load(photos.length);
  }

  // Carrega a próxima página quando a sentinela aparece na tela (ou logo abaixo dela).
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(entries => { if (entries[0].isIntersecting) loadMore(); }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadingMore, photos.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { exitSelecting(); setLoading(true); load(); }, [filter, query]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !openId) exitSelecting(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting, openId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const errors: string[] = [];
    let sent = 0;
    for (const f of Array.from(files)) {
      setNotice({ text: `Enviando ${sent + errors.length + 1} de ${files.length}…` });
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch("/api/photos", { method: "POST", body: fd });
      if (res.ok) sent++;
      else {
        const d = await res.json().catch(() => ({}));
        errors.push(`${f.name}: ${d.error ?? "não foi possível enviar."}`);
      }
    }
    setNotice(errors.length ? { text: errors.join(" "), error: true } : { text: sent ? `${sent} foto(s) enviada(s).` : "" });
    await load();
  }

  async function createAlbum(e: FormEvent) {
    e.preventDefault();
    if (!newAlbum.trim()) return;
    try {
      const d = await api<{ album: Album }>("/api/albums", { method: "POST", body: JSON.stringify({ name: newAlbum.trim() }) });
      setNewAlbum("");
      setFilter(d.album.id);
    } catch (err) {
      setNotice({ text: (err as Error).message, error: true });
    }
  }

  async function deleteAlbum(id: string) {
    if (!window.confirm("Excluir este álbum? As fotos continuam no acervo.")) return;
    try {
      await api(`/api/albums/${id}`, { method: "DELETE" });
      setFilter("all");
    } catch (err) {
      setNotice({ text: (err as Error).message, error: true });
    }
  }

  function toggleSelect(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function bulk(body: Record<string, unknown>, okText: string) {
    setBusy(true);
    try {
      await api("/api/photos/bulk", { method: "POST", body: JSON.stringify({ ids: [...selected], ...body }) });
      exitSelecting();
      setNotice({ text: okText });
      await load();
    } catch (err) {
      setNotice({ text: (err as Error).message, error: true });
    } finally {
      setBusy(false);
    }
  }

  const replacePhoto = (p: Photo) => setPhotos(ps => ps.map(x => (x.id === p.id ? p : x)));
  const toggleAlbumLocal = (pid: string, aid: string, on: boolean) => {
    setPhotos(ps => ps.map(x => (x.id === pid
      ? { ...x, album_ids: on ? [...x.album_ids, aid] : x.album_ids.filter(a => a !== aid) }
      : x)));
    load();
  };

  const groups = useMemo(() => {
    const map = new Map<string, Photo[]>();
    for (const p of photos) map.set(dayLabel(p.created_at), [...(map.get(dayLabel(p.created_at)) ?? []), p]);
    return [...map.entries()];
  }, [photos]);

  const openPhoto = photos.find(p => p.id === openId) ?? null;
  const idx = openPhoto ? photos.findIndex(p => p.id === openPhoto.id) : -1;
  const go = (d: number) => { const n = photos[idx + d]; if (n) setOpenId(n.id); };
  const none = selected.size === 0 || busy;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-mist/20 bg-paper px-5 py-3 dark:bg-ink">
        <Link href="/dashboard" className="font-display text-2xl">Photora</Link>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Pesquisar fotos"
          aria-label="Pesquisar fotos" className={`${input} max-w-xs flex-1`} />
        <label className={`${btnSolid} cursor-pointer`}>
          Enviar fotos
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only"
            onChange={e => { upload(e.target.files); e.target.value = ""; }} />
        </label>
        <LogoutButton />
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 p-5 md:grid-cols-[200px_1fr]">
        <nav className="flex flex-wrap gap-2 md:flex-col" aria-label="Filtros">
          <Chip active={filter === "all"} onClick={() => setFilter("all")}>Todas as fotos</Chip>
          <Chip active={filter === "fav"} onClick={() => setFilter("fav")}>Favoritas</Chip>
          {albums.map(a => (
            <Chip key={a.id} active={filter === a.id} onClick={() => setFilter(a.id)}>
              <span className="truncate">{a.name}</span><span className="text-mist">{a.photo_count}</span>
            </Chip>
          ))}
          <form onSubmit={createAlbum} className="flex w-full gap-2 md:mt-3">
            <input value={newAlbum} onChange={e => setNewAlbum(e.target.value)} maxLength={60} placeholder="Novo álbum"
              aria-label="Nome do novo álbum" className={input} />
            <button type="submit" className={btn}>Criar</button>
          </form>
          {albums.some(a => a.id === filter) && (
            <button type="button" onClick={() => deleteAlbum(filter)} className="text-sm text-red-300">Excluir este álbum</button>
          )}
        </nav>

        <main className="min-w-0">
          {notice && <p role="status" className={`mb-4 text-sm ${notice.error ? "text-red-300" : "text-mist"}`}>{notice.text}</p>}

          {selecting ? (
            <div role="toolbar" aria-label="Ações em lote" className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-mist/30 p-3">
              <span className="mr-2 text-sm">{selected.size} selecionada(s)</span>
              <button type="button" onClick={() => setSelected(new Set(photos.map(p => p.id)))} className={btn}>Selecionar todas</button>
              <button type="button" disabled={none} onClick={() => bulk({ action: "favorite", favorite: true }, "Fotos marcadas como favoritas.")} className={btn}>Favoritar</button>
              <button type="button" disabled={none} onClick={() => bulk({ action: "favorite", favorite: false }, "Fotos retiradas dos favoritos.")} className={btn}>Tirar dos favoritos</button>
              {albums.length > 0 && (
                <>
                  <select value={albumPick} onChange={e => setAlbumPick(e.target.value)} aria-label="Álbum" className={`${input} w-auto`}>
                    <option value="">Escolher álbum</option>
                    {albums.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <button type="button" disabled={none || !albumPick} onClick={() => bulk({ action: "album", albumId: albumPick, add: true }, "Fotos adicionadas ao álbum.")} className={btn}>Adicionar ao álbum</button>
                  <button type="button" disabled={none || !albumPick} onClick={() => bulk({ action: "album", albumId: albumPick, add: false }, "Fotos removidas do álbum.")} className={btn}>Remover do álbum</button>
                </>
              )}
              {confirmBulkDel ? (
                <>
                  <button type="button" disabled={busy} onClick={() => bulk({ action: "delete" }, "Fotos excluídas.")} className="rounded-full bg-red-800 px-4 py-1.5 text-sm text-white disabled:opacity-50">
                    Confirmar exclusão de {selected.size}
                  </button>
                  <button type="button" onClick={() => setConfirmBulkDel(false)} className={btn}>Cancelar</button>
                </>
              ) : (
                <button type="button" disabled={none} onClick={() => setConfirmBulkDel(true)} className="text-sm text-red-300 disabled:opacity-50">Excluir</button>
              )}
              <button type="button" onClick={exitSelecting} className={`${btn} ml-auto`}>Concluir</button>
            </div>
          ) : (
            photos.length > 0 && (
              <div className="mb-4 flex justify-end">
                <button type="button" onClick={() => setSelecting(true)} className={btn}>Selecionar</button>
              </div>
            )
          )}

          {loading ? (
            <div role="status" aria-label="Carregando fotos" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-square animate-pulse rounded-lg bg-mist/20" />
              ))}
            </div>
          ) : photos.length === 0 ? (
            <div className="mx-auto mt-10 max-w-md rounded-2xl border border-dashed border-mist/40 p-8 text-center text-mist">
              {filter === "all" && !query
                ? "Você ainda não enviou fotos. Use o botão Enviar fotos para começar."
                : filter === "fav" ? "Nenhuma foto favorita ainda. Abra uma foto e marque como favorita."
                : "Nenhuma foto encontrada. Ajuste a busca ou o filtro."}
            </div>
          ) : groups.map(([label, items]) => (
            <section key={label} className="mb-8">
              <h2 className="mb-3 font-display text-xl">{label}</h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {items.map(p => {
                  const on = selected.has(p.id);
                  return (
                    <button key={p.id} type="button" aria-label={p.title}
                      aria-pressed={selecting ? on : undefined}
                      onClick={() => (selecting ? toggleSelect(p.id) : setOpenId(p.id))}
                      className={`relative aspect-square overflow-hidden rounded-lg bg-mist/20 ${selecting && on ? "ring-2 ring-amber ring-offset-2 ring-offset-paper dark:ring-offset-ink" : ""}`}>
                      <Thumb id={p.id} dim={selecting && on} />
                      {p.favorite && <span aria-hidden="true" className="absolute right-2 top-1.5 text-white drop-shadow">★</span>}
                      {selecting && (
                        <span aria-hidden="true" className={`absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs ${
                          on ? "border-white bg-amber text-ink" : "border-white/80 bg-black/30 text-transparent"}`}>✓</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
          <div ref={sentinelRef} className="h-10" />
          {loadingMore && <p className="text-center text-sm text-mist">Carregando mais fotos…</p>}
        </main>
      </div>

      {openPhoto && (
        <Viewer
          photo={openPhoto}
          albums={albums}
          onClose={() => setOpenId(null)}
          onPrev={() => go(-1)}
          onNext={() => go(1)}
          onChange={replacePhoto}
          onDeleted={id => { setPhotos(ps => ps.filter(x => x.id !== id)); setOpenId(null); load(); }}
          onAlbumToggle={(aid, on) => toggleAlbumLocal(openPhoto.id, aid, on)}
          onNotice={text => setNotice({ text, error: true })}
        />
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`flex min-w-0 items-center justify-between gap-3 rounded-full px-3 py-1.5 text-left text-sm ${
        active ? "bg-ink text-paper dark:bg-paper dark:text-ink" : "border border-mist/40 hover:bg-mist/10"}`}>
      {children}
    </button>
  );
}

function Viewer(props: {
  photo: Photo; albums: Album[];
  onClose: () => void; onPrev: () => void; onNext: () => void;
  onChange: (p: Photo) => void; onDeleted: (id: string) => void;
  onAlbumToggle: (albumId: string, on: boolean) => void; onNotice: (text: string) => void;
}) {
  const { photo, albums, onClose, onPrev, onNext, onChange, onDeleted, onAlbumToggle, onNotice } = props;
  const [title, setTitle] = useState(photo.title);
  const [description, setDescription] = useState(photo.description);
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [newLink, setNewLink] = useState<string | null>(null);
  const [days, setDays] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setTitle(photo.title);
    setDescription(photo.description);
    setConfirmDel(false);
    setNewLink(null);
    setMsg("");
    api<{ links: ShareLink[] }>(`/api/photos/${photo.id}/share`).then(d => setLinks(d.links)).catch(() => setLinks([]));
  }, [photo.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if ((e.target as HTMLElement).matches("input, textarea, select")) return;
      if (e.key === "ArrowLeft") onPrev();
      if (e.key === "ArrowRight") onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onPrev, onNext]);

  async function save() {
    try {
      await api(`/api/photos/${photo.id}`, { method: "PATCH", body: JSON.stringify({ title, description }) });
      onChange({ ...photo, title, description });
      setMsg("Alterações salvas.");
    } catch (err) { setMsg((err as Error).message); }
  }

  async function toggleFav() {
    try {
      await api(`/api/photos/${photo.id}`, { method: "PATCH", body: JSON.stringify({ favorite: !photo.favorite }) });
      onChange({ ...photo, favorite: !photo.favorite });
    } catch (err) { setMsg((err as Error).message); }
  }

  async function toggleAlbum(albumId: string, on: boolean) {
    try {
      if (on) {
        await api(`/api/albums/${albumId}/photos`, { method: "POST", body: JSON.stringify({ photoId: photo.id }) });
      } else {
        await api(`/api/albums/${albumId}/photos?photoId=${photo.id}`, { method: "DELETE" });
      }
      onAlbumToggle(albumId, on);
    } catch (err) { setMsg((err as Error).message); }
  }

  async function createLink() {
    try {
      const d = await api<{ link: ShareLink & { url: string } }>(`/api/photos/${photo.id}/share`, {
        method: "POST", body: JSON.stringify({ days: days ? Number(days) : null }),
      });
      setNewLink(d.link.url);
      setLinks(l => [d.link, ...l]);
    } catch (err) { setMsg((err as Error).message); }
  }

  async function revoke(id: string) {
    try {
      await api(`/api/share/${id}`, { method: "DELETE" });
      setLinks(l => l.filter(x => x.id !== id));
    } catch (err) { setMsg((err as Error).message); }
  }

  async function remove() {
    try {
      await api(`/api/photos/${photo.id}`, { method: "DELETE" });
      onDeleted(photo.id);
    } catch (err) { onNotice((err as Error).message); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Foto" onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex flex-col bg-ink/95 text-paper md:flex-row">
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
        <img src={`/api/photos/${photo.id}/file`} alt={photo.title} className="max-h-full max-w-full object-contain" />
        <button type="button" onClick={onPrev} aria-label="Foto anterior"
          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 px-3 py-2 text-xl">‹</button>
        <button type="button" onClick={onNext} aria-label="Próxima foto"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 px-3 py-2 text-xl">›</button>
      </div>

      <aside className="flex w-full flex-col gap-4 overflow-y-auto border-t border-mist/30 p-5 md:w-96 md:border-l md:border-t-0">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-mist">{dayLabel(photo.created_at)} · {MB(photo.size_bytes)}</span>
          <button type="button" onClick={onClose} className={btn}>Fechar</button>
        </div>

        <label className="text-sm text-mist" htmlFor="v-title">Título</label>
        <input id="v-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} className={input} />
        <label className="text-sm text-mist" htmlFor="v-desc">Descrição</label>
        <textarea id="v-desc" value={description} onChange={e => setDescription(e.target.value)} maxLength={1000}
          rows={3} className={input} />

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={save} className={btnSolid}>Salvar</button>
          <button type="button" onClick={toggleFav} className={btn}>{photo.favorite ? "Remover favorita" : "Favoritar"}</button>
          <a href={`/api/photos/${photo.id}/file?download=1`} className={btn}>Baixar</a>
        </div>
        {msg && <p role="status" className="text-sm text-mist">{msg}</p>}

        <p className="text-sm text-mist">Álbuns</p>
        {albums.length === 0
          ? <p className="text-sm text-mist">Crie um álbum na barra lateral.</p>
          : albums.map(a => (
            <label key={a.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={photo.album_ids.includes(a.id)}
                onChange={e => toggleAlbum(a.id, e.target.checked)} /> {a.name}
            </label>
          ))}

        <p className="text-sm text-mist">Compartilhar por link</p>
        <div className="flex gap-2">
          <select value={days} onChange={e => setDays(e.target.value)} aria-label="Validade do link" className={input}>
            <option value="">Sem prazo</option>
            <option value="7">7 dias</option>
            <option value="30">30 dias</option>
          </select>
          <button type="button" onClick={createLink} className={btn}>Criar link</button>
        </div>
        {newLink && (
          <div className="rounded-md border border-amber p-3 text-sm">
            <p className="mb-2 break-all">{newLink}</p>
            <button type="button" onClick={() => navigator.clipboard?.writeText(newLink)} className={btn}>Copiar link</button>
            <p className="mt-2 text-mist">Este link aparece só agora. Depois, você pode revogá-lo e criar outro.</p>
          </div>
        )}
        <ul className="space-y-2 text-sm">
          {links.map(l => (
            <li key={l.id} className="flex items-center justify-between gap-2">
              <span className="text-mist">
                Criado em {dayLabel(l.created_at)}{l.expires_at ? ` · expira em ${dayLabel(l.expires_at)}` : ""}
              </span>
              <button type="button" onClick={() => revoke(l.id)} className="text-red-300">Revogar</button>
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-4">
          {confirmDel ? (
            <div className="flex gap-2">
              <button type="button" onClick={remove} className="rounded-full bg-red-800 px-4 py-1.5 text-sm text-white">Confirmar exclusão</button>
              <button type="button" onClick={() => setConfirmDel(false)} className={btn}>Cancelar</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDel(true)} className="text-sm text-red-300">Excluir foto</button>
          )}
        </div>
      </aside>
    </div>
  );
}

// Miniatura que aparece suavemente quando termina de carregar.
function Thumb({ id, dim }: { id: string; dim: boolean }) {
  const [ready, setReady] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // Imagens em cache podem carregar antes de o React anexar onLoad.
  useEffect(() => { if (ref.current?.complete && ref.current.naturalWidth > 0) setReady(true); }, []);
  return (
    <img ref={ref} src={`/api/photos/${id}/file?size=thumb`} alt="" loading="lazy" decoding="async"
      onLoad={() => setReady(true)}
      onError={() => setReady(false)}
      className={`h-full w-full object-cover transition-[opacity,transform] duration-500 hover:scale-[1.03] ${
        ready ? (dim ? "opacity-80" : "opacity-100") : "opacity-0"}`} />
  );
}
