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

const API = "/api/notifications";

export function NotificationCenter() {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API}?page=${page}&pageSize=20&filter=${filter}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || "Erro ao carregar notificações.");
      setItems(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
      setPageCount(data.pagination?.totalPages ?? 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao carregar notificações.");
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => { void load(); }, [load]);

  const markRead = async (item: NotificationItem, navigate = false) => {
    if (!item.isRead) {
      try {
        const response = await fetch(`${API}/${encodeURIComponent(item.id)}/read`, { method: "PATCH" });
        if (!response.ok) throw new Error();
        setItems((current) => filter === "unread"
          ? current.filter((row) => row.id !== item.id)
          : current.map((row) => row.id === item.id ? { ...row, isRead: true } : row));
        setUnreadCount((current) => Math.max(0, current - 1));
        window.dispatchEvent(new Event("notifications:updated"));
        if (filter === "unread" && items.length === 1 && page > 1) setPage((current) => current - 1);
      } catch {
        toast.error("Não foi possível actualizar a notificação.");
        return;
      }
    }
    if (navigate && item.link) router.push(item.link);
  };

  const markAllRead = async () => {
    try {
      const response = await fetch(`${API}/read-all`, { method: "PATCH" });
      if (!response.ok) throw new Error();
      setItems((current) => filter === "unread" ? [] : current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
      setPage(1);
      window.dispatchEvent(new Event("notifications:updated"));
      toast.success("Notificações marcadas como lidas.");
    } catch {
      toast.error("Não foi possível marcar as notificações como lidas.");
    }
  };

  const filters = [
    ["all", "Todas"],
    ["unread", "Não lidas"],
    ["read", "Lidas"],
  ] as const;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <header className="mb-5 border-b border-border pb-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">A sua conta</p>
        <div className="mt-1.5 flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Notificações</h1>
            <p className="mt-1 text-sm text-muted-foreground">Pedidos, livros e comunicados num só lugar.</p>
          </div>
          <p className="text-xs text-muted-foreground">
            {unreadCount === 0 ? "Tudo em dia" : `${unreadCount} ${unreadCount === 1 ? "notificação por ler" : "notificações por ler"}`}
          </p>
        </div>
      </header>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-border bg-card p-0.5" role="tablist" aria-label="Filtrar notificações">
          {filters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => { setFilter(value); setPage(1); }}
              className={`rounded px-2.5 py-1.5 text-xs transition-colors sm:px-3 ${filter === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {label}{value === "unread" && unreadCount > 0 ? ` · ${unreadCount}` : ""}
            </button>
          ))}
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={() => void markAllRead()} className="h-8 px-2.5 text-xs">
            <Check className="mr-1.5 h-3.5 w-3.5" />Marcar todas como lidas
          </Button>
        )}
      </div>

      <section aria-live="polite" aria-busy={loading} className="overflow-hidden rounded-md border border-border bg-card">
        {loading ? (
          <div className="divide-y divide-border">
            {[0, 1, 2].map((row) => <div key={row} className="h-[5.25rem] animate-pulse bg-muted/30" />)}
          </div>
        ) : items.length ? (
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li key={item.id} className={`flex items-start gap-3 px-3 py-3 sm:px-4 ${item.isRead ? "" : "bg-primary/[0.035]"}`}>
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background">
                  <NotificationTypeIcon type={item.type} className="h-4 w-4" />
                </span>
                <button type="button" onClick={() => void markRead(item, true)} className="min-w-0 flex-1 text-left">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className={`text-sm ${item.isRead ? "font-medium" : "font-semibold"}`}>{item.title}</span>
                    {!item.isRead && <span className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-primary"><span className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--accent))]" />Nova</span>}
                  </span>
                  <span className="mt-0.5 block whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground sm:text-sm">{item.message}</span>
                  <time className="mt-1.5 block text-[10px] text-muted-foreground sm:text-[11px]" dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString("pt-PT", { dateStyle: "medium", timeStyle: "short" })}
                    <span className="ml-1.5">· {item.isRead ? "Lida" : "Não lida"}</span>
                  </time>
                </button>
                {!item.isRead && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => void markRead(item)}
                    aria-label={`Marcar ${item.title} como lida`}
                    title="Marcar como lida"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-primary"
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-4 py-9 text-center">
            <p className="text-sm font-medium">Não há notificações nesta lista.</p>
            <p className="mt-1 text-xs text-muted-foreground">As novidades da sua conta aparecerão aqui.</p>
          </div>
        )}
      </section>

      {pageCount > 1 && (
        <footer className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">Página {page} de {pageCount}</p>
          <div className="flex gap-1.5">
            <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="h-8 px-2.5 text-xs">
              <NavArrowLeft className="mr-1 h-3.5 w-3.5" />Anterior
            </Button>
            <Button variant="outline" size="sm" disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)} className="h-8 px-2.5 text-xs">
              Seguinte<NavArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </div>
        </footer>
      )}
    </main>
  );
}
