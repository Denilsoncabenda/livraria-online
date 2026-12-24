"use client";

import { usePathname } from "next/navigation";
import { ThemeToggleButton } from "@/components/navigation/HeaderControls";

export function AdminAuthNavbar() {
  const pathname = usePathname();
  if (pathname !== "/admin/login" && pathname !== "/admin/register") return null;

  return (
    <header className="relative z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(var(--header-bg))] text-[hsl(var(--header-text))]">
      <div className="flex h-16 w-full items-center justify-end px-3 sm:px-6 lg:px-8">
        <ThemeToggleButton />
      </div>
    </header>
  );
}
