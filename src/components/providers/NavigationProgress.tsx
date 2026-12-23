"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const activeRef = useRef(false);
  const trickleTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (trickleTimerRef.current !== null) {
      window.clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const complete = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimers();
    setProgress(100);

    finishTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      resetTimerRef.current = window.setTimeout(() => {
        setProgress(0);
      }, 220);
    }, 180);
  }, [clearTimers]);

  const start = useCallback(() => {
    clearTimers();
    activeRef.current = true;
    setVisible(true);
    setProgress((prev) => (prev > 12 && prev < 90 ? prev : 14));

    trickleTimerRef.current = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 88) return prev;
        const step = Math.max(1.5, (90 - prev) * 0.14);
        return Math.min(88, prev + step);
      });
    }, 180);

    // Safety timeout prevents stuck indicator if a navigation is aborted or fails
    safetyTimerRef.current = window.setTimeout(() => {
      complete();
    }, 12000);
  }, [clearTimers, complete]);

  // Complete navigation whenever the route or query string settles
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;
  const lastRouteKeyRef = useRef(routeKey);

  useEffect(() => {
    if (lastRouteKeyRef.current !== routeKey) {
      lastRouteKeyRef.current = routeKey;
      complete();
    }
  }, [routeKey, complete]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      if (anchor.hasAttribute("download")) return;
      if (anchor.target && anchor.target !== "_self") return;

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:") ||
        rawHref.startsWith("blob:") ||
        rawHref.startsWith("data:")
      ) {
        return;
      }

      let targetUrl: URL;
      try {
        targetUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (targetUrl.origin !== window.location.origin) return;

      // Same path & query (e.g. hash-only navigation or clicking current active link)
      if (
        targetUrl.pathname === window.location.pathname &&
        targetUrl.search === window.location.search
      ) {
        return;
      }

      start();
    };

    const handlePopState = () => {
      start();
    };

    const originalPushState = window.history.pushState.bind(window.history);
    const originalReplaceState = window.history.replaceState.bind(window.history);

    window.history.pushState = function (...args) {
      const nextUrl = args[2];
      if (typeof nextUrl === "string" || nextUrl instanceof URL) {
        try {
          const parsed = new URL(String(nextUrl), window.location.href);
          if (
            parsed.origin === window.location.origin &&
            (parsed.pathname !== window.location.pathname ||
              parsed.search !== window.location.search)
          ) {
            start();
          }
        } catch {
          // Ignore invalid URLs
        }
      }
      return originalPushState(...args);
    };

    window.history.replaceState = function (...args) {
      const nextUrl = args[2];
      if (typeof nextUrl === "string" || nextUrl instanceof URL) {
        try {
          const parsed = new URL(String(nextUrl), window.location.href);
          if (
            parsed.origin === window.location.origin &&
            (parsed.pathname !== window.location.pathname ||
              parsed.search !== window.location.search)
          ) {
            start();
          }
        } catch {
          // Ignore invalid URLs
        }
      }
      return originalReplaceState(...args);
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;
      clearTimers();
    };
  }, [start, clearTimers]);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[9999] h-[3px] pointer-events-none transition-opacity duration-200"
      style={{ opacity: visible ? 1 : 0 }}
    >
      <div
        className="h-full transition-[width] duration-200 ease-out"
        style={{
          width: `${progress}%`,
          background:
            "linear-gradient(90deg, hsl(var(--primary)) 0%, hsl(var(--primary)) 72%, hsl(var(--accent)) 100%)",
          boxShadow: "0 0 10px hsl(var(--accent) / 0.45)",
        }}
      />
    </div>
  );
}
