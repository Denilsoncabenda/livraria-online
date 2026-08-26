"use client";

import Link from "next/link";
import { BookOpen, Heart, Shield, Sparkles, Terminal } from "lucide-react";
import { usePathname } from "next/navigation";

export function Footer() {
  const pathname = usePathname();

  // Oculta no leitor online
  if (pathname.startsWith("/ler/")) {
    return null;
  }

  return (
    <footer className="mt-auto border-t border-border bg-card/60 py-12 text-sm text-muted-foreground transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Brand info */}
        <div className="space-y-3 md:col-span-2">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
              <BookOpen className="h-4 w-4" />
            </div>
            <span className="text-base font-bold text-foreground">
              Livraria<span className="text-indigo-600">Online</span>
            </span>
          </div>
          <p className="max-w-md text-xs leading-relaxed">
            Plataforma completa de leitura digital e biblioteca pessoal. Acesse milhares de títulos, leia diretamente no seu navegador ou baixe para ler offline onde quiser.
          </p>
          <div className="flex items-center gap-4 text-xs font-medium text-foreground/80 pt-2">
            <span className="flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 text-emerald-500" />
              Download Seguro
            </span>
            <span className="flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              Leitor Integrado
            </span>
          </div>
        </div>

        {/* Links rápidos */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Navegação
          </h4>
          <ul className="space-y-2 text-xs">
            <li>
              <Link href="/" className="hover:text-primary transition-colors">
                Catálogo de Livros
              </Link>
            </li>
            <li>
              <Link href="/biblioteca" className="hover:text-primary transition-colors">
                Minha Biblioteca
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-primary transition-colors">
                Área do Leitor (Login)
              </Link>
            </li>
            <li>
              <Link href="/register" className="hover:text-primary transition-colors">
                Criar Nova Conta
              </Link>
            </li>
          </ul>
        </div>

        {/* Stack info */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Tecnologia
          </h4>
          <p className="text-xs leading-relaxed">
            Desenvolvido com <strong>Next.js 14 App Router</strong>, <strong>Prisma</strong>, <strong>MySQL</strong>, <strong>NextAuth</strong> e <strong>Shadcn UI</strong>.
          </p>
          <div className="pt-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-secondary text-[11px] font-mono text-secondary-foreground">
              <Terminal className="h-3 w-3" />
              v1.0.0 • Production Ready
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-border/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <p>© {new Date().getFullYear()} Livraria Online. Todos os direitos reservados.</p>
        <p className="flex items-center gap-1">
          Feito com <Heart className="h-3.5 w-3.5 text-rose-500 fill-rose-500" /> para os amantes da leitura.
        </p>
      </div>
    </footer>
  );
}
