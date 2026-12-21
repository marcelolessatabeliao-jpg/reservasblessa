import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CalendarDays,
  CheckCircle2,
  DollarSign,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Save,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import logo from '@/assets/logo.png';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar } from '@/components/ui/calendar';
import { useToast } from '@/hooks/use-toast';
import { formatCurrency, formatDateBR } from '@/lib/club-service';
import { getChaleBlockedDatesMap } from '@/lib/booking-service';
import {
  DEMO_HARMONIA_BOOKINGS,
  DEMO_HARMONIA_OWNER,
  HarmoniaBookingEntry,
  HarmoniaOwnerRecord,
  HARMONIA_ADMIN_FEE_PCT,
  authenticateHarmoniaOwner,
  fetchHarmoniaBookings,
  fetchHarmoniaOwners,
  setHarmoniaBlockedDates,
  updateHarmoniaOwnerSettings,
} from '@/lib/chale-owner-service';
import { ptBR } from 'date-fns/locale';

const SESSION_KEY_CHALE = 'lessa_harmonia_owner_chale_id';

export default function ProprietarioPortal() {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const [loginInput, setLoginInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [owner, setOwner] = useState<HarmoniaOwnerRecord | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [bookings, setBookings] = useState<HarmoniaBookingEntry[]>([]);
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      return sessionStorage.getItem('lessa_harmonia_owner_tab') || 'ocupacoes';
    } catch {
      return 'ocupacoes';
    }
  });

  // Drafts de configuração
  const [customNameDraft, setCustomNameDraft] = useState('');
  const [allowRentalsDraft, setAllowRentalsDraft] = useState(false);
  const [pixKeyDraft, setPixKeyDraft] = useState('');
  const [phoneDraft, setPhoneDraft] = useState('');
  const [ratesDraft, setRatesDraft] = useState({
    thursday: 380,
    friday: 440,
    saturday: 490,
    sunday: 360,
  });
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSavingBlocks, setIsSavingBlocks] = useState(false);

  const loadOwnerDashboard = async (targetOwner: HarmoniaOwnerRecord) => {
    setIsLoadingData(true);
    try {
      const [allBookings, blockedMap] = await Promise.all([
        fetchHarmoniaBookings(targetOwner.chaleId, [targetOwner]),
        getChaleBlockedDatesMap(),
      ]);
      setBookings(allBookings);
      setBlockedDates(blockedMap[targetOwner.chaleId] || []);
    } finally {
      setIsLoadingData(false);
    }
  };

  const applyOwnerState = (rec: HarmoniaOwnerRecord, demo = false) => {
    setIsDemoMode(demo);
    setOwner(rec);
    setCustomNameDraft(rec.customName);
    setAllowRentalsDraft(rec.allowThirdPartyRentals);
    setPixKeyDraft(rec.pixKey);
    setPhoneDraft(rec.ownerPhone);
    setRatesDraft({ ...rec.rates });
    if (demo) {
      setBookings(DEMO_HARMONIA_BOOKINGS);
      setBlockedDates(['2026-12-24', '2026-12-25', '2026-12-31']);
      return;
    }
    try {
      sessionStorage.setItem(SESSION_KEY_CHALE, String(rec.chaleId));
    } catch {}
    loadOwnerDashboard(rec);
  };

  // Restaurar sessão após F5 / Ctrl+F5
  useEffect(() => {
    const savedId = Number(sessionStorage.getItem(SESSION_KEY_CHALE) || searchParams.get('chale') || 0);
    if (!savedId) return;
    fetchHarmoniaOwners().then((list) => {
      const found = list.find((o) => o.chaleId === savedId && o.status === 'OWNED');
      if (found) {
        applyOwnerState(found);
      }
    });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    try {
      const found = await authenticateHarmoniaOwner(loginInput, passwordInput);
      if (!found) {
        toast({
          title: 'Acesso não encontrado',
          description: 'Verifique seu CPF/e-mail e senha cadastrados na aquisição do Chalé Harmonia.',
          variant: 'destructive',
        });
        return;
      }
      applyOwnerState(found);
      toast({ title: `Bem-vindo(a), ${found.ownerName}!` });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setIsDemoMode(false);
    setOwner(null);
    setBookings([]);
    try {
      sessionStorage.removeItem(SESSION_KEY_CHALE);
    } catch {}
  };

  const handleSaveConfig = async () => {
    if (!owner) return;
    if (isDemoMode) {
      setOwner({
        ...owner,
        customName: customNameDraft.trim() || owner.customName,
        allowThirdPartyRentals: allowRentalsDraft,
        pixKey: pixKeyDraft.trim(),
        ownerPhone: phoneDraft.trim(),
        rates: { ...ratesDraft },
      });
      toast({ title: 'Modo Demonstração', description: 'Alteração aplicada apenas na prévia fictícia.' });
      return;
    }
    setIsSavingConfig(true);
    try {
      const updated = await updateHarmoniaOwnerSettings(owner.chaleId, {
        customName: customNameDraft.trim() || owner.customName,
        allowThirdPartyRentals: allowRentalsDraft,
        pixKey: pixKeyDraft.trim(),
        ownerPhone: phoneDraft.trim(),
        rates: {
          thursday: Math.max(100, Number(ratesDraft.thursday) || 380),
          friday: Math.max(100, Number(ratesDraft.friday) || 440),
          saturday: Math.max(100, Number(ratesDraft.saturday) || 490),
          sunday: Math.max(100, Number(ratesDraft.sunday) || 360),
        },
      });
      setOwner(updated);
      toast({
        title: 'Configurações salvas!',
        description: allowRentalsDraft
          ? 'Seu chalé está habilitado para locação de terceiros (respeitando seus dias de bloqueio).'
          : 'Seu chalé está configurado apenas para uso pessoal.',
      });
    } catch (err: any) {
      toast({ title: 'Erro ao salvar', description: err?.message, variant: 'destructive' });
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleToggleDateBlock = async (selectedDates: Date[] | undefined) => {
    if (!owner || !selectedDates) return;
    const nextStrs = Array.from(
      new Set(
        selectedDates.map((d) => {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${y}-${m}-${day}`;
        })
      )
    ).sort();
    setBlockedDates(nextStrs);
  };

  const handlePersistBlockedDates = async () => {
    if (!owner) return;
    if (isDemoMode) {
      toast({
        title: 'Modo Demonstração',
        description: `${blockedDates.length} data(s) simulada(s) como bloqueio de uso pessoal.`,
      });
      return;
    }
    setIsSavingBlocks(true);
    try {
      await setHarmoniaBlockedDates(owner.chaleId, blockedDates);
      toast({
        title: 'Dias de bloqueio / uso pessoal salvos!',
        description: `${blockedDates.length} data(s) bloqueada(s) para locação de terceiros.`,
      });
    } finally {
      setIsSavingBlocks(false);
    }
  };

  const financialSummary = useMemo(() => {
    const paidBookings = bookings.filter((b) => b.isPaid);
    const grossTotal = paidBookings.reduce((acc, b) => acc + b.grossAmount, 0);
    const feeTotal = paidBookings.reduce((acc, b) => acc + b.adminFeeAmount, 0);
    const netTotal = paidBookings.reduce((acc, b) => acc + b.netOwnerAmount, 0);
    const paidOutTotal = paidBookings
      .filter((b) => b.payoutStatus === 'PAID')
      .reduce((acc, b) => acc + b.netOwnerAmount, 0);
    const pendingPayoutTotal = Math.max(0, netTotal - paidOutTotal);
    return {
      totalBookings: paidBookings.length,
      grossTotal,
      feeTotal,
      netTotal,
      paidOutTotal,
      pendingPayoutTotal,
    };
  }, [bookings]);

  const calendarSelectedDates = useMemo(
    () =>
      blockedDates.map((str) => {
        const [y, m, d] = str.split('-').map(Number);
        return new Date(y, (m || 1) - 1, d || 1);
      }),
    [blockedDates]
  );

  // TELA DE LOGIN
  if (!owner) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#021d11] via-[#042c1a] to-[#01130b] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border-2 border-amber-400/60 overflow-hidden">
          <div className="bg-gradient-to-r from-[#022112] to-[#063b21] p-6 text-center space-y-2 border-b border-amber-400/30">
            <img src={logo} alt="Balneário Lessa" className="h-14 mx-auto object-contain" />
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 text-[10px] font-black uppercase tracking-widest">
              <Sparkles className="w-3 h-3" /> Coleção Fundadores • Chalés Harmonia
            </div>
            <h1 className="text-xl font-black text-white">Portal do Proprietário</h1>
            <p className="text-xs text-emerald-200/80">
              Gerencie ocupações, diárias, bloqueios de uso pessoal e repasses do seu Chalé Harmonia.
            </p>
          </div>

          <form onSubmit={handleLogin} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">CPF ou E-mail cadastrado</Label>
              <Input
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="Digite seu CPF ou e-mail..."
                required
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Senha de Acesso</Label>
              <Input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Sua senha do Portal do Proprietário"
                required
                className="h-11"
              />
            </div>

            <Button
              type="submit"
              disabled={isLoggingIn}
              className="w-full h-11 bg-[#022112] hover:bg-[#063b21] text-amber-300 font-black uppercase tracking-wider rounded-xl cursor-pointer"
            >
              <KeyRound className="w-4 h-4 mr-2" />
              {isLoggingIn ? 'Entrando...' : 'Acessar Meu Chalé'}
            </Button>

            <div className="relative py-1 flex items-center justify-center">
              <span className="border-t border-slate-200 w-full" />
              <span className="bg-white px-2 text-[10px] font-bold uppercase text-slate-400 shrink-0">ou</span>
              <span className="border-t border-slate-200 w-full" />
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => applyOwnerState(DEMO_HARMONIA_OWNER, true)}
              className="w-full h-10 border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-950 font-black text-xs uppercase rounded-xl cursor-pointer"
            >
              <Sparkles className="w-4 h-4 mr-1.5 text-amber-600" />
              Visualizar Portal Modelo (Demo Fictício)
            </Button>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <Link to="/chales" className="text-emerald-800 font-bold hover:underline flex items-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" /> Conhecer Chalés Harmonia
              </Link>
              <Link to="/" className="hover:underline">
                Site Principal
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // PORTAL LOGADO
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="bg-[#022112] text-white border-b border-amber-400/30 sticky top-0 z-30">
        <div className="container mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Balneário Lessa" className="h-9 object-contain" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-amber-300">
                  {owner.customName}
                </span>
                <Badge className="bg-amber-400 text-[#022112] text-[10px] font-black">
                  Chalé {String(owner.chaleId).padStart(2, '0')} • Harmonia
                </Badge>
              </div>
              <p className="text-[11px] text-emerald-200/80">
                Proprietário(a): <strong>{owner.ownerName}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/chales">
              <Button variant="ghost" size="sm" className="text-emerald-200 hover:text-white hover:bg-white/10 text-xs">
                Página Fundadores
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="border-amber-400/40 bg-transparent text-amber-200 hover:bg-amber-400/20 text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" /> Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-6xl px-4 py-6 space-y-6">
        {isDemoMode && (
          <div className="rounded-2xl bg-amber-100 border-2 border-amber-400 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
            <div>
              <strong>Modo Demonstração (Portal Fictício):</strong> Você está visualizando um exemplo de como o proprietário gerencia o Chalé Harmonia. Nenhuma alteração aqui afeta os chalés reais.
            </div>
            <Button size="sm" variant="outline" onClick={handleLogout} className="bg-white border-amber-500 text-amber-950 font-bold text-xs cursor-pointer">
              Voltar p/ Login Real
            </Button>
          </div>
        )}
        {/* Card Resumo do Chalé */}
        <div className="bg-white rounded-3xl border-2 border-emerald-200 shadow-sm p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={owner.allowThirdPartyRentals ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-slate-950'}>
                {owner.allowThirdPartyRentals
                  ? '● Aberto p/ Locações de Terceiros'
                  : '● Uso Pessoal Exclusivo'}
              </Badge>
              <Badge variant="outline" className="border-slate-300 text-slate-700 font-bold text-xs">
                Taxa Administrativa Balneário: {HARMONIA_ADMIN_FEE_PCT}% (Asaas → Repasse 75%)
              </Badge>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">{owner.customName}</h2>
            <p className="text-xs text-slate-600">
              Diárias configuradas: Qui {formatCurrency(owner.rates.thursday)} · Sex {formatCurrency(owner.rates.friday)} · Sáb {formatCurrency(owner.rates.saturday)} · Dom {formatCurrency(owner.rates.sunday)}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-center">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Bruto Asaas</span>
              <span className="text-sm sm:text-base font-black text-slate-900">
                {formatCurrency(financialSummary.grossTotal)}
              </span>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-center">
              <span className="text-[10px] font-bold uppercase text-amber-800 block">A Receber (75%)</span>
              <span className="text-sm sm:text-base font-black text-amber-900">
                {formatCurrency(financialSummary.pendingPayoutTotal)}
              </span>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-center">
              <span className="text-[10px] font-bold uppercase text-emerald-800 block">Já Repassado</span>
              <span className="text-sm sm:text-base font-black text-emerald-700">
                {formatCurrency(financialSummary.paidOutTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Abas do Portal */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            setActiveTab(v);
            try {
              sessionStorage.setItem('lessa_harmonia_owner_tab', v);
            } catch {}
          }}
          className="space-y-4"
        >
          <TabsList className="grid grid-cols-2 sm:grid-cols-4 h-auto gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs">
            <TabsTrigger value="ocupacoes" className="rounded-xl py-2.5 text-xs font-black uppercase">
              <Users className="w-3.5 h-3.5 mr-1.5" /> Ocupações ({bookings.length})
            </TabsTrigger>
            <TabsTrigger value="diarias" className="rounded-xl py-2.5 text-xs font-black uppercase">
              <DollarSign className="w-3.5 h-3.5 mr-1.5" /> Diárias & Nome
            </TabsTrigger>
            <TabsTrigger value="bloqueios" className="rounded-xl py-2.5 text-xs font-black uppercase">
              <Lock className="w-3.5 h-3.5 mr-1.5" /> Uso Pessoal / Bloqueios
            </TabsTrigger>
            <TabsTrigger value="pagamentos" className="rounded-xl py-2.5 text-xs font-black uppercase">
              <Wallet className="w-3.5 h-3.5 mr-1.5" /> Pagamentos & Repasses
            </TabsTrigger>
          </TabsList>

          {/* 1. OCUPAÇÕES & HÓSPEDES */}
          <TabsContent value="ocupacoes" className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900">Ocupações & Dados dos Hóspedes</h3>
                <p className="text-xs text-slate-500">
                  Reservas recebidas pelo site para o <strong>{owner.customName}</strong> (pagamentos processados via Asaas do Balneário).
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => loadOwnerDashboard(owner)} disabled={isLoadingData}>
                {isLoadingData ? 'Atualizando...' : 'Atualizar Lista'}
              </Button>
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
                Nenhuma reserva de terceiros registrada para este chalé até o momento.
              </div>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div key={`${b.orderId}_${b.chaleId}`} className="rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={b.isPaid ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-slate-950'}>
                          {b.isPaid ? 'PAGO (ASAAS)' : b.orderStatus.toUpperCase()}
                        </Badge>
                        <span className="font-mono text-xs font-bold text-slate-600">#{b.confirmationCode}</span>
                        <span className="text-xs font-black text-slate-900">{b.guestName}</span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Check-in: <strong>{formatDateBR(b.checkInDate)}</strong> → Check-out: <strong>{formatDateBR(b.checkOutDate)}</strong> · {b.adultsCount} adulto(s) {b.childrenCount > 0 ? `+ ${b.childrenCount} criança(s)` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Tel: <strong>{b.guestPhone || '—'}</strong> {b.guestEmail ? `· E-mail: ${b.guestEmail}` : ''}
                      </p>
                    </div>
                    <div className="text-left sm:text-right shrink-0 space-y-0.5">
                      <div className="text-xs text-slate-500">
                        Bruto: <strong>{formatCurrency(b.grossAmount)}</strong> · Taxa 25%: <span className="text-rose-600">-{formatCurrency(b.adminFeeAmount)}</span>
                      </div>
                      <div className="text-sm font-black text-emerald-700">
                        Líquido Proprietário: {formatCurrency(b.netOwnerAmount)}
                      </div>
                      <Badge variant="outline" className={b.payoutStatus === 'PAID' ? 'border-emerald-500 text-emerald-700 text-[10px]' : 'border-amber-400 text-amber-800 text-[10px]'}>
                        {b.payoutStatus === 'PAID' ? '✓ Repassado' : '⏳ Aguardando Repasse'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* 2. DIÁRIAS & NOME DO CHALÉ */}
          <TabsContent value="diarias" className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-base font-black text-slate-900">Configuração do Chalé, Nome & Valores das Diárias</h3>
              <p className="text-xs text-slate-500">
                Defina o nome de exibição do seu chalé, os valores das diárias e se deseja disponibilizá-lo para locação de terceiros no site.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Nome do Seu Chalé</Label>
                <Input
                  value={customNameDraft}
                  onChange={(e) => setCustomNameDraft(e.target.value)}
                  placeholder="Ex: Chalé Harmonia Araucária"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Modo de Disponibilidade</Label>
                <button
                  type="button"
                  onClick={() => setAllowRentalsDraft((v) => !v)}
                  className={`w-full h-10 px-4 rounded-xl border-2 text-xs font-black flex items-center justify-between cursor-pointer transition-all ${
                    allowRentalsDraft
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                      : 'bg-amber-50 border-amber-400 text-amber-950'
                  }`}
                >
                  <span>
                    {allowRentalsDraft
                      ? '✓ Aberto para Locação de Terceiros no Site'
                      : '🔒 Apenas Uso Pessoal (Fechado p/ Terceiros)'}
                  </span>
                  <span className="underline text-[11px]">Alternar</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { key: 'thursday' as const, label: 'Quinta → Sexta (R$)' },
                { key: 'friday' as const, label: 'Sexta → Sábado (R$)' },
                { key: 'saturday' as const, label: 'Sábado → Domingo (R$)' },
                { key: 'sunday' as const, label: 'Domingo → Segunda (R$)' },
              ].map((item) => {
                const gross = Number(ratesDraft[item.key] || 0);
                const net = gross * (1 - HARMONIA_ADMIN_FEE_PCT / 100);
                return (
                  <div key={item.key} className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                    <Label className="text-xs font-black text-slate-800">{item.label}</Label>
                    <Input
                      type="number"
                      min={100}
                      value={ratesDraft[item.key]}
                      onChange={(e) =>
                        setRatesDraft((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))
                      }
                      className="bg-white font-black text-base"
                    />
                    <div className="text-[11px] text-slate-600 flex justify-between">
                      <span>Líquido p/ você (75%):</span>
                      <strong className="text-emerald-700">{formatCurrency(net)}</strong>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end">
              <Button
                onClick={handleSaveConfig}
                disabled={isSavingConfig}
                className="bg-[#022112] hover:bg-[#063b21] text-amber-300 font-black px-6 rounded-xl cursor-pointer"
              >
                <Save className="w-4 h-4 mr-2" />
                {isSavingConfig ? 'Salvando...' : 'Salvar Diárias & Configurações'}
              </Button>
            </div>
          </TabsContent>

          {/* 3. DIAS DE BLOQUEIO / USO PESSOAL */}
          <TabsContent value="bloqueios" className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900">Dias de Bloqueio / Uso Pessoal</h3>
                <p className="text-xs text-slate-500">
                  Selecione no calendário os dias em que você utilizará o chalé pessoalmente ou deseja bloquear para locação de terceiros.
                </p>
              </div>
              <Button
                onClick={handlePersistBlockedDates}
                disabled={isSavingBlocks}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 mr-1.5" />
                {isSavingBlocks ? 'Salvando...' : `Salvar Bloqueios (${blockedDates.length})`}
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="flex justify-center border border-slate-200 rounded-2xl p-3 bg-slate-50">
                <Calendar
                  mode="multiple"
                  selected={calendarSelectedDates}
                  onSelect={handleToggleDateBlock}
                  locale={ptBR}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase text-slate-700">
                  Datas Bloqueadas ({blockedDates.length})
                </h4>
                {blockedDates.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4 border border-slate-200">
                    Nenhuma data bloqueada. Todas as datas ficam livres caso a locação de terceiros esteja ativada.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-64 overflow-y-auto p-3 rounded-xl border border-slate-200 bg-slate-50">
                    {blockedDates.map((d) => (
                      <Badge
                        key={d}
                        variant="outline"
                        className="bg-white border-amber-400 text-amber-950 font-mono text-xs cursor-pointer hover:bg-rose-50"
                        onClick={() => setBlockedDates((prev) => prev.filter((x) => x !== d))}
                        title="Clique para remover bloqueio"
                      >
                        {formatDateBR(d)} ×
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* 4. PAGAMENTOS & REPASSES */}
          <TabsContent value="pagamentos" className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-black text-emerald-950 uppercase">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" /> Fluxo Financeiro Oficial
                </div>
                <p className="text-xs text-emerald-900">
                  Os hóspedes pagam diretamente no Asaas do Balneário Lessa. O Balneário retém <strong>25% de taxa administrativa</strong> pela operação e repassa <strong>75% via PIX</strong> para a sua chave cadastrada abaixo.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Sua Chave PIX para Repasses</Label>
                <Input
                  value={pixKeyDraft}
                  onChange={(e) => setPixKeyDraft(e.target.value)}
                  placeholder="CPF, e-mail, telefone ou chave aleatória"
                />
              </div>
              <div className="flex gap-2">
                <div className="flex-1 space-y-1.5">
                  <Label className="text-xs font-bold">WhatsApp de Contato</Label>
                  <Input
                    value={phoneDraft}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    placeholder="(69) 99999-9999"
                  />
                </div>
                <Button onClick={handleSaveConfig} disabled={isSavingConfig} className="bg-[#022112] text-amber-300 font-black cursor-pointer">
                  Salvar PIX
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700 font-black uppercase">
                  <tr>
                    <th className="py-2.5 px-3 text-left">Reserva / Hóspede</th>
                    <th className="py-2.5 px-3 text-left">Período</th>
                    <th className="py-2.5 px-3 text-right">Bruto (Asaas)</th>
                    <th className="py-2.5 px-3 text-right">Taxa 25%</th>
                    <th className="py-2.5 px-3 text-right">Líquido (75%)</th>
                    <th className="py-2.5 px-3 text-center">Status Repasse</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.filter((b) => b.isPaid).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        Nenhum recebimento pago no Asaas para repasse ainda.
                      </td>
                    </tr>
                  ) : (
                    bookings
                      .filter((b) => b.isPaid)
                      .map((b) => (
                        <tr key={b.orderId}>
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            #{b.confirmationCode} · {b.guestName}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {formatDateBR(b.checkInDate)} → {formatDateBR(b.checkOutDate)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold">{formatCurrency(b.grossAmount)}</td>
                          <td className="py-2.5 px-3 text-right text-rose-600">-{formatCurrency(b.adminFeeAmount)}</td>
                          <td className="py-2.5 px-3 text-right font-black text-emerald-700">
                            {formatCurrency(b.netOwnerAmount)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {b.payoutStatus === 'PAID' ? (
                              <Badge className="bg-emerald-600 text-white text-[10px]">
                                <CheckCircle2 className="w-3 h-3 mr-1" /> Repassado {b.payoutPaidAt ? formatDateBR(b.payoutPaidAt.slice(0, 10)) : ''}
                              </Badge>
                            ) : (
                              <Badge className="bg-amber-400 text-slate-950 text-[10px] font-black">
                                Pendente de Repasse
                              </Badge>
                            )}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
