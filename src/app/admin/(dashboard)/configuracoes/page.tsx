export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getStoredBanners } from "@/lib/banners";
import { getStoredSettings } from "@/lib/settings";
import { AdminSettingsView } from "@/components/admin/AdminSettingsView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Configurações & Vitrine | Painel Admin",
};

export const revalidate = 0;

export default async function AdminConfiguracoesPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  const heroSlides = await getStoredBanners();
  const settings = await getStoredSettings();

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-foreground">Configurações &amp; Vitrine</h1>
        <p className="text-xs sm:text-sm text-muted-foreground font-sans mt-1">
          Gerencie os banners em destaque da vitrine principal e personalize as opções da loja digital
        </p>
      </div>

      <AdminSettingsView initialSlides={heroSlides} initialSettings={settings} />
    </main>
  );
}
