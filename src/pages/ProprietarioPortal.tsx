import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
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
import type { ClubMember, ClubSubscription } from '@/lib/club-types';
import { ClubMemberCardView } from '@/components/club/ClubMemberCardView';
import { loadMemberPermanentDocs, saveMemberPermanentDocs } from '@/lib/club-permanent-docs';
import { generateStrongPassword, validateStrongPassword } from '@/lib/password-utils';
import { CHALE_PACKAGES } from '@/lib/booking-types';
import { getChaleBlockedDatesMap } from '@/lib/booking-service';
import {
  DEFAULT_HARMONIA_PACKAGE_RATES,
  DEMO_HARMONIA_BOOKINGS,
  DEMO_HARMONIA_OWNER,
  HarmoniaBookingEntry,
  HarmoniaOwnerRecord,
  HarmoniaPackageRateEntry,
  HARMONIA_ADMIN_FEE_PCT,
  authenticateHarmoniaOwner,
  fetchHarmoniaBookings,
  fetchHarmoniaOwners,
  setHarmoniaBlockedDates,
  toBookingChaleUnitId,
  updateHarmoniaOwnerSettings,
} from '@/lib/chale-owner-service';
import { ptBR } from 'date-fns/locale';

const SESSION_KEY_CHALE = 'lessa_harmonia_owner_chale_id';

export default function ProprietarioPortal() {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const [loginInput, setLoginInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [newOwnerPassword, setNewOwnerPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);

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
    thursday: 340,
    friday: 440,
    saturday: 470,
    sunday: 320,
  });
  const [packageRatesDraft, setPackageRatesDraft] = useState<Record<string, HarmoniaPackageRateEntry>>({
    ...DEFAULT_HARMONIA_PACKAGE_RATES,
  });
  const [kidUnder2Draft, setKidUnder2Draft] = useState<number>(0);
  const [kidUnder11Draft, setKidUnder11Draft] = useState<number>(50);
  const [kid12PlusDraft, setKid12PlusDraft] = useState<number>(100);
  const [blockRangeStart, setBlockRangeStart] = useState('');
  const [blockRangeEnd, setBlockRangeEnd] = useState('');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSavingBlocks, setIsSavingBlocks] = useState(false);

  // Plano Cortesia Lessa Harmonia (6 familiares com carteirinha para acesso ao parque e chalé)
  const [harmoniaClubSub, setHarmoniaClubSub] = useState<ClubSubscription | null>(null);
  const [isLoadingHarmoniaClub, setIsLoadingHarmoniaClub] = useState(false);
  const [isSavingHarmoniaClub, setIsSavingHarmoniaClub] = useState(false);
  const [newDepName, setNewDepName] = useState('');
  const [newDepCpf, setNewDepCpf] = useState('');
  const [newDepKinship, setNewDepKinship] = useState('Familiar');
  const [newDepBirthDate, setNewDepBirthDate] = useState('');

  const getHarmoniaSubCode = (chaleId: number) =>
    String(toBookingChaleUnitId(chaleId)).padStart(3, '0');

  const getLegacyHarmoniaSubCode = (chaleId: number) =>
    `HARMONIA-CHALE-${String(chaleId).padStart(2, '0')}`;

  const loadOwnerDashboard = async (targetOwner: HarmoniaOwnerRecord) => {
    setIsLoadingData(true);
    setIsLoadingHarmoniaClub(true);
    try {
      const subCode = getHarmoniaSubCode(targetOwner.chaleId);
      const legacyCode = getLegacyHarmoniaSubCode(targetOwner.chaleId);
      const [allBookings, blockedMap, clubRec] = await Promise.all([
        fetchHarmoniaBookings(targetOwner.chaleId, [targetOwner]),
        getChaleBlockedDatesMap(),
        loadMemberPermanentDocs(subCode).catch(() => null),
      ]);
      setBookings(allBookings);
      setBlockedDates(blockedMap[toBookingChaleUnitId(targetOwner.chaleId)] || []);
      let resolvedSub = clubRec ? (clubRec as ClubSubscription) : null;
      if (!resolvedSub) {
        const legacyRec = await loadMemberPermanentDocs(legacyCode).catch(() => null);
        if (legacyRec) {
          const legacySub = legacyRec as ClubSubscription;
          const migratedMembers = (legacySub.members || []).map((m, idx) => {
            const nextCard = m.role === 'TITULAR' ? subCode : `${subCode}-${idx + 1}`;
            return {
              ...m,
              cardNumber: nextCard,
              holderCardNumber: subCode,
              qrToken: `LC-${nextCard}`,
              frontCardUrl: '/cards/proprietario-frente.png',
              backCardUrl: '/cards/proprietario-verso.png',
              modalityName: 'Passaporte Família Fundadora',
              planCycleLabel: 'Lazer Familiar • Titular + 5 pessoas',
            };
          });
          const migratedSub: ClubSubscription = {
            ...legacySub,
            subscriptionCode: subCode,
            planSummaryLabel: 'Passaporte Família Fundadora',
            members: migratedMembers,
            updatedAt: new Date().toISOString(),
          };
          await saveMemberPermanentDocs(subCode, migratedSub, 'OWNER_PORTAL_MIGRATE_007').catch(() => false);
          resolvedSub = migratedSub;
        }
      }
      setHarmoniaClubSub(resolvedSub);
    } finally {
      setIsLoadingData(false);
      setIsLoadingHarmoniaClub(false);
    }
  };

  const applyOwnerState = (rec: HarmoniaOwnerRecord, demo = false) => {
    setIsDemoMode(demo);
    setOwner(rec);
    setCustomNameDraft(rec.customName);
    setAllowRentalsDraft(rec.allowThirdPartyRentals);
    setPixKeyDraft(rec.pixKey);
    setPhoneDraft(rec.ownerPhone);
    setRatesDraft({
      thursday: rec.rates.thursday,
      friday: rec.rates.friday,
      saturday: rec.rates.saturday,
      sunday: rec.rates.sunday,
    });
    setKidUnder2Draft(rec.rates.kidUnder2PerNight ?? 0);
    setKidUnder11Draft(rec.rates.kidUnder11PerNight ?? 50);
    setKid12PlusDraft(rec.rates.kid12PlusPerNight ?? 100);
    setPackageRatesDraft({
      ...DEFAULT_HARMONIA_PACKAGE_RATES,
      ...(rec.rates.packages || {}),
      'diaria-qui-sex': {
        casal: rec.rates.packages?.['diaria-qui-sex']?.casal ?? rec.rates.thursday ?? 340,
        individual: rec.rates.packages?.['diaria-qui-sex']?.individual ?? 240,
      },
      'diaria-sex-sab': {
        casal: rec.rates.packages?.['diaria-sex-sab']?.casal ?? rec.rates.friday ?? 440,
        individual: rec.rates.packages?.['diaria-sex-sab']?.individual ?? 340,
      },
      'diaria-sab-dom': {
        casal: rec.rates.packages?.['diaria-sab-dom']?.casal ?? rec.rates.saturday ?? 470,
        individual: rec.rates.packages?.['diaria-sab-dom']?.individual ?? 370,
      },
      'diaria-dom-seg': {
        casal: rec.rates.packages?.['diaria-dom-seg']?.casal ?? rec.rates.sunday ?? 320,
        individual: rec.rates.packages?.['diaria-dom-seg']?.individual ?? 220,
      },
    });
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

  // Restaurar sessão após F5 / Ctrl+F5 ou abrir Demo exclusivo do Admin
  useEffect(() => {
    const isAdminDemo = searchParams.get('adminDemo') === '1' && Boolean(localStorage.getItem('admin_token'));
    if (isAdminDemo) {
      applyOwnerState(DEMO_HARMONIA_OWNER, true);
      return;
    }
    const savedId = Number(searchParams.get('chale') || sessionStorage.getItem(SESSION_KEY_CHALE) || 0);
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
          thursday: Math.max(100, Number(packageRatesDraft['diaria-qui-sex']?.casal || ratesDraft.thursday) || 340),
          friday: Math.max(100, Number(packageRatesDraft['diaria-sex-sab']?.casal || ratesDraft.friday) || 440),
          saturday: Math.max(100, Number(packageRatesDraft['diaria-sab-dom']?.casal || ratesDraft.saturday) || 470),
          sunday: Math.max(100, Number(packageRatesDraft['diaria-dom-seg']?.casal || ratesDraft.sunday) || 320),
          kidUnder2PerNight: Math.max(0, Number(kidUnder2Draft) || 0),
          kidUnder11PerNight: Math.max(0, Number(kidUnder11Draft) || 0),
          kid12PlusPerNight: Math.max(0, Number(kid12PlusDraft) || 0),
          packages: packageRatesDraft,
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
    void persistBlockedDatesList(nextStrs);
  };

  const persistBlockedDatesList = async (
    nextDates: string[],
    toastMessage?: { title: string; description: string }
  ) => {
    if (!owner) return;
    if (isDemoMode) {
      if (toastMessage) {
        toast(toastMessage);
      }
      return;
    }
    setIsSavingBlocks(true);
    try {
      const ok = await setHarmoniaBlockedDates(owner.chaleId, nextDates);
      if (!ok) {
        toast({
          title: 'Erro ao salvar bloqueios',
          description: 'Não foi possível gravar os bloqueios no servidor. Tente novamente.',
          variant: 'destructive',
        });
        return;
      }
      if (toastMessage) {
        toast(toastMessage);
      }
    } finally {
      setIsSavingBlocks(false);
    }
  };

  const applyDateRangeBlock = (mode: 'block' | 'unblock', startStr: string, endStr: string) => {
    if (!startStr || !endStr) {
      toast({
        title: 'Informe o período completo',
        description: 'Selecione a Data Início e a Data Fim para aplicar o filtro de período.',
        variant: 'destructive',
      });
      return;
    }
    const start = new Date(`${startStr}T12:00:00`);
    const end = new Date(`${endStr}T12:00:00`);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
      toast({
        title: 'Período inválido',
        description: 'A data final deve ser igual ou posterior à data inicial.',
        variant: 'destructive',
      });
      return;
    }
    const rangeDays: string[] = [];
    const cursor = new Date(start);
    let safety = 0;
    while (cursor <= end && safety < 730) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      rangeDays.push(`${y}-${m}-${d}`);
      cursor.setDate(cursor.getDate() + 1);
      safety++;
    }
    const removeSet = new Set(rangeDays);
    const nextDates =
      mode === 'block'
        ? Array.from(new Set([...blockedDates, ...rangeDays])).sort()
        : blockedDates.filter((d) => !removeSet.has(d));
    setBlockedDates(nextDates);
    void persistBlockedDatesList(nextDates, {
      title: mode === 'block' ? 'Período bloqueado e salvo!' : 'Período desbloqueado e salvo!',
      description: `${rangeDays.length} dia(s) ${mode === 'block' ? 'adicionados aos bloqueios' : 'removidos dos bloqueios'} no site.`,
    });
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
    await persistBlockedDatesList(blockedDates, {
      title: 'Dias de bloqueio / uso pessoal salvos!',
      description: `${blockedDates.length} data(s) bloqueada(s) para locação de terceiros.`,
    });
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
              <div className="relative">
                <Input
                  type={showLoginPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Sua senha do Portal do Proprietário"
                  required
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Mostrar ou ocultar senha"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoggingIn}
              className="w-full h-11 bg-[#022112] hover:bg-[#063b21] text-amber-300 font-black uppercase tracking-wider rounded-xl cursor-pointer"
            >
              <KeyRound className="w-4 h-4 mr-2" />
              {isLoggingIn ? 'Entrando...' : 'Acessar Meu Chalé'}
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
                  Chalé {String(toBookingChaleUnitId(owner.chaleId)).padStart(2, '0')} • Harmonia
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
        <div className="bg-gradient-to-br from-white via-emerald-50/40 to-amber-50/30 rounded-3xl border-2 border-emerald-500/70 shadow-md p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={owner.allowThirdPartyRentals ? 'bg-emerald-700 text-white border border-emerald-900/20' : 'bg-amber-500 text-slate-950 border border-amber-700/20'}>
                  {owner.allowThirdPartyRentals
                    ? '● Aberto p/ Locações de Terceiros'
                    : '● Uso Pessoal Exclusivo'}
                </Badge>
                <Badge variant="outline" className="border-2 border-emerald-300 bg-white text-emerald-950 font-bold text-xs">
                  Taxa Administrativa Balneário: {HARMONIA_ADMIN_FEE_PCT}% (Asaas → Repasse 75%)
                </Badge>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-emerald-950">{owner.customName}</h2>
              <p className="text-xs font-semibold text-slate-700">
                Diárias configuradas: Qui {formatCurrency(owner.rates.thursday)} · Sex {formatCurrency(owner.rates.friday)} · Sáb {formatCurrency(owner.rates.saturday)} · Dom {formatCurrency(owner.rates.sunday)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              <div className="rounded-2xl bg-white border-2 border-slate-300 px-3.5 py-2.5 text-center shadow-xs">
                <span className="text-[10px] font-black uppercase text-slate-600 block">Bruto Asaas</span>
                <span className="text-sm sm:text-base font-black text-slate-900">
                  {formatCurrency(financialSummary.grossTotal)}
                </span>
              </div>
              <div className="rounded-2xl bg-amber-50 border-2 border-amber-400 px-3.5 py-2.5 text-center shadow-xs">
                <span className="text-[10px] font-black uppercase text-amber-900 block">A Receber (75%)</span>
                <span className="text-sm sm:text-base font-black text-amber-950">
                  {formatCurrency(financialSummary.pendingPayoutTotal)}
                </span>
              </div>
              <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-500 px-3.5 py-2.5 text-center shadow-xs">
                <span className="text-[10px] font-black uppercase text-emerald-900 block">Já Repassado</span>
                <span className="text-sm sm:text-base font-black text-emerald-800">
                  {formatCurrency(financialSummary.paidOutTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Dados Cadastrais do Proprietário */}
          <div className="pt-3 border-t-2 border-emerald-200/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <div className="bg-white/90 rounded-xl border border-emerald-200 px-3 py-2">
              <span className="text-[10px] font-black uppercase text-emerald-800 block">Proprietário</span>
              <span className="font-bold text-slate-900 truncate block">{owner.ownerName || '—'}</span>
            </div>
            <div className="bg-white/90 rounded-xl border border-emerald-200 px-3 py-2">
              <span className="text-[10px] font-black uppercase text-emerald-800 block">CPF / Login</span>
              <span className="font-bold text-slate-900 truncate block">{owner.ownerCpf || owner.accessLogin || '—'}</span>
            </div>
            <div className="bg-white/90 rounded-xl border border-emerald-200 px-3 py-2">
              <span className="text-[10px] font-black uppercase text-emerald-800 block">WhatsApp</span>
              <span className="font-bold text-slate-900 truncate block">{owner.ownerPhone || '—'}</span>
            </div>
            <div className="bg-white/90 rounded-xl border border-emerald-200 px-3 py-2">
              <span className="text-[10px] font-black uppercase text-emerald-800 block">E-mail</span>
              <span className="font-bold text-slate-900 truncate block">{owner.ownerEmail || '—'}</span>
            </div>
            <div className="bg-amber-50/80 rounded-xl border border-amber-300 px-3 py-2">
              <span className="text-[10px] font-black uppercase text-amber-900 block">Chave PIX (75%)</span>
              <span className="font-bold text-slate-900 truncate block">{owner.pixKey || '—'}</span>
            </div>
            {(owner.addressStreet || owner.addressCity || owner.addressCep) && (
              <div className="bg-white/90 rounded-xl border border-emerald-200 px-3 py-2 sm:col-span-2 lg:col-span-5">
                <span className="text-[10px] font-black uppercase text-emerald-800 block">Endereço Cadastrado</span>
                <span className="font-bold text-slate-900 block">
                  {[
                    owner.addressStreet && `${owner.addressStreet}${owner.addressNumber ? `, ${owner.addressNumber}` : ''}`,
                    owner.addressComplement,
                    owner.addressNeighborhood,
                    owner.addressCity && `${owner.addressCity}${owner.addressState ? `/${owner.addressState}` : ''}`,
                    owner.addressCep && `CEP: ${owner.addressCep}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            )}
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
          <TabsList className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 h-auto gap-1.5 bg-emerald-950/5 p-1.5 rounded-2xl border-2 border-emerald-300 shadow-sm">
            <TabsTrigger value="ocupacoes" className="rounded-xl py-2.5 text-xs font-black uppercase data-[state=active]:bg-[#022112] data-[state=active]:text-amber-300 data-[state=active]:shadow-sm">
              <Users className="w-3.5 h-3.5 mr-1.5" /> Ocupações ({bookings.length})
            </TabsTrigger>
            <TabsTrigger value="diarias" className="rounded-xl py-2.5 text-xs font-black uppercase data-[state=active]:bg-[#022112] data-[state=active]:text-amber-300 data-[state=active]:shadow-sm">
              <DollarSign className="w-3.5 h-3.5 mr-1.5" /> Diárias & Nome
            </TabsTrigger>
            <TabsTrigger value="bloqueios" className="rounded-xl py-2.5 text-xs font-black uppercase data-[state=active]:bg-[#022112] data-[state=active]:text-amber-300 data-[state=active]:shadow-sm">
              <Lock className="w-3.5 h-3.5 mr-1.5" /> Uso Pessoal / Bloqueios
            </TabsTrigger>
            <TabsTrigger value="pagamentos" className="rounded-xl py-2.5 text-xs font-black uppercase data-[state=active]:bg-[#022112] data-[state=active]:text-amber-300 data-[state=active]:shadow-sm">
              <Wallet className="w-3.5 h-3.5 mr-1.5" /> Pagamentos & Repasses
            </TabsTrigger>
            <TabsTrigger value="carteirinhas" className="rounded-xl py-2.5 text-xs font-black uppercase data-[state=active]:bg-[#022112] data-[state=active]:text-amber-300 data-[state=active]:shadow-sm">
              <CreditCard className="w-3.5 h-3.5 mr-1.5" /> Carteirinhas ({harmoniaClubSub?.members?.length || 0}/6)
            </TabsTrigger>
            <TabsTrigger value="contrato" className="rounded-xl py-2.5 text-xs font-black uppercase data-[state=active]:bg-[#022112] data-[state=active]:text-amber-300 data-[state=active]:shadow-sm">
              <FileText className="w-3.5 h-3.5 mr-1.5" /> Contrato & Termos
            </TabsTrigger>
          </TabsList>

          {/* 1. OCUPAÇÕES & HÓSPEDES */}
          <TabsContent value="ocupacoes" className="bg-white rounded-3xl border-2 border-emerald-300 shadow-sm p-5 sm:p-6 space-y-4">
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
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={b.isPaid ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-slate-950'}>
                            {b.isPaid ? 'PAGO (ASAAS)' : b.orderStatus.toUpperCase()}
                          </Badge>
                          <span className="font-mono text-xs font-bold text-slate-600">#{b.confirmationCode}</span>
                          <span className="text-xs font-black text-slate-900">{b.guestName}</span>
                          {b.guestCpf && (
                            <span className="text-[11px] font-mono text-slate-500">CPF: {b.guestCpf}</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-700 font-semibold">
                          {b.packageTitle || 'Hospedagem Chalé Harmonia'} ({b.occupancyType === 'individual' ? 'Individual' : 'Casal'})
                          {b.includeSundayDayUse ? ' • Day Use Domingo até 17h incluso' : ''}
                        </p>
                        <p className="text-xs text-slate-600">
                          Check-in: <strong>{formatDateBR(b.checkInDate)}</strong> ({b.checkInTime || '15:00'}) → Check-out: <strong>{formatDateBR(b.checkOutDate)}</strong> ({b.checkOutTime || '12:00'}) · {b.adultsCount} adulto(s) {b.childrenCount > 0 ? `+ ${b.childrenCount} criança(s)` : ''}
                        </p>
                        {b.guestNames && b.guestNames.length > 0 && (
                          <p className="text-[11px] text-slate-600">
                            <strong>Hóspedes no voucher:</strong> {b.guestNames.join(', ')}
                            {b.childrenAges && b.childrenAges.length > 0 ? ` (Idades crianças: ${b.childrenAges.join(', ')})` : ''}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-500">
                          Tel: <strong>{b.guestPhone || '—'}</strong> {b.guestEmail ? `· E-mail: ${b.guestEmail}` : ''}
                          {b.termsAcceptedAt ? ` · Termos aceitos em ${formatDateBR(b.termsAcceptedAt.split('T')[0])}` : ''}
                        </p>
                        <div className="pt-1">
                          <a
                            href={`/voucher?code=${encodeURIComponent(b.confirmationCode)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800 hover:underline"
                          >
                            Ver Voucher Completo ↗
                          </a>
                        </div>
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
          <TabsContent value="diarias" className="bg-white rounded-3xl border-2 border-emerald-300 shadow-sm p-5 sm:p-6 space-y-5">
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

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-black uppercase text-slate-800">
                    Tabela Completa de Diárias Avulsas & Combos (Mesmo Motor de Reservas)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Defina os valores de cada diária avulsa e combo (Casal e Individual). O sistema calcula automaticamente os 75% líquidos para você.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const qui = packageRatesDraft['diaria-qui-sex'] || { casal: 340, individual: 240 };
                    const sex = packageRatesDraft['diaria-sex-sab'] || { casal: 440, individual: 340 };
                    const sab = packageRatesDraft['diaria-sab-dom'] || { casal: 470, individual: 370 };
                    const dom = packageRatesDraft['diaria-dom-seg'] || { casal: 320, individual: 220 };
                    const disc = (sum: number) => Math.round(sum * 0.9);
                    setPackageRatesDraft((prev) => ({
                      ...prev,
                      'combo-2n-qui-sab': { casal: disc(qui.casal + sex.casal), individual: disc(qui.individual + sex.individual) },
                      'combo-2n-sex-dom': { casal: disc(sex.casal + sab.casal), individual: disc(sex.individual + sab.individual) },
                      'combo-2n-sab-seg': { casal: disc(sab.casal + dom.casal), individual: disc(sab.individual + dom.individual) },
                      'combo-3n-qui-dom': { casal: disc(qui.casal + sex.casal + sab.casal), individual: disc(qui.individual + sex.individual + sab.individual) },
                      'combo-3n-sex-seg': { casal: disc(sex.casal + sab.casal + dom.casal), individual: disc(sex.individual + sab.individual + dom.individual) },
                      'combo-4n-qui-seg': { casal: disc(qui.casal + sex.casal + sab.casal + dom.casal), individual: disc(qui.individual + sex.individual + sab.individual + dom.individual) },
                    }));
                    toast({ title: 'Combos recalculados com 10% OFF sobre suas diárias avulsas!' });
                  }}
                  className="text-xs font-bold border-emerald-300 text-emerald-800 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Recalcular Combos (10% OFF)
                </Button>
              </div>

              {[
                {
                  groupTitle: 'Diárias Avulsas (1 Noite)',
                  keys: ['diaria-qui-sex', 'diaria-sex-sab', 'diaria-sab-dom', 'diaria-dom-seg'] as const,
                },
                {
                  groupTitle: 'Combos 2 Noites (3 Dias + 2 Noites)',
                  keys: ['combo-2n-qui-sab', 'combo-2n-sex-dom', 'combo-2n-sab-seg'] as const,
                },
                {
                  groupTitle: 'Combos 3 & 4 Noites (Estadias Estendidas)',
                  keys: ['combo-3n-qui-dom', 'combo-3n-sex-seg', 'combo-4n-qui-seg'] as const,
                },
              ].map((group) => (
                <div key={group.groupTitle} className="space-y-2.5">
                  <div className="text-[11px] font-black uppercase tracking-wider text-emerald-800 border-b border-slate-200 pb-1">
                    {group.groupTitle}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {group.keys.map((pkgKey) => {
                      const pkgInfo = CHALE_PACKAGES[pkgKey];
                      const current = packageRatesDraft[pkgKey] || {
                        casal: pkgInfo?.priceCasal || 0,
                        individual: pkgInfo?.priceIndividual || 0,
                      };
                      const netCasal = current.casal * (1 - HARMONIA_ADMIN_FEE_PCT / 100);
                      const netInd = current.individual * (1 - HARMONIA_ADMIN_FEE_PCT / 100);
                      return (
                        <div key={pkgKey} className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-black text-slate-900">{pkgInfo?.title || pkgKey}</div>
                              <div className="text-[10px] text-slate-500">{pkgInfo?.period}</div>
                            </div>
                            {pkgInfo?.badge && (
                              <Badge variant="outline" className="text-[9px] bg-amber-50 border-amber-300 text-amber-900 shrink-0">
                                {pkgInfo.badge}
                              </Badge>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <Label className="text-[10px] font-bold text-slate-700">Casal (R$)</Label>
                              <Input
                                type="number"
                                min={100}
                                value={current.casal}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  setPackageRatesDraft((prev) => ({
                                    ...prev,
                                    [pkgKey]: { ...current, casal: val },
                                  }));
                                  if (pkgKey === 'diaria-qui-sex') setRatesDraft((r) => ({ ...r, thursday: val }));
                                  if (pkgKey === 'diaria-sex-sab') setRatesDraft((r) => ({ ...r, friday: val }));
                                  if (pkgKey === 'diaria-sab-dom') setRatesDraft((r) => ({ ...r, saturday: val }));
                                  if (pkgKey === 'diaria-dom-seg') setRatesDraft((r) => ({ ...r, sunday: val }));
                                }}
                                className="bg-white font-black text-sm h-9"
                              />
                              <div className="text-[10px] text-slate-500">
                                Líq. 75%: <strong className="text-emerald-700">{formatCurrency(netCasal)}</strong>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] font-bold text-slate-700">Individual (R$)</Label>
                              <Input
                                type="number"
                                min={100}
                                value={current.individual}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  setPackageRatesDraft((prev) => ({
                                    ...prev,
                                    [pkgKey]: { ...current, individual: val },
                                  }));
                                }}
                                className="bg-white font-black text-sm h-9"
                              />
                              <div className="text-[10px] text-slate-500">
                                Líq. 75%: <strong className="text-emerald-700">{formatCurrency(netInd)}</strong>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Adicionais de Crianças por Noite */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                Adicionais de Crianças (Valor por Noite)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <div>
                    <div className="text-xs font-black text-slate-900">Criança até 2 anos</div>
                    <div className="text-[10px] text-slate-500">Valor por noite (0 = grátis)</div>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    value={kidUnder2Draft}
                    onChange={(e) => setKidUnder2Draft(Math.max(0, Number(e.target.value)))}
                    className="bg-white font-black text-sm h-9"
                  />
                  <div className="text-[10px] text-slate-500">
                    Líq. 75%: <strong className="text-emerald-700">{formatCurrency(kidUnder2Draft * (1 - HARMONIA_ADMIN_FEE_PCT / 100))}</strong>
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <div>
                    <div className="text-xs font-black text-slate-900">Criança de 2 a 11 anos</div>
                    <div className="text-[10px] text-slate-500">Valor cobrado por noite de hospedagem</div>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    value={kidUnder11Draft}
                    onChange={(e) => setKidUnder11Draft(Math.max(0, Number(e.target.value)))}
                    className="bg-white font-black text-sm h-9"
                  />
                  <div className="text-[10px] text-slate-500">
                    Líq. 75%: <strong className="text-emerald-700">{formatCurrency(kidUnder11Draft * (1 - HARMONIA_ADMIN_FEE_PCT / 100))}</strong>
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <div>
                    <div className="text-xs font-black text-slate-900">Criança de 12 a 18 anos</div>
                    <div className="text-[10px] text-slate-500">Valor cobrado por noite de hospedagem</div>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    value={kid12PlusDraft}
                    onChange={(e) => setKid12PlusDraft(Math.max(0, Number(e.target.value)))}
                    className="bg-white font-black text-sm h-9"
                  />
                  <div className="text-[10px] text-slate-500">
                    Líq. 75%: <strong className="text-emerald-700">{formatCurrency(kid12PlusDraft * (1 - HARMONIA_ADMIN_FEE_PCT / 100))}</strong>
                  </div>
                </div>
              </div>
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

            {/* Segurança: Alterar Senha Forte do Portal */}
            <div className="border-t border-slate-200 pt-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-slate-900">Segurança & Senha Forte de Acesso</h4>
                  <p className="text-xs text-slate-500">
                    Use uma senha complexa (mín. 8 caracteres com maiúscula, minúscula, número e símbolo). Não utilize apenas data de nascimento.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNewOwnerPassword(generateStrongPassword('Lessa'))}
                  className="text-xs font-black text-emerald-800 hover:underline cursor-pointer"
                >
                  Gerar Senha Forte
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                <Input
                  type="text"
                  value={newOwnerPassword}
                  onChange={(e) => setNewOwnerPassword(e.target.value)}
                  placeholder="Nova senha forte (ex: Lessa@2026)"
                  className="font-mono text-xs sm:max-w-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingPassword || !newOwnerPassword.trim()}
                  onClick={async () => {
                    const check = validateStrongPassword(newOwnerPassword, [owner.ownerCpf]);
                    if (!check.valid) {
                      toast({ title: 'Senha fraca', description: check.error, variant: 'destructive' });
                      return;
                    }
                    if (isDemoMode) {
                      toast({ title: 'Modo Demonstração', description: 'Senha validada na prévia.' });
                      return;
                    }
                    setIsSavingPassword(true);
                    try {
                      const updated = await updateHarmoniaOwnerSettings(owner.chaleId, {
                        accessPassword: newOwnerPassword.trim(),
                      });
                      setOwner(updated);
                      setNewOwnerPassword('');
                      toast({ title: 'Senha forte atualizada com sucesso!' });
                    } finally {
                      setIsSavingPassword(false);
                    }
                  }}
                  className="border-emerald-600 text-emerald-900 font-black text-xs cursor-pointer"
                >
                  {isSavingPassword ? 'Salvando...' : 'Atualizar Senha Forte'}
                </Button>
              </div>
            </div>
          </TabsContent>

          {/* 3. DIAS DE BLOQUEIO / USO PESSOAL */}
          <TabsContent value="bloqueios" className="bg-white rounded-3xl border-2 border-emerald-300 shadow-sm p-5 sm:p-6 space-y-4">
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

            {/* Filtros de Período para Longas Datas */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
              <div className="text-xs font-black uppercase text-emerald-950 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-emerald-700" />
                Filtro Rápido por Período (Longas Datas)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-700">Data Início</Label>
                  <Input
                    type="date"
                    value={blockRangeStart}
                    onChange={(e) => setBlockRangeStart(e.target.value)}
                    className="bg-white h-9 text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-700">Data Fim</Label>
                  <Input
                    type="date"
                    value={blockRangeEnd}
                    onChange={(e) => setBlockRangeEnd(e.target.value)}
                    className="bg-white h-9 text-xs font-bold"
                  />
                </div>
                <Button
                  type="button"
                  onClick={() => applyDateRangeBlock('block', blockRangeStart, blockRangeEnd)}
                  className="h-9 bg-[#022112] hover:bg-[#063b21] text-amber-300 font-black text-xs cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 mr-1.5" /> Bloquear Período
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => applyDateRangeBlock('unblock', blockRangeStart, blockRangeEnd)}
                  className="h-9 border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-xs cursor-pointer"
                >
                  Desbloquear Período
                </Button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  {
                    label: 'Próximo Fim de Semana (Sex–Dom)',
                    action: () => {
                      const now = new Date();
                      const day = now.getDay();
                      const daysUntilFri = (5 - day + 7) % 7;
                      const fri = new Date(now);
                      fri.setDate(now.getDate() + daysUntilFri);
                      const sun = new Date(fri);
                      sun.setDate(fri.getDate() + 2);
                      const fmt = (d: Date) => d.toISOString().split('T')[0];
                      setBlockRangeStart(fmt(fri));
                      setBlockRangeEnd(fmt(sun));
                    },
                  },
                  {
                    label: 'Próximos 7 Dias',
                    action: () => {
                      const start = new Date();
                      const end = new Date();
                      end.setDate(start.getDate() + 6);
                      const fmt = (d: Date) => d.toISOString().split('T')[0];
                      setBlockRangeStart(fmt(start));
                      setBlockRangeEnd(fmt(end));
                    },
                  },
                  {
                    label: 'Mês Atual Inteiro',
                    action: () => {
                      const now = new Date();
                      const start = new Date(now.getFullYear(), now.getMonth(), 1);
                      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                      const fmt = (d: Date) => d.toISOString().split('T')[0];
                      setBlockRangeStart(fmt(start));
                      setBlockRangeEnd(fmt(end));
                    },
                  },
                  {
                    label: 'Próximos 30 Dias',
                    action: () => {
                      const start = new Date();
                      const end = new Date();
                      end.setDate(start.getDate() + 29);
                      const fmt = (d: Date) => d.toISOString().split('T')[0];
                      setBlockRangeStart(fmt(start));
                      setBlockRangeEnd(fmt(end));
                    },
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={preset.action}
                    className="px-2.5 py-1 rounded-full bg-white border border-emerald-300 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 cursor-pointer transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
                {blockedDates.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setBlockedDates([]);
                      void persistBlockedDatesList([], {
                        title: 'Todos os bloqueios removidos!',
                        description: 'As datas foram desbloqueadas e salvas no sistema.',
                      });
                    }}
                    className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-300 text-[11px] font-bold text-rose-800 hover:bg-rose-100 cursor-pointer transition-colors"
                  >
                    Limpar Todos ({blockedDates.length})
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 flex justify-center border border-slate-200 rounded-2xl p-3 bg-slate-50 overflow-x-auto">
                <Calendar
                  mode="multiple"
                  numberOfMonths={2}
                  selected={calendarSelectedDates}
                  onSelect={handleToggleDateBlock}
                  locale={ptBR}
                  className="rounded-xl"
                />
              </div>
              <div className="lg:col-span-5 space-y-3">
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
                        onClick={() => {
                          const nextDates = blockedDates.filter((x) => x !== d);
                          setBlockedDates(nextDates);
                          void persistBlockedDatesList(nextDates);
                        }}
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
          <TabsContent value="pagamentos" className="bg-white rounded-3xl border-2 border-emerald-300 shadow-sm p-5 sm:p-6 space-y-5">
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

          {/* 5. CARTEIRINHAS PASSAPORTE FAMÍLIA FUNDADORA (CORTESIA 6 FAMILIARES) */}
          <TabsContent value="carteirinhas" className="bg-white rounded-3xl border-2 border-emerald-400 shadow-md p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b-2 border-emerald-100">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-black text-emerald-950">
                    Passaporte Família Fundadora
                  </h3>
                  <Badge className="bg-emerald-700 text-white text-[10px] font-black uppercase">
                    Lazer Familiar · Titular + 5 pessoas
                  </Badge>
                  <Badge className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                    Cortesia · R$ 0,00
                  </Badge>
                </div>
                <p className="text-xs text-slate-700 mt-1">
                  Benefício exclusivo para proprietários dos chalés: <strong>Lazer Familiar — Titular + 5 pessoas</strong> (até 6 familiares com carteirinha para acesso ao <strong>Parque e Chalé</strong>, sem cobrança de mensalidade).
                </p>
              </div>
              <Badge variant="outline" className="border-2 border-emerald-400 bg-emerald-50 text-emerald-950 font-black text-xs px-3 py-1">
                {harmoniaClubSub?.members?.length || 0} / 6 familiares
              </Badge>
            </div>

            {isLoadingHarmoniaClub ? (
              <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Carregando carteirinhas Passaporte Família Fundadora...
              </div>
            ) : !harmoniaClubSub ? (
              <div className="rounded-2xl border-2 border-dashed border-emerald-400 bg-emerald-50/50 p-6 text-center space-y-3">
                <p className="text-xs text-slate-700">
                  Seu plano cortesia <strong>Passaporte Família Fundadora (Titular + 5 pessoas)</strong> ainda não foi ativado para o <strong>{owner.customName}</strong>.
                </p>
                <Button
                  disabled={isSavingHarmoniaClub}
                  onClick={async () => {
                    if (isDemoMode) {
                      toast({ title: 'Modo demonstração', description: 'Ativação disponível apenas para proprietários reais.' });
                      return;
                    }
                    setIsSavingHarmoniaClub(true);
                    try {
                      const subCode = getHarmoniaSubCode(owner.chaleId);
                      const nowIso = new Date().toISOString();
                      const subId = `sub-harmonia-chale-${String(owner.chaleId).padStart(2, '0')}`;
                      const titularMember: ClubMember = {
                        id: `mem-${subCode}-1`,
                        subscriptionId: subId,
                        role: 'TITULAR',
                        modalityCode: 'HARMONIA_CHALE',
                        modalityName: 'Passaporte Família Fundadora',
                        planCycleLabel: 'Lazer Familiar • Titular + 5 pessoas',
                        fullName: owner.ownerName || owner.customName,
                        cpf: owner.ownerCpf || '',
                        phone: owner.ownerPhone || '',
                        cardNumber: subCode,
                        holderCardNumber: subCode,
                        qrToken: `LC-${subCode}`,
                        frontCardUrl: '/cards/proprietario-frente.png',
                        backCardUrl: '/cards/proprietario-verso.png',
                        validityLabel: 'INDETERMINADO',
                        monthlyValue: 0,
                        status: 'ACTIVE',
                        manualStatusOverride: true,
                        kinship: 'Titular',
                        createdAt: nowIso,
                      };
                      const newSub: ClubSubscription = {
                        id: subId,
                        subscriptionCode: subCode,
                        personType: 'PF',
                        holderName: owner.ownerName || owner.customName,
                        holderCpf: owner.ownerCpf || '',
                        holderPhone: owner.ownerPhone || '',
                        holderEmail: owner.ownerEmail || '',
                        billingCycle: 'ANNUAL',
                        paymentMethod: 'COURTESY',
                        status: 'ACTIVE',
                        monthlyEquivalent: 0,
                        totalContractValue: 0,
                        planSummaryLabel: 'Passaporte Família Fundadora',
                        validityLabel: 'INDETERMINADO',
                        startDate: nowIso.slice(0, 10),
                        endDate: '2035-12-31',
                        dueDay: 10,
                        members: [titularMember],
                        invoices: [],
                        visits: [],
                        notes: `Passaporte Família Fundadora (Lazer Familiar — Titular + 5 pessoas) exclusivo Proprietário Chalé ${String(toBookingChaleUnitId(owner.chaleId)).padStart(2, '0')} (${owner.customName})`,
                        origin: 'SITE_ADMIN',
                        portalPassword: owner.accessPassword,
                        isModifiedFromSeed: true,
                        createdAt: nowIso,
                        updatedAt: nowIso,
                      };
                      const ok = await saveMemberPermanentDocs(subCode, newSub, 'OWNER_PORTAL_HARMONIA_CREATE');
                      if (ok) {
                        setHarmoniaClubSub(newSub);
                        toast({
                          title: 'Passaporte Família Fundadora ativado!',
                          description: 'Agora você pode cadastrar até 5 dependentes (Titular + 5 pessoas).',
                        });
                      }
                    } finally {
                      setIsSavingHarmoniaClub(false);
                    }
                  }}
                  className="bg-[#022112] hover:bg-[#05351e] text-amber-300 font-black cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 mr-1.5" />
                  {isSavingHarmoniaClub ? 'Ativando...' : 'Ativar Passaporte Família Fundadora (Titular + 5 pessoas)'}
                </Button>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Lista dos familiares com carteirinha */}
                <div className="space-y-2.5">
                  {(harmoniaClubSub.members || []).map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50/40 to-white p-4 space-y-3 shadow-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge className={m.role === 'TITULAR' ? 'bg-[#022112] text-amber-300 text-[10px]' : 'bg-emerald-100 text-emerald-900 text-[10px]'}>
                              {m.role === 'TITULAR' ? 'TITULAR' : m.kinship || 'DEPENDENTE'}
                            </Badge>
                            <span className="text-xs font-black text-slate-900">{m.fullName}</span>
                            <Badge variant="outline" className="border-emerald-400 text-emerald-800 text-[10px]">
                              ATIVO · CORTESIA
                            </Badge>
                          </div>
                          <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>Cartão: <strong className="font-mono">{m.cardNumber}</strong></span>
                            {m.cpf && <span>CPF: <strong className="font-mono">{m.cpf}</strong></span>}
                            {m.birthDate && <span>Nascimento: <strong>{m.birthDate}</strong></span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {m.role !== 'TITULAR' && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isSavingHarmoniaClub}
                              onClick={async () => {
                                if (isDemoMode) return;
                                setIsSavingHarmoniaClub(true);
                                try {
                                  const nowIso = new Date().toISOString();
                                  const updatedSub: ClubSubscription = {
                                    ...harmoniaClubSub,
                                    members: (harmoniaClubSub.members || []).filter((x) => x.id !== m.id),
                                    updatedAt: nowIso,
                                  };
                                  const ok = await saveMemberPermanentDocs(
                                    harmoniaClubSub.subscriptionCode,
                                    updatedSub,
                                    'OWNER_PORTAL_HARMONIA_REMOVE_DEP'
                                  );
                                  if (ok) {
                                    setHarmoniaClubSub(updatedSub);
                                    toast({ title: 'Familiar removido', description: `${m.fullName} foi removido do plano.` });
                                  }
                                } finally {
                                  setIsSavingHarmoniaClub(false);
                                }
                              }}
                              className="text-rose-700 border-rose-200 hover:bg-rose-50 text-xs cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 mr-1" /> Remover
                            </Button>
                          )}
                        </div>
                      </div>
                      <ClubMemberCardView
                        member={{
                          ...m,
                          frontCardUrl: '/cards/proprietario-frente.png',
                          backCardUrl: '/cards/proprietario-verso.png',
                        }}
                        onUpdatePhoto={async (memberId, photoDataUrl) => {
                          if (isDemoMode) return;
                          const nowIso = new Date().toISOString();
                          const updatedSub: ClubSubscription = {
                            ...harmoniaClubSub,
                            members: (harmoniaClubSub.members || []).map((x) =>
                              x.id === memberId ? { ...x, photoUrl: photoDataUrl } : x
                            ),
                            updatedAt: nowIso,
                          };
                          const ok = await saveMemberPermanentDocs(
                            harmoniaClubSub.subscriptionCode,
                            updatedSub,
                            'OWNER_PORTAL_HARMONIA_PHOTO'
                          );
                          if (ok) {
                            setHarmoniaClubSub(updatedSub);
                            toast({ title: 'Foto atualizada na carteirinha!' });
                          }
                        }}
                      />
                    </div>
                  ))}
                </div>

                {/* Formulário para adicionar novo familiar (até 6 no total) */}
                {(harmoniaClubSub.members || []).length < 6 ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                    <h4 className="text-xs font-black uppercase text-emerald-950 flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" /> Adicionar Familiar ({(harmoniaClubSub.members || []).length}/6)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-[11px] font-bold">Nome Completo *</Label>
                        <Input
                          value={newDepName}
                          onChange={(e) => setNewDepName(e.target.value)}
                          placeholder="Nome do familiar"
                          className="bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">CPF</Label>
                        <Input
                          value={newDepCpf}
                          onChange={(e) => setNewDepCpf(e.target.value)}
                          placeholder="000.000.000-00"
                          className="bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">Parentesco</Label>
                        <Input
                          value={newDepKinship}
                          onChange={(e) => setNewDepKinship(e.target.value)}
                          placeholder="Cônjuge, Filho(a)..."
                          className="bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">Data de Nascimento</Label>
                        <Input
                          value={newDepBirthDate}
                          onChange={(e) => setNewDepBirthDate(e.target.value)}
                          placeholder="DD/MM/AAAA"
                          className="bg-white"
                        />
                      </div>
                      <div className="sm:col-span-3 flex items-end">
                        <Button
                          disabled={isSavingHarmoniaClub || !newDepName.trim()}
                          onClick={async () => {
                            if (isDemoMode) {
                              toast({ title: 'Modo demonstração', description: 'Cadastro disponível apenas para proprietários reais.' });
                              return;
                            }
                            if (!newDepName.trim()) return;
                            const currentMembers = harmoniaClubSub.members || [];
                            if (currentMembers.length >= 6) {
                              toast({ title: 'Limite atingido', description: 'Máximo de 6 familiares por chalé.', variant: 'destructive' });
                              return;
                            }
                            setIsSavingHarmoniaClub(true);
                            try {
                              const nowIso = new Date().toISOString();
                              const nextIdx = currentMembers.length + 1;
                              const depCard = `${harmoniaClubSub.subscriptionCode}-${nextIdx}`;
                              const newMember: ClubMember = {
                                id: `mem-${depCard}-${Date.now()}`,
                                subscriptionId: harmoniaClubSub.id,
                                role: 'DEPENDENTE',
                                modalityCode: 'HARMONIA_CHALE',
                                modalityName: 'Passaporte Família Fundadora',
                                planCycleLabel: 'Lazer Familiar • Titular + 5 pessoas',
                                fullName: newDepName.trim(),
                                cpf: newDepCpf.trim(),
                                birthDate: newDepBirthDate.trim() || undefined,
                                kinship: newDepKinship.trim() || 'Familiar',
                                cardNumber: depCard,
                                holderCardNumber: harmoniaClubSub.subscriptionCode,
                                qrToken: `LC-${depCard}`,
                                frontCardUrl: '/cards/proprietario-frente.png',
                                backCardUrl: '/cards/proprietario-verso.png',
                                validityLabel: 'INDETERMINADO',
                                monthlyValue: 0,
                                status: 'ACTIVE',
                                manualStatusOverride: true,
                                createdAt: nowIso,
                              };
                              const updatedSub: ClubSubscription = {
                                ...harmoniaClubSub,
                                members: [...currentMembers, newMember],
                                updatedAt: nowIso,
                              };
                              const ok = await saveMemberPermanentDocs(
                                harmoniaClubSub.subscriptionCode,
                                updatedSub,
                                'OWNER_PORTAL_HARMONIA_ADD_DEP'
                              );
                              if (ok) {
                                setHarmoniaClubSub(updatedSub);
                                setNewDepName('');
                                setNewDepCpf('');
                                setNewDepBirthDate('');
                                setNewDepKinship('Familiar');
                                toast({
                                  title: 'Familiar adicionado!',
                                  description: `${newMember.fullName} recebeu a carteirinha ${depCard} (Cortesia).`,
                                });
                              }
                            } finally {
                              setIsSavingHarmoniaClub(false);
                            }
                          }}
                          className="bg-emerald-700 hover:bg-emerald-800 text-white font-black cursor-pointer"
                        >
                          <Plus className="w-4 h-4 mr-1.5" />
                          {isSavingHarmoniaClub ? 'Salvando...' : 'Adicionar Familiar (Cortesia)'}
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 font-semibold">
                    Limite máximo de 6 familiares atingido para este chalé (Titular + 5 dependentes).
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* 6. CONTRATO DE COMPRA E VENDA + TERMOS DE USO DO BALNEÁRIO */}
          <TabsContent value="contrato" className="bg-white rounded-3xl border-2 border-emerald-400 shadow-md p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b-2 border-emerald-100">
              <div>
                <h3 className="text-base sm:text-lg font-black text-emerald-950 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-emerald-700" />
                  Contrato do Chalé & Termos de Uso do Balneário
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Documentos oficiais da coleção <strong>Os 12 Fundadores — Chalés Harmonia</strong> e regulamento interno do Balneário Lessa.
                </p>
              </div>
            </div>

            {/* Bloco 1: Contrato V6 */}
            <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-emerald-950">
                    Contrato de Compra e Venda de Chalé — Versão V6 (PDF)
                  </h4>
                  <p className="text-[11px] text-slate-600">
                    Instrumento particular de cessão onerosa de uso do espaço, prestação de serviços turísticos e Anexos I a V.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild size="sm" variant="outline" className="border-emerald-400 text-emerald-900 font-bold text-xs">
                    <a href="/chales-fundadores/Contrato_V6_Fundadores_Balneario_Lessa.pdf" target="_blank" rel="noreferrer">
                      <ExternalLink className="w-3.5 h-3.5 mr-1.5" /> Abrir PDF
                    </a>
                  </Button>
                  <Button asChild size="sm" className="bg-[#022112] hover:bg-[#05351e] text-amber-300 font-black text-xs">
                    <a href="/chales-fundadores/Contrato_V6_Fundadores_Balneario_Lessa.pdf" download="Contrato_V6_Fundadores_Balneario_Lessa.pdf">
                      <Download className="w-3.5 h-3.5 mr-1.5" /> Baixar Contrato
                    </a>
                  </Button>
                </div>
              </div>
              <iframe
                src="/chales-fundadores/Contrato_V6_Fundadores_Balneario_Lessa.pdf#view=FitH"
                title="Contrato de Compra e Venda de Chalé Harmonia V6"
                className="w-full h-[540px] rounded-xl border border-emerald-200 bg-white"
              />
            </div>

            {/* Bloco 2: Termos de Uso do Balneário */}
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-amber-950">
                    Termos de Uso e Regulamento Interno do Balneário Lessa (PDF)
                  </h4>
                  <p className="text-[11px] text-slate-600">
                    Regras gerais de acesso, funcionamento das atrações, segurança e convivência no parque.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild size="sm" variant="outline" className="border-amber-400 text-amber-950 font-bold text-xs">
                    <a href="/chales-fundadores/Termos_de_Uso_Balneario_Lessa.pdf" target="_blank" rel="noreferrer">
                      <ExternalLink className="w-3.5 h-3.5 mr-1.5" /> Abrir PDF
                    </a>
                  </Button>
                  <Button asChild size="sm" className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs">
                    <a href="/chales-fundadores/Termos_de_Uso_Balneario_Lessa.pdf" download="Termos_de_Uso_Balneario_Lessa.pdf">
                      <Download className="w-3.5 h-3.5 mr-1.5" /> Baixar Termos
                    </a>
                  </Button>
                </div>
              </div>
              <iframe
                src="/chales-fundadores/Termos_de_Uso_Balneario_Lessa.pdf#view=FitH"
                title="Termos de Uso do Balneário Lessa"
                className="w-full h-[460px] rounded-xl border border-amber-200 bg-white"
              />
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
