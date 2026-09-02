export interface HeroSlide {
  id: string;
  eyebrow: string;
  headline: string;
  sub: string;
  imageUrl?: string | null;
  stat1: { value: string; label: string };
  stat2: { value: string; label: string };
}

export const DEFAULT_SLIDES: HeroSlide[] = [
  {
    id: "slide-1",
    eyebrow: "Catálogo Digital Exclusivo",
    headline: "Descubra mundos extraordinários e expanda o seu conhecimento.",
    sub: "Acesse livros completos em PDF, leia directamente no navegador e sincronize o progresso na sua biblioteca pessoal.",
    imageUrl: null,
    stat1: { value: "PDF & EPUB", label: "Formatos Aceitos" },
    stat2: { value: "100%", label: "Leitura Online" },
  },
  {
    id: "slide-2",
    eyebrow: "Biblioteca Pessoal",
    headline: "Guarde os seus livros favoritos e continue de onde parou.",
    sub: "O seu progresso de leitura é guardado automaticamente. Retome em qualquer dispositivo a qualquer momento.",
    imageUrl: null,
    stat1: { value: "Grátis", label: "Livros Gratuitos" },
    stat2: { value: "Seguro", label: "Acesso Autenticado" },
  },
  {
    id: "slide-3",
    eyebrow: "Leitura Premium",
    headline: "Uma experiência de leitura elegante, directamente no navegador.",
    sub: "Modo escuro, modo sépia, zoom, navegação por teclado e sincronização contínua.",
    imageUrl: null,
    stat1: { value: "3 Temas", label: "Modos de Leitura" },
    stat2: { value: "Download", label: "Disponível" },
  },
];
