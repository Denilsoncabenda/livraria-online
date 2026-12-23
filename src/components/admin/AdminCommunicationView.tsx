"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, NavArrowLeft, NavArrowRight, Refresh, SendDiagonal, WarningTriangle } from "iconoir-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface Recipient { id: string; name: string; email: string }
interface Announcement {
  id: string;
  title: string;
  message: string;
  type: string;
  audienceType: string;
  createdAt: string;
  adminName: string;
  recipientCount: number;
  deliveries: { pending: number; processing: number; sent: number; failed: number };
}

export function AdminCommunicationView() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [type, setType] = useState("INFO");
  const [audience, setAudience] = useState("ALL_ACTIVE");
  const [search, setSearch] = useState("");
  const [recipientId, setRecipientId] = useState("");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [sending, setSending] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageCount, setHistoryPageCount] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(true);
  const idempotencyKey = useRef<string | null>(null);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const response = await fetch(`/api/admin/notifications/announcements?page=${historyPage}&pageSize=20`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || "Erro ao carregar o histórico.");
      setAnnouncements(data.announcements);
      setHistoryPageCount(data.pagination.totalPages);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao carregar o histórico.");
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage]);

  useEffect(() => { void loadHistory(); }, [loadHistory]);
  useEffect(() => {
    if (audience !== "SINGLE_USER") return;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/admin/notifications/recipients?q=${encodeURIComponent(search)}`, { cache: "no-store" });
        const data = await response.json();
        if (response.ok) {
          setRecipients(data.users);
          if (recipientId && !data.users.some((user: Recipient) => user.id === recipientId)) setRecipientId("");
        }
      } catch { /* Pesquisa pode ser repetida sem bloquear o formulário. */ }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [audience, search, recipientId]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    try {
      const response = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          message,
          type,
          idempotencyKey: idempotencyKey.current ?? (idempotencyKey.current = crypto.randomUUID()),
          audience: audience === "ALL_ACTIVE" ? { type: "ALL_ACTIVE" } : { type: "SINGLE_USER", userId: recipientId },
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || "Não foi possível registar o comunicado.");
      toast.success(`Comunicado registado para ${data.recipientCount} utilizador(es).`);
      setTitle("");
      setMessage("");
      setRecipientId("");
      idempotencyKey.current = null;
      await loadHistory();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao enviar o comunicado.");
    } finally {
      setSending(false);
    }
  };

  const processOutbox = async () => {
    setProcessing(true);
    try {
      const response = await fetch("/api/admin/notifications/process", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || "Erro ao processar e-mails.");
      toast.success(`Processadas ${data.processed} entregas: ${data.sent} enviadas, ${data.failed} com falha.`);
      await loadHistory();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao processar e-mails.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Comunicação administrativa</p>
        <h1 className="mt-2 text-3xl">Notificações e comunicados</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Registe mensagens para o centro de notificações e coloque um e-mail individual na outbox de cada destinatário activo.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <h2 className="text-xl">Novo comunicado</h2>
          <form onSubmit={send} className="mt-5 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="announcement-title">Título</Label>
              <Input id="announcement-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required minLength={3} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="announcement-message">Mensagem</Label>
              <Textarea id="announcement-message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={5000} required minLength={5} rows={6} />
              <p className="text-right text-xs text-muted-foreground">{message.length}/5000</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="announcement-type">Tipo</Label>
                <select id="announcement-type" value={type} onChange={(event) => setType(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="INFO">Informação</option><option value="WARNING">Aviso</option><option value="ANNOUNCEMENT">Anúncio</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="announcement-audience">Destinatários</Label>
                <select id="announcement-audience" value={audience} onChange={(event) => { setAudience(event.target.value); setRecipientId(""); }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  <option value="ALL_ACTIVE">Todos os utilizadores activos</option><option value="SINGLE_USER">Um utilizador específico</option>
                </select>
              </div>
            </div>
            {audience === "SINGLE_USER" && <div className="space-y-2">
              <Label htmlFor="announcement-recipient-search">Pesquisar destinatário activo</Label>
              <Input id="announcement-recipient-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome ou e-mail" />
              <select aria-label="Destinatário" value={recipientId} onChange={(event) => setRecipientId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required>
                <option value="">Seleccione um utilizador</option>
                {recipients.map((user) => <option key={user.id} value={user.id}>{user.name} — {user.email}</option>)}
              </select>
            </div>}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="max-w-xs text-xs text-muted-foreground">O comunicado fica registado mesmo que o fornecedor de e-mail não esteja configurado.</p>
              <Button type="submit" disabled={sending || (audience === "SINGLE_USER" && !recipientId)}><SendDiagonal className="mr-2 h-4 w-4" />{sending ? "A registar…" : "Registar comunicado"}</Button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-xl">Histórico de comunicados</h2><p className="mt-1 text-sm text-muted-foreground">Estado da outbox por comunicado.</p></div>
            <Button variant="outline" size="sm" onClick={() => void processOutbox()} disabled={processing}><Refresh className="mr-2 h-4 w-4" />{processing ? "A processar…" : "Processar e-mails"}</Button>
          </div>
          <div className="mt-5 space-y-3">
            {historyLoading ? <p className="py-8 text-center text-sm text-muted-foreground">A carregar histórico…</p> : announcements.length ? announcements.map((item) => <Link href={`/admin/notificacoes/${item.id}`} key={item.id} className="block rounded-lg border border-border p-4 transition-colors hover:bg-secondary/60">
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold">{item.title}</p><p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.message}</p></div><ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" /></div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>{item.audienceType === "ALL_ACTIVE" ? "Todos os activos" : "Individual"} · {item.recipientCount} destinatário(s)</span>
                <span>{new Date(item.createdAt).toLocaleString("pt-PT")}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <StatusCount label="Enviados" value={item.deliveries.sent} tone="success" />
                <StatusCount label="Pendentes" value={item.deliveries.pending + item.deliveries.processing} tone="pending" />
                <StatusCount label="Falhados" value={item.deliveries.failed} tone="failed" />
              </div>
            </Link>) : <div className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">Ainda não foram enviados comunicados.</div>}
          </div>
          <div className="mt-5 rounded-lg bg-secondary/70 p-3 text-xs text-muted-foreground"><WarningTriangle className="mr-1 inline h-4 w-4 text-[hsl(var(--warning))]" />Os e-mails só aparecem como enviados depois da confirmação do fornecedor.</div>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Página {historyPage} de {historyPageCount}</span>
            <div className="flex gap-2"><Button variant="outline" size="sm" disabled={historyPage <= 1 || historyLoading} onClick={() => setHistoryPage((current) => current - 1)}><NavArrowLeft className="mr-1 h-4 w-4" />Anterior</Button><Button variant="outline" size="sm" disabled={historyPage >= historyPageCount || historyLoading} onClick={() => setHistoryPage((current) => current + 1)}>Seguinte<NavArrowRight className="ml-1 h-4 w-4" /></Button></div>
          </div>
        </section>
      </div>
    </main>
  );
}

function StatusCount({ label, value, tone }: { label: string; value: number; tone: "success" | "pending" | "failed" }) {
  const styles = { success: "text-emerald-700 dark:text-emerald-400", pending: "text-muted-foreground", failed: "text-destructive" };
  return <span className={`rounded-full border border-border px-2 py-1 ${styles[tone]}`}>{label}: {value}</span>;
}
