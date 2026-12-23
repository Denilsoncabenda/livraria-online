"use client";

import Link from "next/link";
import { Shield, Sparks as Sparkles, Terminal, ArrowLeft, ShieldCheck } from "iconoir-react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useSettings } from "@/components/providers/SettingsProvider";

export function Footer() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { settings } = useSettings();

  // Oculta o rodapé completamente para utilizadores autenticados, nas páginas de autenticação e no painel admin
  if (
    session?.user ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname.startsWith("/admin")
  ) {
    return null;
  }

  // Páginas do Leitor (/ler/...): Footer compacto e funcional
  const isReader = pathname.startsWith("/ler/");

  if (isReader) {
    return (
      <footer className="mt-auto border-t border-border bg-card/90 py-4 text-xs text-muted-foreground font-sans transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/catalogo"
              className="inline-flex items-center gap-1.5 text-primary hover:text-primary/80 font-medium transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar ao Catálogo
            </Link>
            <span className="text-border">|</span>
            <span className="flex items-center gap-1 text-foreground/80">
              {isReader ? (
                <>
                  <img
                    src="/images/1.jpeg"
                    alt="Logo"
                    className="h-4 w-4 rounded object-cover inline-block"
                  />
                  Modo Leitor Digital
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                  Painel de Gestão Editorial
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-4 text-[11px]">
            <span>© {new Date().getFullYear()} {settings.storeName}</span>
            <span className="text-border">•</span>
            <span className="text-muted-foreground">Ambiente Seguro</span>
          </div>
        </div>
      </footer>
    );
  }

  // Footer completo para a Página Principal, Catálogo e demais páginas
  return (
    <footer className="mt-auto border-t border-border bg-card/80 py-12 text-sm text-muted-foreground font-sans transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Brand info com imagem da Logo */}
        <div className="space-y-3 md:col-span-2">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/1.jpeg"
              alt="Logo"
              className="h-8 w-8 rounded-lg object-cover shadow-xs"
            />
            <span className="font-display text-base font-bold text-foreground">
              {settings.storeName.split(" ").length > 1 ? (
                <>
                  {settings.storeName.split(" ").slice(0, -1).join(" ")}{" "}
                  <span className="text-accent">{settings.storeName.split(" ").slice(-1)[0]}</span>
                </>
              ) : (
                <span className="text-accent">{settings.storeName}</span>
              )}
            </span>
          </div>
          <p className="max-w-md text-xs leading-relaxed">
            Plataforma editorial de leitura digital e biblioteca pessoal. Acesse obras completas, leia diretamente no seu navegador com tipografia clássica ou baixe para leitura offline.
          </p>
          <div className="flex items-center gap-4 text-xs font-medium text-foreground/80 pt-2">
            <span className="flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 text-accent" />
              Acesso Seguro
            </span>
            <span className="flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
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
              <Link href="/catalogo" className="hover:text-primary transition-colors">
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
            Identidade Editorial
          </h4>
          <p className="text-xs leading-relaxed">
            Desenvolvido com <strong>Next.js 14</strong>, <strong>Prisma</strong>, <strong>NextAuth</strong> e componentes <strong>Shadcn UI</strong>.
          </p>
          <div className="pt-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-secondary text-[11px] font-sans text-secondary-foreground border border-border">
              <Terminal className="h-3 w-3 text-accent" />
              Edição Digital v1.0
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <p>© {new Date().getFullYear()} {settings.storeName}. Todos os direitos reservados.</p>
        <p className="flex items-center gap-1">
          Feito com dedicação para a arte da leitura.
        </p>
      </div>
    </footer>
  );
}
