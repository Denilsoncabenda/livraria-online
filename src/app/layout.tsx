import "./globals.css";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { SettingsProvider } from "@/components/providers/SettingsProvider";
import { NavigationProgress } from "@/components/providers/NavigationProgress";
import { MobileSidebarProvider } from "@/components/providers/MobileSidebarProvider";
import { Navbar } from "@/components/Navbar";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "Livraria Online - Leia, Compre e Baixe Livros Digitais",
  description:
    "Explore nosso catálogo completo de livros em PDF. Leia online em qualquer dispositivo, salve na sua biblioteca pessoal e faça download quando quiser.",
  keywords: "livros online, leitor de pdf, biblioteca digital, ebooks, ler livros",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/*
          Fontes da identidade editorial:
            Lora      → Marca / Títulos (display)
            Inter     → Interface / UI  (body)
            Literata  → Corpo do Leitor (reader)
        */}
        <link
          href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Inter:wght@300;400;500;600;700;800&family=Literata:ital,opsz,wght@0,7..72,300;0,7..72,400;0,7..72,500;0,7..72,600;1,7..72,400;1,7..72,500&display=swap"
          rel="stylesheet"
        />
        {/* Script inline anti-flash: aplica dark antes do React hidratar */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('livraria-theme');var d=window.matchMedia('(prefers-color-scheme: dark)').matches;if((s||( d?'dark':'light'))==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col bg-background text-foreground transition-colors duration-300" style={{ fontFamily: "var(--font-body, 'Inter', sans-serif)" }}>
        <AuthProvider>
          <ThemeProvider>
            <SettingsProvider>
              <MobileSidebarProvider>
                <Navbar />
                <Suspense fallback={null}>
                  <NavigationProgress />
                </Suspense>
                <div className="flex-1 flex flex-col">{children}</div>
                <Toaster position="top-right" closeButton />
              </MobileSidebarProvider>
            </SettingsProvider>
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
