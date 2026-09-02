import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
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
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  const userName = (session.user as any).name || "Admin";

  return (
    <div className="flex flex-col lg:flex-row min-h-screen w-full bg-background text-foreground">
      <AdminSidebar userName={userName} />
      <div className="flex-1 flex flex-col min-w-0 w-full min-h-[calc(100vh-3.5rem)] lg:min-h-screen overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
