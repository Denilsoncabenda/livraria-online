"use client";

import Link from "next/link";
import { BookOpen, Bookmark, Check, Download, Eye, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { useState } from "react";
import { toast } from "sonner";
import { useSession } from "next-auth/react";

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
  const [saved, setSaved] = useState(isSaved);
  const [saving, setSaving] = useState(false);

  const numPrice = typeof price === "number" ? price : Number(price);
  const isFree = isNaN(numPrice) || numPrice === 0;

  const handleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!session) {
      toast.error("Acesso necessário", {
        description: "Faça login para salvar livros na sua biblioteca.",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/biblioteca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: id,
          action: saved ? "remove" : "save",
        }),
      });

      if (res.ok) {
        const nextSaved = !saved;
        setSaved(nextSaved);
        if (onSaveToggle) onSaveToggle(id, nextSaved);
        toast.success(
          nextSaved
            ? "Livro salvo na sua biblioteca!"
            : "Livro removido da biblioteca."
        );
      }
    } catch (err) {
      toast.error("Erro ao atualizar biblioteca.");
    } finally {
      setSaving(false);
    }
  };

  // Cores de capa de fallback sofisticadas baseadas no título
  const bgGradients = [
    "from-blue-600 via-indigo-700 to-slate-900",
    "from-purple-600 via-fuchsia-700 to-indigo-900",
    "from-emerald-600 via-teal-700 to-cyan-900",
    "from-amber-600 via-orange-700 to-red-900",
    "from-pink-600 via-rose-700 to-purple-900",
  ];
  const gradientIndex = Math.abs(title.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)) % bgGradients.length;
  const gradientClass = bgGradients[gradientIndex];

  return (
    <Card className="group flex flex-col overflow-hidden border-border/80 hover:border-indigo-500/40 hover:shadow-xl hover:shadow-indigo-500/5 transition-all duration-300 rounded-2xl bg-card">
      <Link href={`/livro/${id}`} className="block relative aspect-[3/4] overflow-hidden bg-muted">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br ${gradientClass} flex flex-col justify-between p-5 text-white group-hover:scale-105 transition-transform duration-500`}
          >
            <div className="flex justify-between items-start">
              <span className="text-[10px] tracking-widest font-mono uppercase opacity-75">
                {category || "E-BOOK"}
              </span>
              <div className="h-7 w-7 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center">
                <BookOpen className="h-3.5 w-3.5" />
              </div>
            </div>
            <div>
              <h4 className="font-bold text-lg leading-tight line-clamp-3 mb-1 drop-shadow-md">
                {title}
              </h4>
              <p className="text-xs text-white/80 line-clamp-1">{author}</p>
            </div>
          </div>
        )}

        {/* Badges no topo da capa */}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 z-10 pointer-events-none">
          {category && (
            <Badge variant="secondary" className="backdrop-blur-md bg-background/80 text-[10px] px-2 py-0.5 shadow-sm font-medium">
              {category}
            </Badge>
          )}
          <Badge variant="outline" className="backdrop-blur-md bg-background/80 text-[10px] px-1.5 py-0.5 shadow-sm font-mono uppercase">
            {format}
          </Badge>
        </div>

        {/* Botão de salvar no canto direito */}
        <button
          onClick={handleSave}
          disabled={saving}
          aria-label={saved ? "Remover dos salvos" : "Salvar na biblioteca"}
          className={`absolute top-2.5 right-2.5 h-8 w-8 rounded-full backdrop-blur-md flex items-center justify-center transition-all shadow-md z-10 ${
            saved
              ? "bg-indigo-600 text-white hover:bg-indigo-700"
              : "bg-background/80 text-foreground hover:bg-background hover:scale-110"
          }`}
        >
          <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
        </button>

        {/* Badge de status de posse */}
        {isPurchased && (
          <div className="absolute bottom-2.5 left-2.5 z-10 pointer-events-none">
            <Badge variant="success" className="backdrop-blur-md bg-emerald-500/90 text-white border-0 text-[10px] shadow-sm">
              <Check className="h-3 w-3 mr-1" /> Adquirido
            </Badge>
          </div>
        )}
      </Link>

      <CardContent className="flex-1 p-4 pb-2 space-y-2">
        <div>
          <Link href={`/livro/${id}`}>
            <h3 className="font-semibold text-base leading-snug line-clamp-2 group-hover:text-indigo-600 transition-colors">
              {title}
            </h3>
          </Link>
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
            {author}
          </p>
        </div>

        {description && (
          <p className="text-xs text-muted-foreground/90 line-clamp-2 leading-relaxed">
            {description}
          </p>
        )}
      </CardContent>

      <CardFooter className="p-4 pt-2 flex items-center justify-between border-t border-border/40 gap-2">
        <div>
          <div className="text-xs text-muted-foreground">Preço</div>
          <div className="font-bold text-sm text-foreground">
            {isFree ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                Grátis
              </span>
            ) : (
              formatCurrency(numPrice)
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Link href={`/livro/${id}`}>
            <Button size="sm" variant="secondary" className="text-xs h-8 px-3">
              Ver
            </Button>
          </Link>
          <Link href={`/ler/${id}`}>
            <Button size="sm" variant="default" className="text-xs h-8 px-3 bg-indigo-600 hover:bg-indigo-700 text-white">
              <BookOpen className="h-3.5 w-3.5 mr-1" /> Ler
            </Button>
          </Link>
        </div>
      </CardFooter>
    </Card>
  );
}
