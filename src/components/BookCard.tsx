"use client";

import Link from "next/link";
import { BookOpen, Bookmark } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatCurrency } from "@/lib/utils";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { useSettings } from "@/components/providers/SettingsProvider";

export interface BookCardProps {
  id: string;
  title: string;
  author: string;
  description?: string;
  category?: string | null;
  price: number | any;
  format: "PDF" | "EPUB";
  coverUrl?: string | null;
  pages?: number | null;
  isSaved?: boolean;
  isPurchased?: boolean;
  lastPageRead?: number;
  onSaveToggle?: (bookId: string, newState: boolean) => void;
}

/** Selecciona a classe de capa (cor sólida da paleta editorial) com base no título */
function getCoverClass(title: string): string {
  const idx = Math.abs(
    title.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0)
  ) % 5;
  return `book-cover-${idx}`;
}

export function BookCard({
  id,
  title,
  author,
  description,
  category,
  price,
  format,
  coverUrl,
  pages,
  isSaved = false,
  isPurchased = false,
  lastPageRead = 0,
  onSaveToggle,
}: BookCardProps) {
  const { data: session } = useSession();
  const { settings } = useSettings();
  const [saved, setSaved] = useState(isSaved);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  const numPrice = typeof price === "number" ? price : Number(price);
  const isFree = isNaN(numPrice) || numPrice === 0;

  const showAlert = (type: "success" | "error" | "info", message: string) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 3000);
  };

  const handleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!session) {
      showAlert("info", "Faça login para salvar livros na sua biblioteca.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/biblioteca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId: id, action: saved ? "remove" : "save" }),
      });

      if (res.ok) {
        const nextSaved = !saved;
        setSaved(nextSaved);
        if (onSaveToggle) onSaveToggle(id, nextSaved);
        showAlert("success", nextSaved ? "Livro salvo na sua biblioteca!" : "Livro removido da biblioteca.");
      } else {
        showAlert("error", "Não foi possível atualizar a biblioteca.");
      }
    } catch {
      showAlert("error", "Erro de conexão. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const coverClass = getCoverClass(title);

  return (
    <Card className="group flex flex-col overflow-hidden border border-border hover:border-primary/30 hover:shadow-lg transition-all duration-300 rounded-2xl bg-card">

      {/* Notificação inline usando Alert do Shadcn */}
      {alert && (
        <Alert
          className={`mx-2 mt-2 py-2 text-xs border ${
            alert.type === "success"
              ? "border-accent/40 bg-accent/10 text-foreground"
              : alert.type === "error"
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-primary/30 bg-primary/10 text-foreground"
          }`}
        >
          <AlertDescription className="text-xs leading-tight">
            {alert.message}
          </AlertDescription>
        </Alert>
      )}

      {/* ── CAPA DO LIVRO ── */}
      <Link href={`/livro/${id}`} className="block relative aspect-[3/4] overflow-hidden">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          /* Cor sólida da identidade editorial — sem gradiente */
          <div className={`w-full h-full ${coverClass} flex flex-col justify-between p-5 group-hover:brightness-110 transition-all duration-300`}>
            {/* Topo: categoria */}
            <div className="flex justify-between items-start">
              <span className="text-[10px] tracking-widest font-sans uppercase opacity-70">
                {category || "E-BOOK"}
              </span>
              <div className="h-7 w-7 rounded-full bg-black/15 flex items-center justify-center">
                <BookOpen className="h-3.5 w-3.5 opacity-80" />
              </div>
            </div>
            {/* Base: título e autor */}
            <div>
              <h4 className="font-display font-bold text-base leading-snug line-clamp-3 mb-1">
                {title}
              </h4>
              <p className="text-xs opacity-70 line-clamp-1 font-sans">{author}</p>
            </div>
          </div>
        )}

        {/* Badges de categoria e formato */}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 z-10 pointer-events-none">
          {category && (
            <Badge variant="secondary" className="backdrop-blur-md bg-background/80 text-[10px] px-2 py-0.5 shadow-sm font-sans">
              {category}
            </Badge>
          )}
          <Badge variant="outline" className="backdrop-blur-md bg-background/80 text-[10px] px-1.5 py-0.5 shadow-sm font-mono uppercase">
            {format}
          </Badge>
        </div>

        {/* Botão salvar */}
        <button
          onClick={handleSave}
          disabled={saving}
          aria-label={saved ? "Remover dos salvos" : "Salvar na biblioteca"}
          className={`absolute top-2.5 right-2.5 h-8 w-8 rounded-full backdrop-blur-md flex items-center justify-center transition-all shadow-md z-10 ${
            saved
              ? "bg-accent text-accent-foreground hover:brightness-90"
              : "bg-background/80 text-foreground hover:bg-background hover:scale-110"
          }`}
        >
          <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
        </button>

        {/* Badge de adquirido */}
        {isPurchased && (
          <div className="absolute bottom-2.5 left-2.5 z-10 pointer-events-none">
            <Badge className="backdrop-blur-md bg-accent text-accent-foreground border-0 text-[10px] shadow-sm font-sans">
              ✓ Adquirido
            </Badge>
          </div>
        )}
      </Link>

      {/* ── INFORMAÇÕES DO LIVRO ── */}
      <CardContent className="flex-1 p-4 pb-2 space-y-2">
        <div>
          <Link href={`/livro/${id}`}>
            <h3 className="font-sans font-semibold text-base leading-snug line-clamp-2 group-hover:text-primary transition-colors">
              {title}
            </h3>
          </Link>
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1 font-sans">
            {author}
          </p>
        </div>

        {description && (
          <p className="text-xs text-muted-foreground/90 line-clamp-2 leading-relaxed font-sans">
            {description}
          </p>
        )}
      </CardContent>

      {/* ── RODAPÉ: PREÇO E ACÇÕES ── */}
      <CardFooter className="p-4 pt-2 flex items-center justify-between border-t border-border/40 gap-2">
        <div>
          <div className="text-[10px] text-muted-foreground font-sans uppercase tracking-wide">Preço</div>
          <div className="font-bold text-sm text-foreground font-sans">
            {isFree ? (
              <span className="text-accent font-semibold">Grátis</span>
            ) : (
              formatCurrency(numPrice, settings.currencySymbol)
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Link href={`/livro/${id}`}>
            <Button size="sm" variant="secondary" className="text-xs h-8 px-3 font-sans">
              Ver
            </Button>
          </Link>
          <Link href={`/ler/${id}`}>
            <Button size="sm" className="text-xs h-8 px-3 font-sans bg-primary text-primary-foreground hover:bg-primary/90">
              <BookOpen className="h-3.5 w-3.5 mr-1" /> Ler
            </Button>
          </Link>
        </div>
      </CardFooter>
    </Card>
  );
}
