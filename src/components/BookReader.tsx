"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { Document, Page, pdfjs } from "react-pdf";
import { EpubReader } from "@/components/EpubReader";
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
type ReaderErrorKind = "access" | "load" | "format" | "render";

interface ReaderErrorInfo {
  message: string;
  code?: number;
  kind: ReaderErrorKind;
}

interface DownloadProgress {
  loaded: number;
  total: number;
}

class ReaderRequestError extends Error {
  constructor(message: string, readonly status?: number, readonly kind: ReaderErrorKind = "load") {
    super(message);
    this.name = "ReaderRequestError";
  }
}

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return `${(value / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

async function readResponseArrayBuffer(
  response: Response,
  onProgress: (progress: DownloadProgress) => void,
): Promise<ArrayBuffer> {
  const total = Number(response.headers.get("content-length")) || 0;
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    onProgress({ loaded: buffer.byteLength, total: total || buffer.byteLength });
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress({ loaded, total });
    }
  }

  const result = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result.buffer;
}

function hasEpubZipHeader(data: Uint8Array): boolean {
  return data.length >= 4 && data[0] === 0x50 && data[1] === 0x4b && data[2] === 0x03 && data[3] === 0x04;
}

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
  const [pdfStreamUrl, setPdfStreamUrl] = useState<string | null>(null);
  const [epubData, setEpubData] = useState<ArrayBuffer | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorInfo, setErrorInfo] = useState<ReaderErrorInfo | null>(null);
  const [epubDownloadProgress, setEpubDownloadProgress] = useState<DownloadProgress | null>(null);
  const [pdfLoadProgress, setPdfLoadProgress] = useState<DownloadProgress | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const requestGenerationRef = useRef(0);

  const t = THEME_STYLES[theme];
  const libraryHref = backUrl?.startsWith("/admin") ? "/admin/biblioteca" : "/biblioteca";

  const handleSetTheme = (newTheme: ReaderTheme) => {
    setTheme(newTheme);
    if (typeof window !== "undefined") {
      localStorage.setItem("livraria-reader-theme", newTheme);
    }
  };

  // PDFs ficam no stream autenticado para o PDF.js poder pedir intervalos (Range).
  // EPUBs são lidos pelo mesmo endpoint protegido e entregues ao epub.js como bytes.
  const fetchBookFile = useCallback(async () => {
    const generation = ++requestGenerationRef.current;
    setLoading(true);
    setErrorInfo(null);
    setPdfStreamUrl(null);
    setEpubData(null);
    setEpubDownloadProgress(null);
    setPdfLoadProgress(null);

    try {
      const authenticatedStreamUrl = `/api/livros/${bookId}/stream`;
      if (format === "PDF") {
        setPdfStreamUrl(authenticatedStreamUrl);
        setLoading(false);
        return;
      }

      const tokenRes = await fetch(`/api/livros/${bookId}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        credentials: "include",
      });
      if (!tokenRes.ok) {
        let message = "Não foi possível validar a permissão de leitura.";
        try {
          const body = await tokenRes.json();
          message = body.erro || message;
        } catch {}
        const kind: ReaderErrorKind = tokenRes.status === 401 || tokenRes.status === 403 ? "access" : "load";
        throw new ReaderRequestError(message, tokenRes.status, kind);
      }
      const tokenData = await tokenRes.json();
      if (typeof tokenData.token !== "string" || !tokenData.token) {
        throw new ReaderRequestError("O servidor não devolveu um token de leitura válido.");
      }

      const streamUrl = `${authenticatedStreamUrl}?token=${encodeURIComponent(tokenData.token)}`;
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
        const kind: ReaderErrorKind = res.status === 401 || res.status === 403 ? "access" : "load";
        throw new ReaderRequestError(errorMsg, res.status, kind);
      }

      const responseType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (responseType !== "application/epub+zip") {
        throw new ReaderRequestError(
          `Formato EPUB inválido: o stream respondeu com Content-Type ${responseType || "ausente"}.`,
          undefined,
          "format",
        );
      }

      const buffer = await readResponseArrayBuffer(res, setEpubDownloadProgress);
      if (generation !== requestGenerationRef.current) return;
      if (!hasEpubZipHeader(new Uint8Array(buffer))) {
        throw new ReaderRequestError("O conteúdo recebido não tem uma assinatura ZIP EPUB válida.", undefined, "format");
      }
      setEpubData(buffer);
      setLoading(false);
    } catch (err: any) {
      if (generation !== requestGenerationRef.current) return;
      const normalized = err instanceof Error ? err : new Error(String(err));
      console.error("Erro ao carregar o livro:", normalized);
      const status = err instanceof ReaderRequestError ? err.status : undefined;
      const kind = err instanceof ReaderRequestError ? err.kind : "load";
      setErrorInfo({ message: normalized.message || "Falha na conexão ao carregar o livro.", code: status, kind });
      setLoading(false);
    }
  }, [bookId, format]);

  useEffect(() => {
    void fetchBookFile();
    return () => {
      requestGenerationRef.current += 1;
    };
  }, [fetchBookFile]);

  const pdfFile = useMemo(
    () => (pdfStreamUrl ? { url: pdfStreamUrl, withCredentials: true } : null),
    [pdfStreamUrl],
  );

  // Callback de sucesso ao carregar o documento com react-pdf
  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setPdfLoadProgress(null);
    setLoading(false);
    if (pageNumber > numPages) {
      setPageNumber(1);
      setInputPage("1");
    }
  };

  const onDocumentLoadError = (error: Error & { status?: number }) => {
    const message = error?.message || String(error);
    const codeMatch = message.match(/\b(401|403|404)\b/);
    const code = error?.status || (codeMatch ? Number(codeMatch[1]) : undefined);
    const invalidPdf =
      error?.name === "InvalidPDFException" ||
      error?.name === "FormatError" ||
      /invalid pdf|pdf header|invalidpdfexception|formaterror|xref/i.test(message);
    const kind: ReaderErrorKind =
      code === 401 || code === 403
        ? "access"
        : invalidPdf
          ? "format"
          : "load";
    setPdfLoadProgress(null);
    setErrorInfo({ message, code, kind });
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

  const handleEpubError = useCallback(
    (error: Error, kind: "format" | "render") => {
      setErrorInfo({ message: error.message || String(error), kind });
    },
    [],
  );

  const handleEpubProgress = useCallback(
    (chapter: number) => saveProgress(chapter),
    [saveProgress],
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
    const errorTitle =
      errorInfo.kind === "access"
        ? "Acesso Restrito"
        : errorInfo.kind === "format"
          ? "Formato Inválido"
          : errorInfo.kind === "render"
            ? "Falha ao Apresentar o Livro"
            : "Falha ao Carregar o Livro";
    return (
      <div className={`flex flex-col h-screen w-screen items-center justify-center p-6 ${t.root}`}>
        <div className={`max-w-md w-full p-8 rounded-3xl border shadow-2xl text-center space-y-6 ${t.headerFooter}`}>
          <div className="h-16 w-16 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            {errorInfo.kind === "access" ? <Lock className="h-8 w-8" /> : <AlertCircle className="h-8 w-8" />}
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold">{errorTitle}</h2>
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
        {format === "PDF" && viewMode === "interactive" && !loading && (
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
          {format === "PDF" && (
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
          )}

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
              {format === "EPUB" && epubDownloadProgress
                ? `A transferir EPUB: ${formatBytes(epubDownloadProgress.loaded)}${epubDownloadProgress.total ? ` / ${formatBytes(epubDownloadProgress.total)}` : ""}`
                : "A preparar livro para leitura online…"}
            </span>
            {format === "EPUB" && epubDownloadProgress?.total ? (
              <progress
                className="w-64 accent-indigo-500"
                max={epubDownloadProgress.total}
                value={epubDownloadProgress.loaded}
                aria-label="Progresso da transferência EPUB"
              />
            ) : null}
          </div>
        ) : format === "PDF" && viewMode === "native" && pdfStreamUrl ? (
          /* Visualizador Nativo (URL de mesma origem evita bloqueio de blob: PDF em iframe no Chrome/Edge) */
          <div className={`w-full h-full max-w-5xl rounded-2xl overflow-hidden shadow-2xl border flex flex-col ${t.headerFooter}`}>
            <iframe
              src={`${pdfStreamUrl}#page=${pageNumber}&view=FitH`}
              className="w-full h-full border-0 flex-1 min-h-[600px]"
              title={title}
            />
          </div>
        ) : format === "PDF" && pdfFile ? (
          /* PDF.js lê o endpoint protegido directamente; as requisições Range são reautorizadas no servidor. */
          <div className="relative flex flex-col items-center max-w-full pb-8">
            <div className={`rounded-xl overflow-hidden transition-all duration-300 ${t.pageRing}`}>
              <Document
                file={pdfFile}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                onLoadProgress={({ loaded, total }) => setPdfLoadProgress({ loaded, total })}
                loading={
                  <div className="flex items-center justify-center p-12">
                    <div className="flex flex-col items-center gap-3">
                      <div className={`h-8 w-8 border-2 ${t.loadingRing} border-t-transparent rounded-full animate-spin`} />
                      <span className={`text-xs ${t.muted}`}>
                        {pdfLoadProgress?.total
                          ? `A carregar ${formatBytes(pdfLoadProgress.loaded)} de ${formatBytes(pdfLoadProgress.total)}`
                          : "A carregar documento PDF…"}
                      </span>
                      {pdfLoadProgress?.total ? (
                        <progress
                          className="w-56 accent-indigo-500"
                          max={pdfLoadProgress.total}
                          value={pdfLoadProgress.loaded}
                          aria-label="Progresso do PDF"
                        />
                      ) : null}
                    </div>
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
                  onRenderError={(error) => {
                    setErrorInfo({
                      message: error.message || String(error),
                      kind: "render",
                    });
                  }}
                />
              </Document>
            </div>
          </div>
        ) : format === "EPUB" && epubData ? (
          <EpubReader
            bookData={epubData}
            initialChapter={initialPage}
            theme={theme}
            onProgress={handleEpubProgress}
            onError={handleEpubError}
          />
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
