"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  GraphUp as TrendingUp,
  Group as Users,
  OpenBook as BookOpen,
  ShoppingBag,
  Bookmark,
  DollarCircle as DollarSign,
  Medal as Award,
  Label as Tag,
  Clock,
} from "iconoir-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { useSettings } from "@/components/providers/SettingsProvider";

interface TopBook {
  id: string;
  title: string;
  author: string;
  count: number;
  category?: string | null;
  price?: number;
}

interface CategoryData {
  name: string;
  count: number;
}

interface RecentBook {
  id: string;
  title: string;
  author: string;
  category: string | null;
  price: number;
  format: string;
  createdAt: string;
}

interface AdminAnalyticsViewProps {
  totalBooks: number;
  totalUsers: number;
  totalPurchases: number;
  totalSaved: number;
  totalRevenue: number;
  pendingOrdersCount?: number;
  pendingAmount?: number;
  cancelledOrRefundedCount?: number;
  cancelledOrRefundedAmount?: number;
  legacyAcquisitionsCount?: number;
  topPurchased: TopBook[];
  topSaved: TopBook[];
  categoryData: CategoryData[];
  recentBooks: RecentBook[];
}

function StatCard({
  icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <Card className="rounded-2xl border-border bg-card hover:border-primary/30 hover:shadow-sm transition-all">
      <CardContent className="p-5 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wide">
            {label}
          </p>
          <p
            className={`font-display text-2xl font-bold ${
              accent ? "text-accent" : "text-foreground"
            }`}
          >
            {value}
          </p>
          {sub && <p className="text-[11px] text-muted-foreground font-sans">{sub}</p>}
        </div>
        <div className="h-10 w-10 rounded-xl bg-secondary flex items-center justify-center border border-border shrink-0">
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}

function SimpleBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-xs font-sans text-foreground truncate max-w-[65%]">{label}</span>
        <span className="text-xs font-mono font-semibold text-primary shrink-0">{value}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function CategoryPieChart({ data }: { data: CategoryData[] }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const colors = [
    "hsl(var(--primary))",
    "hsl(var(--accent))",
    "#6366f1",
    "#0ea5e9",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
  ];

  let cumulativePct = 0;
  const segments = data.slice(0, 8).map((d, i) => {
    const pct = total > 0 ? (d.count / total) * 100 : 0;
    const start = cumulativePct;
    cumulativePct += pct;
    return { ...d, pct, start, color: colors[i % colors.length] };
  });

  return (
    <div className="flex flex-col md:flex-row items-center gap-6">
      {/* Visual progress bar style chart */}
      <div className="w-full space-y-2.5">
        {segments.map((seg, i) => (
          <div key={i} className="space-y-1">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <div
                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="text-xs font-sans text-foreground truncate max-w-[60%]">
                  {seg.name}
                </span>
              </div>
              <span className="text-[11px] font-mono text-muted-foreground">
                {seg.count} ({seg.pct.toFixed(0)}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
              />
            </div>
          </div>
        ))}
        {total === 0 && (
          <p className="text-xs text-muted-foreground font-sans text-center py-4">
            Nenhum dado disponível
          </p>
        )}
      </div>
    </div>
  );
}

export function AdminAnalyticsView({
  totalBooks,
  totalUsers,
  totalPurchases,
  totalSaved,
  totalRevenue,
  pendingOrdersCount = 0,
  pendingAmount = 0,
  cancelledOrRefundedCount = 0,
  cancelledOrRefundedAmount = 0,
  legacyAcquisitionsCount = 0,
  topPurchased,
  topSaved,
  categoryData,
  recentBooks,
}: AdminAnalyticsViewProps) {
  const router = useRouter();
  const { settings } = useSettings();
  const maxPurchased = useMemo(
    () => Math.max(...topPurchased.map((b) => b.count), 1),
    [topPurchased]
  );
  const maxSaved = useMemo(
    () => Math.max(...topSaved.map((b) => b.count), 1),
    [topSaved]
  );

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          icon={<DollarSign className="h-5 w-5 text-accent" />}
          label="Receita Confirmada"
          value={formatCurrency(totalRevenue, settings.currencySymbol)}
          sub="Pedidos pagos e concluídos (preço histórico)"
          accent
        />
        <StatCard
          icon={<ShoppingBag className="h-5 w-5 text-accent" />}
          label="Pedidos Concluídos"
          value={String(totalPurchases)}
          sub={`${pendingOrdersCount} pendente(s) (${formatCurrency(pendingAmount, settings.currencySymbol)})`}
          accent
        />
        <StatCard
          icon={<Clock className="h-5 w-5 text-muted-foreground" />}
          label="Cancelados / Reembolsados"
          value={String(cancelledOrRefundedCount)}
          sub={`Total não facturado: ${formatCurrency(cancelledOrRefundedAmount, settings.currencySymbol)}`}
        />
        <StatCard
          icon={<BookOpen className="h-5 w-5 text-primary" />}
          label="Livros no Catálogo"
          value={String(totalBooks)}
          sub="Títulos cadastrados"
        />
        <StatCard
          icon={<Users className="h-5 w-5 text-primary" />}
          label="Leitores Cadastrados"
          value={String(totalUsers)}
          sub={`${legacyAcquisitionsCount} posse(s) na biblioteca`}
        />
        <StatCard
          icon={<Bookmark className="h-5 w-5 text-primary" />}
          label="Livros Salvos"
          value={String(totalSaved)}
          sub="Guardados para leitura futura"
        />
      </div>

      {/* Top Purchased + Top Saved */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="rounded-2xl border-border bg-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-accent" />
              <CardTitle className="font-display text-base font-bold">
                Livros Mais Comprados
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Ranking por número de aquisições
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {topPurchased.length === 0 ? (
              <p className="text-xs text-muted-foreground font-sans text-center py-6">
                Nenhuma compra registrada ainda.
              </p>
            ) : (
              topPurchased.map((book) => (
                <SimpleBar
                  key={book.id}
                  label={book.title}
                  value={book.count}
                  max={maxPurchased}
                />
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-primary" />
              <CardTitle className="font-display text-base font-bold">
                Livros Mais Salvos
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Ranking por adições à biblioteca
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {topSaved.length === 0 ? (
              <p className="text-xs text-muted-foreground font-sans text-center py-6">
                Nenhum livro salvo pelos leitores ainda.
              </p>
            ) : (
              topSaved.map((book) => (
                <SimpleBar
                  key={book.id}
                  label={book.title}
                  value={book.count}
                  max={maxSaved}
                />
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Category Distribution */}
      <Card className="rounded-2xl border-border bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-accent" />
            <CardTitle className="font-display text-base font-bold">
              Distribuição por Categorias
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Quantidade de títulos em cada categoria do catálogo
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CategoryPieChart data={categoryData} />
        </CardContent>
      </Card>

      {/* Recent Books Table */}
      <Card className="rounded-2xl border-border bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            <CardTitle className="font-display text-base font-bold">
              Livros Adicionados Recentemente
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Últimos 5 títulos cadastrados no sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentBooks.length === 0 ? (
            <p className="text-xs text-muted-foreground font-sans text-center py-6">
              Nenhum livro cadastrado ainda.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-sans">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2.5 pr-4 text-muted-foreground font-medium">Título</th>
                    <th className="text-left py-2.5 pr-4 text-muted-foreground font-medium hidden sm:table-cell">Autor</th>
                    <th className="text-left py-2.5 pr-4 text-muted-foreground font-medium hidden md:table-cell">Categoria</th>
                    <th className="text-right py-2.5 text-muted-foreground font-medium">Preço</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {recentBooks.map((book) => (
                    <tr
                      key={book.id}
                      onClick={() => router.push(`/admin/livro/${book.id}`)}
                      className="hover:bg-accent/10 cursor-pointer transition-all group"
                      title="Clique para ver os detalhes deste livro"
                    >
                      <td className="py-3 pr-4 font-medium text-foreground truncate max-w-[200px] group-hover:text-accent flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-muted-foreground group-hover:text-accent shrink-0" />
                        <span className="truncate">{book.title}</span>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground truncate max-w-[140px] hidden sm:table-cell">
                        {book.author}
                      </td>
                      <td className="py-3 pr-4 hidden md:table-cell">
                        {book.category ? (
                          <Badge variant="secondary" className="text-[10px] font-sans">
                            {book.category}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-3 text-right font-semibold">
                        {Number(book.price) === 0 ? (
                          <span className="text-accent">Grátis</span>
                        ) : (
                          <span className="text-foreground">{formatCurrency(Number(book.price), settings.currencySymbol)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
