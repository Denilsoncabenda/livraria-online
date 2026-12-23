import { UserSidebar } from "@/components/UserSidebar";
import { Footer } from "@/components/Footer";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col lg:flex-row min-h-screen w-full bg-background text-foreground">
      <UserSidebar />
      <div className="flex-1 flex flex-col min-w-0 w-full min-h-[calc(100vh-3.5rem)] lg:min-h-screen">
        <div className="flex-1 flex flex-col">{children}</div>
        <Footer />
      </div>
    </div>
  );
}
