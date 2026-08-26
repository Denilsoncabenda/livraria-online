"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  DollarSign,
  ShieldCheck,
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
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";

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

export function AdminBookManager({ initialBooks }: { initialBooks: BookSummary[] }) {
  const router = useRouter();
  const [books, setBooks] = useState<BookSummary[]>(initialBooks);

  // Formulário
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState("Tecnologia");
  const [price, setPrice] = useState("0");
  const [pages, setPages] = useState("120");
  const [format, setFormat] = useState<"PDF" | "EPUB">("PDF");
  const [description, setDescription] = useState("");

  const [bookFile, setBookFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!bookFile) {
      setError("Por favor, selecione o arquivo do livro (PDF/EPUB).");
      return;
    }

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
          category,
          price: parseFloat(price) || 0,
          pages: parseInt(pages, 10) || null,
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
        description: `"${title}" já está disponível no catálogo.`,
      });

      // Limpar formulário
      setTitle("");
      setAuthor("");
      setDescription("");
      setPrice("0");
      setPages("120");
      setBookFile(null);
      setCoverFile(null);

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

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-xs font-semibold mb-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            Painel Administrativo
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
            Gerenciamento do Catálogo
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Cadastre novas obras, envie arquivos PDF protegidos e configure preços.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Formulário de Cadastro */}
        <div className="lg:col-span-7">
          <Card className="shadow-lg border-border/80 rounded-2xl">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <PlusCircle className="h-5 w-5 text-indigo-600" />
                Novo Livro
              </CardTitle>
              <CardDescription>
                Preencha os dados e selecione o arquivo PDF do servidor
              </CardDescription>
            </CardHeader>
            <CardContent>
              {error && (
                <div className="mb-6 flex items-center gap-2 p-3.5 text-sm rounded-xl bg-destructive/10 text-destructive border border-destructive/20">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="title">Título da Obra *</Label>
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
                    <Label htmlFor="author">Autor(a) *</Label>
                    <Input
                      id="author"
                      placeholder="Ex: Ana Clara Ribeiro"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="category">Categoria / Gênero</Label>
                    <Input
                      id="category"
                      placeholder="Ex: Tecnologia, Ficção, Filosofia..."
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="price">Preço (R$) (0 = Grátis)</Label>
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
                    <Label htmlFor="pages">Nº de Páginas</Label>
                    <Input
                      id="pages"
                      type="number"
                      min="1"
                      value={pages}
                      onChange={(e) => setPages(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="format">Formato</Label>
                    <select
                      id="format"
                      value={format}
                      onChange={(e: any) => setFormat(e.target.value)}
                      className="w-full h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="PDF">PDF</option>
                      <option value="EPUB">EPUB</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Sinopse / Descrição da Obra *</Label>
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
                <div className="p-4 rounded-xl border border-dashed border-indigo-500/40 bg-indigo-50/30 dark:bg-indigo-950/20 space-y-2">
                  <Label className="flex items-center gap-2 font-semibold text-foreground">
                    <UploadCloud className="h-4 w-4 text-indigo-600" />
                    Arquivo do Livro (Armazenamento Privado) *
                  </Label>
                  <input
                    type="file"
                    accept=".pdf,.epub"
                    onChange={(e) => setBookFile(e.target.files?.[0] || null)}
                    required
                    className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    O arquivo será guardado fora do diretório público e protegido contra acessos diretos.
                  </p>
                </div>

                {/* Upload Capa (Opcional) */}
                <div className="p-4 rounded-xl border border-dashed border-border bg-muted/30 space-y-2">
                  <Label className="flex items-center gap-2 font-semibold text-foreground">
                    <ImageIcon className="h-4 w-4 text-purple-600" />
                    Imagem de Capa (Opcional)
                  </Label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-600 file:text-white hover:file:bg-purple-700 cursor-pointer"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Se não fornecer, uma capa estilizada e dinâmica será gerada automaticamente.
                  </p>
                </div>

                <Button
                  type="submit"
                  variant="gradient"
                  size="lg"
                  disabled={uploading}
                  className="w-full shadow-md font-semibold"
                >
                  {uploading ? "Enviando e Processando Livro..." : "Cadastrar Livro no Sistema"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Lista de Livros Cadastrados */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-lg font-bold text-foreground flex items-center justify-between">
            <span>Livros Cadastrados</span>
            <Badge variant="secondary">{books.length} itens</Badge>
          </h2>

          <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1">
            {books.map((b) => (
              <Card key={b.id} className="p-4 rounded-xl border-border hover:border-indigo-500/30 transition-all">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-foreground truncate block">
                        {b.title}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{b.author}</p>
                    <div className="flex items-center gap-2 pt-1 text-[11px]">
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {b.category || "Geral"}
                      </Badge>
                      <span className="font-semibold text-foreground">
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
    </div>
  );
}
