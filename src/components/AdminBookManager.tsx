"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CloudUpload as UploadCloud,
  MediaImage as ImageIcon,
  PlusCircle,
  Xmark as X,
  PageSearch as FileCheck,
  Check,
  OpenBook as BookOpen,
  Eye,
  Trash as Trash2,
  Label as Tag,
  Search,
  EditPencil as Edit3,
  Undo as RotateCcw,
  Sparks as Sparkles,
} from "iconoir-react";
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
import { toast } from "sonner";
import { isDirectBlobUploadEnabled, uploadAdminFile } from "@/lib/blob-upload";
import { formatCurrency } from "@/lib/utils";
import { useSettings } from "@/components/providers/SettingsProvider";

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

export function AdminBookManager({ initialBooks = [] }: { initialBooks?: BookSummary[] }) {
  const { settings } = useSettings();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editParamId = searchParams.get("edit");

  const [books, setBooks] = useState<BookSummary[]>(initialBooks);
  const [tableSearch, setTableSearch] = useState("");

  // ── Modo de Edição ──
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);

  // ── Formulário de Dados ──
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tecnologia");
  const [customCategory, setCustomCategory] = useState("");
  const [price, setPrice] = useState("0");
  const [format, setFormat] = useState<"PDF" | "EPUB">("PDF");
  const [pages, setPages] = useState("");
  const [description, setDescription] = useState("");

  const [bookFile, setBookFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [removeExistingCover, setRemoveExistingCover] = useState(false);

  const bookFileInputRef = useRef<HTMLInputElement | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);

  const [uploading, setUploading] = useState(false);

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

  // Carregar dados de livro para edição a partir de ID
  const startEditing = async (bookId: string) => {
    setLoadingEdit(true);
    try {
      const res = await fetch(`/api/admin/books/${bookId}`);
      if (!res.ok) throw new Error("Erro ao carregar dados do livro");
      const data = await res.json();

      setEditingBookId(data.id);
      setTitle(data.title || "");
      setAuthor(data.author || "");
      if (availableCategories.includes(data.category)) {
        setSelectedCategory(data.category);
        setCustomCategory("");
      } else {
        setSelectedCategory("__custom__");
        setCustomCategory(data.category || "");
      }
      setPrice(String(data.price || 0));
      setFormat(data.format || "PDF");
      setPages(data.pages != null ? String(data.pages) : "");
      setDescription(data.description || "");
      setCoverPreviewUrl(data.coverUrl || null);
      setCoverFile(null);
      setBookFile(null);
      setRemoveExistingCover(false);

      if (formRef.current) {
        formRef.current.scrollIntoView({ behavior: "smooth" });
      }

      toast.info(`Editando "${data.title}"`, {
        description: "Atualize os campos desejados e clique em Salvar Alterações.",
      });
    } catch (err: any) {
      toast.error(err.message || "Não foi possível abrir o livro para edição");
    } finally {
      setLoadingEdit(false);
    }
  };

  // Se a URL contiver ?edit=ID, inicializa o modo de edição
  useEffect(() => {
    if (editParamId && editParamId !== editingBookId) {
      startEditing(editParamId);
    }
  }, [editParamId]);

  // Cancelar Edição
  const handleCancelEdit = () => {
    setEditingBookId(null);
    setTitle("");
    setAuthor("");
    setSelectedCategory("Tecnologia");
    setCustomCategory("");
    setPrice("0");
    setFormat("PDF");
    setPages("");
    setDescription("");
    handleRemoveCover();
    handleRemoveBookFile();
    setRemoveExistingCover(false);
  };

  // Manipulação da Capa
  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCoverFile(file);
    setRemoveExistingCover(false);
    if (coverPreviewUrl && !coverPreviewUrl.startsWith("/uploads/")) {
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
    if (coverPreviewUrl && !coverPreviewUrl.startsWith("/uploads/")) {
      URL.revokeObjectURL(coverPreviewUrl);
    }
    setCoverPreviewUrl(null);
    setRemoveExistingCover(true);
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

  // Envio do Livro (Cadastro ou Atualização)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingBookId && !bookFile) {
      toast.error("Por favor, anexe o arquivo digital do livro (PDF ou EPUB).");
      return;
    }

    const finalCategory =
      selectedCategory === "__custom__"
        ? customCategory.trim()
        : selectedCategory.trim();

    if (selectedCategory === "__custom__" && !finalCategory) {
      toast.error("Por favor, digite o nome da nova categoria.");
      return;
    }

    setUploading(true);

    try {
      const useDirectUploads = bookFile || coverFile ? await isDirectBlobUploadEnabled() : false;
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("author", author.trim());
      formData.append("category", finalCategory || "Geral");
      formData.append("price", price);
      formData.append("format", format);
      formData.append("pages", pages.trim());
      formData.append("description", description.trim());

      if (bookFile) {
        if (useDirectUploads) {
          formData.append("bookFileUrl", await uploadAdminFile(bookFile, "book"));
        } else {
          formData.append("bookFile", bookFile);
        }
      }

      if (coverFile) {
        if (useDirectUploads) {
          formData.append("coverFileUrl", await uploadAdminFile(coverFile, "cover"));
        } else {
          formData.append("coverFile", coverFile);
        }
      }

      if (removeExistingCover) {
        formData.append("removeCover", "true");
      }

      const url = editingBookId
        ? `/api/admin/books/${editingBookId}`
        : "/api/admin/books";

      const method = editingBookId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.erro || "Falha ao processar o livro");
      }

      if (editingBookId) {
        toast.success("Livro atualizado com sucesso!", {
          description: `As alterações em "${title}" foram salvas.`,
        });

        // Atualiza a lista local
        setBooks((prev) =>
          prev.map((b) =>
            b.id === editingBookId
              ? {
                ...b,
                title: data.book.title,
                author: data.book.author,
                category: data.book.category,
                price: Number(data.book.price),
                format: data.book.format,
                pages: data.book.pages ?? null,
              }
              : b
          )
        );
        handleCancelEdit();
      } else {
        toast.success("Livro cadastrado com sucesso!", {
          description: `"${title}" já está disponível no acervo do catálogo.`,
        });

        setBooks((prev) => [
          {
            id: data.book.id,
            title: data.book.title,
            author: data.book.author,
            category: data.book.category,
            price: Number(data.book.price),
            format: data.book.format,
            pages: data.book.pages,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);

        handleCancelEdit();
      }

      router.refresh();
    } catch (err: any) {
      toast.error("Erro ao salvar", {
        description: err.message,
      });
    } finally {
      setUploading(false);
    }
  };

  // Excluir Livro
  const handleDeleteBook = async (bookId: string, bookTitle: string) => {
    if (!confirm(`Tem certeza que deseja excluir "${bookTitle}"? Esta ação removerá o livro de todo o catálogo.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/books/${bookId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Erro ao excluir livro");
      }

      setBooks((prev) => prev.filter((b) => b.id !== bookId));
      if (editingBookId === bookId) {
        handleCancelEdit();
      }
      toast.success("Livro excluído com sucesso.");
      router.refresh();
    } catch (err: any) {
      toast.error("Não foi possível excluir o livro", {
        description: err.message,
      });
    }
  };

  const filteredTableBooks = useMemo(() => {
    if (!tableSearch) return books;
    const term = tableSearch.toLowerCase();
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(term) ||
        b.author.toLowerCase().includes(term) ||
        (b.category && b.category.toLowerCase().includes(term))
    );
  }, [books, tableSearch]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Formulário de Cadastro / Edição (7 cols) */}
      <div ref={formRef} className="lg:col-span-7">
        <Card
          className={`border-border rounded-lg bg-card shadow-sm transition-all ${editingBookId ? "border-accent ring-1 ring-accent/30" : ""
            }`}
        >
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="font-display text-lg font-bold flex items-center gap-2">
                {editingBookId ? (
                  <>
                    <Edit3 className="h-5 w-5 text-accent" />
                    Editar Livro
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-5 w-5 text-accent" />
                    Cadastrar Novo Livro
                  </>
                )}
              </CardTitle>

              {editingBookId && (
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px] text-accent border-accent/40 font-mono">
                    Modo Edição
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelEdit}
                    className="h-7 text-xs text-muted-foreground hover:text-foreground gap-1"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Cancelar
                  </Button>
                </div>
              )}
            </div>
            <CardDescription className="text-xs">
              {editingBookId
                ? "Modifique os detalhes da obra e atualize a capa ou arquivo digital conforme necessário"
                : "Preencha as informações editoriais e anexe o arquivo digital"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="title" className="text-xs font-semibold">
                  Título da Obra *
                </Label>
                <Input
                  id="title"
                  placeholder="Ex: Ansiedade "
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-10"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="author" className="text-xs font-semibold">
                    Autor(a) *
                  </Label>
                  <Input
                    id="author"
                    placeholder="Ex: Augusto Cury"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="h-10"
                    required
                  />
                </div>

                {/* Dropdown de Categorias */}
                <div className="space-y-1.5">
                  <Label htmlFor="categorySelect" className="text-xs font-semibold">
                    Categoria / Gênero
                  </Label>
                  <select
                    id="categorySelect"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full h-10 rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__custom__">Criar / Digitar Nova Categoria</option>
                  </select>
                </div>
              </div>

              {/* Input de Nova Categoria */}
              {selectedCategory === "__custom__" && (
                <div className="p-3.5 rounded-md border border-accent/40 bg-accent/5 space-y-1.5 animate-fade-in">
                  <Label htmlFor="customCategoryInput" className="text-xs font-semibold text-accent">
                    Nome da Nova Categoria *
                  </Label>
                  <Input
                    id="customCategoryInput"
                    placeholder="Ex: Inteligência Artificial, Poesia, Suspense..."
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    className="h-9 text-xs"
                    required
                    autoFocus
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Esta categoria será registrada e ficará imediatamente disponível nos filtros do catálogo.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="price" className="text-xs font-semibold">
                    Preço (0 = Gratuito)
                  </Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="h-10"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="format" className="text-xs font-semibold">
                    Formato do Arquivo
                  </Label>
                  <select
                    id="format"
                    value={format}
                    onChange={(e: any) => setFormat(e.target.value)}
                    className="w-full h-10 rounded-md border border-border bg-background px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="PDF">PDF</option>
                    <option value="EPUB">EPUB</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pages" className="text-xs font-semibold">
                    Páginas (Opcional)
                  </Label>
                  <Input
                    id="pages"
                    type="number"
                    min="1"
                    max="50000"
                    step="1"
                    placeholder="Ex: 120"
                    value={pages}
                    onChange={(e) => setPages(e.target.value)}
                    className="h-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description" className="text-xs font-semibold">
                  Sinopse / Descrição da Obra *
                </Label>
                <Textarea
                  id="description"
                  placeholder="Descreva sobre o que é o livro, temática e detalhes..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="text-xs resize-none"
                  required
                />
              </div>

              {/* Upload Arquivo do Livro */}
              <div className="p-4 rounded-md border border-dashed border-primary/40 bg-secondary/30 space-y-2">
                <Label className="flex items-center justify-between font-semibold text-foreground text-xs">
                  <span className="flex items-center gap-2">
                    <UploadCloud className="h-4 w-4 text-primary" />
                    {editingBookId
                      ? "Substituir Arquivo Digital (Opcional)"
                      : "Arquivo Digital (PDF / EPUB) *"}
                  </span>
                  {bookFile && (
                    <button
                      type="button"
                      onClick={handleRemoveBookFile}
                      className="text-xs text-[hsl(var(--destructive-text))] hover:underline flex items-center gap-1 font-normal"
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
                  required={!editingBookId && !bookFile}
                  className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer"
                />
                {bookFile ? (
                  <div className="flex items-center gap-1.5 text-xs text-accent font-medium pt-1">
                    <FileCheck className="h-4 w-4" />
                    Novo arquivo selecionado: {bookFile.name} ({(bookFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </div>
                ) : editingBookId ? (
                  <p className="text-[11px] text-muted-foreground">
                    O arquivo digital atual será mantido caso nenhum novo arquivo seja anexado.
                  </p>
                ) : null}
              </div>

              {/* Upload Capa (Opcional) com Pré-visualização */}
              <div className="p-4 rounded-md border border-dashed border-border bg-muted/20 space-y-3">
                <Label className="flex items-center justify-between font-semibold text-foreground text-xs">
                  <span className="flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-accent" />
                    Imagem de Capa (Opcional)
                  </span>
                  {coverPreviewUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveCover}
                      className="text-xs text-[hsl(var(--destructive-text))] hover:underline flex items-center gap-1 font-normal"
                    >
                      <X className="h-3.5 w-3.5" /> Limpar Capa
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
                  <div className="flex items-center gap-4 p-3 rounded-md bg-card border border-border mt-2 animate-fade-in">
                    <div className="relative w-14 aspect-[3/4] rounded-lg overflow-hidden border border-border shadow-xs shrink-0">
                      <img
                        src={coverPreviewUrl}
                        alt="Pré-visualização da Capa"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1 text-xs font-semibold text-accent">
                        <Check className="h-3.5 w-3.5" /> Capa selecionada
                      </div>
                      <p className="text-xs text-foreground truncate font-medium">
                        {coverFile ? coverFile.name : "Capa atual"}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {coverFile ? `${(coverFile.size / 1024).toFixed(0)} KB` : "Armazenada no sistema"}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 pt-2">
                {editingBookId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancelEdit}
                    className="flex-1 rounded-md"
                  >
                    Cancelar
                  </Button>
                )}
                <Button
                  type="submit"
                  size="lg"
                  disabled={uploading || loadingEdit}
                  className="flex-1 font-semibold bg-primary text-primary-foreground hover:bg-primary/90 rounded-md"
                >
                  {uploading
                    ? "Salvando alterações..."
                    : editingBookId
                      ? "Salvar Alterações do Livro"
                      : "Cadastrar Livro no Sistema"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Lista de Livros Cadastrados (5 cols) */}
      <div className="lg:col-span-5 space-y-4">
        <Card className="border-border rounded-lg bg-card shadow-sm">
          <CardHeader className="pb-3 border-b border-border/40">
            <div className="flex items-center justify-between">
              <CardTitle className="font-display text-base font-bold flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                Livros Cadastrados ({books.length})
              </CardTitle>
            </div>
            <div className="pt-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Filtrar por título ou autor..."
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  className="h-8 pl-8 text-xs rounded-lg"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border/50 max-h-[640px] overflow-y-auto">
              {filteredTableBooks.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">
                  Nenhum livro encontrado.
                </p>
              ) : (
                filteredTableBooks.map((b) => (
                  <div
                    key={b.id}
                    className={`p-3.5 transition-colors flex items-center justify-between gap-3 ${editingBookId === b.id
                        ? "bg-accent/10 border-l-4 border-accent"
                        : "hover:bg-secondary/20"
                      }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[9px] font-mono px-1.5 py-0">
                          {b.format}
                        </Badge>
                        {b.category && (
                          <span className="text-[10px] text-muted-foreground truncate">
                            {b.category}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-foreground truncate leading-tight">
                        {b.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {b.author}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-bold font-mono text-accent mr-1">
                        {b.price === 0 ? "Grátis" : formatCurrency(b.price, settings.currencySymbol)}
                      </span>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => startEditing(b.id)}
                        className="h-7 w-7 p-0 text-primary hover:bg-primary hover:text-primary-foreground"
                        title="Editar livro"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteBook(b.id, b.title)}
                        className="h-7 w-7 p-0 text-[hsl(var(--destructive-text))] hover:bg-destructive hover:text-[hsl(var(--destructive-foreground))]"
                        title="Excluir livro"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
