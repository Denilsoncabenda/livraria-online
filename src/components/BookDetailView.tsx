"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  BookOpen,
  Bookmark,
  Download,
  CreditCard,
  CheckCircle2,
  Share2,
  ArrowLeft,
  FileText,
  Clock,
  ShieldCheck,
  Sparkles,
  ChevronRight,
  Layers,
  ShoppingBag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";
import { BookCard } from "@/components/BookCard";

interface BookDetailData {
  id: string;
  title: string;
  author: string;
  description: string;
  category?: string | null;
  price: number;
  format: "PDF" | "EPUB";
  coverUrl?: string | null;
  pages?: number | null;
  createdAt: string;
}

interface BookDetailViewProps {
  book: BookDetailData;
  isSavedInitial: boolean;
  isPurchasedInitial: boolean;
  lastPageRead?: number;
  relatedBooks: any[];
}

export function BookDetailView({
  book,
  isSavedInitial,
  isPurchasedInitial,
  lastPageRead = 0,
  relatedBooks,
}: BookDetailViewProps) {
  const { data: session } = useSession();
  const router = useRouter();

  const [saved, setSaved] = useState(isSavedInitial);
  const [purchased, setPurchased] = useState(isPurchasedInitial);
  const [saving, setSaving] = useState(false);

  // Modal de Compra Simulado
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [buying, setBuying] = useState(false);

  const user = session?.user as any;
  const isAdmin = user?.role === "ADMIN";
  const isFree = Number(book.price) === 0;
  const hasAccess = isFree || purchased || isAdmin;

  // Alternar salvar na biblioteca
  const handleToggleSave = async () => {
    if (!session) {
      toast.error("Autenticação necessária", {
        description: "Faça login para salvar livros na sua biblioteca.",
      });
      router.push(`/login?callbackUrl=/livro/${book.id}`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/biblioteca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: book.id,
          action: saved ? "remove" : "save",
        }),
      });

      if (res.ok) {
        const nextState = !saved;
        setSaved(nextState);
        toast.success(
          nextState
            ? "Livro salvo na sua biblioteca!"
            : "Livro removido da sua biblioteca."
        );
      }
    } catch {
      toast.error("Erro ao atualizar biblioteca.");
    } finally {
      setSaving(false);
    }
  };

  // Processar Compra
  const handleConfirmPurchase = async () => {
    if (!session) {
      toast.error("Faça login para continuar", {
        description: "Você precisa de uma conta para adquirir livros.",
      });
      router.push(`/login?callbackUrl=/livro/${book.id}`);
      return;
    }

    setBuying(true);
    try {
      const res = await fetch("/api/comprar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId: book.id }),
      });

      const data = await res.json();
      if (res.ok) {
        setPurchased(true);
        setSaved(true);
        setCheckoutModalOpen(false);
        toast.success("Compra confirmada com sucesso!", {
          description: "O livro foi liberado para leitura e download.",
        });
      } else {
        toast.error(data.erro || "Falha ao processar compra.");
      }
    } catch {
      toast.error("Erro ao conectar com o servidor.");
    } finally {
      setBuying(false);
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: book.title,
        text: `Confira o livro "${book.title}" por ${book.author} na Livraria Online!`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copiado para a área de transferência!");
    }
  };

  // Cores de capa de fallback sofisticadas
  const bgGradients = [
    "from-blue-600 via-indigo-700 to-slate-900",
    "from-purple-600 via-fuchsia-700 to-indigo-900",
    "from-emerald-600 via-teal-700 to-cyan-900",
    "from-amber-600 via-orange-700 to-red-900",
  ];
  const gradientIndex = Math.abs(book.title.length) % bgGradients.length;
  const gradientClass = bgGradients[gradientIndex];

  return (
    <div className="space-y-12">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground transition-colors">
          Catálogo
        </Link>
        <ChevronRight className="h-3 w-3" />
        {book.category && (
          <>
            <span className="hover:text-foreground transition-colors">
              {book.category}
            </span>
            <ChevronRight className="h-3 w-3" />
          </>
        )}
        <span className="text-foreground font-medium truncate max-w-xs">
          {book.title}
        </span>
      </nav>

      {/* Main Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left Column: Book Cover Presentation */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-sm sticky top-24 space-y-4">
            <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden shadow-2xl shadow-indigo-500/10 border border-border group bg-muted">
              {book.coverUrl ? (
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className={`w-full h-full bg-gradient-to-br ${gradientClass} flex flex-col justify-between p-8 text-white`}
                >
                  <div className="flex justify-between items-start">
                    <Badge variant="secondary" className="backdrop-blur-md bg-white/20 text-white border-0 text-xs uppercase font-mono">
                      {book.format}
                    </Badge>
                    <BookOpen className="h-6 w-6 opacity-80" />
                  </div>
                  <div>
                    <span className="text-xs uppercase tracking-widest text-white/70 font-mono">
                      {book.category || "E-BOOK"}
                    </span>
                    <h2 className="text-2xl font-bold mt-1 leading-tight drop-shadow-md">
                      {book.title}
                    </h2>
                    <p className="text-sm text-white/80 mt-1">{book.author}</p>
                  </div>
                </div>
              )}

              {/* Status Badges Overlay */}
              <div className="absolute top-4 left-4 flex flex-col gap-2 pointer-events-none">
                {purchased && (
                  <Badge variant="success" className="bg-emerald-500 text-white text-xs px-2.5 py-1 shadow-md">
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Livro Adquirido
                  </Badge>
                )}
                {isAdmin && (
                  <Badge variant="accent" className="bg-indigo-600 text-white text-xs px-2.5 py-1 shadow-md">
                    <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Acesso Admin
                  </Badge>
                )}
              </div>
            </div>

            {/* Quick Share / Info Strip */}
            <div className="flex items-center justify-between px-2 pt-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <FileText className="h-3.5 w-3.5 text-indigo-500" />
                Formato {book.format}
              </span>
              {book.pages && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-purple-500" />
                  {book.pages} páginas
                </span>
              )}
              <button
                onClick={handleShare}
                className="flex items-center gap-1 hover:text-foreground transition-colors"
              >
                <Share2 className="h-3.5 w-3.5" />
                Compartilhar
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Book Metadata & Action Box */}
        <div className="lg:col-span-7 space-y-8">
          {/* Header Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              {book.category && (
                <Badge variant="secondary" className="px-3 py-1 text-xs font-medium">
                  {book.category}
                </Badge>
              )}
              <Badge variant="outline" className="px-2.5 py-1 text-xs font-mono">
                {book.format}
              </Badge>
              {isFree ? (
                <Badge variant="success" className="px-3 py-1 text-xs font-semibold">
                  Gratuito
                </Badge>
              ) : (
                <Badge variant="default" className="px-3 py-1 text-xs font-semibold bg-indigo-600 text-white">
                  Premium
                </Badge>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground leading-tight">
              {book.title}
            </h1>

            <p className="text-base text-muted-foreground font-medium">
              Por <span className="text-foreground font-semibold">{book.author}</span>
            </p>
          </div>

          {/* Action Box Card */}
          <Card className="p-6 rounded-2xl border-border/80 shadow-lg bg-card/80 backdrop-blur-sm space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-muted-foreground block">
                  Valor do Acesso
                </span>
                <span className="text-3xl font-extrabold text-foreground tracking-tight">
                  {isFree ? (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Grátis
                    </span>
                  ) : (
                    formatCurrency(book.price)
                  )}
                </span>
              </div>

              {lastPageRead > 0 && (
                <div className="text-right">
                  <span className="text-xs text-muted-foreground block">
                    Último progresso
                  </span>
                  <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    Página {lastPageRead} {book.pages ? `de ${book.pages}` : ""}
                  </span>
                </div>
              )}
            </div>

            {/* Action Buttons based on status */}
            <div className="space-y-3">
              {hasAccess ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Link href={`/ler/${book.id}`} className="w-full">
                    <Button
                      size="lg"
                      variant="gradient"
                      className="w-full text-sm font-semibold shadow-md gap-2"
                    >
                      <BookOpen className="h-4 w-4" />
                      {lastPageRead > 1 ? `Continuar Leitura (Pág. ${lastPageRead})` : "Ler Online Agora"}
                    </Button>
                  </Link>

                  <a href={`/api/download/${book.id}`} download className="w-full">
                    <Button
                      size="lg"
                      variant="outline"
                      className="w-full text-sm font-semibold gap-2 border-indigo-500/30 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
                    >
                      <Download className="h-4 w-4 text-indigo-600" />
                      Baixar Arquivo ({book.format})
                    </Button>
                  </a>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Button
                    size="lg"
                    variant="gradient"
                    onClick={() => setCheckoutModalOpen(true)}
                    className="w-full text-sm font-semibold shadow-md gap-2"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Comprar Livro ({formatCurrency(book.price)})
                  </Button>

                  <Link href={`/ler/${book.id}`} className="w-full">
                    <Button
                      size="lg"
                      variant="outline"
                      className="w-full text-sm font-semibold gap-2"
                    >
                      <BookOpen className="h-4 w-4" />
                      Pré-visualização
                    </Button>
                  </Link>
                </div>
              )}

              {/* Botão Secundário de Salvar na Biblioteca */}
              <div className="pt-2 flex items-center justify-between gap-4">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleToggleSave}
                  disabled={saving}
                  className="text-xs text-muted-foreground hover:text-foreground gap-1.5"
                >
                  <Bookmark
                    className={`h-4 w-4 ${saved ? "text-indigo-600 fill-indigo-600" : ""}`}
                  />
                  {saved ? "Salvo na sua Biblioteca" : "Salvar na Biblioteca para depois"}
                </Button>

                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Acesso vitalício garantido
                </span>
              </div>
            </div>
          </Card>

          {/* Book Synopsis / Description */}
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-foreground">Sinopse da Obra</h3>
            <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line bg-muted/30 p-5 rounded-2xl border border-border/50">
              {book.description || "Nenhuma sinopse disponível para este livro."}
            </div>
          </div>

          {/* Book Technical Details Table */}
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-foreground">Detalhes do Livro</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-card border border-border text-xs">
              <div>
                <span className="text-muted-foreground block">Formato</span>
                <span className="font-semibold text-foreground">{book.format}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Páginas</span>
                <span className="font-semibold text-foreground">
                  {book.pages ? `${book.pages} pág.` : "Não especificado"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Gênero</span>
                <span className="font-semibold text-foreground">
                  {book.category || "Geral"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Idioma</span>
                <span className="font-semibold text-foreground">Português</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Simulated Checkout Modal */}
      <Dialog open={checkoutModalOpen} onOpenChange={setCheckoutModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-indigo-600" />
              Finalizar Aquisição
            </DialogTitle>
            <DialogDescription>
              Confirme a compra para liberar a leitura completa e download instantâneo.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="p-4 rounded-xl bg-muted flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-foreground">{book.title}</p>
                <p className="text-xs text-muted-foreground">{book.author}</p>
              </div>
              <span className="text-base font-bold text-indigo-600">
                {formatCurrency(book.price)}
              </span>
            </div>

            <div className="space-y-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Acesso ilimitado ao leitor web sem anúncios</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Download do arquivo em formato original ({book.format})</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Sincronização de páginas lidas em todos os dispositivos</span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setCheckoutModalOpen(false)}
              disabled={buying}
            >
              Cancelar
            </Button>
            <Button
              variant="gradient"
              onClick={handleConfirmPurchase}
              disabled={buying}
              className="gap-2"
            >
              <CreditCard className="h-4 w-4" />
              {buying ? "Processando..." : `Confirmar Pagamento (${formatCurrency(book.price)})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Related Books Section */}
      {relatedBooks.length > 0 && (
        <section className="space-y-6 pt-8 border-t border-border">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Você Também Pode Gostar
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {relatedBooks.map((relBook) => (
              <BookCard
                key={relBook.id}
                id={relBook.id}
                title={relBook.title}
                author={relBook.author}
                description={relBook.description}
                category={relBook.category}
                price={relBook.price}
                format={relBook.format}
                coverUrl={relBook.coverUrl}
                pages={relBook.pages}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
