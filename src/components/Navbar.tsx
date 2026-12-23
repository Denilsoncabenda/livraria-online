"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { HalfMoon as Moon, LogOut, Menu, ShieldCheck, SunLight as Sun, Xmark as X } from "iconoir-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useMobileSidebar } from "@/components/providers/MobileSidebarProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useTheme } from "@/components/providers/ThemeProvider";

export function Navbar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const { isOpen, toggle } = useMobileSidebar();
  const { settings } = useSettings();
  const { theme, toggleTheme } = useTheme();
  const user = session?.user as any;
  const isAdmin = user?.role === "ADMIN";

  if (pathname.startsWith("/ler/") || pathname.startsWith("/admin/ler/")) return null;

  const authRoute = ["/login", "/register", "/admin/login", "/admin/register"].includes(pathname);
  const showSidebarToggle = !authRoute;
  const initials = user?.name
    ? user.name.split(" ").map((part: string) => part[0]).slice(0, 2).join("").toUpperCase()
    : "U";
  const nameParts = settings.storeName.split(" ");
  const brand = nameParts.length > 1 ? (
    <>{nameParts.slice(0, -1).join(" ")} <span className="text-[hsl(var(--accent))]">{nameParts[nameParts.length - 1]}</span></>
  ) : <span className="text-[hsl(var(--accent))]">{settings.storeName}</span>;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(var(--header-bg))] text-[hsl(var(--header-text))] shadow-petroleum-sm">
      <div className="mx-auto flex h-14 max-w-screen-2xl items-center justify-between gap-3 px-3 sm:h-16 sm:px-6 lg:px-8">
        <Link href={isAdmin ? "/admin" : "/"} className="flex min-w-0 items-center gap-2.5" aria-label={settings.storeName}>
          <img src="/images/1.jpeg" alt="" className="h-8 w-8 shrink-0 object-cover sm:h-9 sm:w-9" />
          <span className="truncate font-display text-sm font-bold tracking-tight sm:text-base">{brand}</span>
        </Link>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {session && <NotificationBell />}

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
            aria-label="Alternar tema"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[hsl(var(--header-text)/0.78)] transition-colors hover:bg-[hsl(var(--header-text)/0.08)] hover:text-[hsl(var(--accent))]"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {session ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Abrir menu da conta" className="h-9 w-9 rounded-full border border-[hsl(var(--accent)/0.45)] p-0.5 transition-colors hover:border-[hsl(var(--accent))]">
                  <Avatar className="h-full w-full">
                    <AvatarFallback className="bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))] text-xs font-bold">{initials}</AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 border-border bg-card">
                <DropdownMenuLabel className="font-normal">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{user?.name || "Utilizador"}</span>
                    {isAdmin && <Badge className="h-5 border-[hsl(var(--accent)/0.3)] bg-[hsl(var(--accent)/0.12)] px-1.5 text-[9px] text-primary"><ShieldCheck className="mr-1 h-3 w-3" />ADMIN</Badge>}
                  </span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{user?.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={isAdmin ? "/admin" : "/biblioteca"}>
                    {isAdmin ? "Painel administrativo" : "A minha biblioteca"}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => signOut({ callbackUrl: "/" })} className="cursor-pointer text-destructive focus:text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />Sair da conta
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login" className="rounded-md border border-[hsl(var(--header-text)/0.25)] px-3 py-1.5 text-sm text-[hsl(var(--header-text)/0.85)] hover:bg-[hsl(var(--header-text)/0.08)]">Entrar</Link>
              <Link href="/register" className="rounded-md bg-[hsl(var(--accent))] px-3 py-1.5 text-sm font-semibold text-[hsl(var(--header-bg))] hover:opacity-90">Criar conta</Link>
            </div>
          )}

          {showSidebarToggle && (
            <button
              type="button"
              onClick={toggle}
              aria-label={isOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
              aria-expanded={isOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[hsl(var(--header-text)/0.85)] transition-colors hover:bg-[hsl(var(--header-text)/0.08)] lg:hidden"
            >
              {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
