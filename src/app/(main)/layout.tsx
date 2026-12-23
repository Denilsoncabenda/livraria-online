import { UserSidebar } from "@/components/UserSidebar";
import { Footer } from "@/components/Footer";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] w-full flex-col bg-background text-foreground lg:min-h-[calc(100vh-4rem)] lg:flex-row">
      <UserSidebar />
      <div className="flex min-h-[calc(100vh-3.5rem)] w-full min-w-0 flex-1 flex-col lg:min-h-[calc(100vh-4rem)]">
        <div className="flex-1 flex flex-col">{children}</div>
        <Footer />
      </div>
    </div>
  );
}
