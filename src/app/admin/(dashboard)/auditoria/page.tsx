export const dynamic = "force-dynamic";
import { getCachedSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminAuditView } from "@/components/admin/AdminAuditView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Logs do Sistema | Painel Admin",
  description: "Rastreio completo de ações administrativas e eventos de segurança",
};

export const revalidate = 0;

export default async function AdminAuditoriaPage() {
  const session = await getCachedSession();

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full">
      <AdminAuditView />
    </main>
  );
}
