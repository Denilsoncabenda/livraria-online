"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  UploadCloud,
  Image as ImageIcon,
  PlusCircle,
  ShieldCheck,
  AlertCircle,
  X,
  FileCheck,
  Check,
  Sparkles,
  Sliders,
  BookOpen,
  Eye,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { HeroSlide } from "@/lib/banners";

interface BookSummary {
  id: string;
  title: string;
  author: string;
  category?: string | null;
  price: number;
  format: string;
  pages?: number | null;
  createdAt: string;
}

const DEFAULT_CATEGORIES = [
  "Tecnologia",
  "Ficção",
  "Desenvolvimento Pessoal",
  "Negócios",
  "Filosofia",
  "Ciência",
  "Design",
  "História",
  "Educação",
  "Literatura",
  "Arte e Cultura",
];

export function AdminBookManager({ initialBooks }: { initialBooks: BookSummary[] }) {
  const router = useRouter();
  const [books, setBooks] = useState<BookSummary[]>(initialBooks);
  const [activeTab, setActiveTab] = useState<"books" | "banners">("books");

  // ── Formulário de Livros ──
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tecnologia");
  const [customCategory, setCustomCategory] = useState("");
  const [price, setPrice] = useState("0");
  const [format, setFormat] = useState<"PDF" | "EPUB">("PDF");
  const [description, setDescription] = useState("");

  const [bookFile, setBookFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);

  const bookFileInputRef = useRef<HTMLInputElement | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Gestão de Banners do Hero ──
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [loadingBanners, setLoadingBanners] = useState(false);
  const [savingBanners, setSavingBanners] = useState(false);
  const [bannerUploadIdx, setBannerUploadIdx] = useState<number | null>(null);

  // Carregar Banners do Hero
  useEffect(() => {
    async function loadBanners() {
      setLoadingBanners(true);
      try {
        const res = await fetch("/api/hero-banners");
        if (res.ok) {
          const data = await res.json();
          setHeroSlides(data);
        }
      } catch {
        // silencioso
      } finally {
        setLoadingBanners(false);
      }
    }
    loadBanners();
  }, []);

  // Lista dinâmica de categorias unindo padrão + existentes
  const availableCategories = useMemo(() => {
    const existing = new Set(DEFAULT_CATEGORIES);
    books.forEach((b) => {
      if (b.category && b.category.trim()) {
        existing.add(b.category.trim());
      }
    });
    return Array.from(existing);
  }, [books]);

  // Manipular seleção de capa e pré-visualização
  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCoverFile(file);
    if (coverPreviewUrl) {
      URL.revokeObjectURL(coverPreviewUrl);
    }
    if (file) {
      setCoverPreviewUrl(URL.createObjectURL(file));
    } else {
      setCoverPreviewUrl(null);
    }
  };

  const handleRemoveCover = () => {
    setCoverFile(null);
    if (coverPreviewUrl) {
      URL.revokeObjectURL(coverPreviewUrl);
      setCoverPreviewUrl(null);
    }
    if (coverFileInputRef.current) {
      coverFileInputRef.current.value = "";
    }
  };

  const handleRemoveBookFile = () => {
    setBookFile(null);
    if (bookFileInputRef.current) {
      bookFileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!bookFile) {
      setError("Por favor, selecione o arquivo do livro (PDF/EPUB).");
      return;
    }

    const finalCategory =
      selectedCategory === "__custom__"
        ? customCategory.trim() || "Geral"
        : selectedCategory;

    setUploading(true);

    try {
      // 1. Upload do Arquivo do Livro
      const bookFormData = new FormData();
      bookFormData.append("file", bookFile);
      bookFormData.append("type", "book");

      const bookUploadRes = await fetch("/api/upload", {
        method: "POST",
        body: bookFormData,
      });

      if (!bookUploadRes.ok) {
        const errData = await bookUploadRes.json();
        throw new Error(errData.erro || "Falha no upload do livro");
      }

      const { fileUrl } = await bookUploadRes.json();

      // 2. Upload da Imagem de Capa (se houver)
      let coverUrl: string | null = null;
      if (coverFile) {
        const coverFormData = new FormData();
        coverFormData.append("file", coverFile);
        coverFormData.append("type", "cover");

        const coverUploadRes = await fetch("/api/upload", {
          method: "POST",
          body: coverFormData,
        });

        if (coverUploadRes.ok) {
          const coverData = await coverUploadRes.json();
          coverUrl = coverData.fileUrl;
        }
      }

      // 3. Cadastrar Livro no Banco de Dados
      const bookRes = await fetch("/api/livros", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          author,
          category: finalCategory,
          price: parseFloat(price) || 0,
          format,
          description,
          fileUrl,
          coverUrl,
        }),
      });

      if (!bookRes.ok) {
        const bookErr = await bookRes.json();
        throw new Error(bookErr.erro || "Falha ao cadastrar o livro");
      }

      const createdBook = await bookRes.json();

      toast.success("Livro cadastrado com sucesso!", {
        description: `"${title}" (${finalCategory}) já está disponível no catálogo.`,
      });

      // Limpar todos os campos e arquivos
      setTitle("");
      setAuthor("");
      setDescription("");
      setPrice("0");
      setSelectedCategory("Tecnologia");
      setCustomCategory("");
      setBookFile(null);
      setCoverFile(null);

      if (coverPreviewUrl) {
        URL.revokeObjectURL(coverPreviewUrl);
        setCoverPreviewUrl(null);
      }
      if (bookFileInputRef.current) {
        bookFileInputRef.current.value = "";
      }
      if (coverFileInputRef.current) {
        coverFileInputRef.current.value = "";
      }

      // Atualiza lista local
      setBooks([
        {
          id: createdBook.id,
          title: createdBook.title,
          author: createdBook.author,
          category: createdBook.category,
          price: Number(createdBook.price),
          format: createdBook.format,
          pages: createdBook.pages,
          createdAt: new Date().toISOString(),
        },
        ...books,
      ]);

      router.refresh();
    } catch (err: any) {
      setError(err.message || "Ocorreu um erro ao processar o cadastro.");
      toast.error("Erro no cadastro", { description: err.message });
    } finally {
      setUploading(false);
    }
  };

  // ── Salvar Banners do Hero ──
  const handleSaveBanners = async () => {
    setSavingBanners(true);
    try {
      const res = await fetch("/api/hero-banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slides: heroSlides }),
      });

      if (res.ok) {
        toast.success("Banners da vitrine atualizados com sucesso!");
        router.refresh();
      } else {
        toast.error("Erro ao salvar os banners.");
      }
    } catch {
      toast.error("Erro de conexão ao salvar banners.");
    } finally {
      setSavingBanners(false);
    }
  };

  // Upload de Imagem para um Slide específico
  const handleBannerImageUpload = async (
    idx: number,
    file: File | null
  ) => {
    if (!file) return;
    setBannerUploadIdx(idx);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", "cover");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        const updated = [...heroSlides];
        updated[idx] = { ...updated[idx], imageUrl: data.fileUrl };
        setHeroSlides(updated);
        toast.success(`Imagem do slide ${idx + 1} carregada!`);
      } else {
        toast.error("Falha no upload da imagem do banner.");
      }
    } catch {
      toast.error("Erro ao enviar imagem.");
    } finally {
      setBannerUploadIdx(null);
    }
  };

  const handleRemoveBannerImage = (idx: number) => {
    const updated = [...heroSlides];
    updated[idx] = { ...updated[idx], imageUrl: null };
    setHeroSlides(updated);
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold mb-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            Painel Administrativo
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            Gestão do Sistema &amp; Conteúdo
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Cadastre novas obras, defina imagens da vitrine principal e organize categorias.
          </p>
        </div>
      </div>

      {/* Tabs de Gestão */}
      <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)} className="space-y-6">
        <TabsList className="bg-secondary p-1 border border-border">
          <TabsTrigger value="books" className="gap-2 text-xs font-medium px-4">
            <PlusCircle className="h-4 w-4" />
            Cadastrar &amp; Gerir Livros ({books.length})
          </TabsTrigger>
          <TabsTrigger value="banners" className="gap-2 text-xs font-medium px-4">
            <ImageIcon className="h-4 w-4" />
            Banners do Hero / Vitrine
          </TabsTrigger>
        </TabsList>

        {/* ── ABA 1: CADASTRO E LISTA DE LIVROS ── */}
        <TabsContent value="books" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Formulário de Cadastro */}
            <div className="lg:col-span-7">
              <Card className="shadow-md border-border rounded-2xl bg-card">
                <CardHeader>
                  <CardTitle className="font-display text-xl flex items-center gap-2">
                    <PlusCircle className="h-5 w-5 text-primary" />
                    Novo Livro
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Preencha os dados e anexe o arquivo digital do livro
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {error && (
                    <Alert variant="destructive" className="mb-6">
                      <AlertCircle className="h-4 w-4" />
                      <AlertTitle className="text-xs font-semibold">Erro no cadastro</AlertTitle>
                      <AlertDescription className="text-xs">{error}</AlertDescription>
                    </Alert>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-2">
                      <Label htmlFor="title" className="text-xs font-semibold">Título da Obra *</Label>
                      <Input
                        id="title"
                        placeholder="Ex: Introdução ao TypeScript e React"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="author" className="text-xs font-semibold">Autor(a) *</Label>
                        <Input
                          id="author"
                          placeholder="Ex: Ana Clara Ribeiro"
                          value={author}
                          onChange={(e) => setAuthor(e.target.value)}
                          required
                        />
                      </div>

                      {/* Dropdown de Categorias com Opção de Criar Nova */}
                      <div className="space-y-2">
                        <Label htmlFor="categorySelect" className="text-xs font-semibold">Categoria / Gênero</Label>
                        <select
                          id="categorySelect"
                          value={selectedCategory}
                          onChange={(e) => setSelectedCategory(e.target.value)}
                          className="w-full h-10 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          {availableCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                          <option value="__custom__">➕ Criar / Digitar Nova Categoria...</option>
                        </select>
                      </div>
                    </div>

                    {/* Input de Nova Categoria quando selecionado custom */}
                    {selectedCategory === "__custom__" && (
                      <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/5 space-y-1.5 animate-fade-in">
                        <Label htmlFor="customCategoryInput" className="text-xs font-semibold text-primary">
                          Nome da Nova Categoria *
                        </Label>
                        <Input
                          id="customCategoryInput"
                          placeholder="Ex: Inteligência Artificial, Poesia, Suspense..."
                          value={customCategory}
                          onChange={(e) => setCustomCategory(e.target.value)}
                          required
                          autoFocus
                        />
                        <p className="text-[11px] text-muted-foreground">
                          Esta categoria será criada na base de dados e ficará visível nos filtros do catálogo.
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="price" className="text-xs font-semibold">Preço (0 = Grátis)</Label>
                        <Input
                          id="price"
                          type="number"
                          step="0.01"
                          min="0"
                          value={price}
                          onChange={(e) => setPrice(e.target.value)}
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="format" className="text-xs font-semibold">Formato do Arquivo</Label>
                        <select
                          id="format"
                          value={format}
                          onChange={(e: any) => setFormat(e.target.value)}
                          className="w-full h-10 rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          <option value="PDF">PDF</option>
                          <option value="EPUB">EPUB</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="description" className="text-xs font-semibold">Sinopse / Descrição da Obra *</Label>
                      <Textarea
                        id="description"
                        placeholder="Descreva sobre o que é o livro, público alvo e detalhes..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={4}
                        required
                      />
                    </div>

                    {/* Upload Arquivo do Livro */}
                    <div className="p-4 rounded-xl border border-dashed border-primary/40 bg-secondary/40 space-y-2">
                      <Label className="flex items-center justify-between font-semibold text-foreground text-xs">
                        <span className="flex items-center gap-2">
                          <UploadCloud className="h-4 w-4 text-primary" />
                          Arquivo do Livro (PDF / EPUB) *
                        </span>
                        {bookFile && (
                          <button
                            type="button"
                            onClick={handleRemoveBookFile}
                            className="text-xs text-destructive hover:underline flex items-center gap-1 font-normal"
                          >
                            <X className="h-3.5 w-3.5" /> Remover
                          </button>
                        )}
                      </Label>
                      <input
                        ref={bookFileInputRef}
                        type="file"
                        accept=".pdf,.epub"
                        onChange={(e) => setBookFile(e.target.files?.[0] || null)}
                        required={!bookFile}
                        className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer"
                      />
                      {bookFile && (
                        <div className="flex items-center gap-1.5 text-xs text-accent font-medium pt-1">
                          <FileCheck className="h-4 w-4" />
                          Arquivo selecionado: {bookFile.name} ({(bookFile.size / (1024 * 1024)).toFixed(2)} MB)
                        </div>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        O arquivo será guardado de forma privada e protegido contra acessos diretos.
                      </p>
                    </div>

                    {/* Upload Capa (Opcional) com Pré-visualização */}
                    <div className="p-4 rounded-xl border border-dashed border-border bg-muted/30 space-y-3">
                      <Label className="flex items-center justify-between font-semibold text-foreground text-xs">
                        <span className="flex items-center gap-2">
                          <ImageIcon className="h-4 w-4 text-accent" />
                          Imagem de Capa (Opcional)
                        </span>
                        {coverPreviewUrl && (
                          <button
                            type="button"
                            onClick={handleRemoveCover}
                            className="text-xs text-destructive hover:underline flex items-center gap-1 font-normal"
                          >
                            <X className="h-3.5 w-3.5" /> Limpar Imagem
                          </button>
                        )}
                      </Label>

                      <input
                        ref={coverFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleCoverChange}
                        className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-accent file:text-accent-foreground hover:file:brightness-95 cursor-pointer"
                      />

                      {/* Pré-visualização da Capa */}
                      {coverPreviewUrl && (
                        <div className="flex items-center gap-4 p-3 rounded-xl bg-card border border-border mt-2 animate-fade-in">
                          <div className="relative w-16 aspect-[3/4] rounded-lg overflow-hidden border border-border shadow-xs shrink-0">
                            <img
                              src={coverPreviewUrl}
                              alt="Pré-visualização da Capa"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1 text-xs font-semibold text-accent">
                              <Check className="h-3.5 w-3.5" /> Pré-visualização Ativa
                            </div>
                            <p className="text-xs text-foreground truncate font-medium">
                              {coverFile?.name}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {coverFile ? `${(coverFile.size / 1024).toFixed(0)} KB` : ""}
                            </p>
                          </div>
                        </div>
                      )}

                      {!coverPreviewUrl && (
                        <p className="text-[11px] text-muted-foreground">
                          Se não fornecer uma imagem, uma capa sólida nas cores da identidade editorial será gerada automaticamente.
                        </p>
                      )}
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      disabled={uploading}
                      className="w-full shadow-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      {uploading ? "Enviando e Processando Livro..." : "Cadastrar Livro no Sistema"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Lista de Livros Cadastrados */}
            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-foreground flex items-center justify-between">
                <span>Livros Cadastrados</span>
                <Badge variant="secondary" className="font-sans text-xs">{books.length} itens</Badge>
              </h2>

              <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1">
                {books.map((b) => (
                  <Card key={b.id} className="p-4 rounded-xl border-border hover:border-primary/30 transition-all bg-card">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-foreground truncate block">
                            {b.title}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">{b.author}</p>
                        <div className="flex items-center gap-2 pt-1 text-[11px]">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-sans">
                            {b.category || "Geral"}
                          </Badge>
                          <span className="font-semibold text-foreground font-sans">
                            {formatCurrency(b.price)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <a href={`/livro/${b.id}`} target="_blank" rel="noopener noreferrer">
                          <Button size="sm" variant="ghost" className="h-7 text-xs px-2">
                            Ver
                          </Button>
                        </a>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ── ABA 2: GESTÃO DE BANNERS DO HERO ── */}
        <TabsContent value="banners" className="mt-0 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-foreground">
                Configuração dos Slides da Vitrine
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Defina imagens de fundo, títulos e textos que aparecem no carrossel da Página Inicial.
              </p>
            </div>

            <Button
              onClick={handleSaveBanners}
              disabled={savingBanners}
              className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
            >
              <Save className="h-4 w-4" />
              {savingBanners ? "Salvando..." : "Salvar Alterações dos Banners"}
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {heroSlides.map((slide, idx) => (
              <Card key={slide.id || idx} className="rounded-2xl border-border bg-card flex flex-col justify-between overflow-hidden shadow-sm">
                <CardHeader className="pb-3 border-b border-border/40 bg-secondary/30">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className="font-sans text-xs">
                      Slide #{idx + 1}
                    </Badge>
                    {slide.imageUrl && (
                      <Badge className="bg-accent text-accent-foreground text-[10px]">
                        Com Imagem
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="font-display text-base mt-2 truncate">
                    {slide.headline || `Slide ${idx + 1}`}
                  </CardTitle>
                </CardHeader>

                <CardContent className="p-4 space-y-4 flex-1">
                  {/* Pré-visualização da imagem atual do banner */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold">Imagem de Fundo do Banner</Label>
                    {slide.imageUrl ? (
                      <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-border group">
                        <img
                          src={slide.imageUrl}
                          alt={`Banner Slide ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleRemoveBannerImage(idx)}
                            className="text-xs gap-1"
                          >
                            <X className="h-3.5 w-3.5" /> Remover Imagem
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="aspect-video w-full rounded-xl border border-dashed border-border bg-secondary/50 flex flex-col items-center justify-center p-4 text-center">
                        <ImageIcon className="h-7 w-7 text-muted-foreground mb-1" />
                        <span className="text-xs text-muted-foreground font-medium">Sem imagem definida</span>
                        <span className="text-[10px] text-muted-foreground/80">Usará a cor primária sólida</span>
                      </div>
                    )}

                    {/* Botão de carregar imagem para o slide */}
                    <div className="pt-1">
                      <input
                        id={`banner-file-${idx}`}
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleBannerImageUpload(idx, e.target.files?.[0] || null)
                        }
                        className="hidden"
                      />
                      <Label
                        htmlFor={`banner-file-${idx}`}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-border bg-secondary hover:bg-secondary/80 text-xs font-medium cursor-pointer transition-colors"
                      >
                        <UploadCloud className="h-3.5 w-3.5 text-primary" />
                        {bannerUploadIdx === idx
                          ? "Carregando imagem..."
                          : slide.imageUrl
                          ? "Trocar Imagem do Banner"
                          : "Enviar Imagem para o Banner"}
                      </Label>
                    </div>
                  </div>

                  {/* Campos de texto do slide */}
                  <div className="space-y-3 pt-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">Selo / Eyebrow</Label>
                      <Input
                        value={slide.eyebrow}
                        onChange={(e) => {
                          const updated = [...heroSlides];
                          updated[idx] = { ...updated[idx], eyebrow: e.target.value };
                          setHeroSlides(updated);
                        }}
                        className="text-xs h-8"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">Título Principal (Headline)</Label>
                      <Input
                        value={slide.headline}
                        onChange={(e) => {
                          const updated = [...heroSlides];
                          updated[idx] = { ...updated[idx], headline: e.target.value };
                          setHeroSlides(updated);
                        }}
                        className="text-xs h-8"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">Subtítulo / Descrição</Label>
                      <Textarea
                        value={slide.sub}
                        onChange={(e) => {
                          const updated = [...heroSlides];
                          updated[idx] = { ...updated[idx], sub: e.target.value };
                          setHeroSlides(updated);
                        }}
                        rows={2}
                        className="text-xs resize-none"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
