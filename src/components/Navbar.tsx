"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, OpenBook as BookOpen, Xmark as X } from "iconoir-react";
import { ThemeToggleButton } from "@/components/navigation/HeaderControls";
import { useSettings } from "@/components/providers/SettingsProvider";

export function Navbar() {
  const pathname = usePathname();
  const { settings } = useSettings();
  const [menuOpen, setMenuOpen] = useState(false);
  const nameParts = settings.storeName.split(" ");
  const brand = nameParts.length > 1 ? (
    <>{nameParts.slice(0, -1).join(" ")} <span className="text-[hsl(var(--accent))]">{nameParts[nameParts.length - 1]}</span></>
  ) : <span className="text-[hsl(var(--accent))]">{settings.storeName}</span>;

  return (
    <header className="relative z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(var(--header-bg))] text-[hsl(var(--header-text))] shadow-petroleum-sm">
      <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={settings.storeName}>
          <img src="/images/1.jpeg" alt="" className="h-8 w-8 shrink-0 object-cover sm:h-9 sm:w-9" />
          <span className="truncate font-display text-sm font-bold tracking-tight sm:text-base">{brand}</span>
        </Link>

        <nav className="hidden items-center md:flex" aria-label="Navegação pública">
          <Link href="/catalogo" className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${pathname === "/catalogo" ? "bg-[hsl(var(--accent)/0.14)] font-semibold text-primary" : "text-[hsl(var(--header-text)/0.82)] hover:bg-[hsl(var(--header-text)/0.08)]"}`}>
            <BookOpen className="h-4 w-4" />Catálogo
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            <Link href="/login" className="rounded-md border border-[hsl(var(--header-text)/0.25)] px-3 py-1.5 text-sm text-[hsl(var(--header-text)/0.85)] transition-colors hover:bg-[hsl(var(--header-text)/0.08)]">Entrar</Link>
            <Link href="/register" className="rounded-md bg-[hsl(var(--accent))] px-3 py-1.5 text-sm font-semibold text-[hsl(var(--header-bg))] transition-opacity hover:opacity-90">Criar conta</Link>
          </div>
          <ThemeToggleButton />
          <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label={menuOpen ? "Fechar navegação" : "Abrir navegação"} className="flex h-9 w-9 items-center justify-center rounded-full text-[hsl(var(--header-text)/0.85)] transition-colors hover:bg-[hsl(var(--header-text)/0.08)] md:hidden">
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="absolute inset-x-0 top-full border-b border-[hsl(var(--border))] bg-[hsl(var(--header-bg))] px-3 py-2 shadow-md md:hidden" aria-label="Navegação pública móvel">
          <Link href="/catalogo" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-[hsl(var(--header-text)/0.88)] hover:bg-[hsl(var(--header-text)/0.08)]"><BookOpen className="h-4 w-4 text-primary" />Catálogo</Link>
          <div className="mt-1 grid grid-cols-2 gap-2 border-t border-border/70 px-1 pt-2">
            <Link href="/login" onClick={() => setMenuOpen(false)} className="rounded-md border border-border px-3 py-2 text-center text-sm">Entrar</Link>
            <Link href="/register" onClick={() => setMenuOpen(false)} className="rounded-md bg-[hsl(var(--accent))] px-3 py-2 text-center text-sm font-semibold text-[hsl(var(--header-bg))]">Criar conta</Link>
          </div>
        </nav>
      )}
    </header>
  );
}
