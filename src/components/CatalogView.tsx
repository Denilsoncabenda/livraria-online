"use client";

import { useState, useMemo } from "react";
import { BookCard } from "@/components/BookCard";
import {
  Search,
  Filter,
  BookOpen,
  Sparkles,
  Layers,
  ArrowUpDown,
  BookMarked,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface BookItem {
  id: string;
  title: string;
  author: string;
  description: string;
  category?: string | null;
  price: number | any;
  format: "PDF" | "EPUB";
  coverUrl?: string | null;
  pages?: number | null;
}

interface CatalogViewProps {
  initialBooks: BookItem[];
  userSavedBookIds?: string[];
  userPurchasedBookIds?: string[];
  initialQuery?: string;
}

const CATEGORIES = [
  "Todos",
  "Tecnologia",
  "Ficção",
  "Desenvolvimento Pessoal",
  "Negócios",
  "Filosofia",
  "Ciência",
  "Design",
];

export function CatalogView({
  initialBooks,
  userSavedBookIds = [],
  userPurchasedBookIds = [],
  initialQuery = "",
}: CatalogViewProps) {
  const [search, setSearch] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState("Todos");
  const [priceFilter, setPriceFilter] = useState<"all" | "free" | "paid">("all");
  const [sortBy, setSortBy] = useState<"recent" | "title" | "priceAsc" | "priceDesc">("recent");

  const [savedIds, setSavedIds] = useState<Set<string>>(new Set(userSavedBookIds));

  const handleSaveToggle = (bookId: string, newState: boolean) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (newState) next.add(bookId);
      else next.delete(bookId);
      return next;
    });
  };

  // Filtragem e ordenação
  const filteredBooks = useMemo(() => {
    return initialBooks
      .filter((book) => {
        // Busca textual
        const query = search.toLowerCase().trim();
        const matchesQuery =
          !query ||
          book.title.toLowerCase().includes(query) ||
          book.author.toLowerCase().includes(query) ||
          (book.description && book.description.toLowerCase().includes(query)) ||
          (book.category && book.category.toLowerCase().includes(query));

        // Filtro de categoria
        const matchesCategory =
          selectedCategory === "Todos" ||
          (book.category &&
            book.category.toLowerCase() === selectedCategory.toLowerCase());

        // Filtro de preço
        const priceNum = Number(book.price);
        const matchesPrice =
          priceFilter === "all" ||
          (priceFilter === "free" && priceNum === 0) ||
          (priceFilter === "paid" && priceNum > 0);

        return matchesQuery && matchesCategory && matchesPrice;
      })
      .sort((a, b) => {
        if (sortBy === "title") return a.title.localeCompare(b.title);
        if (sortBy === "priceAsc") return Number(a.price) - Number(b.price);
        if (sortBy === "priceDesc") return Number(b.price) - Number(a.price);
        return 0; // recent (já vem ordenado do banco)
      });
  }, [initialBooks, search, selectedCategory, priceFilter, sortBy]);

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 text-white p-8 md:p-14 border border-indigo-500/20 shadow-2xl">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-96 h-96 bg-gradient-to-br from-indigo-500/20 to-purple-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-10 w-80 h-80 bg-pink-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-medium backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            Catálogo Digital Exclusivo
          </div>

          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight leading-tight">
            Descubra mundos extraordinários e expanda seu conhecimento.
          </h1>

          <p className="text-sm md:text-base text-slate-300 leading-relaxed max-w-2xl">
            Acesse livros completos em PDF, leia diretamente no seu navegador
            sem instalar nada e sincronize seu progresso na sua biblioteca pessoal.
          </p>

          {/* Search Hero Input */}
          <div className="pt-2 max-w-xl">
            <div className="relative flex items-center">
              <Search className="absolute left-4 h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder="Busque por livro, autor ou tema..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-13 pl-12 pr-28 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white/15 transition-all shadow-lg"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-4 text-xs text-slate-400 hover:text-white px-2 py-1 bg-white/10 rounded-md"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10 max-w-lg">
            <div>
              <div className="text-xl md:text-2xl font-bold text-white">
                {initialBooks.length}+
              </div>
              <div className="text-xs text-slate-400">Livros Disponíveis</div>
            </div>
            <div>
              <div className="text-xl md:text-2xl font-bold text-indigo-400">
                100%
              </div>
              <div className="text-xs text-slate-400">Leitura no Navegador</div>
            </div>
            <div>
              <div className="text-xl md:text-2xl font-bold text-purple-400">
                PDF & EPUB
              </div>
              <div className="text-xs text-slate-400">Formatos Aceitos</div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter and Categorization Bar */}
      <section className="space-y-4">
        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 ${
                selectedCategory === cat
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                  : "bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border/50"
              }`}
            >
              {cat === "Todos" && <Layers className="h-3.5 w-3.5" />}
              {cat}
            </button>
          ))}
        </div>

        {/* Secondary Filters (Price & Sort) */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-medium flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" />
              Preço:
            </span>
            <div className="inline-flex rounded-lg bg-muted p-1 text-xs">
              <button
                onClick={() => setPriceFilter("all")}
                className={`px-3 py-1 rounded-md transition-all ${
                  priceFilter === "all"
                    ? "bg-background text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setPriceFilter("free")}
                className={`px-3 py-1 rounded-md transition-all ${
                  priceFilter === "free"
                    ? "bg-background text-emerald-600 font-semibold shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Grátis
              </button>
              <button
                onClick={() => setPriceFilter("paid")}
                className={`px-3 py-1 rounded-md transition-all ${
                  priceFilter === "paid"
                    ? "bg-background text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Pagos
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-medium flex items-center gap-1">
              <ArrowUpDown className="h-3.5 w-3.5" />
              Ordenar:
            </span>
            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="recent">Mais Recentes</option>
              <option value="title">Título (A-Z)</option>
              <option value="priceAsc">Menor Preço</option>
              <option value="priceDesc">Maior Preço</option>
            </select>
          </div>
        </div>
      </section>

      {/* Book Grid */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <span>Livros em Destaque</span>
            <Badge variant="secondary" className="text-xs font-normal">
              {filteredBooks.length} {filteredBooks.length === 1 ? "título" : "títulos"}
            </Badge>
          </h2>
        </div>

        {filteredBooks.length === 0 ? (
          <div className="text-center py-16 px-4 border border-dashed border-border rounded-3xl space-y-4">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
              <BookMarked className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-foreground">
                Nenhum livro encontrado
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                Não encontramos resultados para os filtros selecionados. Tente
                buscar outro termo ou limpar os filtros.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("");
                setSelectedCategory("Todos");
                setPriceFilter("all");
              }}
            >
              Limpar Todos os Filtros
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {filteredBooks.map((livro) => (
              <BookCard
                key={livro.id}
                id={livro.id}
                title={livro.title}
                author={livro.author}
                description={livro.description}
                category={livro.category}
                price={livro.price}
                format={livro.format}
                coverUrl={livro.coverUrl}
                pages={livro.pages}
                isSaved={savedIds.has(livro.id)}
                isPurchased={userPurchasedBookIds.includes(livro.id)}
                onSaveToggle={handleSaveToggle}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
