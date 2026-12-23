"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Search,
  Filter,
  OpenBook as BookOpen,
  Download,
  Eye,
  Page as FileText,
  PlusCircle,
  Label as Tag,
  MultiplePages as Layers,
  Sparks as Sparkles,
  OpenNewWindow as ExternalLink,
  NavArrowRight as ChevronRight,
} from "iconoir-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { useSettings } from "@/components/providers/SettingsProvider";

interface BookItem {
  id: string;
  title: string;
  author: string;
  description: string;
  category?: string | null;
  price: number;
  format: string;
  coverUrl?: string | null;
  pages?: number | null;
  createdAt: string;
}

interface AdminCatalogViewProps {
  books: BookItem[];
  availableCategories: string[];
}

export function AdminCatalogView({ books, availableCategories }: AdminCatalogViewProps) {
  const { settings } = useSettings();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todos");
  const [selectedFormat, setSelectedFormat] = useState<"ALL" | "PDF" | "EPUB">("ALL");

  const filteredBooks = useMemo(() => {
    return books.filter((book) => {
      const matchSearch =
        book.title.toLowerCase().includes(search.toLowerCase()) ||
        book.author.toLowerCase().includes(search.toLowerCase()) ||
        (book.category && book.category.toLowerCase().includes(search.toLowerCase()));

      const matchCategory =
        selectedCategory === "Todos" || book.category === selectedCategory;

      const matchFormat =
        selectedFormat === "ALL" || book.format === selectedFormat;

      return matchSearch && matchCategory && matchFormat;
    });
  }, [books, search, selectedCategory, selectedFormat]);

  return (
    <div className="space-y-6">
      {/* Header Bar with Search and Filters */}
      <div className="bg-card border border-border p-4 sm:p-5 rounded-2xl shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Buscar por título, autor ou gênero..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10 bg-background text-sm rounded-xl border-border"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Format filter */}
            <select
              value={selectedFormat}
              onChange={(e: any) => setSelectedFormat(e.target.value)}
              className="h-10 px-3 text-xs rounded-xl border border-border bg-background text-foreground font-medium shrink-0 focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="ALL">Todos os Formatos</option>
              <option value="PDF">Apenas PDF</option>
              <option value="EPUB">Apenas EPUB</option>
            </select>

            <Link href="/admin" className="shrink-0">
              <Button size="sm" className="h-10 gap-1.5 rounded-xl bg-primary text-primary-foreground font-semibold">
                <PlusCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Novo Livro</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Categories Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {availableCategories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`
                  px-3 py-1.5 rounded-lg text-xs font-sans font-medium whitespace-nowrap transition-all
                  ${
                    isSelected
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground border border-border/50"
                  }
                `}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1 font-sans">
        <p>
          Exibindo <span className="font-semibold text-foreground">{filteredBooks.length}</span> de{" "}
          <span className="font-semibold text-foreground">{books.length}</span> títulos no acervo
        </p>
        {(search || selectedCategory !== "Todos" || selectedFormat !== "ALL") && (
          <button
            onClick={() => {
              setSearch("");
              setSelectedCategory("Todos");
              setSelectedFormat("ALL");
            }}
            className="text-accent hover:underline font-medium"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {/* Books Grid */}
      {filteredBooks.length === 0 ? (
        <Card className="rounded-2xl border-dashed border-2 border-border p-12 text-center">
          <div className="max-w-md mx-auto space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-secondary flex items-center justify-center mx-auto text-muted-foreground">
              <BookOpen className="h-6 w-6" />
            </div>
            <h3 className="font-display text-base font-bold text-foreground">
              Nenhum livro encontrado
            </h3>
            <p className="text-xs text-muted-foreground">
              Não encontramos livros que correspondam aos filtros selecionados.
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredBooks.map((book) => (
            <Card
              key={book.id}
              className="rounded-2xl border-border bg-card overflow-hidden hover:border-primary/40 hover:shadow-md transition-all flex flex-col group"
            >
              {/* Cover Preview Area */}
              <div className="relative aspect-[4/3] overflow-hidden border-b border-border">
                {book.coverUrl ? (
                  <img
                    src={book.coverUrl}
                    alt={book.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-secondary/80 via-secondary/60 to-primary/10 p-4">
                    <div className="h-10 w-10 rounded-xl bg-background/60 backdrop-blur-xs border border-border/60 flex items-center justify-center shadow-xs">
                      <BookOpen className="h-5 w-5 text-accent" />
                    </div>
                    <div className="text-center max-w-full px-2">
                      <p className="text-[11px] font-display font-bold text-foreground line-clamp-2 leading-tight">
                        {book.title}
                      </p>
                      <p className="text-[9px] text-muted-foreground mt-0.5 truncate">
                        {book.author}
                      </p>
                    </div>
                    <span className="text-[9px] text-muted-foreground/60 font-sans uppercase tracking-wider">
                      Sem Capa
                    </span>
                  </div>
                )}

                <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                  <Badge variant="secondary" className="text-[10px] font-mono px-2 py-0.5 shadow-xs">
                    {book.format}
                  </Badge>
                </div>
              </div>

              {/* Card Body */}
              <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="text-[10px] font-sans truncate max-w-[150px]">
                      {book.category || "Geral"}
                    </Badge>
                    <span className="text-xs font-mono font-bold text-accent">
                      {book.price === 0 ? "Grátis" : formatCurrency(book.price, settings.currencySymbol)}
                    </span>
                  </div>

                  <Link href={`/admin/livro/${book.id}`}>
                    <h3 className="font-display text-sm font-bold text-foreground line-clamp-1 leading-snug group-hover:text-accent transition-colors hover:underline cursor-pointer" title={book.title}>
                      {book.title}
                    </h3>
                  </Link>
                  <p className="text-xs text-muted-foreground font-sans truncate">
                    {book.author}
                  </p>
                  <p className="text-[11px] text-muted-foreground/80 line-clamp-2 font-sans leading-relaxed">
                    {book.description || "Sem descrição disponível."}
                  </p>
                </div>

                {/* Card Actions */}
                <div className="pt-2 border-t border-border/50 flex items-center justify-between gap-1.5">
                  <a
                    href={`/api/download/${book.id}`}
                    className="p-2 rounded-lg text-muted-foreground hover:text-accent hover:bg-secondary transition-colors"
                    title="Baixar arquivo original"
                  >
                    <Download className="h-4 w-4" />
                  </a>

                  <Link href={`/admin?edit=${book.id}`}>
                    <Button variant="ghost" size="sm" className="h-8 text-xs font-medium text-muted-foreground hover:text-foreground">
                      Editar
                    </Button>
                  </Link>

                  <Link href={`/admin/livro/${book.id}`}>
                    <Button size="sm" className="h-8 px-3 text-xs gap-1 font-semibold bg-primary text-primary-foreground hover:bg-primary/90">
                      <Eye className="h-3.5 w-3.5" />
                      Visualizar
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
