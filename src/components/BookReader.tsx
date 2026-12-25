"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Document, Page, pdfjs } from "react-pdf";
import {
  ArrowLeft,
  NavArrowLeft as ChevronLeft,
  NavArrowRight as ChevronRight,
  ZoomIn,
  ZoomOut,
  Expand as Maximize2,
  Collapse as Minimize2,
  HalfMoon as Moon,
  SunLight as Sun,
  OpenBook as BookOpen,
  Bookmark,
  BookStack as Library,
  Page as FileText,
  WarningCircle as AlertCircle,
  Refresh as RefreshCw,
  ShoppingBag,
  Lock,
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/providers/ThemeProvider";

// Worker configuration para PDF.js (servido localmente do mesmo domínio, sem dependência de CDN externo)
pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";

interface BookReaderProps {
  bookId: string;
  title: string;
  author: string;
  initialPage?: number;
  totalPages?: number | null;
  format: "PDF" | "EPUB";
  backUrl?: string;
}

type ReaderTheme = "dark" | "sepia" | "light";
type ViewMode = "interactive" | "native";

const THEME_STYLES = {
  dark: {
    root: "bg-slate-950 text-slate-100",
    headerFooter: "bg-slate-900/95 border-slate-800 text-slate-100",
    divider: "bg-slate-800",
    controlBg: "bg-slate-800/80 border-slate-700/80 text-slate-300",
    input: "bg-slate-800 border-slate-700 text-slate-100 focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400/50",
    btnGhost: "text-slate-300 hover:text-white hover:bg-slate-800/90",
    btnOutline: "border-slate-700 bg-slate-800/60 text-slate-200 hover:bg-slate-800 hover:text-white",
    muted: "text-slate-400",
    accent: "text-indigo-400",
    pageRing: "ring-1 ring-slate-800 shadow-2xl shadow-black/80",
    loadingRing: "border-indigo-400",
    themeBtnDark: "bg-slate-950 text-indigo-400 ring-1 ring-indigo-500/50 shadow-xs",
    themeBtnSepia: "bg-[#e8dcba] text-[#5b4636] hover:bg-[#ded0aa]",
    themeBtnLight: "bg-slate-800 text-slate-300 hover:bg-slate-700",
  },
  sepia: {
    root: "bg-[#f4ebd0] text-[#4a3b2c]",
    headerFooter: "bg-[#e8dcba]/95 border-[#d8c79c] text-[#4a3b2c]",
    divider: "bg-[#d8c79c]",
    controlBg: "bg-[#ded0aa]/80 border-[#cfbe90] text-[#5b4636]",
    input: "bg-[#faf3df] border-[#cfbe90] text-[#4a3b2c] focus:border-[#996515] focus:ring-1 focus:ring-[#996515]/30",
    btnGhost: "text-[#5b4636] hover:text-[#2c1e11] hover:bg-[#d8c79c]/80",
    btnOutline: "border-[#cfbe90] bg-[#e2d4b0]/70 text-[#4a3b2c] hover:bg-[#d8c79c] hover:text-[#2c1e11]",
    muted: "text-[#7a6450]",
    accent: "text-[#996515]",
    pageRing: "ring-1 ring-[#cfbe90] shadow-2xl shadow-amber-950/20",
    loadingRing: "border-[#996515]",
    themeBtnDark: "bg-[#5b4636] text-[#f4ebd0] hover:bg-[#4a3b2c]",
    themeBtnSepia: "bg-[#faf3df] text-[#996515] font-bold ring-1 ring-[#996515]/60 shadow-xs",
    themeBtnLight: "bg-[#ded0aa] text-[#4a3b2c] hover:bg-[#d8c79c]",
  },
  light: {
    root: "bg-slate-100 text-slate-900",
    headerFooter: "bg-white/95 border-slate-200 text-slate-800",
    divider: "bg-slate-200",
    controlBg: "bg-slate-100/90 border-slate-200 text-slate-700",
    input: "bg-white border-slate-300 text-slate-900 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600/30",
    btnGhost: "text-slate-600 hover:text-slate-900 hover:bg-slate-100",
    btnOutline: "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900",
    muted: "text-slate-500",
    accent: "text-indigo-600",
    pageRing: "ring-1 ring-slate-200 shadow-2xl shadow-slate-300/60",
    loadingRing: "border-indigo-600",
    themeBtnDark: "bg-slate-800 text-slate-200 hover:bg-slate-700",
    themeBtnSepia: "bg-[#e8dcba] text-[#5b4636] hover:bg-[#ded0aa]",
    themeBtnLight: "bg-white text-indigo-600 font-semibold ring-1 ring-slate-300 shadow-xs",
  },
};

export function BookReader({
  bookId,
  title,
  author,
  initialPage = 1,
  totalPages,
  format,
  backUrl,
}: BookReaderProps) {
  const { theme: appTheme } = useTheme();
  const [viewMode, setViewMode] = useState<ViewMode>("interactive");
  const [numPages, setNumPages] = useState<number | null>(totalPages || null);
  const [pageNumber, setPageNumber] = useState<number>(Math.max(1, initialPage));
  const [inputPage, setInputPage] = useState<string>(String(Math.max(1, initialPage)));
  const [scale, setScale] = useState<number>(1.2);
  const [theme, setTheme] = useState<ReaderTheme>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("livraria-reader-theme") as ReaderTheme | null;
      if (saved && ["dark", "sepia", "light"].includes(saved)) return saved;
    }
    return appTheme === "dark" ? "dark" : "light";
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [savedStatus, setSavedStatus] = useState<string>("Sincronizado");

  // Estados do arquivo
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [nativeStreamUrl, setNativeStreamUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorInfo, setErrorInfo] = useState<{ message: string; code?: number } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  const t = THEME_STYLES[theme];
  const libraryHref = backUrl?.startsWith("/admin") ? "/admin/biblioteca" : "/biblioteca";

  const handleSetTheme = (newTheme: ReaderTheme) => {
    setTheme(newTheme);
    if (typeof window !== "undefined") {
      localStorage.setItem("livraria-reader-theme", newTheme);
    }
  };

  // Carrega o arquivo do livro via API autenticada e URL assinada como Blob URL seguro
  const fetchBookFile = useCallback(async () => {
    setLoading(true);
    setErrorInfo(null);

    try {
      // 1. Obtém token temporário assinado para o livro
      const authenticatedStreamUrl = `/api/livros/${bookId}/stream`;
      let streamUrl = authenticatedStreamUrl;
      try {
        const tokenRes = await fetch(`/api/livros/${bookId}/token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          credentials: "include",
        });
        if (tokenRes.ok) {
          const tokenData = await tokenRes.json();
          if (tokenData.token) {
            streamUrl = `/api/livros/${bookId}/stream?token=${encodeURIComponent(tokenData.token)}`;
          }
        }
      } catch {
        // Fallback para streaming autenticado direto
      }

      // 2. Faz o streaming com proteção de cache
      const res = await fetch(streamUrl, {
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

      // O modo nativo usa a sessão actual e volta a ser autorizado no servidor
      // em cada pedido/range, sem depender de um token bearer na URL.
      setNativeStreamUrl(authenticatedStreamUrl);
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

  // Se houver erro de permissão ou livro não encontrado
  if (errorInfo) {
    return (
      <div className={`flex flex-col h-screen w-screen items-center justify-center p-6 ${t.root}`}>
        <div className={`max-w-md w-full p-8 rounded-3xl border shadow-2xl text-center space-y-6 ${t.headerFooter}`}>
          <div className="h-16 w-16 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            {errorInfo.code === 403 ? <Lock className="h-8 w-8" /> : <AlertCircle className="h-8 w-8" />}
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold">
              {errorInfo.code === 403 ? "Acesso Restrito" : "Aviso de Leitura"}
            </h2>
            <p className={`text-sm leading-relaxed ${t.muted}`}>
              {errorInfo.message}
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <Link href={backUrl || `/livro/${bookId}`}>
              <Button className="w-full gap-2 bg-primary text-primary-foreground">
                <ShoppingBag className="h-4 w-4" />
                Ir para Detalhes do Livro
              </Button>
            </Link>
            <Button variant="outline" onClick={fetchBookFile} className={`gap-2 ${t.btnOutline}`}>
              <RefreshCw className="h-4 w-4" />
              Tentar Novamente
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden select-none transition-colors duration-200 ${t.root}`}>
      {/* Barra de Ferramentas Superior */}
      <header className={`h-14 border-b px-4 flex items-center justify-between gap-3 z-30 shrink-0 shadow-xs backdrop-blur-md transition-colors duration-200 ${t.headerFooter}`}>
        {/* Lado Esquerdo: Voltar e Título */}
        <div className="flex items-center gap-3 min-w-0">
          <Link href={backUrl || `/livro/${bookId}`}>
            <button
              className={`flex items-center gap-1.5 text-xs h-8 px-2.5 rounded-lg transition-colors font-medium ${t.btnGhost}`}
              title="Voltar"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Voltar</span>
            </button>
          </Link>

          <div className={`h-4 w-px hidden sm:block ${t.divider}`} />

          <div className="flex flex-col min-w-0">
            <h1 className="text-xs sm:text-sm font-bold truncate leading-tight">
              {title}
            </h1>
            <span className={`text-[10px] truncate hidden sm:block ${t.muted}`}>
              {author}
            </span>
          </div>
        </div>

        {/* Centro: Controle de Páginas (quando no modo interativo) */}
        {viewMode === "interactive" && !loading && (
          <div className="flex items-center gap-1.5">
            <button
              onClick={goToPrevPage}
              disabled={pageNumber <= 1}
              className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${t.btnGhost}`}
              title="Página Anterior (Seta Esquerda)"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <form
              onSubmit={handlePageInputSubmit}
              className="flex items-center gap-1 text-xs font-medium"
            >
              <input
                type="text"
                value={inputPage}
                onChange={(e) => setInputPage(e.target.value)}
                onBlur={() => setInputPage(String(pageNumber))}
                className={`w-10 h-7 text-center rounded-md border text-xs font-mono outline-none transition-colors ${t.input}`}
              />
              <span className={`text-xs ${t.muted}`}>
                / {numPages || "..."}
              </span>
            </form>

            <button
              onClick={goToNextPage}
              disabled={numPages ? pageNumber >= numPages : false}
              className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${t.btnGhost}`}
              title="Próxima Página (Seta Direita ou Espaço)"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Lado Direito: Zoom, Alternância de Visualizador, Temas e Fullscreen */}
        <div className="flex items-center gap-2">
          {/* Botão de Alternar Modo de Visualização */}
          <button
            onClick={() => setViewMode(viewMode === "interactive" ? "native" : "interactive")}
            className={`h-8 text-xs gap-1.5 px-2.5 rounded-lg border flex items-center transition-colors font-medium ${t.btnOutline}`}
            title="Alternar modo de leitura"
          >
            {viewMode === "interactive" ? (
              <>
                <FileText className={`h-3.5 w-3.5 ${t.accent}`} />
                <span className="hidden md:inline">Modo Navegador</span>
              </>
            ) : (
              <>
                <BookOpen className={`h-3.5 w-3.5 ${t.accent}`} />
                <span className="hidden md:inline">Modo Interativo</span>
              </>
            )}
          </button>

          {/* Controles de Zoom (Modo Interativo) */}
          {viewMode === "interactive" && (
            <div className={`hidden lg:flex items-center gap-0.5 rounded-lg p-0.5 border ${t.controlBg}`}>
              <button
                onClick={zoomOut}
                className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors ${t.btnGhost}`}
                title="Diminuir Zoom"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={resetZoom}
                className={`text-[11px] font-mono px-1.5 hover:underline ${t.muted}`}
                title="Redefinir Zoom"
              >
                {Math.round(scale * 100)}%
              </button>
              <button
                onClick={zoomIn}
                className={`h-7 w-7 rounded-md flex items-center justify-center transition-colors ${t.btnGhost}`}
                title="Aumentar Zoom"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Seletor de Tema do Leitor */}
          <div className={`flex items-center gap-0.5 rounded-lg p-0.5 border ${t.controlBg}`}>
            <button
              onClick={() => handleSetTheme("dark")}
              className={`h-7 w-7 rounded-md flex items-center justify-center transition-all ${
                theme === "dark" ? t.themeBtnDark : t.btnGhost
              }`}
              title="Modo Escuro"
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => handleSetTheme("sepia")}
              className={`h-7 w-7 rounded-md flex items-center justify-center transition-all ${
                theme === "sepia" ? t.themeBtnSepia : t.btnGhost
              }`}
              title="Modo Sépia (Conforto)"
            >
              <span className="text-[10px] font-bold">S</span>
            </button>
            <button
              onClick={() => handleSetTheme("light")}
              className={`h-7 w-7 rounded-md flex items-center justify-center transition-all ${
                theme === "light" ? t.themeBtnLight : t.btnGhost
              }`}
              title="Modo Claro"
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Alternar Tela Cheia */}
          <button
            onClick={toggleFullscreen}
            className={`h-8 w-8 rounded-lg hidden sm:flex items-center justify-center transition-colors ${t.btnGhost}`}
            title={isFullscreen ? "Sair da Tela Cheia" : "Tela Cheia"}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Link para Biblioteca */}
          <Link href={libraryHref}>
            <button
              className={`h-8 text-xs gap-1.5 px-2.5 rounded-lg border hidden xl:flex items-center font-medium transition-colors ${t.btnOutline}`}
              title="Ir para Biblioteca"
            >
              <Library className={`h-3.5 w-3.5 ${t.accent}`} />
              Biblioteca
            </button>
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
            <div className={`h-10 w-10 border-3 ${t.loadingRing} border-t-transparent rounded-full animate-spin`} />
            <span className={`text-sm font-semibold animate-pulse ${t.muted}`}>
              Carregando livro para leitura online...
            </span>
          </div>
        ) : viewMode === "native" && (nativeStreamUrl || blobUrl) ? (
          /* Visualizador Nativo (URL de mesma origem evita bloqueio de blob: PDF em iframe no Chrome/Edge) */
          <div className={`w-full h-full max-w-5xl rounded-2xl overflow-hidden shadow-2xl border flex flex-col ${t.headerFooter}`}>
            <iframe
              src={`${nativeStreamUrl || blobUrl}#page=${pageNumber}&view=FitH`}
              className="w-full h-full border-0 flex-1 min-h-[600px]"
              title={title}
            />
          </div>
        ) : blobUrl ? (
          /* Visualizador Interativo com Blob URL estável */
          <div className="relative flex flex-col items-center max-w-full pb-8">
            <div className={`rounded-xl overflow-hidden transition-all duration-300 ${t.pageRing}`}>
              <Document
                file={blobUrl}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                loading={
                  <div className="flex items-center justify-center p-12">
                    <div className={`h-8 w-8 border-2 ${t.loadingRing} border-t-transparent rounded-full animate-spin`} />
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
      <footer className={`h-8 border-t px-4 flex items-center justify-between text-[11px] z-30 shrink-0 backdrop-blur-md transition-colors duration-200 ${t.headerFooter}`}>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 font-medium">
            <Bookmark className={`h-3 w-3 ${t.accent}`} />
            <span className={t.accent}>{savedStatus}</span>
          </span>
          <span className={t.muted}>|</span>
          <span className={`text-[10px] hidden sm:inline ${t.muted}`}>
            Modo: {viewMode === "interactive" ? "Interativo" : "Nativo"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className={`hidden md:inline text-[10px] ${t.muted}`}>
            Navegue com as <strong>Setas do Teclado</strong> ou <strong>Espaço</strong>
          </span>
          {numPages && (
            <span className="font-mono font-semibold">
              {Math.round((pageNumber / numPages) * 100)}% lido
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
