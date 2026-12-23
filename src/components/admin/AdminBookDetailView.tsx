"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  OpenBook as BookOpen,
  ArrowLeft,
  Download,
  EditPencil as Edit3,
  Trash as Trash2,
  Bookmark,
  Page as FileText,
  Group as Users,
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { useSettings } from "@/components/providers/SettingsProvider";

interface BookData {
  id: string;
  title: string;
  author: string;
  description: string;
  category?: string | null;
  price: number;
  format: string;
  coverUrl?: string | null;
  fileUrl: string;
  pages?: number | null;
  createdAt: string;
  savedCount: number;
  purchaseCount: number;
}

interface RelatedBook {
  id: string;
  title: string;
  author: string;
  category?: string | null;
  price: number;
  format: string;
  coverUrl?: string | null;
}

interface AdminBookDetailViewProps {
  book: BookData;
  isSavedInitial: boolean;
  relatedBooks: RelatedBook[];
}

export function AdminBookDetailView({
  book,
  isSavedInitial = false,
  relatedBooks = [],
}: AdminBookDetailViewProps) {
  const router = useRouter();
  const { settings } = useSettings();
  const [isSaved, setIsSaved] = useState(isSavedInitial);
  const [savingAction, setSavingAction] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleToggleSave = async () => {
    setSavingAction(true);
    try {
      if (isSaved) {
        const res = await fetch("/api/biblioteca", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookId: book.id, action: "remove" }),
        });
        if (!res.ok) throw new Error("Erro ao remover");
        setIsSaved(false);
        toast.success("Livro removido da sua biblioteca.");
      } else {
        const res = await fetch("/api/biblioteca", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookId: book.id, action: "save" }),
        });
        if (!res.ok) throw new Error("Erro ao salvar");
        setIsSaved(true);
        toast.success("Livro adicionado à sua biblioteca pessoal!");
      }
    } catch (err: any) {
      toast.error(err.message || "Erro na operação");
    } finally {
      setSavingAction(false);
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        `Tem certeza que deseja excluir a obra "${book.title}"? Esta ação removerá o livro permanentemente do catálogo.`
      )
    ) {
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/books/${book.id}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Erro ao excluir livro");

      toast.success("Livro excluído com sucesso.");
      router.push("/admin/catalogo");
    } catch (err: any) {
      toast.error(err.message || "Falha ao excluir livro");
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Link
          href="/admin/catalogo"
          className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Catálogo Administrativo
        </Link>

        <div className="flex items-center gap-2">
          <Link href={`/admin?edit=${book.id}`}>
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 text-xs font-semibold rounded-md"
            >
              <Edit3 className="h-4 w-4" />
              Editar Obra
            </Button>
          </Link>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleDelete}
            disabled={deleting}
            className="h-9 gap-1.5 text-xs font-semibold text-[hsl(var(--destructive-text))] hover:bg-destructive/10 rounded-md"
          >
            <Trash2 className="h-4 w-4" />
            Excluir
          </Button>
        </div>
      </div>

      {/* Main Book Card */}
      <Card className="rounded-lg border-border bg-card overflow-hidden shadow-xs">
        <CardContent className="p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left: Cover Image */}
            <div className="lg:col-span-4 flex flex-col items-center">
              <div className="relative w-full max-w-[280px] aspect-[3/4] rounded-lg overflow-hidden shadow-md border border-border bg-secondary/40 flex items-center justify-center p-2 group">
                {book.coverUrl ? (
                  <img
                    src={book.coverUrl}
                    alt={book.title}
                    className="w-full h-full object-cover rounded-md"
                  />
                ) : (
                  <div className="h-full w-full rounded-md bg-[hsl(var(--header-bg))] border border-border flex flex-col items-center justify-center p-6 text-center">
                    <BookOpen className="h-12 w-12 text-accent mb-3" />
                    <span className="font-display text-base font-bold text-[hsl(var(--header-text))] line-clamp-3">
                      {book.title}
                    </span>
                    <span className="text-xs text-muted-foreground mt-2">
                      {book.author}
                    </span>
                  </div>
                )}

                <div className="absolute top-4 right-4">
                  <Badge variant="secondary" className="font-mono text-xs shadow-md">
                    {book.format}
                  </Badge>
                </div>
              </div>

              {/* Admin Quick Meta */}
              <div className="w-full max-w-[280px] mt-5 p-4 rounded-lg bg-secondary/30 border border-border space-y-2 text-xs font-sans">
                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Preço no Catálogo:</span>
                  <span className="font-bold text-accent">
                    {book.price === 0 ? "Grátis" : formatCurrency(book.price, settings.currencySymbol)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Arquivo Interno:</span>
                  <span className="font-mono text-[10px] text-foreground truncate max-w-[120px]">
                    {book.fileUrl}
                  </span>
                </div>
                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Cadastrado em:</span>
                  <span className="text-foreground">
                    {new Date(book.createdAt).toLocaleDateString("pt-BR")}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Book Details & Admin Actions */}
            <div className="lg:col-span-8 space-y-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs font-sans">
                    {book.category || "Geral"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">•</span>
                  <span className="text-xs text-muted-foreground font-mono">
                    ID: {book.id.slice(0, 8)}...
                  </span>
                </div>

                <h1 className="font-display text-2xl sm:text-4xl font-bold text-foreground leading-tight">
                  {book.title}
                </h1>
                <p className="text-sm sm:text-base text-muted-foreground font-sans">
                  Por <span className="font-semibold text-foreground">{book.author}</span>
                </p>
              </div>

              {/* Stats badges */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Bookmark className="h-3.5 w-3.5 text-accent" />
                    <span>Salvo por</span>
                  </div>
                  <p className="font-display text-lg font-bold text-foreground">
                    {book.savedCount} leitores
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5 text-primary" />
                    <span>Vendas</span>
                  </div>
                  <p className="font-display text-lg font-bold text-foreground">
                    {book.purchaseCount} compras
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border space-y-1 col-span-2 sm:col-span-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <FileText className="h-3.5 w-3.5 text-accent" />
                    <span>Formato</span>
                  </div>
                  <p className="font-display text-lg font-bold text-foreground">
                    {book.format} {book.pages ? `(${book.pages} pág.)` : ""}
                  </p>
                </div>
              </div>

              {/* Actions Button Bar */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href={`/admin/ler/${book.id}`}>
                  <Button
                    size="lg"
                    className="gap-2 font-semibold bg-primary text-primary-foreground hover:bg-primary/90 rounded-2xl shadow-sm h-12 px-6"
                  >
                    <BookOpen className="h-5 w-5" />
                    Ler no Painel Admin
                  </Button>
                </Link>

                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleToggleSave}
                  disabled={savingAction}
                  className="gap-2 rounded-2xl h-12 px-5 text-xs font-semibold"
                >
                  <Bookmark
                    className={`h-4 w-4 ${isSaved ? "fill-accent text-accent" : ""}`}
                  />
                  {isSaved ? "Salvo na Minha Biblioteca" : "Salvar na Minha Biblioteca"}
                </Button>

                <a href={`/api/download/${book.id}`} download>
                  <Button
                    variant="ghost"
                    size="lg"
                    className="gap-2 rounded-2xl h-12 px-4 text-xs font-medium text-muted-foreground hover:text-foreground"
                    title="Baixar arquivo original"
                  >
                    <Download className="h-4 w-4" />
                    Baixar Arquivo
                  </Button>
                </a>
              </div>

              {/* Description */}
              <div className="space-y-2 pt-4 border-t border-border">
                <h3 className="font-display text-base font-bold text-foreground">
                  Sinopse da Obra
                </h3>
                <p className="text-xs sm:text-sm text-foreground/80 font-sans leading-relaxed whitespace-pre-line">
                  {book.description || "Nenhuma descrição fornecida para esta obra."}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Related Books in same category */}
      {relatedBooks.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-display text-lg font-bold text-foreground">
            Outras obras da categoria &quot;{book.category}&quot;
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {relatedBooks.map((rel) => (
              <Link
                key={rel.id}
                href={`/admin/livro/${rel.id}`}
                className="group block"
              >
                <Card className="rounded-2xl border-border bg-card overflow-hidden hover:border-primary/40 hover:shadow-md transition-all h-full flex flex-col justify-between">
                  <div className="relative aspect-[3/4] bg-secondary/50 p-2 flex items-center justify-center border-b border-border">
                    {rel.coverUrl ? (
                      <img
                        src={rel.coverUrl}
                        alt={rel.title}
                        className="w-full h-full object-cover rounded-lg group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <BookOpen className="h-8 w-8 text-muted-foreground" />
                    )}
                  </div>
                  <CardContent className="p-3 space-y-1">
                    <p className="font-display text-xs font-bold text-foreground truncate group-hover:text-accent transition-colors">
                      {rel.title}
                    </p>
                    <p className="text-[10px] text-muted-foreground truncate">
                      {rel.author}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
