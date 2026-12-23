"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Group as Users,
  ShieldCheck,
  UserBadgeCheck as UserCheck,
  UserXmark as UserX,
  Search,
  Refresh as RefreshCw,
  Eye,
  OpenBook as BookOpen,
  NavArrowLeft as ChevronLeft,
  NavArrowRight as ChevronRight,
  Clock,
  ShieldAlert,
  UserCrown as UserCog,
  CheckCircle as CheckCircle2,
  Prohibition as Ban,
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { useSettings } from "@/components/providers/SettingsProvider";

interface UserListItem {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  booksCount: number;
}

interface UsersSummary {
  totalUsers: number;
  totalAdmins: number;
  totalReaders: number;
  totalActive: number;
  totalInactive: number;
}

interface UserLibraryItem {
  id: string;
  bookId: string;
  purchased: boolean;
  saved: boolean;
  lastPageRead: number;
  savedAt: string;
  book: {
    id: string;
    title: string;
    author: string;
    format: string;
    price: number;
    pages: number | null;
  };
}

interface UserAuditItem {
  id: string;
  timestamp: string;
  action: string;
  role: string | null;
  ip: string | null;
  location: string | null;
  details: string | null;
}

interface UserDetailsPayload {
  user: Omit<UserListItem, "booksCount">;
  library: UserLibraryItem[];
  recentLogs: UserAuditItem[];
}

interface PendingAction {
  user: UserListItem;
  type: "status" | "role";
  nextIsActive?: boolean;
  nextRole?: "USER" | "ADMIN";
}

export function AdminUsersView({ currentAdminId }: { currentAdminId: string }) {
  const { settings } = useSettings();

  const [users, setUsers] = useState<UserListItem[]>([]);
  const [summary, setSummary] = useState<UsersSummary>({
    totalUsers: 0,
    totalAdmins: 0,
    totalReaders: 0,
    totalActive: 0,
    totalInactive: 0,
  });
  const [loading, setLoading] = useState(true);

  // Filtros e paginação
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "USER" | "ADMIN">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const pageSize = 10;

  // Modal de detalhes
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsData, setDetailsData] = useState<UserDetailsPayload | null>(null);

  // Modal de confirmação
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  // Debounce da pesquisa
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: debouncedQuery,
        role: roleFilter,
        status: statusFilter,
        page: String(page),
        pageSize: String(pageSize),
      });

      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        cache: "no-store",
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.erro || "Erro ao carregar utilizadores");
      }

      setUsers(data.users || []);
      setSummary(
        data.summary || {
          totalUsers: 0,
          totalAdmins: 0,
          totalReaders: 0,
          totalActive: 0,
          totalInactive: 0,
        }
      );
      setTotalPages(data.pagination?.totalPages || 1);
      setTotalFiltered(data.pagination?.total || 0);
    } catch (err: any) {
      toast.error("Falha ao carregar utilizadores", {
        description: err.message || "Tente novamente dentro de instantes.",
      });
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, roleFilter, statusFilter, page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openDetails = async (userId: string) => {
    setDetailsOpen(true);
    setDetailsLoading(true);
    setDetailsData(null);

    try {
      const res = await fetch(`/api/admin/users/${userId}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.erro || "Erro ao carregar detalhes");
      }
      setDetailsData(data);
    } catch (err: any) {
      toast.error("Erro ao consultar detalhes", {
        description: err.message,
      });
      setDetailsOpen(false);
    } finally {
      setDetailsLoading(false);
    }
  };

  const confirmPendingAction = async () => {
    if (!pendingAction) return;
    setSubmittingAction(true);

    try {
      const payload =
        pendingAction.type === "status"
          ? { isActive: pendingAction.nextIsActive }
          : { role: pendingAction.nextRole };

      const res = await fetch(`/api/admin/users/${pendingAction.user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.erro || "Operação não autorizada");
      }

      toast.success(
        pendingAction.type === "status"
          ? pendingAction.nextIsActive
            ? "Conta activada com sucesso!"
            : "Conta desactivada com sucesso!"
          : `Papel alterado para ${pendingAction.nextRole}!`,
        {
          description: `${pendingAction.user.name} (${pendingAction.user.email}) foi actualizado.`,
        }
      );

      setPendingAction(null);
      await fetchUsers();
    } catch (err: any) {
      toast.error("Não foi possível concluir a operação", {
        description: err.message,
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString("pt-PT", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return iso;
    }
  };

  const formatDateTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("pt-PT", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* 1. Cartões KPI */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <Card className="rounded-lg border-border bg-card">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Total de Utilizadores</p>
              <p className="font-display text-2xl font-bold text-foreground">{summary.totalUsers}</p>
            </div>
            <div className="h-9 w-9 rounded-md bg-secondary flex items-center justify-center border border-border">
              <Users className="h-4 w-4 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border bg-card">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Leitores</p>
              <p className="font-display text-2xl font-bold text-foreground">{summary.totalReaders}</p>
            </div>
            <div className="h-9 w-9 rounded-md bg-secondary flex items-center justify-center border border-border">
              <BookOpen className="h-4 w-4 text-accent" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border bg-card">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Administradores</p>
              <p className="font-display text-2xl font-bold text-primary">{summary.totalAdmins}</p>
            </div>
            <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center border border-primary/20">
              <ShieldCheck className="h-4 w-4 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border bg-card">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Contas Activas</p>
              <p className="font-display text-2xl font-bold text-emerald-600">{summary.totalActive}</p>
            </div>
            <div className="h-9 w-9 rounded-md bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <UserCheck className="h-4 w-4 text-emerald-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border bg-card col-span-2 md:col-span-1">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Contas Inactivas</p>
              <p className="font-display text-2xl font-bold text-[hsl(var(--destructive-text))]">{summary.totalInactive}</p>
            </div>
            <div className="h-9 w-9 rounded-md bg-destructive/10 flex items-center justify-center border border-destructive/20">
              <UserX className="h-4 w-4 text-[hsl(var(--destructive-text))]" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. Barra de Pesquisa e Filtros */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-card p-3.5 rounded-lg border border-border shadow-xs">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Pesquisar por nome ou email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9 h-9 text-xs rounded-md bg-background"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as "ALL" | "USER" | "ADMIN");
              setPage(1);
            }}
            className="h-9 text-xs rounded-md border border-input bg-background px-3 font-medium outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">Todos os Papéis</option>
            <option value="USER">Leitores (USER)</option>
            <option value="ADMIN">Administradores (ADMIN)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE");
              setPage(1);
            }}
            className="h-9 text-xs rounded-md border border-input bg-background px-3 font-medium outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">Todos os Estados</option>
            <option value="ACTIVE">Activos</option>
            <option value="INACTIVE">Inactivos</option>
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchUsers}
            disabled={loading}
            className="h-9 gap-1.5 text-xs rounded-md"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
        </div>
      </div>

      {/* 3. Tabela Responsiva */}
      <Card className="rounded-lg border-border bg-card overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center space-y-2">
              <RefreshCw className="h-7 w-7 text-primary animate-spin mx-auto" />
              <p className="text-xs text-muted-foreground">A carregar utilizadores...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Users className="h-9 w-9 text-muted-foreground/50 mx-auto" />
              <h3 className="text-sm font-semibold text-foreground">
                Nenhum utilizador encontrado
              </h3>
              <p className="text-xs text-muted-foreground">
                Ajuste a pesquisa ou os filtros para visualizar outros resultados.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-sans">
                <thead>
                  <tr className="border-b border-border bg-secondary/40 text-muted-foreground">
                    <th className="text-left py-3 px-4 font-semibold">Nome</th>
                    <th className="text-left py-3 px-4 font-semibold">Email</th>
                    <th className="text-left py-3 px-4 font-semibold">Papel</th>
                    <th className="text-left py-3 px-4 font-semibold">Estado</th>
                    <th className="text-left py-3 px-4 font-semibold hidden md:table-cell">Registo</th>
                    <th className="text-center py-3 px-4 font-semibold hidden sm:table-cell">Livros</th>
                    <th className="text-right py-3 px-4 font-semibold">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {users.map((u) => {
                    const isSelf = u.id === currentAdminId;
                    return (
                      <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-4 font-semibold text-foreground">
                          <div className="flex items-center gap-2">
                            <span className="truncate max-w-[160px]">{u.name}</span>
                            {isSelf && (
                              <Badge variant="outline" className="text-[9px] px-1.5 py-0">
                                Você
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground truncate max-w-[200px]">
                          {u.email}
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            variant={u.role === "ADMIN" ? "default" : "secondary"}
                            className="text-[10px] font-mono"
                          >
                            {u.role}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          {u.isActive ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px]">
                              Activo
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="text-[10px]">
                              Inactivo
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground hidden md:table-cell">
                          {formatDate(u.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-center font-mono hidden sm:table-cell">
                          {u.booksCount}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openDetails(u.id)}
                              className="h-8 px-2.5 text-xs gap-1"
                              title="Ver detalhes e actividade"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span className="hidden lg:inline">Detalhes</span>
                            </Button>

                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isSelf && u.isActive}
                              onClick={() =>
                                setPendingAction({
                                  user: u,
                                  type: "status",
                                  nextIsActive: !u.isActive,
                                })
                              }
                              className={`h-8 px-2.5 text-xs gap-1 ${
                                u.isActive
                                  ? "text-[hsl(var(--destructive-text))] hover:bg-destructive/10"
                                  : "text-emerald-600 hover:bg-emerald-500/10"
                              }`}
                              title={
                                isSelf
                                  ? "Não pode desactivar a sua própria conta"
                                  : u.isActive
                                  ? "Desactivar conta"
                                  : "Activar conta"
                              }
                            >
                              {u.isActive ? (
                                <>
                                  <Ban className="h-3.5 w-3.5" />
                                  <span className="hidden xl:inline">Desactivar</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span className="hidden xl:inline">Activar</span>
                                </>
                              )}
                            </Button>

                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isSelf && u.role === "ADMIN"}
                              onClick={() =>
                                setPendingAction({
                                  user: u,
                                  type: "role",
                                  nextRole: u.role === "ADMIN" ? "USER" : "ADMIN",
                                })
                              }
                              className="h-8 px-2.5 text-xs gap-1"
                              title={
                                isSelf
                                  ? "Não pode alterar o seu próprio papel"
                                  : u.role === "ADMIN"
                                  ? "Alterar para USER"
                                  : "Promover para ADMIN"
                              }
                            >
                              <UserCog className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">
                                {u.role === "ADMIN" ? "Tornar Leitor" : "Tornar Admin"}
                              </span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>

        {/* 4. Paginação */}
        {!loading && totalFiltered > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border bg-secondary/20 text-xs text-muted-foreground">
            <p>
              Mostrando <span className="font-semibold text-foreground">{users.length}</span> de{" "}
              <span className="font-semibold text-foreground">{totalFiltered}</span> utilizador(es) — Página{" "}
              <span className="font-semibold text-foreground">{page}</span> de{" "}
              <span className="font-semibold text-foreground">{totalPages}</span>
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-8 text-xs gap-1 rounded-md"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-8 text-xs gap-1 rounded-md"
              >
                Próxima
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* 5. Modal de Detalhes do Utilizador */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-lg">Detalhes do Utilizador</DialogTitle>
            <DialogDescription className="text-xs">
              Informações da conta, livros associados e últimos 20 registos de actividade
            </DialogDescription>
          </DialogHeader>

          {detailsLoading ? (
            <div className="py-10 text-center space-y-2">
              <RefreshCw className="h-6 w-6 text-primary animate-spin mx-auto" />
              <p className="text-xs text-muted-foreground">A carregar informações...</p>
            </div>
          ) : detailsData ? (
            <div className="space-y-5 text-xs">
              {/* Cabeçalho do utilizador */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-md bg-secondary/30 border border-border">
                <div>
                  <span className="text-[10px] uppercase text-muted-foreground block">Nome</span>
                  <span className="font-semibold text-foreground">{detailsData.user.name}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-muted-foreground block">Email</span>
                  <span className="font-medium text-foreground">{detailsData.user.email}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-muted-foreground block">Papel &amp; Estado</span>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant={detailsData.user.role === "ADMIN" ? "default" : "secondary"} className="text-[10px]">
                      {detailsData.user.role}
                    </Badge>
                    <Badge variant={detailsData.user.isActive ? "outline" : "destructive"} className="text-[10px]">
                      {detailsData.user.isActive ? "Activo" : "Inactivo"}
                    </Badge>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-muted-foreground block">Data de Registo</span>
                  <span className="text-foreground">{formatDateTime(detailsData.user.createdAt)}</span>
                </div>
              </div>

              {/* Biblioteca e Progresso */}
              <div className="space-y-2">
                <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-accent" />
                  Livros Guardados / Adquiridos ({detailsData.library.length})
                </h4>
                {detailsData.library.length === 0 ? (
                  <p className="text-muted-foreground py-3 px-3 rounded-md border border-dashed border-border">
                    Este utilizador ainda não possui livros na biblioteca.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {detailsData.library.map((item) => {
                      const pct = item.book.pages
                        ? Math.min(100, Math.round((item.lastPageRead / item.book.pages) * 100))
                        : null;
                      return (
                        <div
                          key={item.id}
                          className="p-2.5 rounded-md border border-border bg-card flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate">{item.book.title}</p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {item.book.author} • {item.book.format} •{" "}
                              {item.book.price === 0
                                ? "Grátis"
                                : formatCurrency(item.book.price, settings.currencySymbol)}
                            </p>
                          </div>
                          <div className="text-right shrink-0 space-y-1">
                            <div className="flex items-center gap-1 justify-end">
                              {item.purchased && (
                                <Badge className="text-[9px] bg-accent text-accent-foreground">Adquirido</Badge>
                              )}
                              {item.saved && (
                                <Badge variant="outline" className="text-[9px]">Salvo</Badge>
                              )}
                            </div>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              Pág. {item.lastPageRead}
                              {item.book.pages ? `/${item.book.pages} (${pct}%)` : ""}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Últimos 20 logs */}
              <div className="space-y-2">
                <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-primary" />
                  Actividade Recente ({detailsData.recentLogs.length})
                </h4>
                {detailsData.recentLogs.length === 0 ? (
                  <p className="text-muted-foreground py-3 px-3 rounded-md border border-dashed border-border">
                    Sem registos de actividade para este utilizador.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {detailsData.recentLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-2 rounded-lg border border-border/60 bg-muted/20 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-foreground">{log.action}</span>
                          <span className="text-[10px] text-muted-foreground ml-2">
                            {log.location || "Local"} {log.ip ? `• ${log.ip}` : ""}
                          </span>
                        </div>
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {formatDateTime(log.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* 6. Modal de Confirmação (sem confirm() nativo) */}
      <Dialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open && !submittingAction) setPendingAction(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-base flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-accent" />
              Confirmar Alteração
            </DialogTitle>
            <DialogDescription className="text-xs pt-1">
              {pendingAction?.type === "status" ? (
                pendingAction.nextIsActive ? (
                  <>
                    Tem a certeza de que pretende <strong>activar</strong> a conta de{" "}
                    <strong>{pendingAction.user.name}</strong> ({pendingAction.user.email})?
                  </>
                ) : (
                  <>
                    Tem a certeza de que pretende <strong>desactivar</strong> a conta de{" "}
                    <strong>{pendingAction.user.name}</strong> ({pendingAction.user.email})? O utilizador
                    perderá imediatamente o acesso ao sistema.
                  </>
                )
              ) : pendingAction ? (
                <>
                  Tem a certeza de que pretende alterar o papel de{" "}
                  <strong>{pendingAction.user.name}</strong> ({pendingAction.user.email}) de{" "}
                  <strong>{pendingAction.user.role}</strong> para{" "}
                  <strong>{pendingAction.nextRole}</strong>?
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submittingAction}
              onClick={() => setPendingAction(null)}
              className="rounded-md text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              variant={
                pendingAction?.type === "status" && !pendingAction.nextIsActive
                  ? "destructive"
                  : "default"
              }
              disabled={submittingAction}
              onClick={confirmPendingAction}
              className="rounded-md text-xs font-semibold"
            >
              {submittingAction ? "A processar..." : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
