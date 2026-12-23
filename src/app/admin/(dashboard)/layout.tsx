import { getCachedSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Painel Editorial Admin | Livraria Online",
  description: "Painel de gestão editorial e métricas da Livraria Online",
};

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCachedSession();

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  const userName = (session.user as any).name || "Admin";

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] w-full flex-col bg-background text-foreground lg:min-h-[calc(100vh-4rem)] lg:flex-row">
      <AdminSidebar userName={userName} />
      <div className="flex min-h-[calc(100vh-3.5rem)] w-full min-w-0 flex-1 flex-col overflow-y-auto lg:min-h-[calc(100vh-4rem)]">
        {children}
      </div>
    </div>
  );
}
