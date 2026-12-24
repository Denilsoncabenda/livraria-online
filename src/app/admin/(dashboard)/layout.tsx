import { getCachedSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminNavbar } from "@/components/admin/AdminNavbar";
import { AuthenticatedLayout } from "@/components/navigation/AuthenticatedLayout";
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

  return (
    <AuthenticatedLayout sidebar={<AdminSidebar />} navbar={<AdminNavbar />}>
      {children}
    </AuthenticatedLayout>
  );
}
