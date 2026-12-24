"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Search,
  Refresh as RefreshCw,
  Trash as Trash2,
  Download,
  Clock,
  User,
  Book as BookPlus,
  EditPencil as Edit3,
  ControlSlider as Sliders,
  MediaImage as ImageIcon,
  CheckCircle as CheckCircle2,
  MultiplePages as Layers,
  NavArrowDown as ChevronDown,
  NavArrowUp as ChevronUp,
  Globe,
  SmartphoneDevice as Smartphone,
  Computer as Monitor,
  PenTablet as Tablet,
  LogIn,
  LogOut,
  WarningTriangle as AlertTriangle,
  ShoppingBag,
  OpenBook as BookOpen,
  UserPlus,
  UserBadgeCheck as UserCheck,
  UserCrown as UserCog,
  ReportColumns as Receipt,
  CheckCircle,
  XmarkCircle as XCircle,
  Undo as RotateCcw,
  Copy,
  Check,
  MapPin,
  Laptop,
  BellNotification,
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { AuditLogEntry, AuditAction } from "@/lib/audit-log";

const ACTION_CONFIG: Record<
  AuditAction,
  { label: string; color: string; badgeVariant: string; icon: React.ReactNode; category: "AUTH" | "BOOKS" | "ADMIN" }
> = {
  AUTH_LOGIN_SUCCESS: {
    label: "Login Efetuado",
    color: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
    badgeVariant: "default",
    icon: <LogIn className="h-4 w-4 text-emerald-600" />,
    category: "AUTH",
  },
  AUTH_LOGIN_FAILED: {
    label: "Falha de Login",
    color: "text-red-600 bg-red-500/10 border-red-500/20",
    badgeVariant: "destructive",
    icon: <AlertTriangle className="h-4 w-4 text-red-600" />,
    category: "AUTH",
  },
  AUTH_LOGOUT: {
    label: "Logout / Saída",
    color: "text-muted-foreground bg-secondary border-border",
    badgeVariant: "outline",
    icon: <LogOut className="h-4 w-4 text-muted-foreground" />,
    category: "AUTH",
  },
  AUTH_REGISTER: {
    label: "Registo de Leitor",
    color: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20",
    badgeVariant: "secondary",
    icon: <UserPlus className="h-4 w-4 text-blue-600 dark:text-blue-400" />,
    category: "AUTH",
  },
  ADMIN_REGISTER: {
    label: "Registo de Admin",
    color: "text-primary bg-primary/10 border-primary/20",
    badgeVariant: "default",
    icon: <ShieldCheck className="h-4 w-4 text-primary" />,
    category: "AUTH",
  },
  BOOK_PURCHASE: {
    label: "Compra de Livro",
    color: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
    badgeVariant: "default",
    icon: <ShoppingBag className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
    category: "BOOKS",
  },
  BOOK_READ_START: {
    label: "Leitura Online",
    color: "text-teal-600 bg-teal-500/10 border-teal-500/20",
    badgeVariant: "secondary",
    icon: <BookOpen className="h-4 w-4 text-teal-600" />,
    category: "BOOKS",
  },
  BOOK_DOWNLOAD: {
    label: "Download de Livro",
    color: "text-cyan-600 bg-cyan-500/10 border-cyan-500/20",
    badgeVariant: "outline",
    icon: <Download className="h-4 w-4 text-cyan-600" />,
    category: "BOOKS",
  },
  BOOK_CREATE: {
    label: "Criação de Livro",
    color: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
    badgeVariant: "default",
    icon: <BookPlus className="h-4 w-4 text-emerald-600" />,
    category: "ADMIN",
  },
  BOOK_UPDATE: {
    label: "Edição de Livro",
    color: "text-blue-600 bg-blue-500/10 border-blue-500/20",
    badgeVariant: "secondary",
    icon: <Edit3 className="h-4 w-4 text-blue-600" />,
    category: "ADMIN",
  },
  BOOK_DELETE: {
    label: "Exclusão de Livro",
    color: "text-[hsl(var(--destructive-text))] bg-destructive/10 border-destructive/20",
    badgeVariant: "destructive",
    icon: <Trash2 className="h-4 w-4 text-[hsl(var(--destructive-text))]" />,
    category: "ADMIN",
  },
  SETTINGS_UPDATE: {
    label: "Configuração Geral",
    color: "text-amber-600 bg-amber-500/10 border-amber-500/20",
    badgeVariant: "outline",
    icon: <Sliders className="h-4 w-4 text-amber-600" />,
    category: "ADMIN",
  },
  BANNER_UPDATE: {
    label: "Banners da Vitrine",
    color: "text-purple-600 bg-purple-500/10 border-purple-500/20",
    badgeVariant: "outline",
    icon: <ImageIcon className="h-4 w-4 text-purple-600" />,
    category: "ADMIN",
  },
  LIBRARY_REMOVE_USER_BOOK: {
    label: "Remoção de Biblioteca",
    color: "text-orange-600 bg-orange-500/10 border-orange-500/20",
    badgeVariant: "outline",
    icon: <Trash2 className="h-4 w-4 text-orange-600" />,
    category: "ADMIN",
  },
  AUDIT_LOGS_CLEARED: {
    label: "Logs Limpos",
    color: "text-red-600 bg-red-500/10 border-red-500/20",
    badgeVariant: "destructive",
    icon: <Trash2 className="h-4 w-4 text-red-600" />,
    category: "ADMIN",
  },
  USER_STATUS_UPDATE: {
    label: "Estado de Utilizador",
    color: "text-amber-600 bg-amber-500/10 border-amber-500/20",
    badgeVariant: "outline",
    icon: <UserCheck className="h-4 w-4 text-amber-600" />,
    category: "ADMIN",
  },
  USER_ROLE_UPDATE: {
    label: "Papel de Utilizador",
    color: "text-primary bg-primary/10 border-primary/20",
    badgeVariant: "default",
    icon: <UserCog className="h-4 w-4 text-primary" />,
    category: "ADMIN",
  },
  ORDER_CREATE: {
    label: "Pedido Criado",
    color: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20",
    badgeVariant: "secondary",
    icon: <Receipt className="h-4 w-4 text-blue-600 dark:text-blue-400" />,
    category: "BOOKS",
  },
  ORDER_PAYMENT_CONFIRMED: {
    label: "Pagamento Confirmado",
    color: "text-emerald-600 bg-emerald-500/10 border-emerald-500/20",
    badgeVariant: "default",
    icon: <CheckCircle className="h-4 w-4 text-emerald-600" />,
    category: "ADMIN",
  },
  ORDER_PAYMENT_REJECTED: {
    label: "Pagamento Recusado",
    color: "text-red-600 bg-red-500/10 border-red-500/20",
    badgeVariant: "destructive",
    icon: <XCircle className="h-4 w-4 text-red-600" />,
    category: "ADMIN",
  },
  ORDER_CANCELLED: {
    label: "Pedido Cancelado",
    color: "text-orange-600 bg-orange-500/10 border-orange-500/20",
    badgeVariant: "outline",
    icon: <XCircle className="h-4 w-4 text-orange-600" />,
    category: "ADMIN",
  },
  ORDER_REFUNDED: {
    label: "Reembolso administrativo registado",
    color: "text-purple-600 bg-purple-500/10 border-purple-500/20",
    badgeVariant: "outline",
    icon: <RotateCcw className="h-4 w-4 text-purple-600" />,
    category: "ADMIN",
  },
  ADMIN_ANNOUNCEMENT_SEND: {
    label: "Comunicado individual",
    color: "text-primary bg-primary/10 border-primary/20",
    badgeVariant: "default",
    icon: <BellNotification className="h-4 w-4 text-primary" />,
    category: "ADMIN",
  },
  ADMIN_ANNOUNCEMENT_SEND_ALL: {
    label: "Comunicado geral",
    color: "text-amber-700 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
    badgeVariant: "outline",
    icon: <BellNotification className="h-4 w-4 text-amber-600" />,
    category: "ADMIN",
  },
};

export function AdminAuditView() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [selectedAction, setSelectedAction] = useState<string>("ALL");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [copiedIp, setCopiedIp] = useState<string | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/audit-logs", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      } else {
        toast.error("Erro ao carregar os logs de auditoria.");
      }
    } catch {
      toast.error("Falha ao comunicar com o servidor.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleClearLogs = async () => {
    if (!confirm("Tem a certeza de que deseja limpar todos os registos de auditoria?")) {
      return;
    }

    try {
      const res = await fetch("/api/admin/audit-logs", { method: "DELETE" });
      if (res.ok) {
        toast.success("Histórico de auditoria limpo com sucesso.");
        fetchLogs();
      } else {
        toast.error("Erro ao limpar os logs.");
      }
    } catch {
      toast.error("Falha ao processar solicitação.");
    }
  };

  const handleExportJson = () => {
    if (logs.length === 0) {
      toast.info("Nenhum log disponível para exportação.");
      return;
    }
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Arquivo de logs exportado com sucesso.");
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIp(text);
    toast.success("IP copiado com sucesso!");
    setTimeout(() => setCopiedIp(null), 2000);
  };

  // Filtragem e busca
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const actionConfig = ACTION_CONFIG[log.action];
      const matchesCategory =
        categoryFilter === "ALL" || (actionConfig && actionConfig.category === categoryFilter);
      const matchesAction = selectedAction === "ALL" || log.action === selectedAction;

      const term = search.toLowerCase().trim();
      if (!term) return matchesCategory && matchesAction;

      const matchesSearch =
        log.userEmail?.toLowerCase().includes(term) ||
        log.userName?.toLowerCase().includes(term) ||
        log.userId?.toLowerCase().includes(term) ||
        log.action?.toLowerCase().includes(term) ||
        log.ip?.toLowerCase().includes(term) ||
        log.location?.toLowerCase().includes(term) ||
        log.device?.browser?.toLowerCase().includes(term) ||
        log.device?.os?.toLowerCase().includes(term) ||
        log.targetId?.toLowerCase().includes(term) ||
        JSON.stringify(log.details || {}).toLowerCase().includes(term);

      return matchesCategory && matchesAction && matchesSearch;
    });
  }, [logs, categoryFilter, selectedAction, search]);

  // Métricas
  const stats = useMemo(() => {
    const total = logs.length;
    const loginsSuccess = logs.filter((l) => l.action === "AUTH_LOGIN_SUCCESS").length;
    const loginsFailed = logs.filter((l) => l.action === "AUTH_LOGIN_FAILED").length;
    const bookEvents = logs.filter((l) => ["BOOK_PURCHASE", "BOOK_READ_START", "BOOK_DOWNLOAD"].includes(l.action)).length;
    const uniqueIps = new Set(logs.map((l) => l.ip).filter(Boolean)).size;
    return { total, loginsSuccess, loginsFailed, bookEvents, uniqueIps };
  }, [logs]);

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      return isoString;
    }
  };

  const getDeviceIcon = (type?: string) => {
    switch (type) {
      case "Mobile":
        return <Smartphone className="h-3.5 w-3.5" />;
      case "Tablet":
        return <Tablet className="h-3.5 w-3.5" />;
      default:
        return <Monitor className="h-3.5 w-3.5" />;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-lg bg-primary/10 text-primary border border-primary/20">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display tracking-tight">Logs do sistema &amp; Acessos</h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Registo de acessos, dispositivos utilizados, cidade, país, endereços IP e atividades da plataforma
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchLogs}
            disabled={loading}
            className="gap-1.5 text-xs rounded-md"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportJson}
            disabled={logs.length === 0}
            className="gap-1.5 text-xs rounded-md"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearLogs}
            disabled={logs.length === 0}
            className="gap-1.5 text-xs text-[hsl(var(--destructive-text))] hover:text-[hsl(var(--destructive-text))] hover:bg-destructive/10 rounded-md"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Limpar Logs
          </Button>
        </div>
      </div>

      {/* Cartões de Métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="p-4 rounded-lg bg-card border border-border/60 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">Total de Registos</span>
            <Layers className="h-4 w-4 text-primary" />
          </div>
          <p className="text-2xl font-bold font-display">{stats.total}</p>
        </div>

        <div className="p-4 rounded-lg bg-card border border-border/60 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">Logins com Sucesso</span>
            <LogIn className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold font-display text-emerald-600">{stats.loginsSuccess}</p>
        </div>

        <div className="p-4 rounded-lg bg-card border border-border/60 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">Falhas de Login</span>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </div>
          <p className="text-2xl font-bold font-display text-red-600">{stats.loginsFailed}</p>
        </div>

        <div className="p-4 rounded-lg bg-card border border-border/60 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">Leituras / Compras</span>
            <BookOpen className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold font-display text-amber-600 dark:text-amber-400">{stats.bookEvents}</p>
        </div>

        <div className="p-4 rounded-lg bg-card border border-border/60 shadow-xs space-y-1 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">IPs Únicos</span>
            <Globe className="h-4 w-4 text-primary" />
          </div>
          <p className="text-2xl font-bold font-display text-primary">{stats.uniqueIps}</p>
        </div>
      </div>

      {/* Barra de Filtros e Pesquisa */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-card p-3 rounded-lg border border-border/60 shadow-xs">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Pesquisar por email, nome, cidade, país, IP, dispositivo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-xs rounded-md bg-background"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 text-xs rounded-md border border-input bg-background px-3 font-medium outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">Todas as Categorias</option>
            <option value="AUTH">Autenticação (Logins/Saídas)</option>
            <option value="BOOKS">Atividades de Livros (Leituras/Compras)</option>
            <option value="ADMIN">Ações Administrativas</option>
          </select>

          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="h-9 text-xs rounded-md border border-input bg-background px-3 font-medium outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">Todas as Ações</option>
            <option value="AUTH_LOGIN_SUCCESS">Login Efetuado</option>
            <option value="AUTH_LOGIN_FAILED">Falha de Login</option>
            <option value="AUTH_LOGOUT">Logout</option>
            <option value="AUTH_REGISTER">Registo de Conta</option>
            <option value="ADMIN_REGISTER">Registo de Admin</option>
            <option value="BOOK_READ_START">Leitura de Livro</option>
            <option value="BOOK_PURCHASE">Compra de Livro</option>
            <option value="BOOK_DOWNLOAD">Download de Livro</option>
            <option value="BOOK_CREATE">Criação de Livro (Admin)</option>
            <option value="BOOK_UPDATE">Edição de Livro (Admin)</option>
            <option value="BOOK_DELETE">Exclusão de Livro (Admin)</option>
            <option value="SETTINGS_UPDATE">Configurações (Admin)</option>
            <option value="BANNER_UPDATE">Banners da Vitrine (Admin)</option>
            <option value="LIBRARY_REMOVE_USER_BOOK">Remoção de Biblioteca (Admin)</option>
            <option value="USER_STATUS_UPDATE">Estado de Utilizador (Admin)</option>
            <option value="USER_ROLE_UPDATE">Papel de Utilizador (Admin)</option>
            <option value="ORDER_CREATE">Pedido Criado</option>
            <option value="ORDER_PAYMENT_CONFIRMED">Pagamento Confirmado (Admin)</option>
            <option value="ORDER_PAYMENT_REJECTED">Pagamento Recusado (Admin)</option>
            <option value="ORDER_CANCELLED">Pedido Cancelado (Admin)</option>
            <option value="ORDER_REFUNDED">Pedido Reembolsado (Admin)</option>
            <option value="AUDIT_LOGS_CLEARED">Logs Limpos (Admin)</option>
          </select>
        </div>
      </div>

      {/* Lista de Registos de Auditoria */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center bg-card rounded-lg border border-border/60">
            <RefreshCw className="h-8 w-8 text-primary animate-spin mx-auto mb-3" />
            <p className="text-sm font-medium text-muted-foreground">Carregando dados de auditoria...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-12 text-center bg-card rounded-lg border border-border/60 space-y-2">
            <CheckCircle2 className="h-10 w-10 text-muted-foreground/50 mx-auto" />
            <h3 className="text-sm font-semibold">Nenhum evento registrado</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              {search || selectedAction !== "ALL" || categoryFilter !== "ALL"
                ? "Nenhum evento corresponde aos filtros de busca aplicados."
                : "Os registros de login, saída, leituras e ações administrativas aparecerão aqui."}
            </p>
          </div>
        ) : (
          filteredLogs.map((log) => {
            const config = ACTION_CONFIG[log.action] || {
              label: log.action,
              color: "text-muted-foreground bg-muted border-border",
              icon: <Layers className="h-4 w-4" />,
            };
            const isExpanded = expandedLogId === log.id;

            return (
              <div
                key={log.id}
                className="bg-card rounded-lg border border-border/60 shadow-xs overflow-hidden transition-all duration-200 hover:border-border"
              >
                <div
                  onClick={() => setExpandedLogId(isExpanded ? null : (log.id || null))}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 cursor-pointer hover:bg-muted/30 transition-colors"
                >
                  {/* Lado Esquerdo: Ação, Utilizador, Dispositivo e Localização */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className={`p-2.5 rounded-md border shrink-0 mt-0.5 lg:mt-0 ${config.color}`}>
                      {config.icon}
                    </div>

                    <div className="min-w-0 space-y-1.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-foreground">
                          {config.label}
                        </span>

                        {log.role && (
                          <Badge
                            variant={log.role === "ADMIN" ? "default" : "outline"}
                            className={`text-[9px] uppercase tracking-wider px-1.5 py-0 ${
                              log.role === "ADMIN" ? "bg-primary text-primary-foreground" : ""
                            }`}
                          >
                            {log.role}
                          </Badge>
                        )}
                      </div>

                      {/* Usuário, Dispositivo, Localização e Hora */}
                      <div className="flex items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground flex-wrap">
                        <span className="flex items-center gap-1 font-medium text-foreground">
                          <User className="h-3 w-3 text-muted-foreground" />
                          {log.userName || log.userEmail || log.userId || "Visitante / Anónimo"}
                        </span>

                        {log.device?.browser && (
                          <span className="flex items-center gap-1 bg-muted/60 px-2 py-0.5 rounded-md text-[10px] font-medium">
                            {getDeviceIcon(log.device.type)}
                            {log.device.os} • {log.device.browser}
                          </span>
                        )}

                        <span className="flex items-center gap-1 bg-primary/10 text-primary font-medium px-2 py-0.5 rounded-md text-[10px]">
                          <MapPin className="h-2.5 w-2.5" />
                          {log.location || "Luanda, Angola"}
                        </span>

                        {log.ip && (
                          <span className="flex items-center gap-1 font-mono bg-muted/60 px-1.5 py-0.5 rounded-md text-[10px]">
                            <Globe className="h-2.5 w-2.5 text-muted-foreground" />
                            {log.ip}
                          </span>
                        )}

                        <span className="flex items-center gap-1 text-[10px] ml-auto lg:ml-0">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          {formatDate(log.timestamp)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Lado Direito: Botão Expandir */}
                  <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
                    <Button variant="ghost" size="sm" className="h-7 text-[11px] gap-1 px-2">
                      {isExpanded ? (
                        <>
                          Ocultar <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Detalhes <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Detalhes expandidos limpos e estruturados (SEM payload JSON) */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-border/40 bg-muted/20 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                      {/* Localização com Cidade e País */}
                      <div className="p-3 rounded-md bg-background border border-border/50 space-y-1">
                        <div className="flex items-center gap-1.5 text-primary">
                          <MapPin className="h-3.5 w-3.5" />
                          <span className="text-[10px] uppercase font-bold tracking-wider">Localização de Acesso</span>
                        </div>
                        <p className="font-semibold text-xs text-foreground">
                          {log.location || "Luanda, Angola"}
                        </p>
                      </div>

                      {/* Dispositivo e Sistema */}
                      <div className="p-3 rounded-md bg-background border border-border/50 space-y-1">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Laptop className="h-3.5 w-3.5" />
                          <span className="text-[10px] uppercase font-bold tracking-wider">Dispositivo &amp; SO</span>
                        </div>
                        <p className="font-medium text-xs text-foreground truncate">
                          {log.device?.os || "Desconhecido"} ({log.device?.type || "Desktop"})
                        </p>
                      </div>

                      {/* Navegador */}
                      <div className="p-3 rounded-md bg-background border border-border/50 space-y-1">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Globe className="h-3.5 w-3.5" />
                          <span className="text-[10px] uppercase font-bold tracking-wider">Navegador Web</span>
                        </div>
                        <p className="font-medium text-xs text-foreground truncate">
                          {log.device?.browser || "Desconhecido"}
                        </p>
                      </div>

                      {/* Endereço IP */}
                      <div className="p-3 rounded-md bg-background border border-border/50 space-y-1">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span className="text-[10px] uppercase font-bold tracking-wider">Endereço IP</span>
                          {log.ip && (
                            <button
                              onClick={() => copyToClipboard(log.ip || "")}
                              className="p-1 hover:bg-muted rounded text-foreground"
                              title="Copiar IP"
                            >
                              {copiedIp === log.ip ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                            </button>
                          )}
                        </div>
                        <p className="font-mono text-xs text-foreground">{log.ip || "N/A"}</p>
                      </div>
                    </div>

                    {/* Informações Contextuais do Evento em Cartões Limpos */}
                    {log.details && Object.keys(log.details).length > 0 && (
                      <div className="p-3 rounded-md bg-background border border-border/50 space-y-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground block">
                          Informações da Atividade
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                          {Object.entries(log.details).map(([key, value]) => {
                            let label = key;
                            if (key === "bookTitle") label = "Livro";
                            else if (key === "price") label = "Preço";
                            else if (key === "format") label = "Formato";
                            else if (key === "reason") label = "Motivo";
                            else if (key === "method") label = "Método";
                            else if (key === "accountType") label = "Tipo de Conta";
                            else if (key === "event") label = "Evento";
                            else if (key === "totalSlides") label = "Total de Banners";
                            else if (key === "targetUserName") label = "Utilizador Afetado";
                            else if (key === "targetUserEmail") label = "Email Afetado";
                            else if (key === "previousStatus") label = "Estado Anterior";
                            else if (key === "newStatus") label = "Novo Estado";
                            else if (key === "previousRole") label = "Papel Anterior";
                            else if (key === "newRole") label = "Novo Papel";
                            else if (key === "orderNumber") label = "Nº Pedido";
                            else if (key === "totalAmount") label = "Valor Total";
                            else if (key === "currency") label = "Moeda";
                            else if (key === "previousStatus" || key === "newStatus") label = key === "previousStatus" ? "Estado Anterior" : "Novo Estado";
                            else if (key === "previousPaymentStatus") label = "Pagamento Anterior";
                            else if (key === "newPaymentStatus") label = "Novo Pagamento";
                            else if (key === "paymentReference") label = "Referência";

                            const displayVal =
                              typeof value === "object"
                                ? JSON.stringify(value)
                                : String(value);

                            return (
                              <div key={key} className="bg-muted/40 p-2 rounded-lg text-xs space-y-0.5">
                                <span className="text-[10px] text-muted-foreground font-medium block">
                                  {label}
                                </span>
                                <span className="font-semibold text-foreground truncate block">
                                  {displayVal}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
