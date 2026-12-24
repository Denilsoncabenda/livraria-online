import { Navbar } from "@/components/Navbar";

export default function AuthenticationLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      {children}
    </>
  );
}
