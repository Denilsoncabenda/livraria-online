"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { HalfMoon, LogOut, Menu, NavArrowLeft, NavArrowRight, NavArrowDown, ShieldCheck, SunLight, Xmark as X } from "iconoir-react";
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
import { useTheme } from "@/components/providers/ThemeProvider";

export function ThemeToggleButton() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
      aria-label="Alternar tema"
      className="flex h-9 w-9 items-center justify-center rounded-full text-[hsl(var(--header-text)/0.78)] transition-colors hover:bg-[hsl(var(--header-text)/0.08)] hover:text-[hsl(var(--accent))]"
    >
      {theme === "dark" ? <SunLight className="h-4 w-4" /> : <HalfMoon className="h-4 w-4" />}
    </button>
  );
}

export function SidebarControlButton() {
  const { isOpen, isCollapsed, toggle, toggleCollapsed } = useMobileSidebar();
  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-label={isOpen ? "Fechar menu de navegação" : "Abrir menu de navegação"}
        aria-expanded={isOpen}
        className="flex h-9 w-9 items-center justify-center rounded-full text-[hsl(var(--header-text)/0.85)] transition-colors hover:bg-[hsl(var(--header-text)/0.08)] lg:hidden"
      >
        {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label={isCollapsed ? "Expandir barra lateral" : "Recolher barra lateral"}
        aria-expanded={!isCollapsed}
        title={isCollapsed ? "Expandir barra lateral" : "Recolher barra lateral"}
        className="hidden h-9 w-9 items-center justify-center rounded-full text-[hsl(var(--header-text)/0.85)] transition-colors hover:bg-[hsl(var(--header-text)/0.08)] lg:flex"
      >
        {isCollapsed ? <NavArrowRight className="h-5 w-5" /> : <NavArrowLeft className="h-5 w-5" />}
      </button>
    </>
  );
}

function AccountMenu({ isAdmin }: { isAdmin: boolean }) {
  const { data: session } = useSession();
  const user = session?.user as any;
  if (!user) return null;

  const initials = user.name
    ? user.name.split(" ").map((part: string) => part[0]).slice(0, 2).join("").toUpperCase()
    : "U";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Abrir menu da conta" className="flex h-10 max-w-[min(14rem,42vw)] items-center gap-2 rounded-full border border-[hsl(var(--accent)/0.45)] px-1.5 transition-colors hover:border-[hsl(var(--accent))] sm:px-2">
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarFallback className="bg-[hsl(var(--accent))] text-xs font-bold text-[hsl(var(--header-bg))]">{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden min-w-0 truncate text-xs font-medium md:inline">{user.name || "Utilizador"}</span>
          <NavArrowDown className="hidden h-3.5 w-3.5 shrink-0 text-[hsl(var(--header-text)/0.65)] md:block" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="bottom" sideOffset={8} className="z-[60] w-60 border-border bg-card">
        <DropdownMenuLabel className="font-normal">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold">{user.name || "Utilizador"}</span>
            {isAdmin && <Badge className="h-5 border-[hsl(var(--accent)/0.3)] bg-[hsl(var(--accent)/0.12)] px-1.5 text-[9px] text-primary"><ShieldCheck className="mr-1 h-3 w-3" />ADMIN</Badge>}
          </span>
          <span className="mt-1 block truncate text-xs text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link href={isAdmin ? "/admin" : "/biblioteca"}>
            {isAdmin ? "Painel administrativo" : "A minha biblioteca"}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => signOut({ callbackUrl: isAdmin ? "/admin/login" : "/" })} className="cursor-pointer text-destructive focus:text-destructive">
          <LogOut className="mr-2 h-4 w-4" />Sair da conta
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AuthenticatedHeaderActions({ isAdmin }: { isAdmin: boolean }) {
  const { data: session } = useSession();
  return (
    <div className="flex shrink-0 items-center gap-1 sm:gap-2">
      {session?.user && <NotificationBell />}
      <ThemeToggleButton />
      <AccountMenu isAdmin={isAdmin} />
    </div>
  );
}
