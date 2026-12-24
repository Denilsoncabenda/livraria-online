import type { ReactNode } from "react";

export function AuthenticatedLayout({
  sidebar,
  navbar,
  children,
}: {
  sidebar: ReactNode;
  navbar: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {sidebar}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {navbar}
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}
