"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useState } from "react";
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
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useSettings } from "@/components/providers/SettingsProvider";

export function Navbar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { settings } = useSettings();

  const user = session?.user as any;
  const isAdmin = user?.role === "ADMIN";

  // O leitor e o painel administrativo possuem layouts próprios e dedicados
  const hideNavbar = pathname.startsWith("/ler/") || pathname.startsWith("/admin");
  if (hideNavbar) return null;

  const userInitials = user?.name
    ? user.name
      .split(" ")
      .map((n: string) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase()
    : "U";

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(var(--header-bg))] text-[hsl(var(--header-text))] shadow-petroleum-sm transition-colors duration-300">
      <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">

        {/* ── Logo / Marca ── */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <img
            src="/images/1.jpeg"
            alt="Livraria Online"
            className="h-9 w-9 object-cover shadow-sm group-hover:scale-105 transition-transform duration-200"
          />
          <div className="flex flex-col">
            <span className="font-display text-lg font-bold tracking-tight leading-none text-[hsl(var(--header-text))]">
              {settings.storeName.split(" ").length > 1 ? (
                <>
                  {settings.storeName.split(" ").slice(0, -1).join(" ")}
                  <span className="text-[hsl(var(--accent))]">{" "}{settings.storeName.split(" ").slice(-1)[0]}</span>
                </>
              ) : (
                <span className="text-[hsl(var(--accent))]">{settings.storeName}</span>
              )}
            </span>
            <span className="text-[10px] text-[hsl(var(--header-text)/0.60)] font-sans font-medium tracking-widest -mt-0.5 uppercase">
              LEIA &amp; APRENDA
            </span>
          </div>
        </Link>

        {/* ── Links de Navegação – Desktop ── */}
        <nav className="hidden md:flex items-center gap-1">
          <Link href="/catalogo">
            <button
              className={`
                flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium font-sans transition-colors
                ${pathname === "/catalogo" || pathname === "/"
                  ? "bg-[hsl(var(--accent)/0.20)] text-[hsl(var(--accent))] font-semibold"
                  : "text-[hsl(var(--header-text)/0.80)] hover:bg-[hsl(var(--header-text)/0.08)] hover:text-[hsl(var(--header-text))]"
                }
              `}
            >
              <BookOpen className="h-4 w-4" />
              Catálogo
            </button>
          </Link>

          {session && (
            <>
              <Link href="/biblioteca">
                <button
                  className={`
                    flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium font-sans transition-colors
                    ${pathname === "/biblioteca"
                      ? "bg-[hsl(var(--accent)/0.20)] text-[hsl(var(--accent))] font-semibold"
                      : "text-[hsl(var(--header-text)/0.80)] hover:bg-[hsl(var(--header-text)/0.08)] hover:text-[hsl(var(--header-text))]"
                    }
                  `}
                >
                  <Library className="h-4 w-4" />
                  Minha Biblioteca
                </button>
              </Link>
              <Link href="/pedidos">
                <button
                  className={`
                    flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium font-sans transition-colors
                    ${pathname === "/pedidos"
                      ? "bg-[hsl(var(--accent)/0.20)] text-[hsl(var(--accent))] font-semibold"
                      : "text-[hsl(var(--header-text)/0.80)] hover:bg-[hsl(var(--header-text)/0.08)] hover:text-[hsl(var(--header-text))]"
                    }
                  `}
                >
                  <Receipt className="h-4 w-4" />
                  Meus Pedidos
                </button>
              </Link>
            </>
          )}
        </nav>

        {/* ── Ações do Utilizador – Desktop ── */}
        <div className="hidden md:flex items-center gap-2">

          {/* ── Botão Modo Claro / Escuro ── */}
          <button
            onClick={toggleTheme}
            title={theme === "dark" ? "Mudar para Modo Claro" : "Mudar para Modo Escuro"}
            className="
              flex items-center justify-center h-9 w-9 rounded-full
              border border-[hsl(var(--header-text)/0.18)]
              text-[hsl(var(--header-text)/0.75)] hover:text-[hsl(var(--accent))]
              hover:bg-[hsl(var(--header-text)/0.08)] hover:border-[hsl(var(--accent)/0.40)]
              transition-all duration-200
            "
            aria-label="Alternar tema"
            id="theme-toggle-btn"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {session ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="
                    h-9 w-9 rounded-full p-0 border-2
                    border-[hsl(var(--accent)/0.40)] hover:border-[hsl(var(--accent))]
                    ring-0 transition-all duration-200 cursor-pointer
                  "
                >
                  <Avatar className="h-full w-full">
                    <AvatarFallback className="bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))] font-bold text-xs">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>

              <DropdownMenuContent className="w-56 bg-card border-border" align="end">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold leading-none font-sans">{user.name}</p>
                      {isAdmin && (
                        <Badge className="text-[10px] px-1.5 py-0 h-4 bg-[hsl(var(--accent)/0.15)] text-[hsl(var(--accent))] border-[hsl(var(--accent)/0.30)] font-sans">
                          <ShieldCheck className="h-3 w-3 mr-0.5" />
                          ADMIN
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs leading-none text-muted-foreground truncate">
                      {user.email}
                    </p>
                  </div>
                </DropdownMenuLabel>

                <DropdownMenuSeparator />

                <DropdownMenuItem asChild>
                  <Link href="/biblioteca" className="w-full flex items-center cursor-pointer">
                    <Library className="mr-2 h-4 w-4 text-primary" />
                    Minha Biblioteca
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sair da Conta
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login">
                <button className="
                  px-4 py-1.5 text-sm font-medium rounded-lg font-sans
                  border border-[hsl(var(--header-text)/0.25)]
                  text-[hsl(var(--header-text)/0.85)]
                  hover:bg-[hsl(var(--header-text)/0.08)] hover:text-[hsl(var(--header-text))]
                  transition-colors
                ">
                  Entrar
                </button>
              </Link>
              <Link href="/register">
                <button className="
                  px-4 py-1.5 text-sm font-bold rounded-lg font-sans
                  bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))]
                  hover:bg-[hsl(var(--accent)/0.85)] shadow-gold-sm
                  transition-all duration-200
                ">
                  Cadastrar
                </button>
              </Link>
            </div>
          )}
        </div>

        {/* ── Mobile: Tema + Hamburger ── */}
        <div className="flex md:hidden items-center gap-1.5">
          {/* Botão de tema mobile */}
          <button
            onClick={toggleTheme}
            className="
              flex items-center justify-center h-9 w-9 rounded-full
              text-[hsl(var(--header-text)/0.75)] hover:text-[hsl(var(--accent))]
              hover:bg-[hsl(var(--header-text)/0.08)] transition-all
            "
            aria-label="Alternar tema"
          >
            {theme === "dark" ? (
              <Sun className="h-4.5 w-4.5" />
            ) : (
              <Moon className="h-4.5 w-4.5" />
            )}
          </button>

          {session && (
            <Link href="/biblioteca">
              <button className="flex items-center justify-center h-9 w-9 rounded-full text-[hsl(var(--header-text)/0.75)] hover:bg-[hsl(var(--header-text)/0.08)] transition-colors">
                <Library className="h-5 w-5" />
              </button>
            </Link>
          )}

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex items-center justify-center h-9 w-9 rounded-full text-[hsl(var(--header-text)/0.75)] hover:bg-[hsl(var(--header-text)/0.08)] transition-colors"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* ── Menu Mobile Expandido ── */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[hsl(var(--header-text)/0.12)] bg-[hsl(var(--header-bg))] px-4 pt-3 pb-6 space-y-4 animate-fade-in">
          {/* Links mobile */}
          <div className="flex flex-col space-y-0.5">
            {[
              { href: "/catalogo", label: "Catálogo", icon: <BookOpen className="h-4 w-4" /> },
              ...(session ? [{ href: "/biblioteca", label: "Minha Biblioteca", icon: <Library className="h-4 w-4" /> }] : []),
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="
                  flex items-center gap-3 px-3 py-2.5 rounded-lg font-sans font-medium text-sm
                  text-[hsl(var(--header-text)/0.85)] hover:bg-[hsl(var(--header-text)/0.08)]
                  hover:text-[hsl(var(--header-text))] transition-colors
                "
              >
                <span className="text-[hsl(var(--accent))]">{item.icon}</span>
                {item.label}
              </Link>
            ))}
          </div>

          {/* Utilizador mobile */}
          <div className="pt-2 border-t border-[hsl(var(--header-text)/0.12)]">
            {session ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))] font-bold text-xs">
                      {userInitials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold font-sans text-[hsl(var(--header-text))]">
                      {user.name}
                    </span>
                    <span className="text-xs text-[hsl(var(--header-text)/0.55)]">
                      {user.email}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="
                    flex items-center justify-center h-9 w-9 rounded-lg
                    bg-destructive/20 text-destructive hover:bg-destructive/30 transition-colors
                  "
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <button className="
                    w-full px-4 py-2 text-sm font-medium rounded-lg font-sans
                    border border-[hsl(var(--header-text)/0.25)]
                    text-[hsl(var(--header-text)/0.85)]
                    hover:bg-[hsl(var(--header-text)/0.08)] transition-colors
                  ">
                    Entrar
                  </button>
                </Link>
                <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
                  <button className="
                    w-full px-4 py-2 text-sm font-bold rounded-lg font-sans
                    bg-[hsl(var(--accent))] text-[hsl(var(--header-bg))]
                    hover:bg-[hsl(var(--accent)/0.85)] transition-colors
                  ">
                    Cadastrar
                  </button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
