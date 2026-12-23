"use client";

import { useState } from "react";
import Link from "next/link";
import {
  HelpCircle,
  NavArrowDown as ChevronDown,
  OpenBook as BookOpen,
  Cloud,
  ShieldCheck,
  SmartphoneDevice as Smartphone,
  Sparks as Sparkles,
  ArrowRight,
  BookStack as Library,
  MultiplePages as Layers,
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface FAQItem {
  question: string;
  answer: string;
  category: string;
}

const FAQS: FAQItem[] = [
  {
    category: "Leitura",
    question: "Como funciona a leitura de livros no navegador?",
    answer:
      "A Livraria Online possui um leitor web integrado de alta performance. Você pode abrir qualquer livro do catálogo diretamente no seu navegador, alternar entre modos de visualização (claro, escuro e sépia), ajustar o zoom e navegar pelas páginas com total conforto em qualquer dispositivo.",
  },
  {
    category: "Downloads",
    question: "Posso baixar os livros para ler no meu computador ou celular offline?",
    answer:
      "Sim! Todos os livros gratuitos e todos os títulos adquiridos na plataforma liberam o download instantâneo do arquivo original em formato PDF ou EPUB para você guardar onde quiser.",
  },
  {
    category: "Sincronização",
    question: "Como o meu progresso de leitura é salvo?",
    answer:
      "Ao ler qualquer livro conectado à sua conta, o sistema memoriza automaticamente a última página acessada e a porcentagem de conclusão. Ao retornar à sua 'Minha Biblioteca', basta um clique para continuar de onde você parou.",
  },
  {
    category: "Contas",
    question: "O cadastro para leitores é gratuito?",
    answer:
      "Sim! O cadastro de leitores é 100% gratuito. Ao criar sua conta, você pode salvar obras na sua estante pessoal, acompanhar seu progresso e acessar todos os títulos gratuitos do acervo.",
  },
  {
    category: "Gestão",
    question: "Como os administradores cadastram livros e personalizam a vitrine?",
    answer:
      "O sistema possui um portal exclusivo para administradores (/admin), onde é possível cadastrar novos livros com upload seguro de arquivos, criar novas categorias em tempo real e personalizar as imagens e textos dos banners do carrossel principal.",
  },
];

const FEATURES = [
  {
    icon: <BookOpen className="h-6 w-6 text-accent" />,
    title: "Leitor Digital Integrado",
    description:
      "Acesse seus livros em PDF e EPUB diretamente no navegador com interface limpa, tipografia clássica e múltiplos modos de leitura.",
  },
  {
    icon: <Cloud className="h-6 w-6 text-primary" />,
    title: "Sincronização Automática",
    description:
      "Seu progresso de leitura é guardado na nuvem. Comece a ler no computador e continue no celular de onde parou.",
  },
  {
    icon: <ShieldCheck className="h-6 w-6 text-accent" />,
    title: "Acesso Vitalício & Downloads",
    description:
      "Seus livros salvos e adquiridos permanecem na sua biblioteca pessoal para sempre, com opção de download a qualquer momento.",
  },
  {
    icon: <Smartphone className="h-6 w-6 text-primary" />,
    title: "Experiência Multiplataforma",
    description:
      "Design responsivo otimizado para desktop, tablets e smartphones com modo claro e modo escuro editorial balanceado.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Explore o Acervo",
    description: "Navegue pelo catálogo com filtros por temas, autores e valores.",
  },
  {
    step: "02",
    title: "Adicione à Sua Estante",
    description: "Salve títulos de seu interesse ou adquira livros premium com um clique.",
  },
  {
    step: "03",
    title: "Leia em Qualquer Lugar",
    description: "Abra o leitor web instantâneo ou faça o download para ler offline.",
  },
];

export function HomeSections() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  return (
    <div className="space-y-20 pt-10 border-t border-border/60">

      {/* ════════════════════════════════════
          SEÇÃO 1: RECURSOS DA PLATAFORMA
      ════════════════════════════════════ */}
      <section className="space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary text-primary border border-border text-xs font-sans font-medium">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Recursos Exclusivos
          </div>
          <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-foreground">
            Uma Experiência Pensada para Apaixonados por Leitura
          </h2>
          <p className="font-sans text-xs md:text-sm text-muted-foreground leading-relaxed">
            Combinamos a nobreza da tipografia editorial clássica com a conveniência da tecnologia digital moderna.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {FEATURES.map((feature, idx) => (
            <Card
              key={idx}
              className="p-6 rounded-2xl border-border bg-card hover:border-primary/40 hover:shadow-md transition-all duration-300 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="h-12 w-12 rounded-xl bg-secondary flex items-center justify-center border border-border">
                  {feature.icon}
                </div>
                <h3 className="font-display text-base font-bold text-foreground">
                  {feature.title}
                </h3>
                <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* ════════════════════════════════════
          SEÇÃO 2: COMO FUNCIONA EM 3 PASSOS
      ════════════════════════════════════ */}
      <section className="rounded-3xl bg-secondary/50 border border-border p-8 md:p-12">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground">
              Como Funciona a Livraria Online
            </h2>
            <p className="font-sans text-xs text-muted-foreground">
              Três passos simples para você mergulhar em grandes histórias
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((item, i) => (
              <div
                key={i}
                className="bg-card p-6 rounded-2xl border border-border space-y-3 relative overflow-hidden"
              >
                <div className="font-display text-3xl font-bold text-accent/40 leading-none">
                  {item.step}
                </div>
                <h3 className="font-display text-base font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════
          SEÇÃO 3: FAQ — PERGUNTAS FREQUENTES
      ════════════════════════════════════ */}
      <section className="space-y-10 max-w-4xl mx-auto">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary text-primary border border-border text-xs font-sans font-medium">
            <HelpCircle className="h-3.5 w-3.5 text-accent" />
            Tire Suas Dúvidas
          </div>
          <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-foreground">
            Perguntas Frequentes (FAQ)
          </h2>
          <p className="font-sans text-xs md:text-sm text-muted-foreground max-w-xl mx-auto">
            Tudo o que você precisa saber sobre como ler, adquirir livros e gerenciar sua biblioteca digital.
          </p>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <Card
                key={index}
                className={`overflow-hidden border-border transition-all duration-200 rounded-2xl bg-card ${
                  isOpen ? "border-primary/40 shadow-xs" : ""
                }`}
              >
                <button
                  onClick={() => toggleFaq(index)}
                  className="w-full px-6 py-4.5 flex items-center justify-between gap-4 text-left font-sans hover:bg-secondary/40 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="text-[10px] font-mono shrink-0 hidden sm:inline-flex">
                      {faq.category}
                    </Badge>
                    <span className="font-semibold text-sm text-foreground">
                      {faq.question}
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-primary" : ""
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-6 pb-5 pt-1 text-xs text-muted-foreground leading-relaxed font-sans border-t border-border/40 animate-fade-in bg-secondary/20">
                    {faq.answer}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </section>

      {/* ════════════════════════════════════
          SEÇÃO 4: CTA CONVITE FINAL
      ════════════════════════════════════ */}
      <section className="rounded-3xl bg-primary text-primary-foreground p-8 md:p-12 border border-primary/20 shadow-md text-center space-y-6">
        <div className="max-w-xl mx-auto space-y-3">
          <div className="flex justify-center mb-2">
            <img
              src="/images/1.jpeg"
              alt="Livraria Online"
              className="h-14 w-14 rounded-2xl object-cover shadow-md border border-primary-foreground/20"
            />
          </div>
          <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
            Pronto para expandir o seu conhecimento?
          </h2>
          <p className="font-sans text-xs md:text-sm text-primary-foreground/80 leading-relaxed">
            Crie sua conta de leitor gratuita hoje mesmo e tenha acesso a um catálogo completo com sincronização e leitura em qualquer dispositivo.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 font-sans">
          <Link href="/register">
            <Button
              size="lg"
              className="bg-accent text-accent-foreground hover:brightness-95 font-semibold text-xs h-11 px-6 shadow-sm gap-2"
            >
              Criar Conta Gratuita
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/catalogo">
            <Button
              size="lg"
              variant="outline"
              className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/15 text-xs h-11 px-6"
            >
              Explorar Catálogo
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
