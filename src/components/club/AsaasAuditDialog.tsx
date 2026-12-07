import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckSquare,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  Square,
  Trash2,
  UserCheck,
  Users,
  Copy,
  FileWarning,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export type AsaasAuditCategory =
  | 'DEPENDENTE_VINCULADO'
  | 'CADASTRO_CANCELADO_INATIVO'
  | 'DUPLICIDADE_CARNE'
  | 'ORFA_NO_ASAAS';

export interface AsaasAuditItem {
  paymentId: string;
  customerId: string;
  customerName: string;
  customerCpf: string;
  dueDate: string;
  value: number;
  status: string;
  billingType: string;
  description: string;
  installment?: string | null;
  subscription?: string | null;
  invoiceUrl?: string;
  category: AsaasAuditCategory;
  reason: string;
  clubCode?: string;
  clubHolderName?: string;
  clubStatus?: string;
  titularCode?: string;
  titularName?: string;
}

interface AsaasAuditStats {
  totalOpenAsaasPayments: number;
  totalOpenAsaasValue: number;
  totalClubRecords: number;
  totalFlagged: number;
  totalFlaggedValue: number;
  dependentsWithCharges: number;
  cancelledOrInactiveCharges: number;
  duplicateOrMultiCarneCharges: number;
  orphanCharges: number;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CATEGORY_META: Record<
  AsaasAuditCategory,
  { label: string; shortLabel: string; colorClass: string; badgeClass: string; icon: React.ComponentType<any> }
> = {
  DEPENDENTE_VINCULADO: {
    label: 'Dependentes Vinculados',
    shortLabel: 'Dependente',
    colorClass: 'border-purple-300 bg-purple-50 text-purple-950',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-200',
    icon: Users,
  },
  CADASTRO_CANCELADO_INATIVO: {
    label: 'Cancelados / Inativos',
    shortLabel: 'Cancelado/Inativo',
    colorClass: 'border-rose-300 bg-rose-50 text-rose-950',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-200',
    icon: ShieldAlert,
  },
  DUPLICIDADE_CARNE: {
    label: 'Duplicidades / +1 Carnê',
    shortLabel: 'Duplicidade',
    colorClass: 'border-amber-300 bg-amber-50 text-amber-950',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-200',
    icon: Copy,
  },
  ORFA_NO_ASAAS: {
    label: 'Órfãs no Asaas',
    shortLabel: 'Órfã no Asaas',
    colorClass: 'border-slate-300 bg-slate-50 text-slate-900',
    badgeClass: 'bg-slate-200 text-slate-900 border-slate-300',
    icon: FileWarning,
  },
};

function formatBRL(v: number) {
  return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDateBr(iso?: string) {
  if (!iso) return '—';
  const clean = String(iso).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return clean;
}

export function AsaasAuditDialog({ open, onOpenChange }: Props) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState<{ done: number; total: number } | null>(null);
  const [stats, setStats] = useState<AsaasAuditStats | null>(null);
  const [items, setItems] = useState<AsaasAuditItem[]>([]);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AsaasAuditCategory>('ALL');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const runAudit = async () => {
    setLoading(true);
    setSelectedIds(new Set());
    try {
      const { data, error } = await supabase.functions.invoke('check-payment', {
        body: { action: 'audit-asaas-club' },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Falha ao executar auditoria no Asaas.');
      setStats(data.stats || null);
      setItems(Array.isArray(data.items) ? data.items : []);
      setGeneratedAt(data.generatedAt || new Date().toISOString());
      toast({
        title: 'Auditoria Asaas × Lessa Club concluída!',
        description: `${data.stats?.totalFlagged || 0} cobrança(s) divergente(s) encontrada(s) entre ${data.stats?.totalOpenAsaasPayments || 0} cobranças abertas no Asaas.`,
      });
    } catch (err: any) {
      console.error('[AsaasAuditDialog] Erro:', err);
      toast({
        title: 'Erro ao auditar Asaas',
        description: err?.message || 'Não foi possível consultar as cobranças no Asaas.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (categoryFilter !== 'ALL' && it.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        String(it.customerName || '').toLowerCase().includes(q) ||
        String(it.customerCpf || '').includes(q.replace(/\D/g, '') || q) ||
        String(it.paymentId || '').toLowerCase().includes(q) ||
        String(it.clubCode || '').toLowerCase().includes(q) ||
        String(it.titularName || '').toLowerCase().includes(q) ||
        String(it.reason || '').toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, search]);

  const groupedByCustomer = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        customerName: string;
        customerCpf: string;
        category: AsaasAuditCategory;
        clubCode?: string;
        clubStatus?: string;
        titularCode?: string;
        titularName?: string;
        items: AsaasAuditItem[];
        totalValue: number;
      }
    >();

    for (const it of filteredItems) {
      const key = `${it.category}__${it.customerCpf || it.customerId || it.customerName}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(it);
        existing.totalValue = Math.round((existing.totalValue + Number(it.value || 0)) * 100) / 100;
      } else {
        map.set(key, {
          key,
          customerName: it.customerName,
          customerCpf: it.customerCpf,
          category: it.category,
          clubCode: it.clubCode,
          clubStatus: it.clubStatus,
          titularCode: it.titularCode,
          titularName: it.titularName,
          items: [it],
          totalValue: Number(it.value || 0),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.items.length - a.items.length);
  }, [filteredItems]);

  const toggleOne = (paymentId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(paymentId)) next.delete(paymentId);
      else next.add(paymentId);
      return next;
    });
  };

  const toggleGroup = (groupItems: AsaasAuditItem[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allSelected = groupItems.every((i) => next.has(i.paymentId));
      if (allSelected) {
        groupItems.forEach((i) => next.delete(i.paymentId));
      } else {
        groupItems.forEach((i) => next.add(i.paymentId));
      }
      return next;
    });
  };

  const toggleAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allSelected = filteredItems.length > 0 && filteredItems.every((i) => next.has(i.paymentId));
      if (allSelected) {
        filteredItems.forEach((i) => next.delete(i.paymentId));
      } else {
        filteredItems.forEach((i) => next.add(i.paymentId));
      }
      return next;
    });
  };

  const selectedList = useMemo(
    () => items.filter((it) => selectedIds.has(it.paymentId)),
    [items, selectedIds]
  );

  const selectedTotalValue = useMemo(
    () => selectedList.reduce((sum, it) => sum + Number(it.value || 0), 0),
    [selectedList]
  );

  const handleDeleteSelectedInAsaas = async () => {
    if (selectedList.length === 0) return;
    const ok = window.confirm(
      `Confirma a EXCLUSÃO no Asaas de ${selectedList.length} cobrança(s) em aberto totalizando ${formatBRL(selectedTotalValue)}?\n\nSomente cobranças NÃO PAGAS serão excluídas (o sistema protege automaticamente qualquer cobrança já recebida).`
    );
    if (!ok) return;

    setDeleting(true);
    setDeleteProgress({ done: 0, total: selectedList.length });
    const removedIds = new Set<string>();
    let failedCount = 0;

    try {
      for (let idx = 0; idx < selectedList.length; idx++) {
        const target = selectedList[idx];
        try {
          const { data, error } = await supabase.functions.invoke('create-payment', {
            body: {
              action: 'delete-if-unpaid',
              paymentId: target.paymentId,
              onlyIfUnpaid: true,
            },
          });
          if (!error && !data?.error) {
            removedIds.add(target.paymentId);
          } else {
            failedCount += 1;
          }
        } catch {
          failedCount += 1;
        }
        setDeleteProgress({ done: idx + 1, total: selectedList.length });
      }

      if (removedIds.size > 0) {
        setItems((prev) => prev.filter((it) => !removedIds.has(it.paymentId)));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          removedIds.forEach((id) => next.delete(id));
          return next;
        });
      }

      toast({
        title: `${removedIds.size} cobrança(s) excluída(s) no Asaas!`,
        description:
          failedCount > 0
            ? `${failedCount} cobrança(s) não puderam ser excluídas (podem já estar pagas ou canceladas).`
            : 'Todas as cobranças selecionadas foram canceladas com segurança no Asaas.',
        variant: failedCount > 0 ? 'destructive' : 'default',
      });
    } finally {
      setDeleting(false);
      setDeleteProgress(null);
    }
  };

  const handleExportExcel = () => {
    if (items.length === 0) return;
    const wb = XLSX.utils.book_new();
    const toRow = (it: AsaasAuditItem) => ({
      Categoria: CATEGORY_META[it.category]?.label || it.category,
      Cliente_Asaas: it.customerName,
      CPF: it.customerCpf,
      Vencimento: formatDateBr(it.dueDate),
      Valor_RS: Number(it.value || 0),
      Status_Asaas: it.status,
      ID_Asaas: it.paymentId,
      Carne_Installment: it.installment || '',
      Assinatura_Asaas: it.subscription || '',
      Codigo_Club: it.clubCode || '',
      Status_Club: it.clubStatus || '',
      Titular_Vinculado: it.titularCode ? `${it.titularCode} - ${it.titularName}` : '',
      Motivo: it.reason,
      Descricao_Asaas: it.description,
      Link_Fatura: it.invoiceUrl || '',
    });

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(items.map(toRow)), 'Todas_Divergencias');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(items.filter((i) => i.category === 'DEPENDENTE_VINCULADO').map(toRow)),
      'Dependentes_Vinculados'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(items.filter((i) => i.category === 'CADASTRO_CANCELADO_INATIVO').map(toRow)),
      'Cancelados_Inativos'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(items.filter((i) => i.category === 'DUPLICIDADE_CARNE').map(toRow)),
      'Duplicidades_Carnes'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(items.filter((i) => i.category === 'ORFA_NO_ASAAS').map(toRow)),
      'Orfas_Asaas'
    );

    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `auditoria_asaas_lessa_club_${today}.xlsx`);
  };

  const liveCounts = useMemo(
    () => ({
      ALL: items.length,
      DEPENDENTE_VINCULADO: items.filter((i) => i.category === 'DEPENDENTE_VINCULADO').length,
      CADASTRO_CANCELADO_INATIVO: items.filter((i) => i.category === 'CADASTRO_CANCELADO_INATIVO').length,
      DUPLICIDADE_CARNE: items.filter((i) => i.category === 'DUPLICIDADE_CARNE').length,
      ORFA_NO_ASAAS: items.filter((i) => i.category === 'ORFA_NO_ASAAS').length,
    }),
    [items]
  );

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!deleting) onOpenChange(next); }}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-3xl bg-white border-2 border-slate-200">
        <DialogHeader className="p-5 bg-gradient-to-r from-emerald-950 via-[#042817] to-slate-950 text-white shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <DialogTitle className="text-lg font-black text-amber-300 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5" />
                Auditoria Asaas × Lessa Club
              </DialogTitle>
              <DialogDescription className="text-xs text-emerald-200 mt-0.5">
                Cruza todas as cobranças em aberto (PENDING/OVERDUE) do Asaas com os cadastros oficiais de `club_records` para localizar dependentes vinculados, cancelados, duplicidades e cobranças órfãs.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {items.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleExportExcel}
                  className="h-9 px-3 rounded-xl bg-white/10 border-white/25 text-white hover:bg-white/20 text-xs font-black"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Excel
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={runAudit}
                disabled={loading || deleting}
                className="h-9 px-4 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black uppercase"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Varrendo Asaas...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    {stats ? 'Atualizar Varredura' : 'Iniciar Auditoria'}
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {!stats && !loading && (
            <div className="text-center py-12 px-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 space-y-3">
              <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
              <h4 className="text-sm font-black text-slate-900">
                Clique em "Iniciar Auditoria" para varrer o Asaas em modo somente leitura
              </h4>
              <p className="text-xs text-slate-600 max-w-lg mx-auto">
                Nenhuma cobrança é excluída automaticamente. Você verá exatamente quem tem cobranças de dependentes vinculados, cadastros cancelados/inativos, carnês duplicados ou cobranças órfãs, e poderá escolher o que excluir.
              </p>
            </div>
          )}

          {stats && (
            <>
              {/* Cards de Resumo / Filtros */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={cn(
                    'p-3 rounded-2xl border-2 text-left transition-all cursor-pointer',
                    categoryFilter === 'ALL'
                      ? 'border-emerald-700 bg-emerald-50 ring-2 ring-emerald-200'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  )}
                >
                  <div className="text-[10px] font-black uppercase text-slate-500">Todas Divergências</div>
                  <div className="text-xl font-black text-slate-950 mt-0.5">{liveCounts.ALL}</div>
                  <div className="text-[10px] text-slate-500 font-medium">
                    de {stats.totalOpenAsaasPayments} abertas no Asaas
                  </div>
                </button>

                {(Object.keys(CATEGORY_META) as AsaasAuditCategory[]).map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const Icon = meta.icon;
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={cn(
                        'p-3 rounded-2xl border-2 text-left transition-all cursor-pointer',
                        active ? `${meta.colorClass} ring-2 ring-offset-1` : 'border-slate-200 bg-white hover:border-slate-300'
                      )}
                    >
                      <div className="flex items-center gap-1 text-[10px] font-black uppercase">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{meta.label}</span>
                      </div>
                      <div className="text-xl font-black mt-0.5">{liveCounts[cat]}</div>
                      <div className="text-[10px] opacity-75 font-medium">cobrança(s)</div>
                    </button>
                  );
                })}
              </div>

              {/* Barra de Busca + Ações em Lote */}
              <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por nome, CPF, código, titular ou ID Asaas..."
                    className="pl-9 h-9 bg-white text-xs font-medium rounded-xl"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={toggleAllFiltered}
                    disabled={filteredItems.length === 0 || deleting}
                    className="h-9 rounded-xl text-xs font-bold"
                  >
                    {filteredItems.length > 0 && filteredItems.every((i) => selectedIds.has(i.paymentId)) ? (
                      <>
                        <CheckSquare className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                        Desmarcar ({filteredItems.length})
                      </>
                    ) : (
                      <>
                        <Square className="w-3.5 h-3.5 mr-1.5" />
                        Selecionar Filtradas ({filteredItems.length})
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    onClick={handleDeleteSelectedInAsaas}
                    disabled={selectedList.length === 0 || deleting}
                    className="h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase"
                  >
                    {deleting && deleteProgress ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        Excluindo {deleteProgress.done}/{deleteProgress.total}...
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                        Excluir no Asaas ({selectedList.length} • {formatBRL(selectedTotalValue)})
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Lista Agrupada por Cliente */}
              {groupedByCustomer.length === 0 ? (
                <div className="text-center py-10 bg-emerald-50/50 rounded-2xl border border-emerald-200">
                  <UserCheck className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                  <p className="text-sm font-black text-emerald-950">Nenhuma divergência neste filtro!</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {groupedByCustomer.map((group) => {
                    const meta = CATEGORY_META[group.category];
                    const allGroupSelected = group.items.every((i) => selectedIds.has(i.paymentId));

                    return (
                      <div
                        key={group.key}
                        className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs"
                      >
                        <div className="p-3 bg-slate-50/90 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => toggleGroup(group.items)}
                              className="mt-0.5 text-slate-600 hover:text-emerald-700 cursor-pointer shrink-0"
                              title="Selecionar todas as cobranças deste cliente"
                            >
                              {allGroupSelected ? (
                                <CheckSquare className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-black text-slate-950 uppercase">
                                  {group.customerName}
                                </span>
                                {group.customerCpf && (
                                  <span className="text-[11px] font-mono text-slate-500">
                                    CPF: {group.customerCpf}
                                  </span>
                                )}
                                <Badge variant="outline" className={cn('text-[9.5px] font-black', meta.badgeClass)}>
                                  {meta.shortLabel}
                                </Badge>
                                {group.titularCode && (
                                  <Badge variant="outline" className="text-[9.5px] font-bold bg-indigo-50 text-indigo-800 border-indigo-200">
                                    Titular: {group.titularCode} ({group.titularName})
                                  </Badge>
                                )}
                                {!group.titularCode && group.clubCode && (
                                  <Badge variant="outline" className="text-[9.5px] font-bold bg-slate-100 text-slate-700">
                                    Club #{group.clubCode} • {group.clubStatus}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-600 mt-0.5">{group.items[0]?.reason}</p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-xs font-black text-rose-700">
                              {group.items.length} cobrança(s) • {formatBRL(group.totalValue)}
                            </span>
                          </div>
                        </div>

                        <div className="divide-y divide-slate-100">
                          {group.items.map((it) => {
                            const checked = selectedIds.has(it.paymentId);
                            return (
                              <div
                                key={it.paymentId}
                                className={cn(
                                  'px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs',
                                  checked ? 'bg-rose-50/50' : 'hover:bg-slate-50/70'
                                )}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => toggleOne(it.paymentId)}
                                    className="text-slate-500 hover:text-rose-600 cursor-pointer shrink-0"
                                  >
                                    {checked ? (
                                      <CheckSquare className="w-4 h-4 text-rose-600" />
                                    ) : (
                                      <Square className="w-4 h-4" />
                                    )}
                                  </button>
                                  <span className="font-bold text-slate-900 tabular-nums">
                                    {formatDateBr(it.dueDate)}
                                  </span>
                                  <span className="font-black text-emerald-900 tabular-nums">
                                    {formatBRL(it.value)}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'text-[9px] font-black',
                                      it.status === 'OVERDUE'
                                        ? 'bg-rose-100 text-rose-800 border-rose-200'
                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                    )}
                                  >
                                    {it.status}
                                  </Badge>
                                  <span className="text-[11px] font-mono text-slate-500">{it.paymentId}</span>
                                  {it.installment && (
                                    <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                      Carnê: {it.installment}
                                    </span>
                                  )}
                                  {it.description && (
                                    <span className="text-[11px] text-slate-500 truncate max-w-[260px]">
                                      {it.description}
                                    </span>
                                  )}
                                </div>
                                {it.invoiceUrl && (
                                  <a
                                    href={it.invoiceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] font-bold text-blue-600 hover:underline inline-flex items-center gap-1 shrink-0"
                                  >
                                    Fatura <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {generatedAt && (
                <p className="text-[10px] text-slate-400 text-right">
                  Última auditoria: {new Date(generatedAt).toLocaleString('pt-BR')} · Base comparada: {stats.totalClubRecords} cadastros em `club_records`
                </p>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
