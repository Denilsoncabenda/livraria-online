"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Document, Page, pdfjs } from "react-pdf";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  BookOpen,
  Bookmark,
  Library,
  FileText,
  AlertCircle,
  RefreshCw,
  ShoppingBag,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";

// Worker configuration para PDF.js
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version || "3.11.174"}/pdf.worker.min.js`;

interface BookReaderProps {
  bookId: string;
  title: string;
  author: string;
  fileUrl: string;
  initialPage?: number;
  totalPages?: number | null;
  format: "PDF" | "EPUB";
}

type ReaderTheme = "dark" | "sepia" | "light";
type ViewMode = "interactive" | "native";

export function BookReader({
  bookId,
  title,
  author,
  fileUrl,
  initialPage = 1,
  totalPages,
  format,
}: BookReaderProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("interactive");
  const [numPages, setNumPages] = useState<number | null>(totalPages || null);
  const [pageNumber, setPageNumber] = useState<number>(Math.max(1, initialPage));
  const [inputPage, setInputPage] = useState<string>(String(Math.max(1, initialPage)));
  const [scale, setScale] = useState<number>(1.2);
  const [theme, setTheme] = useState<ReaderTheme>("dark");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [savedStatus, setSavedStatus] = useState<string>("Sincronizado");

  // Estados do arquivo
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorInfo, setErrorInfo] = useState<{ message: string; code?: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Carrega o arquivo do livro via API autenticada como Blob URL seguro
  const fetchBookFile = useCallback(async () => {
    setLoading(true);
    setErrorInfo(null);

    try {
      const res = await fetch(`/api/livros/${bookId}/stream`, {
        cache: "no-store",
        credentials: "include",
      });

      if (!res.ok) {
        let errorMsg = "Não foi possível carregar o livro.";
        try {
          const json = await res.json();
          errorMsg = json.erro || errorMsg;
        } catch {}
        setErrorInfo({ message: errorMsg, code: res.status });
        setLoading(false);
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      setBlobUrl((prevUrl) => {
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        return url;
      });
      setLoading(false);
    } catch (err: any) {
      console.error("Erro ao buscar livro:", err);
      setErrorInfo({ message: "Falha na conexão ao carregar o livro." });
      setLoading(false);
    }
  }, [bookId]);

  useEffect(() => {
    fetchBookFile();

    return () => {
      setBlobUrl((prevUrl) => {
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        return null;
      });
    };
  }, [fetchBookFile]);

  // Callback de sucesso ao carregar o documento com react-pdf
  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    if (pageNumber > numPages) {
      setPageNumber(1);
      setInputPage("1");
    }
  };

  // Callback de erro do react-pdf (alterna suavemente para modo nativo)
  const onDocumentLoadError = (error: Error) => {
    console.warn("React-PDF falhou ao renderizar. Alternando para modo nativo:", error);
    setViewMode("native");
  };

  // Salvar progresso
  const saveProgress = useCallback(
    async (page: number) => {
      setSavedStatus("Salvando...");
      try {
        const res = await fetch("/api/biblioteca/progresso", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookId, page }),
        });
        if (res.ok) {
          setSavedStatus(`Salvo na pág. ${page}`);
        } else {
          setSavedStatus("Offline");
        }
      } catch {
        setSavedStatus("Offline");
      }
    },
    [bookId]
  );

  // Mudar de página
  const changePage = (newPage: number) => {
    if (numPages && newPage > numPages) return;
    if (newPage < 1) return;

    setPageNumber(newPage);
    setInputPage(String(newPage));
    saveProgress(newPage);

    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const goToPrevPage = () => changePage(pageNumber - 1);
  const goToNextPage = () => changePage(pageNumber + 1);

  const handlePageInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(inputPage, 10);
    if (!isNaN(parsed) && parsed >= 1 && (!numPages || parsed <= numPages)) {
      changePage(parsed);
    } else {
      setInputPage(String(pageNumber));
    }
  };

  // Zoom
  const zoomIn = () => setScale((prev) => Math.min(prev + 0.2, 2.5));
  const zoomOut = () => setScale((prev) => Math.max(prev - 0.2, 0.6));
  const resetZoom = () => setScale(1.2);

  // Tela cheia
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  // Atalhos de teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === "ArrowLeft" || e.key === "PageUp") {
        goToPrevPage();
      } else if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        goToNextPage();
      } else if (e.key === "Home") {
        changePage(1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pageNumber, numPages]);

  // Tema de leitura
  const getThemeBackground = () => {
    switch (theme) {
      case "dark":
        return "bg-slate-950 text-slate-100";
      case "sepia":
        return "bg-[#f4ebd0] text-[#5b4636]";
      case "light":
      default:
        return "bg-slate-100 text-slate-900";
    }
  };

  // Se houver erro de permissão ou livro não encontrado
  if (errorInfo) {
    return (
      <div className="flex flex-col h-screen w-screen items-center justify-center p-6 bg-background text-foreground">
        <div className="max-w-md w-full p-8 rounded-3xl border border-border shadow-2xl bg-card text-center space-y-6">
          <div className="h-16 w-16 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            {errorInfo.code === 403 ? <Lock className="h-8 w-8" /> : <AlertCircle className="h-8 w-8" />}
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold">
              {errorInfo.code === 403 ? "Acesso Restrito" : "Aviso de Leitura"}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {errorInfo.message}
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <Link href={`/livro/${bookId}`}>
              <Button variant="gradient" className="w-full gap-2">
                <ShoppingBag className="h-4 w-4" />
                Ir para Detalhes do Livro
              </Button>
            </Link>
            <Button variant="outline" onClick={fetchBookFile} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Tentar Novamente
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden select-none ${getThemeBackground()}`}>
      {/* Barra de Ferramentas Superior */}
      <header className="h-14 border-b border-border/40 bg-background/95 backdrop-blur-md px-4 flex items-center justify-between gap-3 z-30 shrink-0 shadow-xs">
        {/* Lado Esquerdo: Voltar e Título */}
        <div className="flex items-center gap-3 min-w-0">
          <Link href={`/livro/${bookId}`}>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground h-8 px-2.5"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Voltar</span>
            </Button>
          </Link>

          <div className="h-4 w-px bg-border hidden sm:block" />

          <div className="flex flex-col min-w-0">
            <h1 className="text-xs sm:text-sm font-bold truncate text-foreground leading-tight">
              {title}
            </h1>
            <span className="text-[10px] text-muted-foreground truncate hidden sm:block">
              {author}
            </span>
          </div>
        </div>

        {/* Centro: Controle de Páginas (quando no modo interativo) */}
        {viewMode === "interactive" && !loading && (
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={goToPrevPage}
              disabled={pageNumber <= 1}
              className="h-8 w-8 text-foreground"
              title="Página Anterior (Seta Esquerda)"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <form
              onSubmit={handlePageInputSubmit}
              className="flex items-center gap-1 text-xs font-medium"
            >
              <input
                type="text"
                value={inputPage}
                onChange={(e) => setInputPage(e.target.value)}
                onBlur={() => setInputPage(String(pageNumber))}
                className="w-10 h-7 text-center rounded-md border border-input bg-background text-foreground text-xs focus:ring-1 focus:ring-indigo-500 font-mono"
              />
              <span className="text-muted-foreground text-xs">
                / {numPages || "..."}
              </span>
            </form>

            <Button
              variant="ghost"
              size="icon"
              onClick={goToNextPage}
              disabled={numPages ? pageNumber >= numPages : false}
              className="h-8 w-8 text-foreground"
              title="Próxima Página (Seta Direita ou Espaço)"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Lado Direito: Zoom, Alternância de Visualizador, Temas e Fullscreen */}
        <div className="flex items-center gap-2">
          {/* Botão de Alternar Modo de Visualização */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setViewMode(viewMode === "interactive" ? "native" : "interactive")}
            className="h-8 text-xs gap-1.5 px-2.5 border-border"
            title="Alternar modo de leitura"
          >
            {viewMode === "interactive" ? (
              <>
                <FileText className="h-3.5 w-3.5 text-indigo-500" />
                <span className="hidden md:inline">Modo Navegador</span>
              </>
            ) : (
              <>
                <BookOpen className="h-3.5 w-3.5 text-purple-500" />
                <span className="hidden md:inline">Modo Interativo</span>
              </>
            )}
          </Button>

          {/* Controles de Zoom (Modo Interativo) */}
          {viewMode === "interactive" && (
            <div className="hidden lg:flex items-center gap-1 bg-muted/60 rounded-lg p-0.5 border border-border/40">
              <Button
                variant="ghost"
                size="icon"
                onClick={zoomOut}
                className="h-7 w-7"
                title="Diminuir Zoom"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <button
                onClick={resetZoom}
                className="text-[11px] font-mono px-1.5 text-muted-foreground hover:text-foreground"
                title="Redefinir Zoom"
              >
                {Math.round(scale * 100)}%
              </button>
              <Button
                variant="ghost"
                size="icon"
                onClick={zoomIn}
                className="h-7 w-7"
                title="Aumentar Zoom"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}

          {/* Seletor de Tema */}
          <div className="flex items-center gap-0.5 bg-muted/60 rounded-lg p-0.5 border border-border/40">
            <button
              onClick={() => setTheme("dark")}
              className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors ${
                theme === "dark"
                  ? "bg-slate-900 text-indigo-400 shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Modo Escuro"
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setTheme("sepia")}
              className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors ${
                theme === "sepia"
                  ? "bg-[#ecdcb3] text-[#5b4636] shadow-xs font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Modo Sépia (Conforto)"
            >
              <span className="text-[10px]">S</span>
            </button>
            <button
              onClick={() => setTheme("light")}
              className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors ${
                theme === "light"
                  ? "bg-white text-slate-800 shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Modo Claro"
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Alternar Tela Cheia */}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleFullscreen}
            className="h-8 w-8 hidden sm:flex"
            title="Tela Cheia"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>

          {/* Link para Biblioteca */}
          <Link href="/biblioteca">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 hidden xl:flex"
            >
              <Library className="h-3.5 w-3.5 text-purple-500" />
              Biblioteca
            </Button>
          </Link>
        </div>
      </header>

      {/* Área Central de Leitura */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto flex justify-center items-start p-2 sm:p-6 relative"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center p-20 space-y-4">
            <div className="h-10 w-10 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-semibold text-muted-foreground animate-pulse">
              Carregando livro para leitura online...
            </span>
          </div>
        ) : viewMode === "native" && blobUrl ? (
          /* Visualizador Nativo */
          <div className="w-full h-full max-w-5xl rounded-2xl overflow-hidden shadow-2xl border border-border bg-background flex flex-col">
            <iframe
              src={`${blobUrl}#page=${pageNumber}&view=FitH`}
              className="w-full h-full border-0 flex-1 min-h-[600px]"
              title={title}
            />
          </div>
        ) : blobUrl ? (
          /* Visualizador Interativo com Blob URL estável */
          <div className="relative flex flex-col items-center max-w-full">
            <div
              className={`rounded-xl shadow-2xl overflow-hidden transition-all duration-300 ${
                theme === "dark"
                  ? "ring-1 ring-slate-800 shadow-indigo-500/10"
                  : theme === "sepia"
                  ? "ring-1 ring-[#dec99f] shadow-amber-900/15"
                  : "ring-1 ring-slate-300 shadow-slate-400/25"
              }`}
            >
              <Document
                file={blobUrl}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                loading={
                  <div className="flex items-center justify-center p-12">
                    <div className="h-8 w-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                }
                className="flex justify-center"
              >
                <Page
                  pageNumber={pageNumber}
                  scale={scale}
                  renderAnnotationLayer={false}
                  renderTextLayer={false}
                  className="max-w-full"
                />
              </Document>
            </div>
          </div>
        ) : null}
      </div>

      {/* Barra de Status Inferior */}
      <footer className="h-8 border-t border-border/40 bg-background/90 backdrop-blur-md px-4 flex items-center justify-between text-[11px] text-muted-foreground z-30 shrink-0">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 font-medium">
            <Bookmark className="h-3 w-3 text-indigo-500" />
            {savedStatus}
          </span>
          <span className="text-border">|</span>
          <span className="text-[10px] hidden sm:inline">
            Modo: {viewMode === "interactive" ? "Interativo" : "Nativo"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden md:inline text-[10px]">
            Navegue com as <strong>Setas do Teclado</strong> ou <strong>Espaço</strong>
          </span>
          {numPages && (
            <span className="font-mono font-semibold text-foreground">
              {Math.round((pageNumber / numPages) * 100)}% lido
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
