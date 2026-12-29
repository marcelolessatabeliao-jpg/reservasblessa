import React, { useState, useEffect } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarUI } from '@/components/ui/calendar';
import { 
  Tent, 
  Users, 
  Sparkles, 
  Check, 
  Info, 
  ShieldAlert, 
  Crown, 
  Calendar, 
  Clock, 
  Coffee, 
  Sun, 
  Zap, 
  UtensilsCrossed, 
  Baby, 
  HeartHandshake,
  AlertTriangle
} from 'lucide-react';
import { 
  CampingBooking,
  CampingMode,
  CampingNights,
  CAMPING_PRICE_PER_PERSON,
  CAMPING_COUPLE_PRICE,
  CAMPING_EXTRA_ADULT_PRICE,
  MOTORHOME_INDIVIDUAL_PRICE,
  MOTORHOME_COUPLE_PRICE,
  MOTORHOME_EXTRA_ADULT_PRICE,
  calculateCampingTotal,
  calculateCampingGrossTotal,
  formatCurrency, 
  isOperatingDay,
  isDateAvailableForHospedagem,
  MIN_HOSPEDAGEM_CAMPING_DATE,
  isTemporaryOpenAllDays,
  getCampingRatesConfig
} from '@/lib/booking-types';
import { getGlobalSetting } from '@/lib/booking-service';
import { QuantityStepper } from '@/components/QuantityStepper';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Props {
  camping: CampingBooking;
  onUpdate: (updates: Partial<CampingBooking>) => void;
  visitDate?: Date | null;
  onUpdateVisitDate?: (date: Date | null) => void;
}

export function CampingSelector({ camping, onUpdate, visitDate, onUpdateVisitDate }: Props) {
  const mode: CampingMode = camping.mode || 'barraca';
  const nights: CampingNights = camping.nights === 2 ? 2 : 1;

  // Pagantes (a partir de 12 anos)
  const adultsCount = camping.adultsCount !== undefined ? camping.adultsCount : (camping.peopleCount || 0);
  const childrenCount = camping.childrenCount || 0;
  const seniorsCount = camping.seniorsCount || 0;
  const totalCampers = adultsCount + childrenCount + seniorsCount;

  const campingDraft: CampingBooking = {
    ...camping,
    mode,
    nights,
    adultsCount,
    childrenCount,
    seniorsCount,
    peopleCount: totalCampers,
  };
  const grossTotal = calculateCampingGrossTotal(campingDraft);
  const total = calculateCampingTotal(campingDraft);

  const resizeNames = (current: string[] | undefined, nextLen: number): string[] => {
    const base = Array.isArray(current) ? [...current] : [];
    if (base.length > nextLen) return base.slice(0, nextLen);
    while (base.length < nextLen) base.push('');
    return base;
  };

  const adultNames = resizeNames(camping.adultNames, adultsCount);
  const childNames = resizeNames(camping.childNames, childrenCount);
  const seniorNames = resizeNames(camping.seniorNames, seniorsCount);

  const handleSelectMode = (nextMode: CampingMode) => {
    onUpdate({ mode: nextMode, nights });
  };

  const handleSelectNights = (nextNights: CampingNights) => {
    onUpdate({ mode, nights: nextNights });
  };

  const handleUpdateAdults = (val: number) => {
    const newTotal = val + childrenCount + seniorsCount;
    onUpdate({
      mode,
      adultsCount: val,
      adultNames: resizeNames(camping.adultNames, val),
      peopleCount: newTotal
    });
  };

  const handleUpdateChildren = (val: number) => {
    const newTotal = adultsCount + val + seniorsCount;
    onUpdate({
      mode,
      childrenCount: val,
      childNames: resizeNames(camping.childNames, val),
      peopleCount: newTotal
    });
  };

  const handleUpdateSeniors = (val: number) => {
    const newTotal = adultsCount + childrenCount + val;
    onUpdate({
      mode,
      seniorsCount: val,
      seniorNames: resizeNames(camping.seniorNames, val),
      peopleCount: newTotal
    });
  };

  const handleChangeParticipantName = (
    group: 'adultNames' | 'childNames' | 'seniorNames',
    idx: number,
    value: string
  ) => {
    const targetArr =
      group === 'adultNames'
        ? [...adultNames]
        : group === 'childNames'
          ? [...childNames]
          : [...seniorNames];
    targetArr[idx] = value;
    onUpdate({ [group]: targetArr });
  };

  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [disableCamping, setDisableCamping] = useState(false);
  const campingRates = getCampingRatesConfig();

  useEffect(() => {
    getGlobalSetting('disable_camping', false).then((v) => setDisableCamping(!!v));
  }, []);
  const activeDate = camping.date || visitDate;
  const isDateValid = activeDate ? (isOperatingDay(activeDate) && isDateAvailableForHospedagem(activeDate)) : false;

  // Garante que o camping inicie em data válida a partir de 19/11/2026
  useEffect(() => {
    if (!activeDate || new Date(activeDate) < new Date('2026-11-19T00:00:00')) {
      const defaultCampingDate = new Date('2026-11-20T12:00:00');
      onUpdate({ date: defaultCampingDate });
      if (onUpdateVisitDate) onUpdateVisitDate(defaultCampingDate);
    }
  }, []);

  if (disableCamping) {
    return (
      <div className="rounded-3xl border-2 border-rose-300 bg-rose-50 p-6 text-center space-y-2 shadow-sm">
        <p className="text-sm font-black uppercase text-rose-900">
          🔴 Área de Camping & Motorhome temporariamente indisponível
        </p>
        <p className="text-xs font-medium text-rose-700">
          No momento esta modalidade está bloqueada para novas reservas online.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Banner Oficial Camping Lessa */}
      <div className="bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white rounded-[2.5rem] p-6 sm:p-8 shadow-2xl relative overflow-hidden border-2 border-emerald-600/50">
        <div className="absolute -right-8 -bottom-8 w-56 h-56 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 bg-amber-400 text-emerald-950 font-black uppercase text-[10px] sm:text-xs tracking-widest px-3.5 py-1 rounded-full shadow-lg">
              <Tent className="w-3.5 h-3.5 fill-emerald-950" />
              MODALIDADE ÁREA DE CAMPING
            </div>
            <span className="text-amber-400 font-bold text-xs uppercase tracking-wider">
              {totalCampers > 0 ? `${totalCampers} Campista(s) Selecionado(s)` : 'Opcional'}
            </span>
          </div>

          <div>
            <h3 className="font-sans font-black text-2xl sm:text-4xl text-white tracking-tight">
              Camping & <span className="text-amber-400">Motorhome Park</span>
            </h3>
            <p className="text-emerald-100/90 text-xs sm:text-sm leading-relaxed max-w-2xl font-medium mt-2">
              <strong>Dois dias de lazer e uma noite na natureza!</strong> Day Use incluso no dia da chegada (a partir das 9h) e da saída (permanência até as 17h do dia seguinte), com <strong>10% de desconto nos pacotes de dois pernoites</strong>.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            <div className="bg-emerald-900/50 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-emerald-700/50 text-xs text-emerald-100">
              <span className="text-[10px] uppercase font-bold text-emerald-300 block">Barraca Própria (1 noite)</span>
              <span className="text-amber-400 font-black text-xs sm:text-sm">Indiv. R$ 115 • Casal R$ 190 • Adic. R$ 95</span>
            </div>

            <div className="bg-emerald-900/50 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-emerald-700/50 text-xs text-emerald-100">
              <span className="text-[10px] uppercase font-bold text-emerald-300 block">Motorhomes (1 noite)</span>
              <span className="text-amber-400 font-black text-xs sm:text-sm">Indiv. R$ 150 • Casal R$ 240 • Adic. R$ 100</span>
            </div>

            <div className="bg-emerald-900/50 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-emerald-700/50 text-xs text-emerald-100">
              <span className="text-[10px] uppercase font-bold text-emerald-300 block">Day Use Incluso</span>
              <span className="text-white font-black text-xs sm:text-sm">Chegada 9h → Saída 17h</span>
            </div>

            <div className="bg-emerald-900/50 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-emerald-700/50 text-xs text-emerald-100">
              <span className="text-[10px] uppercase font-bold text-emerald-300 block">2 Pernoites (3 dias)</span>
              <span className="text-amber-300 font-black text-xs sm:text-sm">10% OFF no Pacote</span>
            </div>
          </div>
        </div>
      </div>

      {/* SELETOR DE MODALIDADE: BARRACA PRÓPRIA vs MOTORHOMES E TRAILERS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => handleSelectMode('barraca')}
          className={cn(
            "text-left rounded-[1.75rem] border-2 p-5 transition-all cursor-pointer space-y-3 shadow-sm",
            mode === 'barraca'
              ? "bg-emerald-950 text-white border-amber-400 ring-2 ring-amber-400/40 shadow-xl"
              : "bg-white text-emerald-950 border-emerald-200 hover:border-emerald-400"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-black text-base flex items-center gap-2">
              <span className="text-xl">⛺</span> Camping — Barraca Própria
            </span>
            <Badge className={cn(
              "text-[10px] font-black uppercase",
              mode === 'barraca' ? "bg-amber-400 text-emerald-950" : "bg-emerald-100 text-emerald-800"
            )}>
              {mode === 'barraca' ? '✓ Selecionado' : 'Selecionar'}
            </Badge>
          </div>
          <div className={cn(
            "grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t",
            mode === 'barraca' ? "border-emerald-800 text-emerald-100" : "border-slate-100 text-slate-700"
          )}>
            <div className="space-y-0.5">
              <div className={cn("text-[10px] font-black uppercase tracking-wide", mode === 'barraca' ? "text-amber-300" : "text-emerald-800")}>
                1 pernoite + 2 dias
              </div>
              <div>Individual: <strong className={mode === 'barraca' ? "text-amber-300" : "text-emerald-900"}>{formatCurrency(CAMPING_PRICE_PER_PERSON)}</strong></div>
              <div>Casal: <strong className={mode === 'barraca' ? "text-amber-300" : "text-emerald-900"}>{formatCurrency(CAMPING_COUPLE_PRICE)}</strong></div>
              <div>Pessoa adicional: <strong className={mode === 'barraca' ? "text-amber-300" : "text-emerald-900"}>{formatCurrency(CAMPING_EXTRA_ADULT_PRICE)}</strong></div>
            </div>
            <div className="space-y-0.5">
              <div className={cn("text-[10px] font-black uppercase tracking-wide", mode === 'barraca' ? "text-emerald-300" : "text-emerald-700")}>
                2 pernoites + 3 dias (10% OFF)
              </div>
              <div>Individual: <strong className={mode === 'barraca' ? "text-emerald-300" : "text-emerald-700"}>{formatCurrency(Math.round(CAMPING_PRICE_PER_PERSON * 2 * 0.9))}</strong></div>
              <div>Casal: <strong className={mode === 'barraca' ? "text-emerald-300" : "text-emerald-700"}>{formatCurrency(Math.round(CAMPING_COUPLE_PRICE * 2 * 0.9))}</strong></div>
              <div>Pessoa adicional: <strong className={mode === 'barraca' ? "text-emerald-300" : "text-emerald-700"}>{formatCurrency(Math.round(CAMPING_EXTRA_ADULT_PRICE * 2 * 0.9))}</strong></div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectMode('motorhome')}
          className={cn(
            "text-left rounded-[1.75rem] border-2 p-5 transition-all cursor-pointer space-y-3 shadow-sm",
            mode === 'motorhome'
              ? "bg-emerald-950 text-white border-amber-400 ring-2 ring-amber-400/40 shadow-xl"
              : "bg-white text-emerald-950 border-emerald-200 hover:border-emerald-400"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-black text-base flex items-center gap-2">
              <span className="text-xl">🚐</span> Motorhomes e Trailers
            </span>
            <Badge className={cn(
              "text-[10px] font-black uppercase",
              mode === 'motorhome' ? "bg-amber-400 text-emerald-950" : "bg-emerald-100 text-emerald-800"
            )}>
              {mode === 'motorhome' ? '✓ Selecionado' : 'Selecionar'}
            </Badge>
          </div>
          <p className={cn("text-[11px]", mode === 'motorhome' ? "text-emerald-200/90" : "text-slate-500")}>
            Inclui ponto de energia elétrica, abastecimento de água, espaço reservado e infraestrutura sanitária.
          </p>
          <div className={cn(
            "grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t",
            mode === 'motorhome' ? "border-emerald-800 text-emerald-100" : "border-slate-100 text-slate-700"
          )}>
            <div className="space-y-0.5">
              <div className={cn("text-[10px] font-black uppercase tracking-wide", mode === 'motorhome' ? "text-amber-300" : "text-emerald-800")}>
                1 pernoite + 2 dias
              </div>
              <div>Individual: <strong className={mode === 'motorhome' ? "text-amber-300" : "text-emerald-900"}>{formatCurrency(MOTORHOME_INDIVIDUAL_PRICE)}</strong></div>
              <div>Casal: <strong className={mode === 'motorhome' ? "text-amber-300" : "text-emerald-900"}>{formatCurrency(MOTORHOME_COUPLE_PRICE)}</strong></div>
              <div>Pessoa adicional: <strong className={mode === 'motorhome' ? "text-amber-300" : "text-emerald-900"}>{formatCurrency(MOTORHOME_EXTRA_ADULT_PRICE)}</strong></div>
            </div>
            <div className="space-y-0.5">
              <div className={cn("text-[10px] font-black uppercase tracking-wide", mode === 'motorhome' ? "text-emerald-300" : "text-emerald-700")}>
                2 pernoites + 3 dias (10% OFF)
              </div>
              <div>Individual: <strong className={mode === 'motorhome' ? "text-emerald-300" : "text-emerald-700"}>{formatCurrency(Math.round(MOTORHOME_INDIVIDUAL_PRICE * 2 * 0.9))}</strong></div>
              <div>Casal: <strong className={mode === 'motorhome' ? "text-emerald-300" : "text-emerald-700"}>{formatCurrency(Math.round(MOTORHOME_COUPLE_PRICE * 2 * 0.9))}</strong></div>
              <div>Pessoa adicional: <strong className={mode === 'motorhome' ? "text-emerald-300" : "text-emerald-700"}>{formatCurrency(Math.round(MOTORHOME_EXTRA_ADULT_PRICE * 2 * 0.9))}</strong></div>
            </div>
          </div>
        </button>
      </div>

      {/* SELETOR DE DURAÇÃO: 1 PERNOITE / 2 DIAS vs 2 PERNOITES / 3 DIAS (10% OFF) */}
      <div className="bg-white rounded-[1.75rem] border-2 border-emerald-200 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-black text-xs sm:text-sm text-emerald-950 uppercase tracking-wide flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-700" /> Escolha o Período da Estadia
          </span>
          <span className="text-[11px] font-bold text-emerald-700">
            Day Use incluso na chegada (9h) e na saída (17h)
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleSelectNights(1)}
            className={cn(
              "p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-2",
              nights === 1
                ? "bg-emerald-900 text-white border-emerald-900 shadow-md"
                : "bg-slate-50 text-emerald-950 border-slate-200 hover:border-emerald-400"
            )}
          >
            <div>
              <span className="font-black text-xs sm:text-sm block">1 Pernoite / 2 Dias</span>
              <span className={cn("text-[11px] font-medium", nights === 1 ? "text-emerald-200" : "text-slate-500")}>
                {mode === 'motorhome'
                  ? 'Individual R$ 150 • Casal R$ 240 • Adic. R$ 100'
                  : 'Individual R$ 115 • Casal R$ 190 • Adic. R$ 95'}
              </span>
            </div>
            <Badge className={cn("text-[10px] font-black", nights === 1 ? "bg-amber-400 text-slate-950" : "bg-white text-emerald-900 border border-emerald-200")}>
              {nights === 1 ? '✓ Ativo' : 'Escolher'}
            </Badge>
          </button>

          <button
            type="button"
            onClick={() => handleSelectNights(2)}
            className={cn(
              "p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-2",
              nights === 2
                ? "bg-emerald-900 text-white border-amber-400 ring-2 ring-amber-400/40 shadow-md"
                : "bg-amber-50/60 text-emerald-950 border-amber-300 hover:border-amber-500"
            )}
          >
            <div>
              <span className="font-black text-xs sm:text-sm flex items-center gap-1.5">
                2 Pernoites / 3 Dias
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase">10% OFF</span>
              </span>
              <span className={cn("text-[11px] font-medium block mt-0.5", nights === 2 ? "text-emerald-200" : "text-amber-900")}>
                {mode === 'motorhome'
                  ? 'Individual R$ 270 • Casal R$ 432 • Adic. R$ 180'
                  : 'Individual R$ 207 • Casal R$ 342 • Adic. R$ 171'}
              </span>
            </div>
            <Badge className={cn("text-[10px] font-black", nights === 2 ? "bg-amber-400 text-slate-950" : "bg-amber-400 text-slate-950")}>
              {nights === 2 ? '✓ Ativo' : 'Economize'}
            </Badge>
          </button>
        </div>
      </div>

      {/* Alerta de Dias de Funcionamento */}
      {activeDate && !isDateValid && (
        <div className="bg-amber-50 border-2 border-amber-300 p-4 rounded-2xl flex items-start gap-3 text-amber-950">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs">
            <strong className="block text-amber-900 font-black">Atenção ao dia selecionado:</strong>
            O camping está disponível <strong>a partir de 19/11/2026</strong>, exclusivamente em dias de funcionamento do parque (sextas, sábados, domingos e feriados).
          </div>
        </div>
      )}

      {/* Card de Configuração de Campistas com Gratuidades (Idosos e Crianças) */}
      <div className="bg-white rounded-[2rem] border-2 border-emerald-100 p-5 sm:p-7 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h4 className="font-sans font-black text-emerald-950 text-base sm:text-lg flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-700" />
              Participantes do Camping
            </h4>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">
              Informe a quantidade de pessoas. As gratuidades são mantidas para idosos (60+) e crianças (até 11 anos).
            </p>
          </div>

          <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-2 border-emerald-300 hover:border-emerald-500 text-xs font-black self-start sm:self-auto py-1.5 px-3.5 rounded-xl flex items-center gap-2 cursor-pointer shadow-xs transition-all"
                title="Alterar data do pernoite de camping"
              >
                <Calendar className="w-4 h-4 text-emerald-700" />
                <span>{activeDate ? format(activeDate, "dd/MM/yyyy (EEEE)", { locale: ptBR }) : 'Escolher Data de Entrada'}</span>
                <span className="text-[10px] uppercase font-bold bg-amber-400 text-slate-950 px-2 py-0.5 rounded-md">Alterar</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 rounded-3xl border-2 border-emerald-600 bg-white shadow-2xl overflow-hidden" align="end">
              <div className="bg-emerald-950 text-white p-3 border-b border-emerald-800">
                <h5 className="text-xs font-black uppercase tracking-tight flex items-center gap-1.5">
                  <Tent className="w-4 h-4 text-amber-400" />
                  Data de Entrada do Camping
                </h5>
                <p className="text-[10px] text-emerald-300">
                  Liberado a partir de 19/11/2026 (dias de funcionamento)
                </p>
              </div>
              <div className="p-2 flex justify-center">
                <CalendarUI
                  mode="single"
                  selected={activeDate || undefined}
                  onSelect={(d) => {
                    if (d) {
                      onUpdate({ date: d });
                      if (onUpdateVisitDate) onUpdateVisitDate(d);
                      setIsCalendarOpen(false);
                    }
                  }}
                  disabled={(d) => {
                    const day = new Date(d);
                    day.setHours(0, 0, 0, 0);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const minDate = new Date('2026-11-19T00:00:00');
                    return day < today || day < minDate || !isOperatingDay(day);
                  }}
                  locale={ptBR}
                  className="p-1"
                />
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Linhas de Seleção de Campistas */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Pagantes (A partir de 12 anos) */}
          <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between gap-1">
                <span className="font-black text-sm text-emerald-950">
                  {mode === 'motorhome' ? 'Adultos / Pagantes' : 'A partir de 12 anos'}
                </span>
                <span className="text-xs font-black text-emerald-700">
                  {mode === 'motorhome'
                    ? adultsCount <= 1
                      ? formatCurrency(nights === 2 ? Math.round(MOTORHOME_INDIVIDUAL_PRICE * 2 * 0.9) : MOTORHOME_INDIVIDUAL_PRICE)
                      : adultsCount === 2
                        ? `${formatCurrency(nights === 2 ? Math.round(MOTORHOME_COUPLE_PRICE * 2 * 0.9) : MOTORHOME_COUPLE_PRICE)} (Casal)`
                        : `+${formatCurrency(nights === 2 ? Math.round(MOTORHOME_EXTRA_ADULT_PRICE * 2 * 0.9) : MOTORHOME_EXTRA_ADULT_PRICE)}/adic.`
                    : adultsCount <= 1
                      ? formatCurrency(nights === 2 ? Math.round(CAMPING_PRICE_PER_PERSON * 2 * 0.9) : CAMPING_PRICE_PER_PERSON)
                      : adultsCount === 2
                        ? `${formatCurrency(nights === 2 ? Math.round(CAMPING_COUPLE_PRICE * 2 * 0.9) : CAMPING_COUPLE_PRICE)} (Casal)`
                        : `+${formatCurrency(nights === 2 ? Math.round(CAMPING_EXTRA_ADULT_PRICE * 2 * 0.9) : CAMPING_EXTRA_ADULT_PRICE)}/adic.`}
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground block mt-0.5">
                {mode === 'motorhome'
                  ? nights === 2
                    ? '2 noites (10% OFF): Indiv. R$ 270 • Casal R$ 432 • Adic. R$ 180'
                    : '1 noite / 2 dias: Indiv. R$ 150 • Casal R$ 240 • Adic. R$ 100'
                  : nights === 2
                    ? '2 noites (10% OFF): Indiv. R$ 207 • Casal R$ 342 • Adic. R$ 171'
                    : '1 noite / 2 dias: Indiv. R$ 115 • Casal R$ 190 • Adic. R$ 95'}
              </span>
              <div className="flex items-center gap-1.5 mt-2">
                <button
                  type="button"
                  onClick={() => handleUpdateAdults(1)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[10px] font-black border transition-all cursor-pointer",
                    adultsCount === 1
                      ? "bg-emerald-800 text-white border-emerald-800"
                      : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                  )}
                >
                  Individual ({formatCurrency(
                    mode === 'motorhome'
                      ? (nights === 2 ? 270 : MOTORHOME_INDIVIDUAL_PRICE)
                      : (nights === 2 ? 207 : CAMPING_PRICE_PER_PERSON)
                  )})
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateAdults(2)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[10px] font-black border transition-all cursor-pointer",
                    adultsCount === 2
                      ? "bg-emerald-800 text-white border-emerald-800"
                      : "bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-50"
                  )}
                >
                  Casal ({formatCurrency(
                    mode === 'motorhome'
                      ? (nights === 2 ? 432 : MOTORHOME_COUPLE_PRICE)
                      : (nights === 2 ? 342 : CAMPING_COUPLE_PRICE)
                  )})
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-center">
              <QuantityStepper
                value={adultsCount}
                onChange={handleUpdateAdults}
                min={0}
                max={30}
                size="md"
              />
            </div>
          </div>

          {/* Crianças até 11 anos (Gratuidade mantida) */}
          <div className="bg-emerald-50/50 rounded-2xl p-4 border border-emerald-200 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-black text-sm text-emerald-950 flex items-center gap-1.5">
                  <Baby className="w-4 h-4 text-emerald-600" /> Crianças
                </span>
                <Badge className="bg-emerald-600 text-white text-[9px] font-black uppercase">Grátis</Badge>
              </div>
              <span className="text-[11px] text-emerald-800">Até 11 anos (Gratuito)</span>
            </div>

            <div className="pt-2 flex justify-center">
              <QuantityStepper
                value={childrenCount}
                onChange={handleUpdateChildren}
                min={0}
                max={15}
                size="md"
              />
            </div>
          </div>

          {/* Idosos 60+ (Gratuidade mantida) */}
          <div className="bg-emerald-50/50 rounded-2xl p-4 border border-emerald-200 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-black text-sm text-emerald-950 flex items-center gap-1.5">
                  <HeartHandshake className="w-4 h-4 text-emerald-600" /> Idosos
                </span>
                <Badge className="bg-emerald-600 text-white text-[9px] font-black uppercase">Grátis</Badge>
              </div>
              <span className="text-[11px] text-emerald-800">A partir de 60 anos (Gratuito)</span>
            </div>

            <div className="pt-2 flex justify-center">
              <QuantityStepper
                value={seniorsCount}
                onChange={handleUpdateSeniors}
                min={0}
                max={15}
                size="md"
              />
            </div>
          </div>
        </div>

        {/* IDENTIFICAÇÃO NOMINAL DE CADA PARTICIPANTE (OBRIGATÓRIO PARA PORTARIA E VOUCHER) */}
        {totalCampers > 0 && (
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h5 className="font-black text-xs sm:text-sm text-emerald-950 uppercase tracking-wide flex items-center gap-1.5">
                  🪪 Identificação dos Participantes (Obrigatório para Voucher e Portaria)
                </h5>
                <p className="text-[11px] text-emerald-800/90 font-medium">
                  Preencha o nome completo de cada pessoa que participará do {mode === 'motorhome' ? 'Motorhome Park' : 'Camping'}.
                </p>
              </div>
              <Badge className="bg-emerald-800 text-white text-[10px] font-black uppercase">
                {totalCampers} pessoa{totalCampers > 1 ? 's' : ''}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {adultNames.map((name, idx) => (
                <div key={`camp-adult-${idx}`} className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-emerald-950 block">
                    👤 {mode === 'motorhome' ? `Adulto #${idx + 1}` : `Participante 12+ anos #${idx + 1}`} *
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => handleChangeParticipantName('adultNames', idx, e.target.value)}
                    placeholder={`Nome completo do participante ${idx + 1}`}
                    maxLength={120}
                    className="h-10 rounded-xl bg-white border-2 border-emerald-200 focus-visible:border-emerald-600 text-xs sm:text-sm font-bold text-slate-900"
                  />
                </div>
              ))}

              {childNames.map((name, idx) => (
                <div key={`camp-child-${idx}`} className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-emerald-800 block">
                    👶 Criança até 11 anos #{idx + 1} (Grátis) *
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => handleChangeParticipantName('childNames', idx, e.target.value)}
                    placeholder={`Nome completo da criança ${idx + 1}`}
                    maxLength={120}
                    className="h-10 rounded-xl bg-white border-2 border-emerald-200 focus-visible:border-emerald-600 text-xs sm:text-sm font-bold text-slate-900"
                  />
                </div>
              ))}

              {seniorNames.map((name, idx) => (
                <div key={`camp-senior-${idx}`} className="space-y-1">
                  <label className="text-[11px] font-black uppercase text-emerald-800 block">
                    🧓 Idoso 60+ #{idx + 1} (Grátis) *
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => handleChangeParticipantName('seniorNames', idx, e.target.value)}
                    placeholder={`Nome completo do idoso ${idx + 1}`}
                    maxLength={120}
                    className="h-10 rounded-xl bg-white border-2 border-emerald-200 focus-visible:border-emerald-600 text-xs sm:text-sm font-bold text-slate-900"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Resumo da Seleção de Camping */}
        {totalCampers > 0 && (
          <div className="border-t border-emerald-100 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{mode === 'motorhome' ? '🚐' : '⛺'}</span>
              <div>
                <span className="font-black text-sm text-emerald-950 block">
                  {mode === 'motorhome' ? 'Motorhome Park' : 'Camping — Barraca Própria'} · {totalCampers} pessoa{totalCampers > 1 ? 's' : ''}
                </span>
                <span className="text-[11px] text-emerald-800 font-medium">
                  {adultsCount} pagante{adultsCount !== 1 ? 's' : ''} (12+ anos)
                  {childrenCount > 0 && ` · ${childrenCount} criança(s) grátis`}
                  {seniorsCount > 0 && ` · ${seniorsCount} idoso(s) grátis`}
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-emerald-700 block">
                {nights === 2 ? 'Pacote 2 Pernoites / 3 Dias (10% OFF)' : '1 Pernoite / 2 Dias (Day Use Incluso)'}
              </span>
              {nights === 2 && grossTotal > total && (
                <span className="text-xs text-slate-400 line-through font-bold mr-2">
                  {formatCurrency(grossTotal)}
                </span>
              )}
              <span className="text-2xl font-black text-emerald-950 font-sans">
                {formatCurrency(total)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Regras Oficiais do Camping (Todas as 8 regras exigidas pelo cliente) */}
      <div className="bg-amber-50/90 border-2 border-amber-300 rounded-3xl p-5 sm:p-7 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 text-amber-950 font-black text-sm uppercase tracking-wide">
          <ShieldAlert className="w-5 h-5 text-amber-700" />
          <span>Regras e Orientações Oficiais da Área de Camping</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5 bg-white/80 p-3 rounded-2xl border border-amber-200 shadow-xs">
            <span className="text-base">💰</span>
            <div>
              <strong className="block font-black text-amber-950">Tarifas por modalidade e período</strong>
              <span>Barraca Própria: R$ {campingRates.tentIndividual} (Indiv.), R$ {campingRates.tentCouple} (Casal) e R$ {campingRates.tentExtra} (adic.). Motorhome/Trailer: R$ {campingRates.motorhomeIndividual} (Indiv.), R$ {campingRates.motorhomeCouple} (Casal) e R$ {campingRates.motorhomeExtra} (adic.). Pacote de 2 pernoites com {campingRates.twoNightDiscountPct}% OFF.</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-white/80 p-3 rounded-2xl border border-amber-200 shadow-xs">
            <span className="text-base">📅</span>
            <div>
              <strong className="block font-black text-amber-950">
                {isTemporaryOpenAllDays() ? 'Funcionamento temporário todos os dias' : 'Apenas em dias de funcionamento'}
              </strong>
              <span>
                {isTemporaryOpenAllDays()
                  ? 'Reservas liberadas temporariamente de segunda a domingo.'
                  : 'Permitido exclusivamente nas sextas, sábados, domingos e feriados oficiais.'}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-white/80 p-3 rounded-2xl border border-amber-200 shadow-xs">
            <span className="text-base">🎁</span>
            <div>
              <strong className="block font-black text-amber-950">Gratuidades Mantidas</strong>
              <span>Crianças até 11 anos e idosos a partir de 60 anos não pagam a taxa de camping.</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-white/80 p-3 rounded-2xl border border-amber-200 shadow-xs">
            <span className="text-base">☀️</span>
            <div>
              <strong className="block font-black text-amber-950">Day use do dia seguinte incluso</strong>
              <span>Aproveite as piscinas, cachoeira e áreas de lazer durante o dia seguinte sem custo adicional.</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-white/80 p-3 rounded-2xl border border-amber-200 shadow-xs">
            <span className="text-base">☕</span>
            <div>
              <strong className="block font-black text-rose-900">Não incluso café da manhã</strong>
              <span>O café da manhã é exclusivo dos chalés; campistas devem trazer seus próprios alimentos matinais.</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-white/80 p-3 rounded-2xl border border-amber-200 shadow-xs">
            <span className="text-base">🔌</span>
            <div>
              <strong className="block font-black text-amber-950">Banheiros e tomadas após as 17h</strong>
              <span>Permitido utilizar banheiros e tomadas dos quiosques após o fechamento do parque para o público geral.</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-white/80 p-3 rounded-2xl border border-amber-200 shadow-xs">
            <span className="text-base">⛺</span>
            <div>
              <strong className="block font-black text-amber-950">Equipamentos por conta do cliente</strong>
              <span>Barracas, colchões, extensões, lanternas e itens pessoais devem ser trazidos pelo campista.</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-white/80 p-3 rounded-2xl border border-amber-200 shadow-xs">
            <span className="text-base">🍽️</span>
            <div>
              <strong className="block font-black text-rose-900">Sem alimentação após as 17h</strong>
              <span>O restaurante e lanchonetes fecham às 17h. Recomendamos trazer lanches para o jantar e noite.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
