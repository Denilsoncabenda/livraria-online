"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  Book as BookPlus,
  OpenBook as BookOpen,
  StatsReport as BarChart3,
  Settings,
  ShieldCheck,
  Xmark as X,
  BookStack as Library,
  Group as Users,
  ReportColumns as Receipt,
  BellNotification,
  LogOut,
} from "iconoir-react";
import { useSettings } from "@/components/providers/SettingsProvider";
import { useMobileSidebar } from "@/components/providers/MobileSidebarProvider";
import { signOut } from "next-auth/react";

const NAV_ITEMS = [
  {
    href: "/admin",
    label: "Gestão de Livros",
    icon: <BookPlus className="h-5 w-5 shrink-0" />,
    exact: true,
  },
  {
    href: "/admin/biblioteca",
    label: "Minha Biblioteca",
    icon: <Library className="h-5 w-5 shrink-0" />,
    exact: true,
  },
  {
    href: "/admin/catalogo",
    label: "Catálogo de Livros",
    icon: <BookOpen className="h-5 w-5 shrink-0" />,
    exact: true,
  },
  {
    href: "/admin/analytics",
    label: "Estatísticas",
    icon: <BarChart3 className="h-5 w-5 shrink-0" />,
    exact: false,
  },
  {
    href: "/admin/utilizadores",
    label: "Utilizadores",
    icon: <Users className="h-5 w-5 shrink-0" />,
    exact: false,
  },
  {
    href: "/admin/pedidos",
    label: "Pedidos e Vendas",
    icon: <Receipt className="h-5 w-5 shrink-0" />,
    exact: false,
  },
  {
    href: "/admin/notificacoes",
    label: "Comunicados",
    icon: <BellNotification className="h-5 w-5 shrink-0" />,
    exact: false,
  },
  {
    href: "/admin/configuracoes",
    label: "Configurações",
    icon: <Settings className="h-5 w-5 shrink-0" />,
    exact: false,
  },
  {
    href: "/admin/auditoria",
    label: "Logs do sistema",
    icon: <ShieldCheck className="h-5 w-5 shrink-0" />,
    exact: false,
  },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { settings } = useSettings();
  const { isOpen: mobileOpen, close: closeMobile, isCollapsed: collapsed } = useMobileSidebar();

  // Fecha o drawer mobile ao mudar de rota
  useEffect(() => {
    closeMobile();
  }, [pathname, closeMobile]);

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

  // Ocultar sidebar nas páginas de auth
  if (pathname === "/admin/login" || pathname === "/admin/register") {
    return null;
  }

  const isActive = (item: (typeof NAV_ITEMS)[0]) => {
    if (item.exact) {
      return pathname === item.href;
    }
    return pathname.startsWith(item.href);
  };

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

  // ── Conteúdo da Sidebar (compartilhado entre desktop e mobile drawer) ──
  const sidebarContent = (
    <aside
      className={`
        flex h-full w-full flex-col select-none border-r border-[hsl(var(--border))]
        bg-[hsl(var(--header-bg))] text-[hsl(var(--header-text))]
      `}
    >
      {/* Logo & Toggle Header */}
      <div
        className={`
          flex items-center h-16 shrink-0
          ${collapsed ? "justify-center px-2" : "justify-start px-4"}
        `}
      >
        <Link
          href="/admin"
          className={`flex items-center gap-3 group min-w-0 ${collapsed ? "justify-center" : ""}`}
          title={collapsed ? `${settings.storeName} Admin` : undefined}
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
                Painel Admin
              </p>
            </div>
          )}
        </Link>

      </div>

      {/* Admin badge */}
      {!collapsed && (
        <div className="px-4 py-3 border-b border-[hsl(var(--border)/0.40)]">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-[hsl(var(--accent)/0.12)] border border-[hsl(var(--accent)/0.25)]">
            <ShieldCheck className="h-4 w-4 text-[hsl(var(--accent))] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-sans font-semibold text-[hsl(var(--accent))] uppercase tracking-wider">
                Administrador
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-4 space-y-1.5 px-2.5">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={`
                flex items-center gap-3 px-3 py-2 rounded-md text-sm font-sans font-medium transition-all duration-150
                ${collapsed ? "justify-center px-0" : ""}
                ${
                  active
                    ? "bg-[hsl(var(--accent)/0.18)] text-[hsl(var(--accent))] font-semibold shadow-xs"
                    : "text-[hsl(var(--header-text)/0.75)] hover:bg-[hsl(var(--header-text)/0.07)] hover:text-[hsl(var(--header-text))]"
                }
              `}
            >
              {item.icon}
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-[hsl(var(--border)/0.40)] px-2.5 py-3">
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/admin/login" })}
          title={collapsed ? "Sair da conta" : undefined}
          aria-label="Sair da conta"
          className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-xs text-red-300 transition-colors hover:bg-red-500/15 hover:text-red-200 ${collapsed ? "justify-center px-0" : ""}`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && "Sair da conta"}
        </button>
      </div>

    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className={`hidden h-screen flex-shrink-0 transition-[width] duration-200 lg:sticky lg:top-0 lg:flex ${collapsed ? "w-20" : "w-64"}`}>
        {sidebarContent}
      </div>

      {/* Gaveta m?vel aberta pelo cabe?alho global */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 lg:hidden"
          onClick={closeMobile}
        >
          <aside
            className="absolute inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-[hsl(var(--border))] bg-[hsl(var(--header-bg))] text-[hsl(var(--header-text))] shadow-2xl animate-in slide-in-from-left duration-200"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-[hsl(var(--border)/0.60)] px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <img src="/images/1.jpeg" alt="" className="h-8 w-8 shrink-0 rounded-md object-cover" />
                <div className="min-w-0">
                  <span className="block truncate font-display text-sm font-bold">{storeNameDisplay}</span>
                  <span className="block text-[9px] uppercase tracking-wider text-[hsl(var(--header-text)/0.55)]">Painel Admin</span>
                </div>
              </div>
              <button type="button" onClick={closeMobile} aria-label="Fechar menu" className="rounded-md p-1.5 hover:bg-[hsl(var(--header-text)/0.08)]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-[hsl(var(--border)/0.40)] px-4 py-3">
              <div className="flex items-center gap-2 rounded-md border border-[hsl(var(--accent)/0.25)] bg-[hsl(var(--accent)/0.10)] px-3 py-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[hsl(var(--accent))]" />
                <div className="min-w-0">
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-[hsl(var(--accent))]">Administrador</p>
                </div>
              </div>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
              {NAV_ITEMS.map((item) => {
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMobile}
                    className={`flex items-center gap-3 rounded-md px-3.5 py-2.5 text-sm font-medium transition-colors ${active ? "bg-[hsl(var(--accent)/0.16)] text-[hsl(var(--accent))]" : "text-[hsl(var(--header-text)/0.78)] hover:bg-[hsl(var(--header-text)/0.08)]"}`}
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="shrink-0 border-t border-[hsl(var(--border)/0.40)] p-3">
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/admin/login" })}
                className="flex w-full items-center gap-3 rounded-md px-3.5 py-2.5 text-left text-xs text-red-300 transition-colors hover:bg-red-500/15 hover:text-red-200"
              >
                <LogOut className="h-4 w-4" />Sair da conta
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
