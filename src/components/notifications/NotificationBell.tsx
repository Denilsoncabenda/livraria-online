"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellNotification, BookStack, Cart, Check, CheckCircle, InfoCircle, WarningTriangle, XmarkCircle } from "iconoir-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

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
const CENTER_HREF = "/notificacoes";

export function NotificationBell() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const refreshing = useRef(false);

  const refresh = useCallback(async () => {
    if (document.visibilityState !== "visible" || refreshing.current) return;
    refreshing.current = true;
    try {
      const response = await fetch(`${API}?page=1&pageSize=5`, { cache: "no-store" });
      if (response.ok) {
        const data = await response.json();
        setItems(data.notifications ?? []);
        setUnreadCount(data.unreadCount ?? 0);
      }
    } catch {
      // Polling silencioso; o centro completo continua disponível.
    } finally {
      refreshing.current = false;
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 30_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onNotificationsUpdated = () => void refresh();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("notifications:updated", onNotificationsUpdated);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("notifications:updated", onNotificationsUpdated);
    };
  }, [refresh]);

  const markRead = async (item: NotificationItem) => {
    if (item.isRead) return true;
    try {
      const response = await fetch(`${API}/${encodeURIComponent(item.id)}/read`, { method: "PATCH" });
      if (!response.ok) {
        toast.error("Não foi possível actualizar a notificação.");
        return false;
      }
      setItems((current) => current.map((row) => row.id === item.id ? { ...row, isRead: true } : row));
      setUnreadCount((current) => Math.max(0, current - 1));
      return true;
    } catch {
      toast.error("Não foi possível actualizar a notificação.");
      return false;
    }
  };

  const openNotification = async (item: NotificationItem) => {
    if (!await markRead(item)) return;
    setOpen(false);
    router.push(item.link || CENTER_HREF);
  };

  const markAllRead = async () => {
    try {
      const response = await fetch(`${API}/read-all`, { method: "PATCH" });
      if (!response.ok) throw new Error();
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
      toast.success("Notificações marcadas como lidas.");
    } catch {
      toast.error("Não foi possível marcar as notificações como lidas.");
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (nextOpen) void refresh();
    }}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label={`Notificações${unreadCount ? `, ${unreadCount} não lidas` : ""}`}
          title="Notificações"
          className="relative h-9 w-9 rounded-full p-0 text-[hsl(var(--header-text)/0.82)] hover:bg-[hsl(var(--header-text)/0.08)] hover:text-[hsl(var(--accent))]"
        >
          <BellNotification className="h-[19px] w-[19px]" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-[hsl(var(--header-bg))] bg-[hsl(var(--accent))] px-1 text-[9px] font-bold leading-none text-[hsl(var(--header-bg))]">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="bottom" sideOffset={8} className="z-[60] max-h-[min(32rem,calc(100dvh-5rem))] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto border-border bg-card p-0 shadow-lg">
        <div className="flex items-center justify-between gap-3 px-3.5 py-3">
          <div>
            <DropdownMenuLabel className="p-0 text-sm font-semibold">Notificações recentes</DropdownMenuLabel>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Actualizações recentes da sua conta</p>
          </div>
          {unreadCount > 0 && (
            <button type="button" onClick={() => void markAllRead()} className="shrink-0 text-[11px] font-medium text-primary hover:underline">
              Marcar todas como lidas
            </button>
          )}
        </div>
        <DropdownMenuSeparator className="my-0" />

        {items.length ? (
          <div className="max-h-[min(25rem,calc(100dvh-11rem))] overflow-y-auto">
            {items.map((item) => (
              <div key={item.id} className={`flex items-start gap-2.5 border-b border-border/70 px-3.5 py-3 last:border-b-0 ${item.isRead ? "" : "bg-primary/[0.035]"}`}>
                <NotificationTypeIcon type={item.type} className="mt-0.5 h-4 w-4" />
                <button type="button" onClick={() => void openNotification(item)} className="min-w-0 flex-1 text-left">
                  <span className="flex items-center gap-1.5">
                    <span className={`truncate text-xs ${item.isRead ? "font-medium" : "font-semibold"}`}>{item.title}</span>
                    {!item.isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(var(--accent))]" />}
                  </span>
                  <span className="mt-0.5 block line-clamp-2 text-[11px] leading-snug text-muted-foreground">{item.message}</span>
                  <time className="mt-1 block text-[10px] text-muted-foreground" dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString("pt-PT", { dateStyle: "medium", timeStyle: "short" })}
                    <span className="ml-1.5">· {item.isRead ? "Lida" : "Não lida"}</span>
                  </time>
                </button>
                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => void markRead(item)}
                    aria-label={`Marcar ${item.title} como lida`}
                    title="Marcar como lida"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-primary"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="px-4 py-8 text-center">
            <BellNotification className="mx-auto h-5 w-5 text-muted-foreground/70" />
            <p className="mt-2 text-xs font-medium">Ainda não há notificações.</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">As novidades da sua conta aparecerão aqui.</p>
          </div>
        )}

        <DropdownMenuSeparator className="my-0" />
        <button type="button" onClick={() => { setOpen(false); router.push(CENTER_HREF); }} className="w-full px-3.5 py-2.5 text-center text-xs font-semibold text-primary hover:bg-secondary/70">
          Ver todas as notificações
        </button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotificationTypeIcon({ type, className = "h-5 w-5" }: { type: string; className?: string }) {
  const iconClass = `${className} shrink-0 text-primary`;
  if (type === "ORDER_CONFIRMED" || type === "ACCOUNT_REACTIVATED") return <CheckCircle className={`${iconClass} text-emerald-600 dark:text-emerald-400`} />;
  if (type === "ORDER_REJECTED" || type === "ORDER_CANCELLED" || type === "ACCOUNT_DEACTIVATED") return <XmarkCircle className={`${iconClass} text-destructive`} />;
  if (type === "WARNING" || type === "REFUND_COMPLETED") return <WarningTriangle className={`${iconClass} text-[hsl(var(--warning))]`} />;
  if (type === "BOOK_PUBLISHED") return <BookStack className={iconClass} />;
  if (type === "ORDER_RECEIVED") return <Cart className={iconClass} />;
  if (type === "INFO") return <InfoCircle className={iconClass} />;
  return <BellNotification className={`${iconClass} text-[hsl(var(--accent))]`} />;
}
