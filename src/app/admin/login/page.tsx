"use client";

import { useState, Suspense } from "react";
import { signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

function AdminLoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await signIn("credentials", {
        redirect: false,
        email: email.trim(),
        password,
      });

      if (res?.error) {
        setError("Email ou senha de administrador incorretos.");
        toast.error("Falha no login administrativo", {
          description: "Verifique suas credenciais de administrador.",
        });
        setLoading(false);
        return;
      }

      // Valida se o utilizador logado tem de fato a role ADMIN
      const sessionRes = await fetch("/api/auth/session");
      const sessionData = await sessionRes.json();
      const role = sessionData?.user?.role;

      if (role !== "ADMIN") {
        await signOut({ redirect: false });
        setError("Acesso restrito. Esta conta é de leitor e não possui permissões administrativas.");
        toast.error("Acesso Negado", {
          description: "Use a página de login de leitores.",
        });
        setLoading(false);
        return;
      }

      toast.success("Acesso administrativo autorizado!", {
        description: "Carregando o painel de gestão...",
      });

      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError("Ocorreu um erro ao tentar realizar o login administrativo.");
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-md border-border rounded-2xl bg-card">
      <CardHeader className="space-y-1 pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="font-display text-xl font-bold">Login do Administrador</CardTitle>
          <Badge className="bg-primary text-primary-foreground text-[10px] font-sans">
            <ShieldCheck className="h-3 w-3 mr-1" />
            ADMIN
          </Badge>
        </div>
        <CardDescription className="text-xs">
          Acesso exclusivo para gestão do catálogo e banners
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="text-xs font-semibold">Acesso Negado</AlertTitle>
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-semibold">Email do Administrador</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="admin@livraria.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="pl-9 text-xs"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-xs font-semibold">Senha</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="pl-9 text-xs"
              />
            </div>
          </div>

          <Button
            type="submit"
            className="w-full font-semibold bg-primary text-primary-foreground hover:bg-primary/90 mt-2"
            disabled={loading}
          >
            {loading ? "Autenticando..." : "Entrar no Painel Admin"}
            {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col gap-2.5 border-t border-border/50 pt-4 pb-4">
        <p className="text-xs text-muted-foreground font-sans text-center">
          Precisa de uma nova conta de administrador?{" "}
          <Link
            href="/admin/register"
            className="font-semibold text-accent hover:underline"
          >
            Cadastrar Administrador
          </Link>
        </p>
        <div className="pt-2 border-t border-border/40 w-full text-center">
          <Link
            href="/login"
            className="text-[11px] text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1"
          >
            <UserCheck className="h-3 w-3" />
            É um leitor? Ir para Login de Leitores
          </Link>
        </div>
      </CardFooter>
    </Card>
  );
}

export default function AdminLoginPage() {
  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-12 relative bg-background">
      <div className="w-full max-w-md relative z-10 space-y-6">
        <div className="text-center space-y-3 flex flex-col items-center">
          <Link href="/" className="inline-block group">
            <div className="animate-float">
              <img
                src="/images/1.jpeg"
                alt="Livraria Online Logo"
                className="h-24 w-24 rounded-2xl object-cover shadow-lg border border-border group-hover:scale-105 transition-transform duration-300"
              />
            </div>
          </Link>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              Portal Administrativo
            </h1>
            <p className="text-xs text-muted-foreground font-sans mt-0.5">
              Área restrita para gestão editorial, catálogo e vitrine
            </p>
          </div>
        </div>

        <Suspense fallback={<div className="h-96 w-full rounded-xl bg-card/50 animate-pulse" />}>
          <AdminLoginForm />
        </Suspense>
      </div>
    </main>
  );
}
