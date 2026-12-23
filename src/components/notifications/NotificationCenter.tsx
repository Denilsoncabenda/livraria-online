"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, NavArrowLeft, NavArrowRight } from "iconoir-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NotificationTypeIcon } from "@/components/notifications/NotificationBell";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  link: string | null;
  createdAt: string;
}

export function NotificationCenter({ admin = false }: { admin?: boolean }) {
  const router = useRouter();
  const api = admin ? "/api/admin/notifications" : "/api/notifications";
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${api}?page=${page}&pageSize=20&filter=${filter}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || "Erro ao carregar notificações.");
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
      setPageCount(data.pagination.totalPages);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao carregar notificações.");
    } finally {
      setLoading(false);
    }
  }, [api, filter, page]);

  useEffect(() => { void load(); }, [load]);

  const markRead = async (item: NotificationItem) => {
    if (!item.isRead) {
      const response = await fetch(`${api}/${encodeURIComponent(item.id)}/read`, { method: "PATCH" });
      if (!response.ok) {
        toast.error("Não foi possível actualizar a notificação.");
        return;
      }
      setItems((current) => current.map((row) => row.id === item.id ? { ...row, isRead: true } : row));
      setUnreadCount((current) => Math.max(0, current - 1));
    }
    if (item.link) router.push(item.link);
  };

  const markAllRead = async () => {
    const response = await fetch(`${api}/read-all`, { method: "PATCH" });
    if (!response.ok) {
      toast.error("Não foi possível marcar as notificações como lidas.");
      return;
    }
    setItems((current) => current.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    toast.success("Notificações marcadas como lidas.");
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Centro de comunicação</p>
          <h1 className="mt-2 text-3xl">Notificações</h1>
          <p className="mt-2 text-sm text-muted-foreground">Acompanhe pedidos, livros e comunicados da livraria.</p>
        </div>
        {unreadCount > 0 && <Button variant="outline" onClick={() => void markAllRead()}><Check className="mr-2 h-4 w-4" />Marcar todas como lidas</Button>}
      </div>

      <div className="mb-5 flex gap-2 border-b border-border" role="tablist" aria-label="Filtrar notificações">
        {([ ["all", "Todas"], ["unread", "Não lidas"], ["read", "Lidas"] ] as const).map(([value, label]) => (
          <button key={value} onClick={() => { setFilter(value); setPage(1); }} className={`border-b-2 px-3 py-2 text-sm transition-colors ${filter === value ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`} role="tab" aria-selected={filter === value}>{label}{value === "unread" ? ` (${unreadCount})` : ""}</button>
        ))}
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {loading ? <p className="p-8 text-center text-sm text-muted-foreground">A carregar notificações…</p> : items.length ? items.map((item) => (
          <article key={item.id} className={`flex gap-4 border-b border-border p-4 last:border-b-0 sm:p-5 ${item.isRead ? "" : "bg-primary/[0.035]"}`}>
            <div className="mt-0.5 rounded-full border border-border bg-background p-2"><NotificationTypeIcon type={item.type} /></div>
            <button onClick={() => void markRead(item)} className="min-w-0 flex-1 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold">{item.title}</h2>
                {!item.isRead && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">NOVA</span>}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{item.message}</p>
              <time className="mt-2 block text-xs text-muted-foreground" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString("pt-PT")}</time>
            </button>
            {!item.isRead && <Button variant="ghost" size="sm" onClick={() => void markRead(item)} aria-label="Marcar como lida" title="Marcar como lida"><Check className="h-4 w-4" /></Button>}
          </article>
        )) : <div className="p-10 text-center"><p className="font-medium">Não há notificações nesta lista.</p><p className="mt-1 text-sm text-muted-foreground">Os acontecimentos importantes aparecerão aqui.</p></div>}
      </section>

      <div className="mt-5 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Página {page} de {pageCount}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}><NavArrowLeft className="mr-1 h-4 w-4" />Anterior</Button>
          <Button variant="outline" size="sm" disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)}>Seguinte<NavArrowRight className="ml-1 h-4 w-4" /></Button>
        </div>
      </div>
    </main>
  );
}
