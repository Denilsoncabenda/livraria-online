"use client";

import { usePathname } from "next/navigation";
import { AuthenticatedHeaderActions, SidebarControlButton } from "@/components/navigation/HeaderControls";

export function UserNavbar({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();
  if (pathname.startsWith("/ler/")) return null;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(var(--header-bg))] text-[hsl(var(--header-text))] shadow-petroleum-sm">
      <div className="flex h-16 w-full items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
        <SidebarControlButton />
        <AuthenticatedHeaderActions isAdmin={isAdmin} />
      </div>
    </header>
  );
}
