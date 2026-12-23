"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellNotification, BookStack, Cart, CheckCircle, InfoCircle, WarningTriangle, XmarkCircle } from "iconoir-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  link: string | null;
  createdAt: string;
}

export function NotificationBell({ admin = false, collapsed = false }: { admin?: boolean; collapsed?: boolean }) {
  const router = useRouter();
  const base = admin ? "/api/admin/notifications" : "/api/notifications";
  const centerHref = admin ? "/admin/alertas" : "/notificacoes";
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const refreshing = useRef(false);

  const refresh = useCallback(async () => {
    if (document.visibilityState !== "visible" || refreshing.current) return;
    refreshing.current = true;
    try {
      const response = await fetch(`${base}?page=1&pageSize=5`, { cache: "no-store" });
      if (response.ok) {
        const data = await response.json();
        setItems(data.notifications ?? []);
        setUnreadCount(data.unreadCount ?? 0);
      }
    } catch {
      // O polling é silencioso; a página completa continua disponível.
    } finally {
      refreshing.current = false;
    }
  }, [base]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 30_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [refresh]);

  const openNotification = async (item: NotificationItem) => {
    if (!item.isRead) {
      await fetch(`${base}/${encodeURIComponent(item.id)}/read`, { method: "PATCH" });
      setItems((current) => current.map((notification) => notification.id === item.id ? { ...notification, isRead: true } : notification));
      setUnreadCount((current) => Math.max(0, current - 1));
    }
    router.push(item.link || centerHref);
  };

  const markAllRead = async () => {
    const response = await fetch(`${base}/read-all`, { method: "PATCH" });
    if (response.ok) {
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label={`Notificações${unreadCount ? `, ${unreadCount} não lidas` : ""}`}
          title="Notificações"
          className={`relative h-10 text-[hsl(var(--header-text)/0.85)] hover:text-[hsl(var(--accent))] hover:bg-[hsl(var(--header-text)/0.08)] ${collapsed ? "w-full justify-center px-0" : "w-full justify-start gap-3 px-3"}`}
        >
          <BellNotification className="h-5 w-5 shrink-0" />
          {!collapsed && <span className="text-sm">Notificações</span>}
          {unreadCount > 0 && <span className="absolute right-2 top-1 min-w-5 h-5 px-1 rounded-full bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))] text-[10px] font-bold flex items-center justify-center">{unreadCount > 99 ? "99+" : unreadCount}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="right" className="w-[min(22rem,calc(100vw-2rem))] bg-card border-border p-0">
        <div className="flex items-center justify-between px-3 py-2">
          <DropdownMenuLabel className="p-0">Notificações recentes</DropdownMenuLabel>
          {unreadCount > 0 && <button onClick={() => void markAllRead()} className="text-xs text-primary hover:underline">Marcar todas como lidas</button>}
        </div>
        <DropdownMenuSeparator className="my-0" />
        {items.length ? items.map((item) => (
          <DropdownMenuItem key={item.id} onSelect={(event) => { event.preventDefault(); void openNotification(item); }} className="flex items-start gap-3 whitespace-normal px-3 py-3 cursor-pointer">
            <NotificationTypeIcon type={item.type} />
            <span className="min-w-0 flex-1">
              <span className={`block text-sm ${item.isRead ? "font-medium" : "font-semibold"}`}>{item.title}</span>
              <span className="block text-xs text-muted-foreground line-clamp-2 mt-0.5">{item.message}</span>
              <span className="block text-[10px] text-muted-foreground mt-1">{new Date(item.createdAt).toLocaleString("pt-PT")}</span>
            </span>
            {!item.isRead && <span className="mt-1 h-2 w-2 rounded-full bg-[hsl(var(--accent))]" />}
          </DropdownMenuItem>
        )) : <p className="px-4 py-6 text-sm text-muted-foreground text-center">Ainda não há notificações.</p>}
        <DropdownMenuSeparator className="my-0" />
        <DropdownMenuItem onSelect={() => router.push(centerHref)} className="justify-center text-sm font-medium text-primary cursor-pointer py-2.5">
          Ver todo o histórico
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotificationTypeIcon({ type }: { type: string }) {
  const className = "h-5 w-5 shrink-0 text-primary";
  if (type === "ORDER_CONFIRMED" || type === "ACCOUNT_REACTIVATED") return <CheckCircle className={`${className} text-emerald-600`} />;
  if (type === "ORDER_REJECTED" || type === "ORDER_CANCELLED" || type === "ACCOUNT_DEACTIVATED") return <XmarkCircle className={`${className} text-destructive`} />;
  if (type === "WARNING" || type === "REFUND_COMPLETED") return <WarningTriangle className={`${className} text-[hsl(var(--warning))]`} />;
  if (type === "BOOK_PUBLISHED") return <BookStack className={className} />;
  if (type === "ORDER_RECEIVED") return <Cart className={className} />;
  if (type === "ANNOUNCEMENT") return <BellNotification className={`${className} text-[hsl(var(--accent))]`} />;
  if (type === "INFO") return <InfoCircle className={className} />;
  return <BellNotification className={className} />;
}
