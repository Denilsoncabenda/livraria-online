"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useState, useEffect } from "react";
import {
  OpenBook as BookOpen,
  BookStack as Library,
  ReportColumns as Receipt,
  LogOut,
  ShieldCheck,
  Menu,
  Xmark as X,
  SunLight as Sun,
  HalfMoon as Moon,
  NavArrowLeft as ChevronLeft,
  NavArrowRight as ChevronRight,
  LogIn,
  UserPlus,
  BellNotification,
} from "iconoir-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useSettings } from "@/components/providers/SettingsProvider";
import { NotificationBell } from "@/components/notifications/NotificationBell";

export function UserSidebar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { settings } = useSettings();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Fecha o drawer mobile ao mudar de rota
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Bloqueia scroll da página quando drawer mobile estiver aberto
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // O leitor (/ler/...) e o painel administrativo possuem layouts próprios
  if (pathname.startsWith("/ler/") || pathname.startsWith("/admin")) {
    return null;
  }

  const user = session?.user as any;
  const isAdmin = user?.role === "ADMIN";

  const userInitials = user?.name
    ? user.name
        .split(" ")
        .map((n: string) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  const navItems = [
    {
      href: "/catalogo",
      label: "Catálogo",
      icon: <BookOpen className="h-5 w-5 shrink-0" />,
      active:
        pathname === "/" ||
        pathname === "/catalogo" ||
        pathname.startsWith("/livro/"),
    },
    ...(session
      ? [
          {
            href: "/biblioteca",
            label: "Minha Biblioteca",
            icon: <Library className="h-5 w-5 shrink-0" />,
            active: pathname.startsWith("/biblioteca"),
          },
          {
            href: "/pedidos",
            label: "Meus Pedidos",
            icon: <Receipt className="h-5 w-5 shrink-0" />,
            active: pathname.startsWith("/pedidos"),
          },
          {
            href: isAdmin ? "/admin/alertas" : "/notificacoes",
            label: "Notificações",
            icon: <BellNotification className="h-5 w-5 shrink-0" />,
            active: pathname.startsWith(isAdmin ? "/admin/alertas" : "/notificacoes"),
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            href: "/admin",
            label: "Painel Admin",
            icon: <ShieldCheck className="h-5 w-5 shrink-0" />,
            active: false,
          },
        ]
      : []),
  ];

  const storeNameDisplay = (
    <>
      {settings.storeName.split(" ").length > 1 ? (
        <>
          {settings.storeName.split(" ").slice(0, -1).join(" ")}{" "}
          <span className="text-[hsl(var(--accent))]">
            {settings.storeName.split(" ").slice(-1)[0]}
          </span>
        </>
      ) : (
        <span className="text-[hsl(var(--accent))]">{settings.storeName}</span>
      )}
    </>
  );

  const sidebarContent = (
    <aside
      className={`
        flex flex-col h-full bg-[hsl(var(--header-bg))] text-[hsl(var(--header-text))]
        border-r border-[hsl(var(--border))] transition-all duration-300 select-none
        ${collapsed ? "w-18" : "w-64"}
      `}
    >
      {/* Logo & Toggle Header */}
      <div
        className={`
          flex items-center h-16 shrink-0
          ${collapsed ? "justify-center px-2" : "justify-between px-4"}
        `}
      >
        <Link
          href="/catalogo"
          className={`flex items-center gap-3 group min-w-0 ${
            collapsed ? "justify-center" : ""
          }`}
          title={collapsed ? settings.storeName : undefined}
        >
          <div className="w-9 h-9 rounded-md overflow-hidden shrink-0 shadow-xs bg-card flex items-center justify-center">
            <img
              src="/images/1.jpeg"
              alt="Logo"
              className="w-full h-full object-cover"
            />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[hsl(var(--header-text))] truncate leading-none">
                {storeNameDisplay}
              </p>
              <p className="text-[9px] text-[hsl(var(--header-text)/0.55)] uppercase tracking-widest font-sans mt-0.5">
                LEIA &amp; APRENDA
              </p>
            </div>
          )}
        </Link>

        {!collapsed && (
          <button
            onClick={() => setCollapsed(true)}
            className="p-1.5 rounded-lg text-[hsl(var(--header-text)/0.55)] hover:text-[hsl(var(--accent))] hover:bg-[hsl(var(--header-text)/0.08)] transition-colors shrink-0 hidden lg:block"
            title="Recolher menu"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && (
        <div className="hidden lg:flex justify-center py-2 border-b border-[hsl(var(--border)/0.40)]">
          <button
            onClick={() => setCollapsed(false)}
            className="p-1.5 rounded-lg text-[hsl(var(--header-text)/0.55)] hover:text-[hsl(var(--accent))] hover:bg-[hsl(var(--header-text)/0.08)] transition-colors"
            title="Expandir menu"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* User Profile Card */}
      {!collapsed && (
        <div className="px-4 py-3 border-b border-[hsl(var(--border)/0.40)]">
          {session ? (
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-[hsl(var(--accent)/0.12)] border border-[hsl(var(--accent)/0.25)]">
              <Avatar className="h-8 w-8 shrink-0 border border-[hsl(var(--accent)/0.40)]">
                <AvatarFallback className="bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))] font-bold text-xs">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-xs text-[hsl(var(--header-text))] font-semibold truncate leading-tight">
                  {user?.name || "Leitor"}
                </p>
                <p className="text-[10px] text-[hsl(var(--header-text)/0.65)] truncate font-sans">
                  {user?.email}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link href="/login">
                <button className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md font-sans border border-[hsl(var(--header-text)/0.25)] text-[hsl(var(--header-text)/0.90)] hover:bg-[hsl(var(--header-text)/0.08)] transition-colors">
                  <LogIn className="h-3.5 w-3.5" />
                  Entrar
                </button>
              </Link>
              <Link href="/register">
                <button className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold rounded-md font-sans bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))] hover:bg-[hsl(var(--accent)/0.88)] shadow-gold-sm transition-all">
                  <UserPlus className="h-3.5 w-3.5" />
                  Cadastrar
                </button>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Navigation Links */}
      {session && <div className="px-2.5 pt-3"><NotificationBell admin={isAdmin} collapsed={collapsed} /></div>}
      <nav className="flex-1 overflow-y-auto py-4 space-y-1.5 px-2.5">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            title={collapsed ? item.label : undefined}
            className={`
              flex items-center gap-3 px-3 py-2 rounded-md text-sm font-sans font-medium transition-all duration-150
              ${collapsed ? "justify-center px-0" : ""}
              ${
                item.active
                  ? "bg-[hsl(var(--accent)/0.18)] text-[hsl(var(--accent))] font-semibold shadow-xs"
                  : "text-[hsl(var(--header-text)/0.75)] hover:bg-[hsl(var(--header-text)/0.07)] hover:text-[hsl(var(--header-text))]"
              }
            `}
          >
            {item.icon}
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        ))}

        {collapsed && !session && (
          <>
            <Link
              href="/login"
              title="Entrar"
              className="flex items-center justify-center px-0 py-2.5 rounded-xl text-[hsl(var(--header-text)/0.75)] hover:bg-[hsl(var(--header-text)/0.07)] hover:text-[hsl(var(--header-text))] transition-all"
            >
              <LogIn className="h-5 w-5 shrink-0" />
            </Link>
            <Link
              href="/register"
              title="Cadastrar"
              className="flex items-center justify-center px-0 py-2.5 rounded-xl text-[hsl(var(--accent))] hover:bg-[hsl(var(--accent)/0.15)] transition-all"
            >
              <UserPlus className="h-5 w-5 shrink-0" />
            </Link>
          </>
        )}
      </nav>

      {/* Bottom Actions */}
      <div className="px-2.5 pb-4 space-y-1.5 border-t border-[hsl(var(--border)/0.40)] pt-3">
        <button
          onClick={toggleTheme}
          title={
            theme === "dark"
              ? "Mudar para Modo Claro"
              : "Mudar para Modo Escuro"
          }
          aria-label="Alternar tema"
          id="theme-toggle-btn"
          className={`
            w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans
            text-[hsl(var(--header-text)/0.80)] hover:text-[hsl(var(--accent))]
            hover:bg-[hsl(var(--header-text)/0.08)] transition-colors
            ${collapsed ? "justify-center px-0" : ""}
          `}
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4 shrink-0" />
          ) : (
            <Moon className="h-4 w-4 shrink-0" />
          )}
          {!collapsed && (
            <span>{theme === "dark" ? "Modo Claro" : "Modo Escuro"}</span>
          )}
        </button>

        {session && (
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            title={collapsed ? "Sair da Conta" : undefined}
            className={`
              w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-xs font-sans text-red-300
              hover:text-red-200 hover:bg-red-500/15 transition-colors
              ${collapsed ? "justify-center px-0" : ""}
            `}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && "Sair da Conta"}
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex h-screen sticky top-0 flex-shrink-0">
        {sidebarContent}
      </div>

      {/* Mobile Header Bar & Drawer (Mobile Only) */}
      <div className="lg:hidden w-full sticky top-0 z-40 bg-[hsl(var(--header-bg))] border-b border-[hsl(var(--border))]">
        <div className="flex items-center justify-between h-14 px-4 max-w-full">
          <Link href="/catalogo" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-[hsl(var(--border)/0.50)] shadow-xs bg-card flex items-center justify-center">
              <img
                src="/images/1.jpeg"
                alt="Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <span className="font-display text-sm font-bold text-[hsl(var(--header-text))] truncate block">
                {storeNameDisplay}
              </span>
              <span className="text-[8px] text-[hsl(var(--header-text)/0.50)] uppercase tracking-wider block font-sans -mt-0.5">
                LEIA &amp; APRENDA
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1">
            <button
              onClick={toggleTheme}
              className="h-9 w-9 rounded-xl flex items-center justify-center text-[hsl(var(--header-text)/0.80)] hover:text-[hsl(var(--accent))] hover:bg-[hsl(var(--header-text)/0.08)] transition-colors"
              aria-label="Alternar tema"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="h-9 w-9 rounded-xl flex items-center justify-center text-[hsl(var(--header-text))] hover:bg-[hsl(var(--header-text)/0.08)] transition-colors"
              aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Slide-out Drawer */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
            onClick={() => setMobileOpen(false)}
          >
            <div
              className="absolute left-0 top-0 h-full w-72 max-w-[85vw] bg-[hsl(var(--header-bg))] shadow-2xl flex flex-col z-50 border-r border-[hsl(var(--border))] animate-in slide-in-from-left duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drawer Header */}
              <div className="h-16 px-4 flex items-center justify-between border-b border-[hsl(var(--border)/0.60)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-[hsl(var(--border)/0.50)] shadow-xs bg-card">
                    <img
                      src="/images/1.jpeg"
                      alt="Logo"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <span className="font-display text-sm font-bold text-[hsl(var(--header-text))] block leading-none">
                      {storeNameDisplay}
                    </span>
                    <span className="text-[9px] text-[hsl(var(--header-text)/0.55)] uppercase tracking-wider font-sans">
                      LEIA &amp; APRENDA
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 rounded-lg text-[hsl(var(--header-text)/0.70)] hover:bg-[hsl(var(--header-text)/0.08)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* User Profile Badge */}
              <div className="px-4 py-3 border-b border-[hsl(var(--border)/0.40)]">
                {session ? (
                  <div className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-[hsl(var(--accent)/0.12)] border border-[hsl(var(--accent)/0.25)]">
                    <Avatar className="h-8 w-8 shrink-0 border border-[hsl(var(--accent)/0.40)]">
                      <AvatarFallback className="bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))] font-bold text-xs">
                        {userInitials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-xs text-[hsl(var(--header-text))] font-semibold truncate">
                        {user?.name || "Leitor"}
                      </p>
                      <p className="text-[10px] text-[hsl(var(--header-text)/0.65)] truncate font-sans">
                        {user?.email}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Link href="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                      <button className="w-full py-2 text-xs font-medium rounded-xl font-sans border border-[hsl(var(--header-text)/0.25)] text-[hsl(var(--header-text)/0.90)] hover:bg-[hsl(var(--header-text)/0.08)] transition-colors">
                        Entrar
                      </button>
                    </Link>
                    <Link href="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
                      <button className="w-full py-2 text-xs font-bold rounded-xl font-sans bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))] hover:bg-[hsl(var(--accent)/0.88)] transition-all">
                        Cadastrar
                      </button>
                    </Link>
                  </div>
                )}
              </div>

              {/* Navigation Items */}
              <nav className="flex-1 overflow-y-auto py-3 space-y-1 px-3">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`
                      flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-sans font-medium transition-all
                      ${
                        item.active
                          ? "bg-[hsl(var(--accent)/0.18)] text-[hsl(var(--accent))] font-semibold"
                          : "text-[hsl(var(--header-text)/0.75)] hover:bg-[hsl(var(--header-text)/0.08)] hover:text-[hsl(var(--header-text))]"
                      }
                    `}
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                ))}
              </nav>

              {/* Bottom Actions */}
              {session && (
                <div className="px-3 pb-5 pt-3 border-t border-[hsl(var(--border)/0.40)] space-y-1.5">
                  <button
                    onClick={() => signOut({ callbackUrl: "/" })}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-md text-xs font-sans text-red-300 hover:text-red-200 hover:bg-red-500/15 transition-colors"
                  >
                    <LogOut className="h-4 w-4" /> Sair da Conta
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
