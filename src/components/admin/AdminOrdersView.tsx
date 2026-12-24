"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  ReportColumns as Receipt,
  DollarCircle as DollarSign,
  Clock,
  CheckCircle as CheckCircle2,
  XmarkCircle as XCircle,
  Search,
  Refresh as RefreshCw,
  Eye,
  NavArrowLeft as ChevronLeft,
  NavArrowRight as ChevronRight,
  Undo as RotateCcw,
  ShieldAlert,
  OpenBook as BookOpen,
} from "iconoir-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

type OrderStatus = "PENDING" | "COMPLETED" | "CANCELLED" | "REFUNDED";
type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED";
type OrderActionType =
  | "CONFIRM_PAYMENT"
  | "REJECT_PAYMENT"
  | "CANCEL_ORDER"
  | "REFUND_ORDER";

interface OrderListItem {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: string | null;
  paymentReference: string | null;
  totalAmount: number;
  currency: string;
  itemsCount: number;
  paidAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
  };
}

interface OrdersSummary {
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrRefundedOrders: number;
  confirmedRevenue: number;
}

interface OrderDetailsPayload {
  order: OrderListItem & {
    notes: string | null;
    items: Array<{
      id: string;
      bookId: string;
      bookTitle: string;
      unitPrice: number;
      createdAt: string;
    }>;
    statusHistory: Array<{
      id: string;
      previousOrderStatus: OrderStatus | null;
      newOrderStatus: OrderStatus;
      previousPaymentStatus: PaymentStatus | null;
      newPaymentStatus: PaymentStatus;
      changedById: string | null;
      reason: string | null;
      createdAt: string;
    }>;
  };
  auditLogs: Array<{
    id: string;
    timestamp: string;
    action: string;
    userName: string | null;
    userEmail: string | null;
    role: string | null;
    ip: string | null;
    details: string | null;
  }>;
}

const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Pendente",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
  REFUNDED: "Reembolso registado",
};

const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING: "Pendente",
  PAID: "Pago",
  FAILED: "Recusado",
  CANCELLED: "Cancelado",
  REFUNDED: "Reembolso registado",
};

export function AdminOrdersView() {
  const { settings } = useSettings();

  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [summary, setSummary] = useState<OrdersSummary>({
    totalOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    cancelledOrRefundedOrders: 0,
    confirmedRevenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filtros e paginação
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | OrderStatus>("ALL");
  const [paymentFilter, setPaymentFilter] = useState<"ALL" | PaymentStatus>("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const pageSize = 10;

  // Modal de detalhes
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsData, setDetailsData] = useState<OrderDetailsPayload | null>(null);
  const openedNotificationOrder = useRef(false);

  // Modal de acção administrativa
  const [actionOrder, setActionOrder] = useState<OrderListItem | null>(null);
  const [actionType, setActionType] = useState<OrderActionType | null>(null);
  const [paymentReference, setPaymentReference] = useState("");
  const [actionReason, setActionReason] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        q: debouncedQuery,
        status: statusFilter,
        paymentStatus: paymentFilter,
        from: fromDate,
        to: toDate,
        page: String(page),
        pageSize: String(pageSize),
      });

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.erro || "Não foi possível carregar os pedidos.");
      }

      setOrders(data.orders || []);
      setSummary(
        data.summary || {
          totalOrders: 0,
          pendingOrders: 0,
          completedOrders: 0,
          cancelledOrRefundedOrders: 0,
          confirmedRevenue: 0,
        }
      );
      setTotalPages(data.pagination?.totalPages || 1);
      setTotalFiltered(data.pagination?.total || 0);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro ao carregar pedidos");
      toast.error("Erro ao carregar pedidos", { description: err.message });
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, statusFilter, paymentFilter, fromDate, toDate, page]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const openDetails = async (orderId: string) => {
    setDetailsOpen(true);
    setDetailsLoading(true);
    setDetailsData(null);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.erro || "Erro ao carregar detalhes do pedido");
      }
      setDetailsData(data);
    } catch (err: any) {
      toast.error("Erro ao consultar pedido", { description: err.message });
      setDetailsOpen(false);
    } finally {
      setDetailsLoading(false);
    }
  };

  useEffect(() => {
    if (openedNotificationOrder.current) return;
    openedNotificationOrder.current = true;
    const orderId = new URLSearchParams(window.location.search).get("orderId");
    if (orderId) void openDetails(orderId);
  }, [openDetails]);

  const openActionModal = (order: OrderListItem, type: OrderActionType) => {
    setActionOrder(order);
    setActionType(type);
    setPaymentReference(order.paymentReference || "");
    setActionReason("");
  };

  const submitOrderAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionOrder || !actionType) return;

    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/admin/orders/${actionOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: actionType,
          paymentReference: paymentReference.trim() || undefined,
          reason: actionReason.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.erro || "Não foi possível concluir a operação");
      }

      toast.success("Pedido actualizado com sucesso!", {
        description: `Pedido ${actionOrder.orderNumber} actualizado.`,
      });
      setActionOrder(null);
      setActionType(null);
      await fetchOrders();
      if (detailsOpen && detailsData?.order.id === actionOrder.id) {
        await openDetails(actionOrder.id);
      }
    } catch (err: any) {
      toast.error("Falha na operação", { description: err.message });
    } finally {
      setSubmittingAction(false);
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

  const statusBadge = (s: OrderStatus) => {
    if (s === "COMPLETED") {
      return (
        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px]">
          {ORDER_STATUS_LABEL[s]}
        </Badge>
      );
    }
    if (s === "PENDING") {
      return (
        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[10px]">
          {ORDER_STATUS_LABEL[s]}
        </Badge>
      );
    }
    return (
      <Badge variant="destructive" className="text-[10px]">
        {ORDER_STATUS_LABEL[s]}
      </Badge>
    );
  };

  return (
    <div className="space-y-6 pb-10">
      {/* 5 Cartões KPI */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <Card className="rounded-lg border-border bg-card">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Receita Confirmada</p>
              <p className="font-display text-xl font-bold text-accent">
                {formatCurrency(summary.confirmedRevenue, settings.currencySymbol)}
              </p>
            </div>
            <div className="h-9 w-9 rounded-md bg-accent/10 flex items-center justify-center border border-accent/20">
              <DollarSign className="h-4 w-4 text-accent" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border bg-card">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Total de Pedidos</p>
              <p className="font-display text-2xl font-bold text-foreground">{summary.totalOrders}</p>
            </div>
            <div className="h-9 w-9 rounded-md bg-secondary flex items-center justify-center border border-border">
              <Receipt className="h-4 w-4 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border bg-card">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Pendentes</p>
              <p className="font-display text-2xl font-bold text-amber-600">{summary.pendingOrders}</p>
            </div>
            <div className="h-9 w-9 rounded-md bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border bg-card">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Concluídos</p>
              <p className="font-display text-2xl font-bold text-emerald-600">{summary.completedOrders}</p>
            </div>
            <div className="h-9 w-9 rounded-md bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border bg-card col-span-2 md:col-span-1">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground font-medium">Cancelados / Reembolsados</p>
              <p className="font-display text-2xl font-bold text-[hsl(var(--destructive-text))]">
                {summary.cancelledOrRefundedOrders}
              </p>
            </div>
            <div className="h-9 w-9 rounded-md bg-destructive/10 flex items-center justify-center border border-destructive/20">
              <XCircle className="h-4 w-4 text-[hsl(var(--destructive-text))]" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pesquisa e Filtros */}
      <div className="bg-card p-3.5 rounded-lg border border-border shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Pesquisar por nº do pedido, nome/email do cliente ou referência..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 h-9 text-xs rounded-md bg-background"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setPage(1);
              }}
              className="h-9 text-xs rounded-md border border-input bg-background px-3 font-medium"
            >
              <option value="ALL">Todos os Estados</option>
              <option value="PENDING">Pendente</option>
              <option value="COMPLETED">Concluído</option>
              <option value="CANCELLED">Cancelado</option>
              <option value="REFUNDED">Reembolso registado</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value as any);
                setPage(1);
              }}
              className="h-9 text-xs rounded-md border border-input bg-background px-3 font-medium"
            >
              <option value="ALL">Todos os Pagamentos</option>
              <option value="PENDING">Pagamento Pendente</option>
              <option value="PAID">Pago</option>
              <option value="FAILED">Recusado</option>
              <option value="CANCELLED">Cancelado</option>
              <option value="REFUNDED">Reembolso registado</option>
            </select>

            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="h-9 w-36 text-xs rounded-md bg-background"
              title="Data inicial"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="h-9 w-36 text-xs rounded-md bg-background"
              title="Data final"
            />

            <Button
              variant="outline"
              size="sm"
              onClick={fetchOrders}
              disabled={loading}
              className="h-9 gap-1.5 text-xs rounded-md"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </Button>
          </div>
        </div>
      </div>

      {/* Tabela Responsiva */}
      <Card className="rounded-lg border-border bg-card overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center space-y-2">
              <RefreshCw className="h-7 w-7 text-primary animate-spin mx-auto" />
              <p className="text-xs text-muted-foreground">A carregar pedidos...</p>
            </div>
          ) : errorMsg ? (
            <div className="p-12 text-center space-y-2">
              <ShieldAlert className="h-8 w-8 text-[hsl(var(--destructive-text))] mx-auto" />
              <p className="text-sm font-semibold text-[hsl(var(--destructive-text))]">{errorMsg}</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Receipt className="h-9 w-9 text-muted-foreground/50 mx-auto" />
              <h3 className="text-sm font-semibold text-foreground">Nenhum pedido encontrado</h3>
              <p className="text-xs text-muted-foreground">
                Os pedidos efectuados pelos leitores aparecerão aqui.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-sans">
                <thead>
                  <tr className="border-b border-border bg-secondary/40 text-muted-foreground">
                    <th className="text-left py-3 px-4 font-semibold">Nº Pedido</th>
                    <th className="text-left py-3 px-4 font-semibold">Cliente</th>
                    <th className="text-center py-3 px-4 font-semibold hidden sm:table-cell">Itens</th>
                    <th className="text-right py-3 px-4 font-semibold">Total</th>
                    <th className="text-left py-3 px-4 font-semibold">Estado</th>
                    <th className="text-left py-3 px-4 font-semibold hidden md:table-cell">Pagamento</th>
                    <th className="text-left py-3 px-4 font-semibold hidden lg:table-cell">Data</th>
                    <th className="text-right py-3 px-4 font-semibold">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-foreground">
                        {o.orderNumber}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-foreground truncate max-w-[160px]">{o.user.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate max-w-[180px]">{o.user.email}</p>
                      </td>
                      <td className="py-3 px-4 text-center font-mono hidden sm:table-cell">{o.itemsCount}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-foreground">
                        {o.totalAmount === 0 ? "Grátis" : formatCurrency(o.totalAmount, o.currency)}
                      </td>
                      <td className="py-3 px-4">{statusBadge(o.status)}</td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <Badge variant="outline" className="text-[10px]">
                          {PAYMENT_STATUS_LABEL[o.paymentStatus]}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground hidden lg:table-cell">
                        {formatDateTime(o.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDetails(o.id)}
                            className="h-8 px-2.5 text-xs gap-1"
                            title="Ver detalhes e histórico"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span className="hidden xl:inline">Detalhes</span>
                          </Button>

                          {o.status === "PENDING" && o.paymentStatus === "PENDING" && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openActionModal(o, "CONFIRM_PAYMENT")}
                                className="h-8 px-2 text-xs text-emerald-600 hover:bg-emerald-500/10 gap-1"
                                title="Confirmar pagamento"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span className="hidden xl:inline">Confirmar</span>
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openActionModal(o, "REJECT_PAYMENT")}
                                className="h-8 px-2 text-xs text-[hsl(var(--destructive-text))] hover:bg-destructive/10"
                                title="Recusar pagamento"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openActionModal(o, "CANCEL_ORDER")}
                                className="h-8 px-2 text-xs text-muted-foreground hover:text-[hsl(var(--destructive-text))]"
                                title="Cancelar pedido"
                              >
                                Cancelar
                              </Button>
                            </>
                          )}

                          {o.status === "COMPLETED" && o.paymentStatus === "PAID" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openActionModal(o, "REFUND_ORDER")}
                              className="h-8 px-2.5 text-xs gap-1 text-purple-600 hover:bg-purple-500/10"
                              title="Reembolsar pedido"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">Reembolsar</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>

        {/* Paginação */}
        {!loading && totalFiltered > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border bg-secondary/20 text-xs text-muted-foreground">
            <p>
              Mostrando <span className="font-semibold text-foreground">{orders.length}</span> de{" "}
              <span className="font-semibold text-foreground">{totalFiltered}</span> pedido(s) — Página{" "}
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

      {/* Modal de Detalhes do Pedido */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-lg">Detalhes do Pedido</DialogTitle>
            <DialogDescription className="text-xs">
              Itens adquiridos, preços históricos, estado de pagamento e linha temporal
            </DialogDescription>
          </DialogHeader>

          {detailsLoading ? (
            <div className="py-10 text-center space-y-2">
              <RefreshCw className="h-6 w-6 text-primary animate-spin mx-auto" />
              <p className="text-xs text-muted-foreground">A carregar detalhes...</p>
            </div>
          ) : detailsData ? (
            <div className="space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-md bg-secondary/30 border border-border">
                <div>
                  <span className="text-[10px] uppercase text-muted-foreground block">Nº Pedido</span>
                  <span className="font-mono font-bold text-foreground">{detailsData.order.orderNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-muted-foreground block">Cliente</span>
                  <span className="font-semibold text-foreground">{detailsData.order.user.name}</span>{" "}
                  <span className="text-muted-foreground">({detailsData.order.user.email})</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-muted-foreground block">Estado &amp; Pagamento</span>
                  <div className="flex items-center gap-2 mt-1">
                    {statusBadge(detailsData.order.status)}
                    <Badge variant="outline" className="text-[10px]">
                      {PAYMENT_STATUS_LABEL[detailsData.order.paymentStatus]}
                    </Badge>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-muted-foreground block">Total &amp; Referência</span>
                  <span className="font-mono font-bold text-accent">
                    {formatCurrency(detailsData.order.totalAmount, detailsData.order.currency)}
                  </span>
                  {detailsData.order.paymentReference && (
                    <span className="text-[11px] text-muted-foreground block font-mono">
                      Ref: {detailsData.order.paymentReference}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-accent" />
                  Itens do Pedido ({detailsData.order.items.length})
                </h4>
                <div className="space-y-1.5">
                  {detailsData.order.items.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-md border border-border bg-card flex items-center justify-between gap-3"
                    >
                      <span className="font-medium text-foreground truncate">{item.bookTitle}</span>
                      <span className="font-mono font-semibold text-foreground shrink-0">
                        {item.unitPrice === 0
                          ? "Grátis"
                          : formatCurrency(item.unitPrice, detailsData.order.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-primary" />
                  Histórico Cronológico ({detailsData.order.statusHistory.length})
                </h4>
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {detailsData.order.statusHistory.map((h) => (
                    <div
                      key={h.id}
                      className="p-2.5 rounded-lg border border-border/60 bg-muted/20 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {h.previousOrderStatus ? `${ORDER_STATUS_LABEL[h.previousOrderStatus]} → ` : ""}
                          {ORDER_STATUS_LABEL[h.newOrderStatus]} (
                          {PAYMENT_STATUS_LABEL[h.newPaymentStatus]})
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {formatDateTime(h.createdAt)}
                        </span>
                      </div>
                      {h.reason && <p className="text-[11px] text-muted-foreground">{h.reason}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Modal de Confirmação de Acção Administrativa */}
      <Dialog
        open={Boolean(actionOrder && actionType)}
        onOpenChange={(open) => {
          if (!open && !submittingAction) {
            setActionOrder(null);
            setActionType(null);
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-base flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-accent" />
              {actionType === "CONFIRM_PAYMENT" && "Confirmar Pagamento"}
              {actionType === "REJECT_PAYMENT" && "Recusar Pagamento"}
              {actionType === "CANCEL_ORDER" && "Cancelar Pedido"}
              {actionType === "REFUND_ORDER" && "Reembolsar Pedido"}
            </DialogTitle>
            <DialogDescription className="text-xs pt-1">
              Pedido <strong className="font-mono">{actionOrder?.orderNumber}</strong> de{" "}
              <strong>{actionOrder?.user.name}</strong> (
              {actionOrder ? formatCurrency(actionOrder.totalAmount, actionOrder.currency) : ""}).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitOrderAction} className="space-y-4">
            {actionType === "REFUND_ORDER" && (
              <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                Esta acção regista o reembolso e revoga o acesso aos livros. Não devolve dinheiro automaticamente; o reembolso financeiro deve ser processado fora da plataforma.
              </p>
            )}
            {actionType === "CONFIRM_PAYMENT" && (
              <div className="space-y-1.5">
                <Label htmlFor="paymentRef" className="text-xs font-semibold">
                  Referência de Pagamento Externa *
                </Label>
                <Input
                  id="paymentRef"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="Ex: MCX-2026-99812 ou Comprovativo Bancário"
                  className="h-9 text-xs"
                  required={!actionReason.trim()}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="orderReason" className="text-xs font-semibold">
                {actionType === "CONFIRM_PAYMENT" ? "Observação / Justificação" : "Motivo Obrigatório *"}
              </Label>
              <Textarea
                id="orderReason"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Descreva o motivo ou verificação efectuada..."
                rows={3}
                className="text-xs resize-none"
                required={actionType !== "CONFIRM_PAYMENT"}
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submittingAction}
                onClick={() => {
                  setActionOrder(null);
                  setActionType(null);
                }}
                className="rounded-md text-xs"
              >
                Voltar
              </Button>
              <Button
                type="submit"
                size="sm"
                variant={actionType === "CONFIRM_PAYMENT" ? "default" : "destructive"}
                disabled={submittingAction}
                className="rounded-md text-xs font-semibold"
              >
                {submittingAction ? "A processar..." : "Confirmar Operação"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
