"use client";

import { useState } from "react";
import Link from "next/link";
import {
  OpenBook as BookOpen,
  Download,
  BookStack as Library,
  Trash as Trash2,
  Compass,
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "sonner";

interface LibraryItem {
  id: string;
  bookId: string;
  purchased: boolean;
  saved: boolean;
  lastPageRead: number;
  savedAt: string;
  book: {
    id: string;
    title: string;
    author: string;
    description: string;
    category?: string | null;
    price: number | any;
    format: "PDF" | "EPUB";
    coverUrl?: string | null;
    pages?: number | null;
  };
}

interface LibraryViewProps {
  initialItems: LibraryItem[];
  userName: string;
}

function getCoverClass(title: string): string {
  const idx =
    Math.abs(title.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0)) % 5;
  return `book-cover-${idx}`;
}

export function LibraryView({ initialItems, userName }: LibraryViewProps) {
  const [items, setItems] = useState<LibraryItem[]>(initialItems);
  const [activeTab, setActiveTab] = useState("all");
  const [removingId, setRemovingId] = useState<string | null>(null);

  const handleRemove = async (bookId: string) => {
    setRemovingId(bookId);
    try {
      const res = await fetch("/api/biblioteca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId, action: "remove" }),
      });

      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.bookId !== bookId));
        toast.success("Livro removido da sua biblioteca.");
      } else {
        toast.error("Erro ao remover o livro.");
      }
    } catch {
      toast.error("Erro ao conectar com o servidor.");
    } finally {
      setRemovingId(null);
    }
  };

  // Estatísticas do leitor
  const totalBooks = items.length;
  const purchasedCount = items.filter((i) => i.purchased).length;
  const readingCount = items.filter((i) => i.lastPageRead > 0).length;

  // Filtragem por abas
  const filteredItems = items.filter((item) => {
    if (activeTab === "reading") return item.lastPageRead > 0;
    if (activeTab === "purchased") return item.purchased;
    if (activeTab === "saved") return item.saved;
    return true; // "all"
  });

  return (
    <div className="space-y-10">
      {/* Header & Stats Banner - Sem gradiente */}
      <section className="relative rounded-3xl overflow-hidden bg-primary text-primary-foreground p-8 md:p-10 border border-primary/20 shadow-md">
        <div className="relative z-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-foreground/10 text-accent border border-primary-foreground/20 text-xs font-sans font-medium">
                <Library className="h-3.5 w-3.5 text-accent" />
                Sua Estante Pessoal
              </div>
              <h1 className="font-display text-2xl md:text-4xl font-bold tracking-tight">
                Biblioteca de {userName}
              </h1>
              <p className="font-sans text-xs md:text-sm text-primary-foreground/75">
                Continue suas leituras de onde parou ou baixe seus livros adquiridos.
              </p>
            </div>

            <Link href="/catalogo">
              <Button variant="secondary" className="gap-2 text-xs h-9 font-sans">
                <Compass className="h-4 w-4" />
                Explorar Mais Livros
              </Button>
            </Link>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-primary-foreground/15 max-w-xl">
            <div className="bg-primary-foreground/10 p-3.5 rounded-2xl border border-primary-foreground/10">
              <div className="font-display text-xl md:text-2xl font-bold text-accent">
                {totalBooks}
              </div>
              <div className="text-xs font-sans text-primary-foreground/70">Total na Coleção</div>
            </div>
            <div className="bg-primary-foreground/10 p-3.5 rounded-2xl border border-primary-foreground/10">
              <div className="font-display text-xl md:text-2xl font-bold text-accent">
                {readingCount}
              </div>
              <div className="text-xs font-sans text-primary-foreground/70">Em Leitura</div>
            </div>
            <div className="bg-primary-foreground/10 p-3.5 rounded-2xl border border-primary-foreground/10">
              <div className="font-display text-xl md:text-2xl font-bold text-accent">
                {purchasedCount}
              </div>
              <div className="text-xs font-sans text-primary-foreground/70">Adquiridos</div>
            </div>
          </div>
        </div>
      </section>

      {/* Tabs & Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6 font-sans">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-4">
          <TabsList className="bg-secondary p-1 border border-border">
            <TabsTrigger value="all" className="text-xs px-4">
              Todos ({totalBooks})
            </TabsTrigger>
            <TabsTrigger value="reading" className="text-xs px-4">
              Em Leitura ({readingCount})
            </TabsTrigger>
            <TabsTrigger value="purchased" className="text-xs px-4">
              Comprados ({purchasedCount})
            </TabsTrigger>
            <TabsTrigger value="saved" className="text-xs px-4">
              Salvos
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value={activeTab} className="mt-0">
          {filteredItems.length === 0 ? (
            <Alert className="border-dashed border-border rounded-3xl py-12 text-center flex flex-col items-center">
              <div className="animate-float">
                <Library className="h-10 w-10 text-muted-foreground mb-3 mx-auto" />
              </div>
              <AlertTitle className="font-display text-lg font-semibold text-foreground mb-1">
                Nenhum livro nesta seção
              </AlertTitle>
              <AlertDescription className="text-sm text-muted-foreground max-w-sm mx-auto font-sans mb-4">
                Você ainda não possui livros nesta categoria. Navegue pelo catálogo e comece a colecionar!
              </AlertDescription>
              <Link href="/catalogo">
                <Button size="sm" className="gap-2 font-sans bg-primary text-primary-foreground hover:bg-primary/90">
                  <Compass className="h-4 w-4" />
                  Ir para o Catálogo
                </Button>
              </Link>
            </Alert>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredItems.map((item) => {
                const book = item.book;
                const totalPages = book.pages || 100;
                const readPages = item.lastPageRead || 0;
                const progressPercentage = Math.min(
                  100,
                  Math.round((readPages / totalPages) * 100)
                );
                const coverClass = getCoverClass(book.title);

                return (
                  <Card
                    key={item.id}
                    className="overflow-hidden border-border hover:shadow-md transition-all duration-300 flex flex-col justify-between rounded-2xl bg-card"
                  >
                    <div className="p-5 flex gap-4">
                      {/* Capa */}
                      <Link
                        href={`/livro/${book.id}`}
                        className="shrink-0 w-24 aspect-[3/4] rounded-xl overflow-hidden shadow-sm block relative group"
                      >
                        {book.coverUrl ? (
                          <img
                            src={book.coverUrl}
                            alt={book.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className={`w-full h-full ${coverClass} flex flex-col justify-between p-2.5 text-white`}>
                            <span className="text-[8px] uppercase tracking-widest font-sans opacity-80">
                              {book.format}
                            </span>
                            <span className="font-display text-[11px] font-bold leading-tight line-clamp-2">
                              {book.title}
                            </span>
                          </div>
                        )}
                      </Link>

                      {/* Info & Progresso */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            {book.category && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] px-1.5 py-0 font-sans"
                              >
                                {book.category}
                              </Badge>
                            )}
                            {item.purchased && (
                              <Badge
                                className="text-[10px] px-1.5 py-0 font-sans bg-accent text-accent-foreground border-0"
                              >
                                Adquirido
                              </Badge>
                            )}
                          </div>

                          <Link href={`/livro/${book.id}`}>
                            <h3 className="font-sans font-semibold text-sm leading-snug line-clamp-2 hover:text-primary transition-colors">
                              {book.title}
                            </h3>
                          </Link>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1 font-sans">
                            {book.author}
                          </p>
                        </div>

                        {/* Progresso de leitura */}
                        <div className="pt-3 space-y-1.5 font-sans">
                          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                            <span>
                              {readPages > 0
                                ? `Página ${readPages} de ${totalPages}`
                                : "Ainda não iniciado"}
                            </span>
                            <span className="font-mono font-medium text-foreground">
                              {progressPercentage}%
                            </span>
                          </div>
                          <Progress value={progressPercentage} className="h-1.5" />
                        </div>
                      </div>
                    </div>

                    {/* Ações */}
                    <div className="p-4 pt-0 border-t border-border/40 mt-2 flex items-center justify-between gap-2 font-sans">
                      <div className="flex items-center gap-2">
                        <Link href={`/ler/${book.id}`} className="flex-1">
                          <Button
                            size="sm"
                            className="text-xs h-8 px-3 gap-1.5 shadow-xs bg-primary text-primary-foreground hover:bg-primary/90"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            {readPages > 1 ? "Continuar" : "Iniciar Leitura"}
                          </Button>
                        </Link>

                        {(item.purchased || Number(book.price) === 0) && (
                          <a
                            href={`/api/download/${book.id}`}
                            download
                            title="Baixar arquivo"
                          >
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-8 w-8 border-border"
                            >
                              <Download className="h-3.5 w-3.5 text-primary" />
                            </Button>
                          </a>
                        )}
                      </div>

                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleRemove(book.id)}
                        disabled={removingId === book.id}
                        className="h-8 w-8 text-muted-foreground hover:text-destructive-foreground hover:bg-destructive"
                        title="Remover da biblioteca"
                      >
                        {removingId === book.id ? (
                          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
