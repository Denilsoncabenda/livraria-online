import { getCachedSession } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { UserNavbar } from "@/components/UserNavbar";
import { UserSidebar } from "@/components/UserSidebar";
import { Footer } from "@/components/Footer";
import { AuthenticatedLayout } from "@/components/navigation/AuthenticatedLayout";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCachedSession();
  const isAuthenticated = Boolean(session?.user);
  const isAdmin = (session?.user as any)?.role === "ADMIN";

  if (isAuthenticated) {
    return (
      <AuthenticatedLayout
        sidebar={<UserSidebar isAdmin={isAdmin} />}
        navbar={<UserNavbar isAdmin={isAdmin} />}
      >
        <div className="flex min-h-[calc(100vh-4rem)] flex-col">
          <div className="flex-1 flex flex-col">{children}</div>
          <Footer />
        </div>
      </AuthenticatedLayout>
    );
  }

  return (
    <>
      <Navbar />
      <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-background text-foreground">
        <div className="flex-1 flex flex-col">{children}</div>
        <Footer />
      </div>
    </>
  );
}
