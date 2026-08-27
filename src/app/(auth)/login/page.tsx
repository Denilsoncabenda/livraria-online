"use client";

import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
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
import { toast } from "sonner";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawCallback = searchParams.get("callbackUrl");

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

        toast.error("Falha ao entrar", {
          description: "Verifique seu email e senha e tente novamente.",
        });
      } else {
        toast.success("Login realizado com sucesso!", {
          description: "Acessando seu painel...",
        });

        // Consulta a sessão atual para redirecionar conforme o cargo do usuário
        const sessionRes = await fetch("/api/auth/session");
        const sessionData = await sessionRes.json();
        const role = sessionData?.user?.role;

        let targetUrl = rawCallback;
        if (!targetUrl || targetUrl === "/") {
          targetUrl = role === "ADMIN" ? "/admin" : "/biblioteca";
        }

        router.push(targetUrl);
        router.refresh();
      }
    } catch (err) {
      setError("Ocorreu um erro ao tentar realizar o login.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-md border-border rounded-2xl bg-card">
      <CardHeader className="space-y-1 pb-4">
        <CardTitle className="font-display text-xl font-bold">Entrar na Livraria</CardTitle>
        <CardDescription className="text-xs">
          Insira suas credenciais de acesso
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="text-xs font-semibold">Credenciais Inválidas</AlertTitle>
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-semibold">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="seu.email@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="pl-9 text-xs"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-xs font-semibold">Senha</Label>
            </div>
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
            className="w-full font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
            disabled={loading}
          >
            {loading ? "Entrando..." : "Entrar na Conta"}
            {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        </form>

      </CardContent>
      <CardFooter className="flex justify-center border-t border-border/50 pt-4 pb-4">
        <p className="text-xs text-muted-foreground font-sans">
          Ainda não tem uma conta?{" "}
          <Link
            href="/register"
            className="font-semibold text-primary hover:underline"
          >
            Cadastre-se gratuitamente
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-12 relative bg-background">
      <div className="w-full max-w-md relative z-10 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 rounded-2xl bg-primary items-center justify-center text-primary-foreground shadow-sm mb-2">
            <BookOpen className="h-6 w-6 text-accent" />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Bem-vindo de volta
          </h1>
          <p className="text-xs text-muted-foreground font-sans">
            Acesse sua conta para continuar suas leituras ou gerir o catálogo
          </p>
        </div>

        <Suspense fallback={<div className="h-96 w-full rounded-xl bg-card/50 animate-pulse" />}>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
