"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { NavItem } from "epubjs";
import { NavArrowLeft, NavArrowRight, WarningCircle } from "iconoir-react";
import { Button } from "@/components/ui/button";

type ReaderTheme = "dark" | "sepia" | "light";

interface EpubReaderProps {
  bookData: ArrayBuffer;
  initialChapter: number;
  theme: ReaderTheme;
  onProgress?: (chapter: number) => void;
  onError: (error: Error, kind: "format" | "render") => void;
}

interface Chapter {
  href: string;
  label: string;
  depth: number;
}

const EPUB_THEME: Record<ReaderTheme, { color: string; background: string }> = {
  dark: { color: "#e2e8f0", background: "#020617" },
  sepia: { color: "#4a3b2c", background: "#f4ebd0" },
  light: { color: "#0f172a", background: "#ffffff" },
};

function flattenNavigation(items: NavItem[], depth = 0): Chapter[] {
  return items.flatMap((item) => [
    ...(item.href ? [{ href: item.href, label: item.label || "Secção", depth }] : []),
    ...flattenNavigation(item.subitems || [], depth + 1),
  ]);
}

function getSpineChapters(items: Array<{ href?: string; idref?: string }>): Chapter[] {
  return items.flatMap((item, index) =>
    item.href
      ? [{ href: item.href, label: item.idref || `Secção ${index + 1}`, depth: 0 }]
      : [],
  );
}

function normalizeHref(href: string | undefined): string {
  return (href || "").split("#")[0].split("?")[0];
}

function applyReaderTheme(rendition: any, theme: { color: string; background: string }) {
  rendition.themes.default({
    body: {
      color: theme.color,
      "background-color": theme.background,
      "font-family": "Georgia, serif",
      "line-height": "1.65",
      margin: "0 auto",
      padding: "1rem",
    },
    img: { "max-width": "100%", height: "auto" },
    svg: { "max-width": "100%" },
    table: { "max-width": "100%" },
  });
}

export function EpubReader({
  bookData,
  initialChapter,
  theme,
  onProgress,
  onError,
}: EpubReaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const renditionRef = useRef<any>(null);
  const chaptersRef = useRef<Chapter[]>([]);
  const selectedTheme = useMemo(() => EPUB_THEME[theme], [theme]);
  const selectedThemeRef = useRef(selectedTheme);
  selectedThemeRef.current = selectedTheme;
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [currentChapter, setCurrentChapter] = useState(0);
  const [loading, setLoading] = useState(true);
  const [navigationBusy, setNavigationBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    let book: any;
    let rendition: any;
    let resizeObserver: ResizeObserver | undefined;

    const mountBook = async () => {
      if (!containerRef.current) return;
      setLoading(true);
      setLocalError(null);

      try {
        const { default: ePub } = await import("epubjs");
        if (disposed) return;

        book = ePub(bookData);
        await book.ready;
        const navigation = await book.loaded.navigation;
        const spine = await book.loaded.spine;
        if (disposed || !containerRef.current) return;

        const bookChapters = flattenNavigation(navigation.toc || []);
        const availableChapters = bookChapters.length
          ? bookChapters
          : getSpineChapters(spine || []);
        if (availableChapters.length === 0) {
          throw new Error("O EPUB não contém capítulos navegáveis.");
        }
        chaptersRef.current = availableChapters;
        setChapters(availableChapters);

        rendition = book.renderTo(containerRef.current, {
          width: "100%",
          height: "100%",
          flow: "paginated",
          spread: "none",
          allowScriptedContent: false,
        });
        renditionRef.current = rendition;

        applyReaderTheme(rendition, selectedThemeRef.current);

        const onRelocated = (location: any) => {
          const href = normalizeHref(location?.start?.href);
          const foundIndex = chaptersRef.current.findIndex(
            (chapter) => normalizeHref(chapter.href) === href,
          );
          const chapterIndex = foundIndex >= 0
            ? foundIndex
            : Math.min(chaptersRef.current.length - 1, Math.max(0, location?.start?.index || 0));
          setCurrentChapter(chapterIndex);
          onProgress?.(chapterIndex + 1);
        };
        rendition.on("relocated", onRelocated);

        const targetIndex = Math.max(
          0,
          Math.min(availableChapters.length - 1, Math.max(1, initialChapter) - 1),
        );
        try {
          await rendition.display(availableChapters[targetIndex].href);
        } catch (error) {
          onError(error instanceof Error ? error : new Error(String(error)), "render");
          return;
        }
        if (disposed) return;

        const container = containerRef.current;
        if (container && typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver(([entry]) => {
            if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
              rendition.resize(entry.contentRect.width, entry.contentRect.height);
            }
          });
          resizeObserver.observe(container);
        }
        setLoading(false);
      } catch (error) {
        const normalized = error instanceof Error ? error : new Error(String(error));
        if (!disposed) {
          setLocalError(normalized.message);
          onError(normalized, "format");
        }
      }
    };

    void mountBook();
    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      rendition?.destroy();
      book?.destroy();
      renditionRef.current = null;
    };
  }, [bookData, initialChapter, onError, onProgress]);

  useEffect(() => {
    if (renditionRef.current) applyReaderTheme(renditionRef.current, selectedTheme);
  }, [selectedTheme]);

  const displayChapter = useCallback(
    async (index: number) => {
      const rendition = renditionRef.current;
      const chapter = chaptersRef.current[index];
      if (!rendition || !chapter || navigationBusy) return;
      setNavigationBusy(true);
      try {
        await rendition.display(chapter.href);
        setCurrentChapter(index);
        onProgress?.(index + 1);
      } catch (error) {
        onError(error instanceof Error ? error : new Error(String(error)), "render");
      } finally {
        setNavigationBusy(false);
      }
    },
    [navigationBusy, onError, onProgress],
  );

  const turnPage = useCallback(
    async (direction: "prev" | "next") => {
      const rendition = renditionRef.current;
      if (!rendition || navigationBusy) return;
      setNavigationBusy(true);
      try {
        await rendition[direction]();
      } catch (error) {
        onError(error instanceof Error ? error : new Error(String(error)), "render");
      } finally {
        setNavigationBusy(false);
      }
    },
    [navigationBusy, onError],
  );

  return (
    <section
      className="flex h-full min-h-[360px] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
      style={{ backgroundColor: selectedTheme.background, color: selectedTheme.color }}
      aria-label="Leitor EPUB"
      data-testid="epub-reader"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/15 px-3 py-2 sm:px-4">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-xs sm:text-sm">
          <span className="shrink-0 font-semibold">Capítulo</span>
          <select
            aria-label="Escolher capítulo"
            className="min-w-0 max-w-full flex-1 rounded-md border border-current/20 bg-transparent px-2 py-1.5"
            value={currentChapter}
            disabled={loading || chapters.length === 0 || navigationBusy}
            onChange={(event) => void displayChapter(Number(event.target.value))}
          >
            {chapters.map((chapter, index) => (
              <option key={`${chapter.href}-${index}`} value={index}>
                {`${"　".repeat(Math.min(chapter.depth, 4))}${chapter.label}`}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Página anterior"
            disabled={loading || navigationBusy}
            onClick={() => void turnPage("prev")}
          >
            <NavArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Anterior</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Página seguinte"
            disabled={loading || navigationBusy}
            onClick={() => void turnPage("next")}
          >
            <span className="hidden sm:inline">Seguinte</span>
            <NavArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden p-2 sm:p-4">
        <div ref={containerRef} className="h-full min-h-[320px] w-full" />
        {(loading || navigationBusy) && (
          <div className="absolute inset-0 flex items-center justify-center bg-inherit/90">
            <span className="animate-pulse text-sm font-medium">{loading ? "A abrir o EPUB…" : "A mudar de secção…"}</span>
          </div>
        )}
        {localError && (
          <div className="absolute inset-0 flex items-center justify-center bg-inherit p-6">
            <div role="alert" className="max-w-md text-center">
              <WarningCircle className="mx-auto mb-3 h-8 w-8 text-destructive" />
              <h2 className="font-semibold">Não foi possível abrir o EPUB</h2>
              <p className="mt-2 break-words text-sm opacity-80">{localError}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
