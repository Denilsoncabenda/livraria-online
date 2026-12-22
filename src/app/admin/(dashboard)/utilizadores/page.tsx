export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { AdminUsersView } from "@/components/admin/AdminUsersView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gestão de Utilizadores | Painel Admin",
  description: "Gerencie leitores, administradores, estados de conta e actividade na plataforma",
};

export const revalidate = 0;

export default async function AdminUtilizadoresPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  const currentAdminId = (session.user as any).id as string;

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-foreground">
          Gestão de Utilizadores
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground font-sans mt-1">
          Consulte leitores e administradores, acompanhe livros associados, active/desactive contas e gira permissões
        </p>
      </div>

      <AdminUsersView currentAdminId={currentAdminId} />
    </main>
  );
}
