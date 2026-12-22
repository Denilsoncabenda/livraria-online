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
  FileText,
  Clock,
  ShieldCheck,
  ChevronRight,
  ShoppingBag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { useSettings } from "@/components/providers/SettingsProvider";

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

function getCoverClass(title: string): string {
  const idx =
    Math.abs(title.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0)) % 5;
  return `book-cover-${idx}`;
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
  const { settings } = useSettings();

  const [saved, setSaved] = useState(isSavedInitial);
  const [purchased, setPurchased] = useState(isPurchasedInitial);
  const [saving, setSaving] = useState(false);

  // Modal de Compra / Pedido
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [buying, setBuying] = useState(false);
  const [purchaseStatus, setPurchaseStatus] = useState<"idle" | "success" | "pending" | "error">("idle");
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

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

  // Processar Pedido / Aquisição
  const handleConfirmPurchase = async () => {
    if (!session) {
      toast.error("Autenticação necessária", {
        description: "Precisa de iniciar sessão para adquirir livros.",
      });
      router.push(`/login?callbackUrl=/livro/${book.id}`);
      return;
    }

    setBuying(true);
    setPurchaseStatus("idle");
    setErrorMessage("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookIds: [book.id],
          paymentMethod: "MANUAL_TRANSFER",
          idempotencyKey,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        const order = data.order;
        setCreatedOrderNumber(order?.orderNumber || null);
        const isPaid = order?.paymentStatus === "PAID" && order?.status === "COMPLETED";

        if (isPaid) {
          setPurchased(true);
          setSaved(true);
          setPurchaseStatus("success");
          router.refresh();
          toast.success("Aquisição concluída com sucesso!");
        } else {
          setPurchaseStatus("pending");
          toast.info("Pedido criado com pagamento pendente", {
            description: `Pedido ${order?.orderNumber || ""} aguarda confirmação do pagamento.`,
          });
        }
      } else {
        setPurchaseStatus("error");
        setErrorMessage(data.erro || "Não foi possível registar o pedido.");
      }
    } catch {
      setPurchaseStatus("error");
      setErrorMessage("Erro ao ligar ao servidor.");
    } finally {
      setBuying(false);
    }
  };

  const handleShare = () => {
    if (typeof window !== "undefined" && navigator.share) {
      navigator.share({
        title: book.title,
        text: `Confira o livro "${book.title}" por ${book.author} na Livraria Online!`,
        url: window.location.href,
      });
    } else if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copiado para a área de transferência!");
    }
  };

  const coverClass = getCoverClass(book.title);

  return (
    <div className="space-y-12">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-muted-foreground font-sans">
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
            <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden shadow-md border border-border group bg-card">
              {book.coverUrl ? (
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className={`w-full h-full ${coverClass} flex flex-col justify-between p-8`}
                >
                  <div className="flex justify-between items-start">
                    <Badge variant="secondary" className="bg-background/80 text-foreground border-0 text-xs uppercase font-sans">
                      {book.format}
                    </Badge>
                    <BookOpen className="h-6 w-6 opacity-80" />
                  </div>
                  <div>
                    <span className="text-xs uppercase tracking-widest opacity-75 font-sans">
                      {book.category || "E-BOOK"}
                    </span>
                    <h2 className="font-display text-2xl font-bold mt-1 leading-tight">
                      {book.title}
                    </h2>
                    <p className="text-sm opacity-80 mt-1 font-sans">{book.author}</p>
                  </div>
                </div>
              )}

              {/* Status Badges Overlay */}
              <div className="absolute top-4 left-4 flex flex-col gap-2 pointer-events-none">
                {purchased && (
                  <Badge className="bg-accent text-accent-foreground text-xs px-2.5 py-1 shadow-md font-sans">
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Livro Adquirido
                  </Badge>
                )}
                {isAdmin && (
                  <Badge className="bg-primary text-primary-foreground text-xs px-2.5 py-1 shadow-md font-sans">
                    <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Acesso Admin
                  </Badge>
                )}
              </div>
            </div>

            {/* Quick Share / Info Strip */}
            <div className="flex items-center justify-between px-2 pt-1 text-xs text-muted-foreground font-sans">
              <span className="flex items-center gap-1">
                <FileText className="h-3.5 w-3.5 text-primary" />
                Formato {book.format}
              </span>
              {book.pages && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-accent" />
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
            <div className="flex items-center gap-2 flex-wrap font-sans">
              {book.category && (
                <Badge variant="secondary" className="px-3 py-1 text-xs font-medium">
                  {book.category}
                </Badge>
              )}
              <Badge variant="outline" className="px-2.5 py-1 text-xs font-mono">
                {book.format}
              </Badge>
              {isFree ? (
                <Badge variant="secondary" className="px-3 py-1 text-xs font-semibold text-accent">
                  Gratuito
                </Badge>
              ) : (
                <Badge className="px-3 py-1 text-xs font-semibold bg-primary text-primary-foreground">
                  Premium
                </Badge>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-tight">
              {book.title}
            </h1>

            <p className="text-base text-muted-foreground font-sans">
              Por <span className="text-foreground font-semibold">{book.author}</span>
            </p>
          </div>

          {/* Action Box Card */}
          <Card className="p-6 rounded-2xl border-border shadow-md bg-card space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-muted-foreground block font-sans">
                  Valor do Acesso
                </span>
                <span className="font-display text-3xl font-bold text-foreground tracking-tight">
                  {isFree ? (
                    <span className="text-accent">
                      Grátis
                    </span>
                  ) : (
                    formatCurrency(book.price, settings.currencySymbol)
                  )}
                </span>
              </div>

              {lastPageRead > 0 && (
                <div className="text-right">
                  <span className="text-xs text-muted-foreground block font-sans">
                    Último progresso
                  </span>
                  <span className="text-xs font-semibold text-primary font-sans">
                    Página {lastPageRead} {book.pages ? `de ${book.pages}` : ""}
                  </span>
                </div>
              )}
            </div>

            {/* Action Buttons based on status */}
            <div className="space-y-3">
              {hasAccess ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-sans">
                  <Link href={`/ler/${book.id}`} className="w-full">
                    <Button
                      size="lg"
                      className="w-full text-sm font-semibold shadow-sm gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      <BookOpen className="h-4 w-4" />
                      {lastPageRead > 1 ? `Continuar Leitura (Pág. ${lastPageRead})` : "Ler Online Agora"}
                    </Button>
                  </Link>

                  <a href={`/api/download/${book.id}`} download className="w-full">
                    <Button
                      size="lg"
                      variant="outline"
                      className="w-full text-sm font-semibold gap-2 border-border hover:bg-secondary"
                    >
                      <Download className="h-4 w-4 text-primary" />
                      Baixar Arquivo ({book.format})
                    </Button>
                  </a>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-sans">
                  <Button
                    size="lg"
                    onClick={() => setCheckoutModalOpen(true)}
                    className="w-full text-sm font-semibold shadow-sm gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Comprar Livro ({formatCurrency(book.price, settings.currencySymbol)})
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
              <div className="pt-2 flex items-center justify-between gap-4 font-sans">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleToggleSave}
                  disabled={saving}
                  className="text-xs text-muted-foreground hover:text-foreground gap-1.5"
                >
                  <Bookmark
                    className={`h-4 w-4 ${saved ? "text-accent fill-accent" : ""}`}
                  />
                  {saved ? "Salvo na sua Biblioteca" : "Salvar na Biblioteca para depois"}
                </Button>

                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-accent" />
                  Acesso vitalício garantido
                </span>
              </div>
            </div>
          </Card>

          {/* Book Synopsis / Description */}
          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-foreground">Sinopse da Obra</h3>
            <div className="text-sm font-sans text-muted-foreground leading-relaxed whitespace-pre-line bg-secondary/50 p-5 rounded-2xl border border-border">
              {book.description || "Nenhuma sinopse disponível para este livro."}
            </div>
          </div>

          {/* Book Technical Details Table */}
          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-foreground">Detalhes do Livro</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-card border border-border text-xs font-sans">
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

      {/* Checkout Modal */}
      <Dialog open={checkoutModalOpen} onOpenChange={setCheckoutModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display">
              <ShoppingBag className="h-5 w-5 text-primary" />
              Finalizar Aquisição
            </DialogTitle>
            <DialogDescription className="font-sans">
              Confirme a compra para liberar a leitura completa e download instantâneo.
            </DialogDescription>
          </DialogHeader>

          {purchaseStatus === "success" && (
            <Alert className="border-accent/40 bg-accent/10">
              <CheckCircle2 className="h-4 w-4 text-accent" />
              <AlertTitle className="font-sans font-semibold">Aquisição concluída com sucesso!</AlertTitle>
              <AlertDescription className="font-sans text-xs">
                {createdOrderNumber ? `Pedido ${createdOrderNumber}: ` : ""}
                O livro já está disponível na sua biblioteca para leitura e transferência.
              </AlertDescription>
            </Alert>
          )}

          {purchaseStatus === "pending" && (
            <Alert className="border-amber-500/40 bg-amber-500/10">
              <AlertTitle className="font-sans font-semibold text-amber-700 dark:text-amber-400">
                Pedido registado — Pagamento Pendente
              </AlertTitle>
              <AlertDescription className="font-sans text-xs space-y-2">
                <p>
                  O pedido <strong className="font-mono">{createdOrderNumber}</strong> foi criado no valor de{" "}
                  <strong>{formatCurrency(book.price, settings.currencySymbol)}</strong>.
                </p>
                <p>
                  O livro ficará disponível na sua biblioteca assim que o pagamento for confirmado pela administração.
                </p>
                <Link
                  href="/pedidos"
                  className="inline-block font-semibold text-primary underline underline-offset-2"
                >
                  Consultar os meus pedidos
                </Link>
              </AlertDescription>
            </Alert>
          )}

          {purchaseStatus === "error" && (
            <Alert variant="destructive">
              <AlertTitle className="font-sans font-semibold">Erro no processamento</AlertTitle>
              <AlertDescription className="font-sans text-xs">
                {errorMessage || "Não foi possível concluir a compra."}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-4 py-2 font-sans">
            <div className="p-4 rounded-xl bg-secondary flex items-center justify-between border border-border">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-foreground">{book.title}</p>
                <p className="text-xs text-muted-foreground">{book.author}</p>
              </div>
              <span className="text-base font-bold text-accent">
                {formatCurrency(book.price, settings.currencySymbol)}
              </span>
            </div>

            <div className="space-y-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-accent shrink-0" />
                <span>Acesso ilimitado ao leitor web</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-accent shrink-0" />
                <span>Download do arquivo original ({book.format})</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-accent shrink-0" />
                <span>Sincronização de páginas lidas na biblioteca</span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 font-sans">
            <Button
              variant="outline"
              onClick={() => {
                setCheckoutModalOpen(false);
                if (purchaseStatus === "pending" || purchaseStatus === "success") {
                  setIdempotencyKey(`ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
                }
              }}
              disabled={buying}
            >
              {purchaseStatus === "pending" || purchaseStatus === "success" ? "Fechar" : "Cancelar"}
            </Button>
            {purchaseStatus !== "pending" && purchaseStatus !== "success" && (
              <Button
                onClick={handleConfirmPurchase}
                disabled={buying}
                className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <CreditCard className="h-4 w-4" />
                {buying
                  ? "A registar pedido..."
                  : isFree
                  ? "Adquirir Gratuitamente"
                  : `Criar Pedido (${formatCurrency(book.price, settings.currencySymbol)})`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Related Books Section */}
      {relatedBooks.length > 0 && (
        <section className="space-y-6 pt-8 border-t border-border">
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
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
