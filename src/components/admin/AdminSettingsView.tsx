"use client";

import { useState, useRef } from "react";
import {
  ControlSlider as Sliders,
  Sparks as Sparkles,
  FloppyDisk as Save,
  PlusCircle,
  Trash as Trash2,
  MediaImage as ImageIcon,
  CloudUpload as UploadCloud,
  Xmark as X,
  Check,
  Shop as Store,
  SunLight as Sun,
  HalfMoon as Moon,
  Palette,
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  isDirectBlobUploadEnabled,
  uploadAdminFile,
  verifyAdminBlobUpload,
} from "@/lib/blob-upload";
import { HeroSlide } from "@/lib/types/banners";
import { PlatformSettings, DEFAULT_SETTINGS } from "@/lib/types/settings";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useSettings } from "@/components/providers/SettingsProvider";

interface AdminSettingsViewProps {
  initialSlides: HeroSlide[];
  initialSettings?: PlatformSettings;
}

export function AdminSettingsView({ initialSlides, initialSettings }: AdminSettingsViewProps) {
  const { theme, setTheme } = useTheme();
  const { refresh: refreshSettings } = useSettings();
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(initialSlides);
  const [savingBanners, setSavingBanners] = useState(false);
  const [uploadingBannerIdx, setUploadingBannerIdx] = useState<number | null>(null);
  const [previewIdx, setPreviewIdx] = useState(0);

  // ── Configurações da Loja ──
  const [storeName, setStoreName] = useState(initialSettings?.storeName ?? DEFAULT_SETTINGS.storeName);
  const [currencySymbol, setCurrencySymbol] = useState(initialSettings?.currencySymbol ?? DEFAULT_SETTINGS.currencySymbol);
  const [catalogPublic, setCatalogPublic] = useState(initialSettings?.catalogPublic ?? DEFAULT_SETTINGS.catalogPublic);
  const [savingSettings, setSavingSettings] = useState(false);

  // Manipular campo de um slide específico
  const updateSlideField = (index: number, field: keyof HeroSlide, value: any) => {
    setHeroSlides((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const updateSlideStat = (
    index: number,
    statKey: "stat1" | "stat2",
    field: "value" | "label",
    val: string
  ) => {
    setHeroSlides((prev) => {
      const updated = [...prev];
      const currentStat = updated[index][statKey] || { value: "", label: "" };
      updated[index] = {
        ...updated[index],
        [statKey]: { ...currentStat, [field]: val },
      };
      return updated;
    });
  };

  // Upload direto de imagem para o banner
  const handleBannerImageUpload = async (index: number, file: File | null) => {
    if (!file) return;

    setUploadingBannerIdx(index);
    try {
      if (await isDirectBlobUploadEnabled()) {
        const imageUrl = await uploadAdminFile(file, "cover");
        await verifyAdminBlobUpload(imageUrl, "cover");
        updateSlideField(index, "imageUrl", imageUrl);
        toast.success("Imagem do banner carregada com sucesso!", {
          description: "Lembre-se de clicar em 'Salvar Alterações' para publicar.",
        });
        return;
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", "cover"); // Salva na pasta pública /uploads

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.erro || "Falha no upload da imagem");
      }

      updateSlideField(index, "imageUrl", data.fileUrl);
      toast.success("Imagem do banner carregada com sucesso!", {
        description: "Lembre-se de clicar em 'Salvar Alterações' para publicar.",
      });
    } catch (err: any) {
      toast.error("Erro ao enviar imagem", {
        description: err.message || "Verifique o formato do arquivo e tente novamente.",
      });
    } finally {
      setUploadingBannerIdx(null);
    }
  };

  const handleRemoveBannerImage = (index: number) => {
    updateSlideField(index, "imageUrl", null);
    toast.info("Imagem do banner removida.");
  };

  const handleAddSlide = () => {
    const newSlide: HeroSlide = {
      id: `slide-${Date.now()}`,
      eyebrow: "Novo Destaque Editorial",
      headline: "Título Chamativo para a Vitrine",
      sub: "Subtítulo explicando o conteúdo e as vantagens da nossa biblioteca digital.",
      imageUrl: null,
      stat1: { value: "Digital", label: "Acesso Imediato" },
      stat2: { value: "100%", label: "Online" },
    };
    setHeroSlides((prev) => [...prev, newSlide]);
    setPreviewIdx(heroSlides.length);
    toast.success("Novo slide adicionado!", {
      description: "Preencha as informações e clique em Salvar Alterações.",
    });
  };

  const handleRemoveSlide = (index: number) => {
    if (heroSlides.length <= 1) {
      toast.error("Mínimo de 1 slide", {
        description: "Você deve manter pelo menos um banner para a vitrine principal.",
      });
      return;
    }
    setHeroSlides((prev) => prev.filter((_, i) => i !== index));
    if (previewIdx >= heroSlides.length - 1) {
      setPreviewIdx(Math.max(0, heroSlides.length - 2));
    }
    toast.info("Slide removido.");
  };

  const handleSaveBanners = async () => {
    setSavingBanners(true);
    try {
      const res = await fetch("/api/hero-banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slides: heroSlides }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.erro || "Falha ao salvar vitrine");
      }

      toast.success("Vitrine atualizada com sucesso!", {
        description: "Os novos banners já estão visíveis na página inicial dos leitores.",
      });
    } catch (err: any) {
      toast.error("Erro ao salvar vitrine", {
        description: err.message || "Ocorreu um problema ao persistir os dados dos banners.",
      });
    } finally {
      setSavingBanners(false);
    }
  };

  const handleSaveGeneralSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName: storeName.trim() || DEFAULT_SETTINGS.storeName,
          currencySymbol: currencySymbol.trim() || DEFAULT_SETTINGS.currencySymbol,
          catalogPublic,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.erro || "Erro ao persistir configurações");
      }

      await refreshSettings();

      toast.success("Configurações salvas com sucesso!", {
        description: "O nome da livraria, moeda e preferências foram atualizados em todo o sistema.",
      });
    } catch (err: any) {
      toast.error("Falha ao salvar configurações", {
        description: err.message || "Não foi possível atualizar as opções.",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const activeSlide = heroSlides[previewIdx] || heroSlides[0];

  return (
    <div className="space-y-6">
      <Tabs defaultValue="banners" className="w-full">
        <TabsList className="grid grid-cols-2 w-full sm:max-w-md h-auto p-1 bg-secondary/80 rounded-md gap-1">
          <TabsTrigger value="banners" className="rounded-lg text-[11px] sm:text-xs font-semibold py-2 px-2 gap-1.5 justify-center">
            <Sparkles className="h-3.5 w-3.5 text-accent shrink-0" />
            <span className="truncate">Vitrine &amp; Banners</span>
          </TabsTrigger>
          <TabsTrigger value="general" className="rounded-lg text-[11px] sm:text-xs font-semibold py-2 px-2 gap-1.5 justify-center">
            <Store className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Configurações</span>
          </TabsTrigger>
        </TabsList>

        {/* ── ABA 1: Banners da Vitrine (Hero) ── */}
        <TabsContent value="banners" className="space-y-6 mt-6 animate-fade-in">
          {/* Live Hero Banner Preview */}
          {activeSlide && (
            <Card className="rounded-lg border-border bg-card overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="font-display text-sm font-bold flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-accent" />
                    Pré-visualização da Vitrine (Slide {previewIdx + 1} de {heroSlides.length})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Assim é como os visitantes verão este banner na página inicial
                  </CardDescription>
                </div>
                <div className="flex items-center gap-1.5">
                  {heroSlides.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setPreviewIdx(i)}
                      className={`h-2.5 rounded-full transition-all ${
                        previewIdx === i ? "w-6 bg-accent" : "w-2.5 bg-muted-foreground/30"
                      }`}
                      title={`Slide ${i + 1}`}
                    />
                  ))}
                </div>
              </CardHeader>

              <CardContent className="p-6">
                <div className="relative rounded-lg overflow-hidden bg-[hsl(var(--header-bg))] border border-border p-6 sm:p-8 text-left shadow-lg">
                  {/* Background Image / Glow */}
                  {activeSlide.imageUrl ? (
                    <div
                      className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-luminosity transition-all duration-300"
                      style={{ backgroundImage: `url(${activeSlide.imageUrl})` }}
                    />
                  ) : (
                    <div className="absolute top-0 right-0 w-96 h-96 rounded-full bg-accent/10 blur-3xl -mr-20 -mt-20 pointer-events-none" />
                  )}

                  <div className="relative z-10 max-w-2xl space-y-4">
                    <Badge variant="outline" className="text-xs font-semibold tracking-wider uppercase border-accent/40 text-accent">
                      {activeSlide.eyebrow || "Destaque"}
                    </Badge>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[hsl(var(--header-text))] leading-tight">
                      {activeSlide.headline || "Título do Slide"}
                    </h2>
                    <p className="text-xs sm:text-sm text-[hsl(var(--header-text)/0.75)] font-sans leading-relaxed">
                      {activeSlide.sub || "Descrição breve do destaque editorial."}
                    </p>

                    {(activeSlide.stat1 || activeSlide.stat2) && (
                      <div className="flex items-center gap-6 pt-2 border-t border-border/40">
                        {activeSlide.stat1 && (
                          <div>
                            <p className="font-display text-base font-bold text-accent">
                              {activeSlide.stat1.value}
                            </p>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                              {activeSlide.stat1.label}
                            </p>
                          </div>
                        )}
                        {activeSlide.stat2 && (
                          <div>
                            <p className="font-display text-base font-bold text-accent">
                              {activeSlide.stat2.value}
                            </p>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                              {activeSlide.stat2.label}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Banner Slides List Editor */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">
                  Editor de Banners ({heroSlides.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Personalize títulos, envie fotos de capa e defina estatísticas dos banners
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  onClick={handleAddSlide}
                  variant="outline"
                  size="sm"
                  className="rounded-md text-xs gap-1.5"
                >
                  <PlusCircle className="h-4 w-4 text-accent" />
                  Novo Slide
                </Button>
                <Button
                  onClick={handleSaveBanners}
                  disabled={savingBanners}
                  size="sm"
                  className="rounded-md text-xs gap-1.5 bg-primary text-primary-foreground font-semibold"
                >
                  <Save className="h-4 w-4" />
                  {savingBanners ? "Salvando..." : "Salvar Alterações"}
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              {heroSlides.map((slide, idx) => (
                <Card
                  key={slide.id}
                  className={`rounded-lg border transition-all ${
                    previewIdx === idx
                      ? "border-accent shadow-sm ring-1 ring-accent/30 bg-card"
                      : "border-border bg-card/60"
                  }`}
                >
                  <CardHeader className="py-3 px-5 border-b border-border/40 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Badge variant={previewIdx === idx ? "default" : "secondary"} className="text-xs font-mono">
                        Slide {idx + 1}
                      </Badge>
                      <span className="font-display text-sm font-semibold text-foreground truncate max-w-xs sm:max-w-md">
                        {slide.headline || "Sem título"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setPreviewIdx(idx)}
                        className="h-8 text-xs font-medium"
                      >
                        {previewIdx === idx ? "Em Pré-visualização" : "Ver Prévia"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveSlide(idx)}
                        className="h-8 w-8 p-0 text-[hsl(var(--destructive-text))] hover:bg-destructive/10"
                        title="Excluir slide"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">Selo Superior (Eyebrow)</Label>
                        <Input
                          value={slide.eyebrow || ""}
                          onChange={(e) => updateSlideField(idx, "eyebrow", e.target.value)}
                          placeholder="Ex: Coleção Exclusiva"
                          className="h-9 text-xs"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <Label className="text-xs font-semibold">Título Principal (Headline) *</Label>
                        <Input
                          value={slide.headline}
                          onChange={(e) => updateSlideField(idx, "headline", e.target.value)}
                          placeholder="Ex: Descubra mundos extraordinários..."
                          className="h-9 text-xs"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Subtítulo / Descrição *</Label>
                      <Textarea
                        value={slide.sub}
                        onChange={(e) => updateSlideField(idx, "sub", e.target.value)}
                        placeholder="Ex: Leia directamente no navegador e acesse quando quiser..."
                        rows={2}
                        className="text-xs resize-none"
                      />
                    </div>

                    {/* Upload da Imagem de Fundo (Upload direto com preview e botão de remoção) */}
                    <div className="p-4 rounded-md border border-dashed border-border bg-secondary/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-semibold text-foreground flex items-center gap-2">
                          <ImageIcon className="h-4 w-4 text-accent" />
                          Imagem de Fundo do Banner (Opcional)
                        </Label>
                        {slide.imageUrl && (
                          <button
                            type="button"
                            onClick={() => handleRemoveBannerImage(idx)}
                            className="text-xs text-[hsl(var(--destructive-text))] hover:underline flex items-center gap-1 font-normal"
                          >
                            <X className="h-3.5 w-3.5" /> Remover Foto
                          </button>
                        )}
                      </div>

                      {slide.imageUrl ? (
                        <div className="flex items-center gap-4 p-3 rounded-md bg-card border border-border">
                          <div className="relative w-24 h-16 rounded-lg overflow-hidden border border-border shrink-0">
                            <img
                              src={slide.imageUrl}
                              alt="Banner Preview"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="space-y-1 flex-1 min-w-0">
                            <p className="text-xs font-semibold text-accent flex items-center gap-1">
                              <Check className="h-3.5 w-3.5" /> Imagem ativa no banner
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate font-mono">
                              {slide.imageUrl}
                            </p>
                            <div className="pt-1">
                              <input
                                id={`change-banner-file-${idx}`}
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleBannerImageUpload(idx, e.target.files?.[0] || null)}
                                className="hidden"
                              />
                              <Label
                                htmlFor={`change-banner-file-${idx}`}
                                className="text-[11px] text-primary hover:underline cursor-pointer font-medium"
                              >
                                {uploadingBannerIdx === idx ? "Enviando nova imagem..." : "Trocar imagem..."}
                              </Label>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center p-4 border border-dashed border-border/80 rounded-md bg-background/50 text-center space-y-2">
                          <UploadCloud className="h-6 w-6 text-muted-foreground" />
                          <div className="space-y-0.5">
                            <p className="text-xs font-medium text-foreground">
                              {uploadingBannerIdx === idx
                                ? "Enviando imagem do banner..."
                                : "Selecione uma imagem do seu computador"}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Formatos recomendados: PNG, JPG ou WEBP (1920x600 ou similar)
                            </p>
                          </div>
                          <input
                            id={`banner-file-${idx}`}
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleBannerImageUpload(idx, e.target.files?.[0] || null)}
                            disabled={uploadingBannerIdx === idx}
                            className="hidden"
                          />
                          <Label
                            htmlFor={`banner-file-${idx}`}
                            className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-secondary hover:bg-secondary/80 text-foreground cursor-pointer transition-colors border border-border"
                          >
                            <UploadCloud className="h-3.5 w-3.5 text-accent" />
                            {uploadingBannerIdx === idx ? "Carregando..." : "Escolher Imagem"}
                          </Label>
                        </div>
                      )}
                    </div>

                    {/* Estatísticas / Selos Rápidos */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border/40">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">Estatística 1 (Valor)</Label>
                          <Input
                            value={slide.stat1?.value || ""}
                            onChange={(e) => updateSlideStat(idx, "stat1", "value", e.target.value)}
                            placeholder="Ex: PDF & EPUB"
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">Estatística 1 (Rótulo)</Label>
                          <Input
                            value={slide.stat1?.label || ""}
                            onChange={(e) => updateSlideStat(idx, "stat1", "label", e.target.value)}
                            placeholder="Ex: Formatos"
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">Estatística 2 (Valor)</Label>
                          <Input
                            value={slide.stat2?.value || ""}
                            onChange={(e) => updateSlideStat(idx, "stat2", "value", e.target.value)}
                            placeholder="Ex: 100%"
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">Estatística 2 (Rótulo)</Label>
                          <Input
                            value={slide.stat2?.label || ""}
                            onChange={(e) => updateSlideStat(idx, "stat2", "label", e.target.value)}
                            placeholder="Ex: Leitura Online"
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ── ABA 2: Configurações Gerais ── */}
        <TabsContent value="general" className="space-y-6 mt-6 animate-fade-in">
          <div className="space-y-6">
            {/* Bloco 1: Tema da Plataforma */}
            <Card className="rounded-lg border-border bg-card">
              <CardHeader className="pb-3 border-b border-border/50">
                <CardTitle className="font-display text-base font-bold flex items-center gap-2">
                  <Palette className="h-4 w-4 text-accent" />
                  Aparência e Modo Visual
                </CardTitle>
                <CardDescription className="text-xs">
                  Alterne entre o modo escuro e o modo claro da plataforma em tempo real
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-3">
                  <Label className="text-xs font-semibold">
                    Escolha o Tema Visual
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTheme("light");
                        toast.success("Modo Claro ativado!");
                      }}
                      className={`flex items-center justify-between p-4 rounded-md border transition-all text-left group ${
                        theme === "light"
                          ? "border-accent bg-accent/10 ring-2 ring-accent/30 shadow-xs"
                          : "border-border bg-card/60 hover:bg-secondary/60"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                          <Sun className="h-5 w-5 text-amber-500" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-foreground">Modo Claro (Light)</p>
                          <p className="text-[11px] text-muted-foreground">Fundo suave e leitura diurna</p>
                        </div>
                      </div>
                      {theme === "light" && (
                        <div className="h-6 w-6 rounded-full bg-accent text-accent-foreground flex items-center justify-center">
                          <Check className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setTheme("dark");
                        toast.success("Modo Escuro ativado!");
                      }}
                      className={`flex items-center justify-between p-4 rounded-md border transition-all text-left group ${
                        theme === "dark"
                          ? "border-accent bg-accent/10 ring-2 ring-accent/30 shadow-xs"
                          : "border-border bg-card/60 hover:bg-secondary/60"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-md bg-primary/10 border border-primary/25 flex items-center justify-center">
                          <Moon className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-foreground">Modo Escuro (Dark)</p>
                          <p className="text-[11px] text-muted-foreground">Alto contraste e descanso visual</p>
                        </div>
                      </div>
                      {theme === "dark" && (
                        <div className="h-6 w-6 rounded-full bg-accent text-accent-foreground flex items-center justify-center">
                          <Check className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Bloco 2: Identidade e Moeda */}
            <form onSubmit={handleSaveGeneralSettings}>
              <Card className="rounded-lg border-border bg-card">
                <CardHeader className="pb-3 border-b border-border/50">
                  <CardTitle className="font-display text-base font-bold flex items-center gap-2">
                    <Store className="h-4 w-4 text-accent" />
                    Identidade e Preferências da Plataforma
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Configure informações da livraria, moeda padrão e visibilidade do catálogo
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="storeName" className="text-xs font-semibold">
                        Nome da Livraria / Marca
                      </Label>
                      <Input
                        id="storeName"
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="Ex: Livraria Online"
                        className="h-10 text-xs"
                        required
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Exibido no cabeçalho, rodapé, barra lateral e leitor.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="currency" className="text-xs font-semibold">
                        Símbolo Monetário Padrão
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          id="currency"
                          value={currencySymbol}
                          onChange={(e) => setCurrencySymbol(e.target.value)}
                          placeholder="Ex: Kz, R$, €, $"
                          className="h-10 text-xs"
                          required
                        />
                        <select
                          value={["Kz", "R$", "€", "$"].includes(currencySymbol) ? currencySymbol : "custom"}
                          onChange={(e) => {
                            if (e.target.value !== "custom") {
                              setCurrencySymbol(e.target.value);
                            }
                          }}
                          className="h-10 rounded-lg border border-border bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          <option value="Kz">Kz (Kwanza)</option>
                          <option value="R$">R$ (Real)</option>
                          <option value="€">€ (Euro)</option>
                          <option value="$">$ (Dólar)</option>
                          <option value="custom">Outro...</option>
                        </select>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Exemplo de preço: <strong>2.500,00 {currencySymbol}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-md border border-border bg-secondary/30 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-foreground">Catálogo Público</p>
                      <p className="text-[11px] text-muted-foreground">
                        Permite que visitantes explorem livros antes de efetuarem login
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={catalogPublic}
                      onChange={(e) => setCatalogPublic(e.target.checked)}
                      className="h-4 w-4 accent-primary rounded cursor-pointer"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={savingSettings}
                    className="bg-primary text-primary-foreground font-semibold rounded-md text-xs gap-2"
                  >
                    <Save className="h-4 w-4" />
                    {savingSettings ? "Salvando..." : "Salvar Configurações Gerais"}
                  </Button>
                </CardContent>
              </Card>
            </form>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
