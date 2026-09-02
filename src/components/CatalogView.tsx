"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { BookCard } from "@/components/BookCard";
import {
  Search,
  Filter,
  BookOpen,
  Layers,
  ArrowUpDown,
  BookMarked,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { HeroSlide } from "@/lib/types/banners";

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
  availableCategories?: string[];
  initialSlides?: HeroSlide[];
}

const DEFAULT_SLIDES: HeroSlide[] = [
  {
    id: "slide-1",
    eyebrow: "Catálogo Digital Exclusivo",
    headline: "Descubra mundos extraordinários e expanda o seu conhecimento.",
    sub: "Acesse livros completos em PDF, leia directamente no navegador e sincronize o progresso na sua biblioteca pessoal.",
    imageUrl: null,
    stat1: { value: "PDF & EPUB", label: "Formatos Aceitos" },
    stat2: { value: "100%", label: "Leitura Online" },
  },
  {
    id: "slide-2",
    eyebrow: "Biblioteca Pessoal",
    headline: "Guarde os seus livros favoritos e continue de onde parou.",
    sub: "O seu progresso de leitura é guardado automaticamente. Retome em qualquer dispositivo a qualquer momento.",
    imageUrl: null,
    stat1: { value: "Grátis", label: "Livros Gratuitos" },
    stat2: { value: "Seguro", label: "Acesso Autenticado" },
  },
  {
    id: "slide-3",
    eyebrow: "Leitura Premium",
    headline: "Uma experiência de leitura elegante, directamente no navegador.",
    sub: "Modo escuro, modo sépia, zoom, navegação por teclado e salvamento automático de progresso.",
    imageUrl: null,
    stat1: { value: "3 Temas", label: "Modos de Leitura" },
    stat2: { value: "Download", label: "Disponível" },
  },
];

export function CatalogView({
  initialBooks,
  userSavedBookIds = [],
  userPurchasedBookIds = [],
  initialQuery = "",
  availableCategories = [
    "Todos",
    "Tecnologia",
    "Ficção",
    "Desenvolvimento Pessoal",
    "Negócios",
    "Filosofia",
    "Ciência",
    "Design",
  ],
  initialSlides = DEFAULT_SLIDES,
}: CatalogViewProps) {
  const [search, setSearch] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState("Todos");
  const [priceFilter, setPriceFilter] = useState<"all" | "free" | "paid">("all");
  const [sortBy, setSortBy] = useState<"recent" | "title" | "priceAsc" | "priceDesc">("recent");
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set(userSavedBookIds));

  /* ── Slides dinâmicos (configurados pelo Admin) ── */
  const slides = initialSlides && initialSlides.length > 0 ? initialSlides : DEFAULT_SLIDES;
  const [slide, setSlide] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const startAutoPlay = () => {
    intervalRef.current = setInterval(() => {
      setSlide((s) => (s + 1) % slides.length);
    }, 6000);
  };

  useEffect(() => {
    startAutoPlay();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [slides.length]);

  const goToSlide = (idx: number) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setSlide(idx);
    startAutoPlay();
  };
  const prevSlide = () => goToSlide((slide - 1 + slides.length) % slides.length);
  const nextSlide = () => goToSlide((slide + 1) % slides.length);

  const handleSaveToggle = (bookId: string, newState: boolean) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (newState) next.add(bookId);
      else next.delete(bookId);
      return next;
    });
  };

  const filteredBooks = useMemo(() => {
    return initialBooks
      .filter((book) => {
        const query = search.toLowerCase().trim();
        const matchesQuery =
          !query ||
          book.title.toLowerCase().includes(query) ||
          book.author.toLowerCase().includes(query) ||
          (book.description && book.description.toLowerCase().includes(query)) ||
          (book.category && book.category.toLowerCase().includes(query));

        const matchesCategory =
          selectedCategory === "Todos" ||
          (book.category &&
            book.category.toLowerCase() === selectedCategory.toLowerCase());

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
        return 0;
      });
  }, [initialBooks, search, selectedCategory, priceFilter, sortBy]);

  const current = slides[slide] || DEFAULT_SLIDES[0];

  return (
    <div className="space-y-10">
      {/* ════════════════════════════════════
          HERO — Carrossel com suporte a Imagem de Banner
          Se tiver imagem configurada pelo Admin: mostra a imagem com overlay editorial
          Se não tiver: usa a cor primária sólida do sistema
      ════════════════════════════════════ */}
      <section className="relative overflow-hidden rounded-3xl bg-primary text-primary-foreground border border-primary/20 shadow-md">
        {/* Imagem de Fundo do Banner (se configurada pelo Admin) */}
        {current.imageUrl && (
          <div className="absolute inset-0 z-0 overflow-hidden">
            <img
              src={current.imageUrl}
              alt={current.headline}
              className="w-full h-full object-cover brightness-[0.38] scale-105 transition-all duration-700"
            />
          </div>
        )}

        {/* Conteúdo do Slide */}
        <div className="relative z-10 min-h-[300px] md:min-h-[340px] px-8 md:px-14 py-10 md:py-14">
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-foreground/10 border border-primary-foreground/20 text-xs font-sans font-medium mb-4 select-none backdrop-blur-xs">
            <BookOpen className="h-3.5 w-3.5 text-accent" />
            <span className="text-accent">{current.eyebrow}</span>
          </div>

          {/* Headline */}
          <h1
            key={slide}
            className="font-display text-2xl md:text-4xl font-bold leading-tight max-w-2xl mb-4 animate-fade-in drop-shadow-xs"
          >
            {current.headline}
          </h1>

          {/* Subtítulo */}
          <p
            key={`sub-${slide}`}
            className="font-sans text-sm md:text-base text-primary-foreground/80 leading-relaxed max-w-xl mb-8 animate-fade-in drop-shadow-xs"
          >
            {current.sub}
          </p>

          {/* Caixa de pesquisa */}
          <div className="relative flex items-center max-w-lg">
            <Search className="absolute left-4 h-4 w-4 text-primary-foreground/60 pointer-events-none" />
            <input
              type="text"
              placeholder="Busque por livro, autor ou tema..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="
                w-full h-11 pl-11 pr-24 rounded-2xl text-sm font-sans
                bg-primary-foreground/15 border border-primary-foreground/25
                text-primary-foreground placeholder:text-primary-foreground/55
                focus:outline-none focus:ring-2 focus:ring-accent/70
                focus:bg-primary-foreground/20 backdrop-blur-md transition-all
              "
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 text-xs px-2 py-1 rounded-md bg-primary-foreground/15 text-primary-foreground/80 hover:text-primary-foreground transition-colors"
              >
                Limpar
              </button>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-6 pt-8 border-t border-primary-foreground/15 max-w-sm mt-8">
            <div>
              <div className="font-display text-xl font-bold text-accent">
                {initialBooks.length}+
              </div>
              <div className="text-[11px] font-sans text-primary-foreground/70 mt-0.5">
                Livros Disponíveis
              </div>
            </div>
            <div>
              <div className="font-display text-xl font-bold text-accent">
                {current.stat1.value}
              </div>
              <div className="text-[11px] font-sans text-primary-foreground/70 mt-0.5">
                {current.stat1.label}
              </div>
            </div>
            <div>
              <div className="font-display text-xl font-bold text-accent">
                {current.stat2.value}
              </div>
              <div className="text-[11px] font-sans text-primary-foreground/70 mt-0.5">
                {current.stat2.label}
              </div>
            </div>
          </div>
        </div>

        {/* Controlos do carrossel */}
        <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2">
          <button
            onClick={prevSlide}
            className="h-8 w-8 rounded-full bg-primary-foreground/15 backdrop-blur-sm border border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/25 flex items-center justify-center transition-colors"
            aria-label="Slide anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => goToSlide(i)}
              aria-label={`Slide ${i + 1}`}
              className={`rounded-full transition-all duration-300 ${
                i === slide
                  ? "w-5 h-2 bg-accent shadow-xs"
                  : "w-2 h-2 bg-primary-foreground/35 hover:bg-primary-foreground/65"
              }`}
            />
          ))}
          <button
            onClick={nextSlide}
            className="h-8 w-8 rounded-full bg-primary-foreground/15 backdrop-blur-sm border border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/25 flex items-center justify-center transition-colors"
            aria-label="Próximo slide"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* ════════════════════════════════════
          FILTROS — Categorias Dinâmicas do Banco
      ════════════════════════════════════ */}
      <section className="space-y-4">
        {/* Pills de categoria dinâmicas */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {availableCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-sans font-medium whitespace-nowrap transition-all flex items-center gap-1.5 ${
                selectedCategory.toLowerCase() === cat.toLowerCase()
                  ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                  : "bg-secondary text-secondary-foreground hover:bg-secondary/70 border border-border"
              }`}
            >
              {cat === "Todos" && <Layers className="h-3.5 w-3.5" />}
              {cat}
            </button>
          ))}
        </div>

        {/* Filtro de preço + ordenação */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-sans font-medium flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" />
              Preço:
            </span>
            <div className="inline-flex rounded-lg bg-muted p-1 text-xs border border-border">
              {(["all", "free", "paid"] as const).map((val) => (
                <button
                  key={val}
                  onClick={() => setPriceFilter(val)}
                  className={`px-3 py-1 rounded-md font-sans transition-all ${
                    priceFilter === val
                      ? "bg-background text-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {val === "all" ? "Todos" : val === "free" ? "Grátis" : "Pagos"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-sans font-medium flex items-center gap-1">
              <ArrowUpDown className="h-3.5 w-3.5" />
              Ordenar:
            </span>
            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground font-sans focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="recent">Mais Recentes</option>
              <option value="title">Título (A-Z)</option>
              <option value="priceAsc">Menor Preço</option>
              <option value="priceDesc">Maior Preço</option>
            </select>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════
          GRELHA DE LIVROS
      ════════════════════════════════════ */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            Livros em Destaque
            <Badge variant="secondary" className="text-xs font-sans font-normal">
              {filteredBooks.length} {filteredBooks.length === 1 ? "título" : "títulos"}
            </Badge>
          </h2>
        </div>

        {filteredBooks.length === 0 ? (
          /* Estado vazio — usa Alert do Shadcn com ícone flutuante suave */
          <Alert className="border-dashed border-border rounded-3xl py-12 text-center flex flex-col items-center">
            <div className="animate-float">
              <BookMarked className="h-10 w-10 text-muted-foreground mb-3 mx-auto" />
            </div>
            <AlertTitle className="font-display text-lg font-semibold text-foreground mb-1">
              Nenhum livro encontrado
            </AlertTitle>
            <AlertDescription className="text-sm text-muted-foreground max-w-sm mx-auto font-sans mb-4">
              Não encontrámos resultados para os filtros selecionados. Tente buscar
              outro termo ou limpar os filtros.
            </AlertDescription>
            <Button
              variant="outline"
              size="sm"
              className="font-sans"
              onClick={() => {
                setSearch("");
                setSelectedCategory("Todos");
                setPriceFilter("all");
              }}
            >
              Limpar Todos os Filtros
            </Button>
          </Alert>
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
