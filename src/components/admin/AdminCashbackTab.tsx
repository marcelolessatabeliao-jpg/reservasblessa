import React, { useEffect, useMemo, useState } from 'react';
import {
  Gift,
  Settings,
  Search,
  PlusCircle,
  MinusCircle,
  RefreshCw,
  Save,
  TrendingUp,
  Wallet,
  History,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  CashbackConfig,
  CashbackTransaction,
  DEFAULT_CASHBACK_CONFIG,
  addManualCashbackCredit,
  cleanCashbackCpf,
  computeCashbackSummary,
  fetchAllCashbackTransactions,
  fetchCashbackConfig,
  redeemCashbackBalance,
  saveCashbackConfig,
} from '@/lib/cashback-service';
import { getClubStateSync } from '@/lib/club-service';

interface AdminCashbackTabProps {
  toast: (opts: { title: string; description?: string; variant?: 'default' | 'destructive' }) => void;
}

const fmtCurrency = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0));

const fmtDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const SOURCE_LABELS: Record<string, string> = {
  MENSALIDADE: 'Mensalidade Lessa Club',
  RESERVA: 'Reserva no Site',
  MANUAL_ADMIN: 'Crédito Manual (Admin)',
  RESGATE_RESERVA: 'Desconto em Reserva',
  RESGATE_MENSALIDADE: 'Desconto em Mensalidade',
  RESGATE_PRESENCIAL: 'Resgate em Consumo (Balneário)',
};

export const AdminCashbackTab: React.FC<AdminCashbackTabProps> = ({ toast }) => {
  const [config, setConfig] = useState<CashbackConfig>(DEFAULT_CASHBACK_CONFIG);
  const [transactions, setTransactions] = useState<CashbackTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal de lançamento manual (Crédito ou Resgate Presencial)
  const [txModalMode, setTxModalMode] = useState<'EARN' | 'REDEEM' | null>(null);
  const [txCpf, setTxCpf] = useState('');
  const [txName, setTxName] = useState('');
  const [txPhone, setTxPhone] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [submittingTx, setSubmittingTx] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cfg, txs] = await Promise.all([
        fetchCashbackConfig(true),
        fetchAllCashbackTransactions(),
      ]);
      setConfig(cfg);
      setTransactions(txs);
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar Cashback',
        description: err?.message || 'Não foi possível consultar o banco de dados.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  // Agrupa transações por CPF para carteira consolidada e relaciona com o Plano do Lessa Club
  const wallets = useMemo(() => {
    const clubSubs = getClubStateSync()?.subscriptions || [];
    const subByCpf = new Map<string, { code: string; plan: string }>();
    for (const s of clubSubs) {
      const hc = cleanCashbackCpf(s.holderCpf);
      const planLabel = (s.planSummaryLabel || s.members?.[0]?.modalityName || 'Lessa Club').trim();
      if (hc) subByCpf.set(hc, { code: s.subscriptionCode || '', plan: planLabel });
      for (const m of s.members || []) {
        const mc = cleanCashbackCpf(m.cpf);
        if (mc && !subByCpf.has(mc)) {
          subByCpf.set(mc, { code: s.subscriptionCode || '', plan: planLabel });
        }
      }
    }

    const byCpf = new Map<string, CashbackTransaction[]>();
    for (const tx of transactions) {
      const c = cleanCashbackCpf(tx.cpf);
      if (!c) continue;
      if (!byCpf.has(c)) byCpf.set(c, []);
      byCpf.get(c)!.push(tx);
    }
    const list = Array.from(byCpf.entries()).map(([cpf, txs]) => {
      const summary = computeCashbackSummary(cpf, txs);
      const latest = summary.transactions[0];
      const linkedClub = subByCpf.get(cpf);
      return {
        ...summary,
        customerName: latest?.customer_name || 'Cliente',
        customerPhone: latest?.customer_phone || '',
        subscriptionCode: latest?.subscription_code || linkedClub?.code || '',
        linkedPlanName: linkedClub?.plan || '',
        lastMovementAt: latest?.created_at || '',
      };
    });
    return list.sort((a, b) => b.availableBalance - a.availableBalance);
  }, [transactions]);

  const metrics = useMemo(() => {
    let activeBalance = 0;
    let totalEarned = 0;
    let totalRedeemed = 0;
    let customersWithBalance = 0;
    for (const w of wallets) {
      activeBalance += w.availableBalance;
      totalEarned += w.totalEarned;
      totalRedeemed += w.totalRedeemed;
      if (w.availableBalance > 0) customersWithBalance++;
    }
    return { activeBalance, totalEarned, totalRedeemed, customersWithBalance };
  }, [wallets]);

  const filteredWallets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return wallets;
    const digits = q.replace(/\D/g, '');
    return wallets.filter(
      (w) =>
        w.customerName.toLowerCase().includes(q) ||
        (digits && w.cpf.includes(digits)) ||
        (w.subscriptionCode && w.subscriptionCode.includes(digits || q))
    );
  }, [wallets, searchQuery]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transactions.slice(0, 60);
    const digits = q.replace(/\D/g, '');
    return transactions
      .filter(
        (t) =>
          (t.customer_name || '').toLowerCase().includes(q) ||
          (digits && cleanCashbackCpf(t.cpf).includes(digits)) ||
          (t.description || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [transactions, searchQuery]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const saved = await saveCashbackConfig(config);
      setConfig(saved);
      toast({
        title: 'Configurações de Cashback salvas!',
        description: saved.enabled
          ? `Programa ATIVO: ${saved.percent}% em ${[
              saved.earnOnSubscriptions ? 'Mensalidades' : '',
              saved.earnOnBookings ? 'Reservas' : '',
            ]
              .filter(Boolean)
              .join(' e ') || 'Lançamentos manuais'}.`
          : 'Programa de Cashback pausado.',
      });
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar configurações',
        description: err?.message,
        variant: 'destructive',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const openTxModal = (
    mode: 'EARN' | 'REDEEM',
    prefill?: { cpf?: string; name?: string; phone?: string }
  ) => {
    setTxModalMode(mode);
    setTxCpf(prefill?.cpf || '');
    setTxName(prefill?.name || '');
    setTxPhone(prefill?.phone || '');
    setTxAmount('');
    setTxDescription(
      mode === 'EARN' ? 'Crédito promocional / consumo no balneário' : 'Resgate presencial na recepção/bar'
    );
  };

  const handleSubmitTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txModalMode) return;
    const numericAmt = Number(txAmount.replace(',', '.'));
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      toast({ title: 'Informe um valor válido maior que R$ 0,00.', variant: 'destructive' });
      return;
    }

    setSubmittingTx(true);
    try {
      if (txModalMode === 'EARN') {
        await addManualCashbackCredit({
          cpf: txCpf,
          customerName: txName || 'Cliente',
          customerPhone: txPhone,
          amount: numericAmt,
          description: txDescription || 'Crédito manual de Cashback (Admin)',
        });
        toast({
          title: 'Crédito de Cashback lançado!',
          description: `${fmtCurrency(numericAmt)} creditado para CPF ${cleanCashbackCpf(txCpf)}.`,
        });
      } else {
        await redeemCashbackBalance({
          cpf: txCpf,
          customerName: txName || 'Cliente',
          customerPhone: txPhone,
          amount: numericAmt,
          source: 'RESGATE_PRESENCIAL',
          description: txDescription || 'Resgate presencial na recepção/bar',
          createdBy: 'ADMIN_PRESENCIAL',
        });
        toast({
          title: 'Resgate presencial registrado!',
          description: `${fmtCurrency(numericAmt)} debitado do saldo do cliente.`,
        });
      }
      setTxModalMode(null);
      await loadAll();
    } catch (err: any) {
      toast({
        title: 'Não foi possível concluir o lançamento',
        description: err?.message || 'Verifique os dados informados.',
        variant: 'destructive',
      });
    } finally {
      setSubmittingTx(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
            <Gift className="w-5 h-5 text-emerald-700" />
            Programa de Cashback (Mensalidades & Reservas)
            <Badge className={config.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-400 text-white'}>
              {config.enabled ? `ATIVO • ${config.percent}%` : 'PAUSADO'}
            </Badge>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Saldo unificado por CPF: o cliente acumula automaticamente ao pagar mensalidades do Lessa Club ou reservas no site e pode resgatar em novas reservas, mensalidades ou na recepção.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => openTxModal('EARN')}
            className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs"
          >
            <PlusCircle className="w-4 h-4 mr-1.5" /> Lançar Crédito
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => openTxModal('REDEEM')}
            className="border-amber-500 text-amber-900 hover:bg-amber-50 font-bold text-xs"
          >
            <MinusCircle className="w-4 h-4 mr-1.5" /> Baixa / Resgate Presencial
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void loadAll()}
            disabled={loading}
            className="text-slate-600 text-xs"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
          <span className="text-[11px] font-bold uppercase text-emerald-800 flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5" /> Saldo Ativo em Circulação
          </span>
          <div className="text-xl sm:text-2xl font-black text-emerald-950 mt-1">
            {fmtCurrency(metrics.activeBalance)}
          </div>
          <span className="text-[11px] text-emerald-700">
            {metrics.customersWithBalance} cliente(s) com saldo
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" /> Total Creditado
          </span>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            {fmtCurrency(metrics.totalEarned)}
          </div>
          <span className="text-[11px] text-slate-500">Acumulado histórico</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" /> Total Resgatado
          </span>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            {fmtCurrency(metrics.totalRedeemed)}
          </div>
          <span className="text-[11px] text-slate-500">Usado em descontos</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-amber-600" /> Movimentações
          </span>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            {transactions.length}
          </div>
          <span className="text-[11px] text-slate-500">Registros no extrato</span>
        </div>
      </div>

      {/* Configurações do Programa */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-black uppercase tracking-wide text-slate-900 flex items-center gap-2">
            <Settings className="w-4 h-4 text-emerald-700" />
            Regras & Configurações do Cashback
          </h3>
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
              className="w-4 h-4 accent-emerald-700"
            />
            Programa Ativo
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="space-y-1">
            <Label className="text-xs font-bold text-slate-700">
              Percentual Único de Cashback (%)
            </Label>
            <Input
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={config.percent}
              onChange={(e) => setConfig({ ...config, percent: Number(e.target.value) })}
              className="h-10 font-bold"
            />
            <span className="text-[10px] text-slate-500 block">
              Ex.: 5 = R$ 5,00 a cada R$ 100,00 pagos
            </span>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-bold text-slate-700">
              Validade dos Créditos (dias)
            </Label>
            <Input
              type="number"
              min={0}
              max={3650}
              value={config.expirationDays}
              onChange={(e) => setConfig({ ...config, expirationDays: Number(e.target.value) })}
              className="h-10 font-bold"
            />
            <span className="text-[10px] text-slate-500 block">
              0 = sem data de validade
            </span>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-bold text-slate-700">
              Limite Máximo por Uso (%)
            </Label>
            <Input
              type="number"
              min={1}
              max={100}
              value={config.maxRedeemPercent}
              onChange={(e) => setConfig({ ...config, maxRedeemPercent: Number(e.target.value) })}
              className="h-10 font-bold"
            />
            <span className="text-[10px] text-slate-500 block">
              100% = pode pagar o valor todo com saldo
            </span>
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-xs font-bold text-slate-700 block">Onde gera / Regras</Label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.earnOnSubscriptions}
                onChange={(e) => setConfig({ ...config, earnOnSubscriptions: e.target.checked })}
                className="accent-emerald-700"
              />
              Gerar em Mensalidades pagas
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.earnOnBookings}
                onChange={(e) => setConfig({ ...config, earnOnBookings: e.target.checked })}
                className="accent-emerald-700"
              />
              Gerar em Reservas pagas
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer font-bold">
              <input
                type="checkbox"
                checked={config.onlyClubMembers}
                onChange={(e) => setConfig({ ...config, onlyClubMembers: e.target.checked })}
                className="accent-emerald-700"
              />
              Exclusivo para Associados Lessa Club (visitantes não acumulam)
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.requireUpToDateClub}
                onChange={(e) => setConfig({ ...config, requireUpToDateClub: e.target.checked })}
                className="accent-emerald-700"
              />
              Exigir mensalidade em dia para resgatar
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button
            type="submit"
            disabled={savingConfig}
            className="bg-[#004d00] hover:bg-emerald-900 text-white font-black text-xs h-10 px-5"
          >
            <Save className="w-4 h-4 mr-1.5" />
            {savingConfig ? 'Salvando...' : 'Salvar Regras de Cashback'}
          </Button>
        </div>
      </form>

      {/* Busca + Carteiras de Clientes */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-black uppercase tracking-wide text-slate-900">
            Carteiras por Cliente ({filteredWallets.length})
          </h3>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por CPF, nome ou cartão..."
              className="pl-9 h-9 text-xs"
            />
          </div>
        </div>

        {filteredWallets.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">
            Nenhuma carteira de cashback encontrada ainda. Os créditos aparecerão automaticamente assim que mensalidades ou reservas forem confirmadas, ou ao lançar um crédito manual acima.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-left text-slate-600 uppercase text-[10px]">
                  <th className="py-2.5 px-3">Cliente / CPF</th>
                  <th className="py-2.5 px-3">Saldo Disponível</th>
                  <th className="py-2.5 px-3">Total Ganho</th>
                  <th className="py-2.5 px-3">Total Usado</th>
                  <th className="py-2.5 px-3">Última Mov.</th>
                  <th className="py-2.5 px-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredWallets.slice(0, 50).map((w) => (
                  <tr key={w.cpf} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span>{w.customerName}</span>
                        {w.linkedPlanName && (
                          <Badge variant="outline" className="text-[10px] font-bold bg-emerald-50 text-emerald-900 border-emerald-300">
                            {w.linkedPlanName}
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        CPF: {w.cpf}
                        {w.subscriptionCode ? ` • Cartão #${w.subscriptionCode}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-black text-emerald-700 text-sm">
                        {fmtCurrency(w.availableBalance)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700">
                      {fmtCurrency(w.totalEarned)}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-600">
                      {fmtCurrency(w.totalRedeemed)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                      {fmtDateTime(w.lastMovementAt)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            openTxModal('EARN', {
                              cpf: w.cpf,
                              name: w.customerName,
                              phone: w.customerPhone,
                            })
                          }
                          className="h-7 px-2 text-[11px] font-bold text-emerald-800 border-emerald-300"
                        >
                          + Crédito
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={w.availableBalance <= 0}
                          onClick={() =>
                            openTxModal('REDEEM', {
                              cpf: w.cpf,
                              name: w.customerName,
                              phone: w.customerPhone,
                            })
                          }
                          className="h-7 px-2 text-[11px] font-bold text-amber-800 border-amber-300"
                        >
                          − Resgatar
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Extrato Recente */}
      {filteredTransactions.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-black uppercase tracking-wide text-slate-900">
            Últimas Movimentações ({filteredTransactions.length})
          </h3>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {filteredTransactions.map((tx) => {
              const isEarn = tx.tx_type === 'EARN' || tx.tx_type === 'ADJUST';
              return (
                <div
                  key={tx.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        className={
                          isEarn
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px]'
                            : 'bg-amber-100 text-amber-900 border border-amber-300 text-[10px]'
                        }
                      >
                        {isEarn ? '+ CRÉDITO' : '− RESGATE'}
                      </Badge>
                      <span className="font-bold text-slate-900">{tx.customer_name}</span>
                      <span className="text-[11px] font-mono text-slate-500">({tx.cpf})</span>
                      <span className="text-[10px] text-slate-500">
                        • {SOURCE_LABELS[tx.source] || tx.source}
                      </span>
                    </div>
                    {tx.description && (
                      <p className="text-[11px] text-slate-600 mt-0.5">{tx.description}</p>
                    )}
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <div className={`font-black text-sm ${isEarn ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {isEarn ? '+' : '-'} {fmtCurrency(tx.amount)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {fmtDateTime(tx.created_at)}
                      {tx.expires_at ? ` • Val: ${fmtDateTime(tx.expires_at).split(',')[0]}` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Lançamento Manual / Resgate Presencial */}
      <Dialog open={txModalMode !== null} onOpenChange={(o) => !o && setTxModalMode(null)}>
        <DialogContent className="max-w-md w-[calc(100vw-1.5rem)]">
          <DialogHeader>
            <DialogTitle className="text-base font-black flex items-center gap-2">
              {txModalMode === 'EARN' ? (
                <>
                  <PlusCircle className="w-5 h-5 text-emerald-700" /> Lançar Crédito de Cashback
                </>
              ) : (
                <>
                  <MinusCircle className="w-5 h-5 text-amber-700" /> Registrar Resgate Presencial
                </>
              )}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitTx} className="space-y-3 pt-1">
            <div className="space-y-1">
              <Label className="text-xs font-bold">CPF do Cliente *</Label>
              <Input
                value={txCpf}
                onChange={(e) => setTxCpf(e.target.value)}
                placeholder="000.000.000-00"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs font-bold">Nome do Cliente *</Label>
                <Input
                  value={txName}
                  onChange={(e) => setTxName(e.target.value)}
                  placeholder="Nome completo"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">Valor (R$) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="Ex: 15.00"
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold">Motivo / Descrição</Label>
              <Input
                value={txDescription}
                onChange={(e) => setTxDescription(e.target.value)}
                placeholder="Ex: Consumo restaurante / Desconto na portaria"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setTxModalMode(null)}>
                <XCircle className="w-4 h-4 mr-1" /> Cancelar
              </Button>
              <Button
                type="submit"
                disabled={submittingTx}
                className={
                  txModalMode === 'EARN'
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white font-bold'
                    : 'bg-amber-600 hover:bg-amber-700 text-white font-bold'
                }
              >
                {submittingTx
                  ? 'Salvando...'
                  : txModalMode === 'EARN'
                  ? 'Confirmar Crédito'
                  : 'Confirmar Resgate'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
