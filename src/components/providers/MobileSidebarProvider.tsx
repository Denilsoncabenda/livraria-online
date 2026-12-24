"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

interface MobileSidebarContextValue {
  isOpen: boolean;
  isCollapsed: boolean;
  toggle: () => void;
  toggleCollapsed: () => void;
  close: () => void;
}

const MobileSidebarContext = createContext<MobileSidebarContextValue | null>(null);

export function MobileSidebarProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const toggle = useCallback(() => setIsOpen((open) => !open), []);
  const toggleCollapsed = useCallback(() => setIsCollapsed((collapsed) => !collapsed), []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo(
    () => ({ isOpen, isCollapsed, toggle, toggleCollapsed, close }),
    [close, isCollapsed, isOpen, toggle, toggleCollapsed],
  );

  return <MobileSidebarContext.Provider value={value}>{children}</MobileSidebarContext.Provider>;
}

export function useMobileSidebar() {
  const context = useContext(MobileSidebarContext);
  if (!context) throw new Error("useMobileSidebar deve ser usado dentro de MobileSidebarProvider.");
  return context;
}
