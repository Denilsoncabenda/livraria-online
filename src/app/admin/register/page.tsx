"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  Mail,
  User,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  UserPlus,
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
import { signIn } from "next-auth/react";

export default function AdminRegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [adminSecret, setAdminSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("As senhas informadas não coincidem.");
      return;
    }

    if (password.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/admin-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, adminSecret }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.erro || "Erro ao registrar administrador.");
        toast.error("Erro no cadastro", { description: data.erro });
        setLoading(false);
        return;
      }

      toast.success("Administrador cadastrado com sucesso!", {
        description: "Iniciando sessão no painel...",
      });

      // Login automático do administrador
      const loginRes = await signIn("credentials", {
        redirect: false,
        email,
        password,
      });

      if (loginRes?.ok) {
        router.push("/admin");
        router.refresh();
      } else {
        router.push("/admin/login");
      }
    } catch (err) {
      setError("Ocorreu um erro ao conectar com o servidor.");
      setLoading(false);
    }
  };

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
              Cadastrar Administrador
            </h1>
            <p className="text-xs text-muted-foreground font-sans mt-0.5">
              Criação de nova credencial administrativa para gestão do sistema
            </p>
          </div>
        </div>

        <Card className="shadow-md border-border rounded-2xl bg-card">
          <CardHeader className="space-y-1 pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="font-display text-xl font-bold">Novo Administrador</CardTitle>
              <Badge className="bg-primary text-primary-foreground text-[10px] font-sans">
                <ShieldCheck className="h-3 w-3 mr-1" />
                ADMIN
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Preencha os dados da conta administrativa
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle className="text-xs font-semibold">Falha no Cadastro</AlertTitle>
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-xs font-semibold">Nome Completo</Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="name"
                    type="text"
                    placeholder="Ex: Administrador Editorial"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="pl-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-xs font-semibold">Email Administrativo</Label>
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
                    placeholder="Pelo menos 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pl-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-xs font-semibold">Confirmar Senha</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="Repita a senha"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="pl-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="adminSecret" className="text-xs font-semibold">Chave de Registo Administrativo</Label>
                <div className="relative">
                  <ShieldCheck className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="adminSecret"
                    type="password"
                    placeholder="Chave secreta de autorização"
                    value={adminSecret}
                    onChange={(e) => setAdminSecret(e.target.value)}
                    required
                    className="pl-9 text-xs"
                  />
                </div>
                <p className="text-[10px] text-muted-foreground">Necessária para criar uma conta administrativa.</p>
              </div>

              <Button
                type="submit"
                className="w-full mt-2 font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
                disabled={loading}
              >
                {loading ? "Criando Conta Admin..." : "Concluir Cadastro Admin"}
                {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
              </Button>
            </form>
          </CardContent>
          <CardFooter className="flex flex-col gap-2.5 border-t border-border/50 pt-4 pb-4">
            <p className="text-xs text-muted-foreground font-sans text-center">
              Já possui conta de administrador?{" "}
              <Link
                href="/admin/login"
                className="font-semibold text-primary hover:underline"
              >
                Entrar no Admin
              </Link>
            </p>
            <div className="pt-2 border-t border-border/40 w-full text-center">
              <Link
                href="/register"
                className="text-[11px] text-muted-foreground hover:text-accent transition-colors inline-flex items-center gap-1"
              >
                <UserPlus className="h-3 w-3" />
                Cadastrar como Leitor comum
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
