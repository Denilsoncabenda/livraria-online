"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  OpenBook as BookOpen,
  Bookmark,
  Search,
  Trash as Trash2,
  Eye,
  CheckCircle as CheckCircle2,
  BookStack as Library,
  MultiplePages as Layers,
  ArrowRight,
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";

interface LibraryItem {
  id: string;
  bookId: string;
  title: string;
  author: string;
  category?: string | null;
  price: number;
  format: string;
  coverUrl?: string | null;
  pages?: number | null;
  lastPageRead: number;
  purchased: boolean;
  savedAt: string;
}

interface AdminLibraryViewProps {
  initialItems: LibraryItem[];
}

export function AdminLibraryView({ initialItems }: AdminLibraryViewProps) {
  const [items, setItems] = useState<LibraryItem[]>(initialItems);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"ALL" | "IN_PROGRESS" | "COMPLETED">("ALL");
  const [removingId, setRemovingId] = useState<string | null>(null);

  const handleRemove = async (bookId: string, bookTitle: string) => {
    if (removingId) return;
    if (!confirm(`Remover "${bookTitle}" da sua biblioteca pessoal?`)) return;

    setRemovingId(bookId);
    try {
      const res = await fetch("/api/biblioteca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId, action: "remove" }),
      });

      if (!res.ok) throw new Error("Erro ao remover da biblioteca");

      setItems((prev) => prev.filter((item) => item.bookId !== bookId));
      toast.success("Livro removido da biblioteca.");
    } catch (err: any) {
      toast.error(err.message || "Erro ao remover livro");
    } finally {
      setRemovingId(null);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(search.toLowerCase()) ||
        item.author.toLowerCase().includes(search.toLowerCase()) ||
        (item.category && item.category.toLowerCase().includes(search.toLowerCase()));

      const totalPages = item.pages || 1;
      const progress = Math.min(100, Math.round((item.lastPageRead / totalPages) * 100));

      if (filterType === "IN_PROGRESS") return matchesSearch && progress > 0 && progress < 100;
      if (filterType === "COMPLETED") return matchesSearch && progress >= 100;
      return matchesSearch;
    });
  }, [items, search, filterType]);

  return (
    <div className="space-y-6">
      {/* Search & Filter Header */}
      <div className="bg-card border border-border p-4 sm:p-5 rounded-lg shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Buscar nos seus livros salvos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-10 bg-background text-sm rounded-md border-border"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <Button
            size="sm"
            variant={filterType === "ALL" ? "default" : "outline"}
            onClick={() => setFilterType("ALL")}
            className="rounded-md text-xs"
          >
            Todos ({items.length})
          </Button>
          <Button
            size="sm"
            variant={filterType === "IN_PROGRESS" ? "default" : "outline"}
            onClick={() => setFilterType("IN_PROGRESS")}
            className="rounded-md text-xs"
          >
            Lendo
          </Button>
          <Button
            size="sm"
            variant={filterType === "COMPLETED" ? "default" : "outline"}
            onClick={() => setFilterType("COMPLETED")}
            className="rounded-md text-xs"
          >
            Concluídos
          </Button>
        </div>
      </div>

      {/* Grid of Saved Books */}
      {filteredItems.length === 0 ? (
        <Card className="rounded-lg border-dashed border-2 border-border p-12 text-center">
          <div className="max-w-md mx-auto space-y-4">
            <div className="h-14 w-14 rounded-lg bg-secondary flex items-center justify-center mx-auto text-accent">
              <Library className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-foreground">
                Sua biblioteca está vazia
              </h3>
              <p className="text-xs text-muted-foreground">
                Explore o catálogo e adicione títulos para acompanhar sua leitura pessoal aqui.
              </p>
            </div>
            <Link href="/admin/catalogo">
              <Button size="sm" className="rounded-md gap-2 font-semibold bg-primary text-primary-foreground">
                <BookOpen className="h-4 w-4" />
                Explorar Catálogo Admin
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredItems.map((item) => {
            const totalPages = item.pages || 1;
            const progress = Math.min(100, Math.round((item.lastPageRead / totalPages) * 100));

            return (
              <Card
                key={item.id}
                className="rounded-lg border-border bg-card overflow-hidden hover:border-primary/40 hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Capa */}
                  <div className="relative aspect-[4/3] overflow-hidden flex items-center justify-center border-b border-border">
                    {item.coverUrl ? (
                      <img
                        src={item.coverUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-secondary/80 via-secondary/60 to-primary/10 p-4">
                        <div className="h-10 w-10 rounded-xl bg-background/60 backdrop-blur-xs border border-border/60 flex items-center justify-center shadow-xs">
                          <BookOpen className="h-5 w-5 text-accent" />
                        </div>
                        <div className="text-center max-w-full px-2">
                          <p className="text-[11px] font-display font-bold text-foreground line-clamp-2 leading-tight">
                            {item.title}
                          </p>
                          <p className="text-[9px] text-muted-foreground mt-0.5 truncate">
                            {item.author}
                          </p>
                        </div>
                        <span className="text-[9px] text-muted-foreground/60 font-sans uppercase tracking-wider">
                          Sem Capa
                        </span>
                      </div>
                    )}

                    <div className="absolute top-2.5 right-2.5">
                      <Badge variant="secondary" className="text-[10px] font-mono shadow-xs">
                        {item.format}
                      </Badge>
                    </div>

                    {item.purchased && (
                      <div className="absolute top-2.5 left-2.5">
                        <Badge className="text-[9px] bg-accent text-accent-foreground shadow-xs">
                          Adquirido
                        </Badge>
                      </div>
                    )}
                  </div>

                  {/* Informações */}
                  <CardContent className="p-4 space-y-3">
                    <div className="space-y-1">
                      <Badge variant="outline" className="text-[10px] truncate max-w-[140px]">
                        {item.category || "Geral"}
                      </Badge>
                      <h3 className="font-display text-sm font-bold text-foreground line-clamp-1 leading-tight group-hover:text-accent transition-colors" title={item.title}>
                        {item.title}
                      </h3>
                      <p className="text-xs text-muted-foreground truncate">
                        {item.author}
                      </p>
                    </div>

                    {/* Barra de Progresso */}
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between items-center text-[10px] text-muted-foreground font-sans">
                        <span>Pág. {item.lastPageRead} de {item.pages || "?"}</span>
                        <span className="font-semibold text-foreground">{progress}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                        <div
                          className="h-full rounded-full bg-accent transition-all duration-500"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </div>

                {/* Ações */}
                <div className="p-4 pt-0 border-t border-border/40 flex items-center justify-between gap-2 mt-auto">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemove(item.bookId, item.title)}
                    disabled={removingId === item.bookId}
                    className="h-8 w-8 p-0 text-[hsl(var(--destructive-text))] hover:bg-destructive hover:text-[hsl(var(--destructive-foreground))]"
                    title="Remover da biblioteca"
                  >
                    {removingId === item.bookId ? (
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </Button>

                  <Link href={`/admin/ler/${item.bookId}`} className="flex-1">
                    <Button size="sm" className="w-full h-8 text-xs gap-1.5 font-semibold bg-primary text-primary-foreground hover:bg-primary/90 rounded-md">
                      <BookOpen className="h-3.5 w-3.5" />
                      Continuar Lendo
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
