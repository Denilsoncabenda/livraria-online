import { AdminAuthNavbar } from "@/components/admin/AdminAuthNavbar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AdminAuthNavbar />
      {children}
    </>
  );
}
