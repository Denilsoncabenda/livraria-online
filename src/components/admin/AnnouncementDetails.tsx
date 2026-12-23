"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NavArrowLeft, NavArrowRight, Refresh } from "iconoir-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface Delivery {
  id: string;
  status: string;
  attempts: number;
  sentAt: string | null;
  nextAttemptAt: string;
  errorMessage: string | null;
}
interface AnnouncementRecipient { id: string; name: string; email: string; isActive: boolean; delivery: Delivery | null }

export function AnnouncementDetails({ id }: { id: string }) {
  const router = useRouter();
  const [announcement, setAnnouncement] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/notifications/announcements/${encodeURIComponent(id)}?page=${page}&pageSize=25`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || "Erro ao carregar comunicado.");
      setAnnouncement({ ...data.announcement, recipientCount: data.pagination.total });
      setPageCount(data.pagination.totalPages);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao carregar comunicado.");
    } finally { setLoading(false); }
  }, [id, page]);

  useEffect(() => { void load(); }, [load]);

  const retry = async (deliveryId: string) => {
    setRetrying(deliveryId);
    try {
      const response = await fetch(`/api/admin/notifications/deliveries/${encodeURIComponent(deliveryId)}/retry`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || "Erro ao repetir envio.");
      toast[data.delivery.status === "SENT" ? "success" : "error"](data.delivery.status === "SENT" ? "E-mail enviado." : data.delivery.errorMessage || "O e-mail continua por enviar.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao repetir envio.");
    } finally { setRetrying(null); }
  };

  if (loading) return <main className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">A carregar comunicado…</main>;
  if (!announcement) return <main className="mx-auto max-w-5xl px-4 py-10"><p>Comunicado não encontrado.</p><Button className="mt-4" onClick={() => router.push("/admin/notificacoes")}>Voltar</Button></main>;

  return <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
    <Button variant="ghost" asChild className="mb-4 px-0"><Link href="/admin/notificacoes"><NavArrowLeft className="mr-2 h-4 w-4" />Voltar aos comunicados</Link></Button>
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{announcement.type} · {announcement.audienceType === "ALL_ACTIVE" ? "Todos os utilizadores activos" : "Envio individual"}</p><h1 className="mt-2 text-3xl">{announcement.title}</h1></div><Button variant="outline" size="sm" onClick={() => void load()}><Refresh className="mr-2 h-4 w-4" />Actualizar estado</Button></div>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{announcement.message}</p>
      <p className="mt-4 text-xs text-muted-foreground">Registado em {new Date(announcement.createdAt).toLocaleString("pt-PT")} por {announcement.adminName}. {announcement.recipientCount} destinatário(s).</p>
    </section>
    <section className="mt-6 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="border-b border-border px-5 py-4"><h2 className="text-lg">Destinatários e entregas</h2></div>
      {announcement.recipients.length ? <div className="divide-y divide-border">{announcement.recipients.map((recipient: AnnouncementRecipient) => <div key={recipient.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0"><p className="font-medium">{recipient.name}</p><p className="text-sm text-muted-foreground">{recipient.email}{!recipient.isActive ? " · conta actualmente inactiva" : ""}</p></div>
        {recipient.delivery ? <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-full border px-2.5 py-1 ${recipient.delivery.status === "SENT" ? "border-emerald-500/30 text-emerald-700 dark:text-emerald-400" : recipient.delivery.status === "FAILED" ? "border-destructive/30 text-destructive" : "border-border text-muted-foreground"}`}>{deliveryLabel(recipient.delivery.status)}</span>
          <span className="text-muted-foreground">Tentativas: {recipient.delivery.attempts}</span>
          {recipient.delivery.sentAt && <span className="text-muted-foreground">{new Date(recipient.delivery.sentAt).toLocaleString("pt-PT")}</span>}
          {recipient.delivery.status === "FAILED" && <Button size="sm" variant="outline" disabled={retrying === recipient.delivery.id} onClick={() => void retry(recipient.delivery!.id)}><Refresh className="mr-1 h-3.5 w-3.5" />Repetir</Button>}
          {recipient.delivery.errorMessage && <p className="basis-full break-words text-xs text-destructive">{recipient.delivery.errorMessage}</p>}
        </div> : <span className="text-xs text-muted-foreground">Sem entrega de e-mail</span>}
      </div>)}</div> : <p className="p-8 text-center text-sm text-muted-foreground">Este comunicado não teve destinatários activos.</p>}
    </section>
    <div className="mt-3 flex items-center justify-between">
      <span className="text-xs text-muted-foreground">Página {page} de {pageCount}</span>
      <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}><NavArrowLeft className="mr-1 h-4 w-4" />Anterior</Button><Button variant="outline" size="sm" disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)}>Seguinte<NavArrowRight className="ml-1 h-4 w-4" /></Button></div>
    </div>
  </main>;
}

function deliveryLabel(status: string) {
  return ({ PENDING: "Pendente", PROCESSING: "A processar", SENT: "Enviado", FAILED: "Falhou" } as Record<string, string>)[status] ?? status;
}
