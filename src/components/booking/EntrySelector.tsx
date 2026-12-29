import { useState, useRef } from 'react';
import { 
  Users, 
  MapPin, 
  Home, 
  X, 
  Loader2, 
  ChevronRight, 
  User, 
  Trash2, 
  Edit2, 
  Calendar,
  AlertCircle,
  ArrowRight,
  Ticket,
  Plus,
  Minus,
  UserPlus,
  Baby,
  CalendarIcon,
  Heart,
  Info,
  Phone,
  PlayCircle,
  ArrowLeft,
  CheckCircle2,
  Accessibility,
  GraduationCap,
  Briefcase,
  Gift,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ExternalLink
} from 'lucide-react';
import { BookingState, formatCurrency, isOperatingDay, isSundayOrHoliday, isHolidayDate, isSolidariaBlockedForDate, ChildInfo, AdultInfo } from '@/lib/booking-types';
import { getEntryPricesForDate, getSolidariaRuleText, isDateIn2027OrLater } from '@/lib/pricing-schedule';
import { useServices } from '@/hooks/useServices';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Calendar as CalendarUI } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

import { formatPhone } from '@/lib/utils/format';
import { getBookedKioskIds } from '@/lib/booking-service';
import { QuantityStepper } from '../QuantityStepper';
import { useToast } from '@/hooks/use-toast';
import { KioskPhotoButton } from './KioskPhotoPopup';

// Physical kiosk definitions matching the real layout
const KIOSK_MAP = [
  { id: 1,  type: 'maior'    as const, label: 'Quiosque 01', capacity: 'Até 25 pessoas', row: 'bottom',   icon: '🏠' },
  { id: 2,  type: 'menor'    as const, label: 'Quiosque 02', capacity: 'Até 15 pessoas', row: 'top',      icon: '🏡' },
  { id: 3,  type: 'menor'    as const, label: 'Quiosque 03', capacity: 'Até 15 pessoas', row: 'top',      icon: '🏡' },
  { id: 4,  type: 'menor'    as const, label: 'Quiosque 04', capacity: 'Até 15 pessoas', row: 'top',      icon: '🏡' },
  { id: 5,  type: 'menor'    as const, label: 'Quiosque 05', capacity: 'Até 15 pessoas', row: 'top',      icon: '🏡' },
  { id: 6,  type: 'familiar' as const, label: 'Quiosque 06', capacity: 'Até 5 pessoas',  row: 'familiar', icon: '⛺' },
  { id: 7,  type: 'familiar' as const, label: 'Quiosque 07', capacity: 'Até 5 pessoas',  row: 'familiar', icon: '⛺' },
  { id: 8,  type: 'familiar' as const, label: 'Quiosque 08', capacity: 'Até 5 pessoas',  row: 'familiar', icon: '⛺' },
  { id: 9,  type: 'familiar' as const, label: 'Quiosque 09', capacity: 'Até 5 pessoas',  row: 'familiar', icon: '⛺' },
  { id: 10, type: 'familiar' as const, label: 'Quiosque 10', capacity: 'Até 5 pessoas',  row: 'familiar', icon: '⛺' },
  { id: 11, type: 'familiar' as const, label: 'Quiosque 11', capacity: 'Até 5 pessoas',  row: 'familiar', icon: '⛺' },
  { id: 12, type: 'familiar' as const, label: 'Quiosque 12', capacity: 'Até 5 pessoas',  row: 'familiar', icon: '⛺' },
];

interface Props {
  entry: BookingState['entry'];
  onUpdateEntry: (updates: Partial<BookingState['entry']>) => void;
  onRemoveAdult: (index: number) => void;
  onUpdateAdult: (index: number, updates: Partial<AdultInfo>) => void;
  onRemoveChild: (index: number) => void;
  onUpdateChild: (index: number, updates: Partial<ChildInfo>) => void;
  hideMainInfo?: boolean;
  onlyMainInfo?: boolean;
  hideTitle?: boolean;
  blockedDates?: string[];
  primaryAction?: React.ReactNode;
}

type WizardType = 'adult' | 'child' | 'senior' | 'pcd' | null;
type WizardStep = 1 | 2 | 3 | 4;

export function EntrySelector({ entry, onUpdateEntry, onRemoveAdult, onRemoveChild, onUpdateAdult, onUpdateChild, hideMainInfo, onlyMainInfo, hideTitle, blockedDates = [], primaryAction }: Props) {
  const { toast } = useToast();
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [wizardType, setWizardType] = useState<WizardType>(null);
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [wizardData, setWizardData] = useState<any>({ age: null, category: 'inteira', takeDonation: false, isPCD: false });
  const [wizardQuantities, setWizardQuantities] = useState<Record<string, number>>({});
  const [singleWizardQty, setSingleWizardQty] = useState<number>(1);
  const [acknowledgedProofs, setAcknowledgedProofs] = useState<Record<string, boolean>>({});
  const [isAvailabilityOpen, setIsAvailabilityOpen] = useState(false);
  const [isHospedagemPricesOpen, setIsHospedagemPricesOpen] = useState(false);
  const [hospedagemZoom, setHospedagemZoom] = useState(1);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const [bookedKioskIds, setBookedKioskIds] = useState<number[]>([]);
  const [isFetchingKiosks, setIsFetchingKiosks] = useState(false);

  const { getPrice } = useServices();

  const resetWizard = () => {
    setWizardType(null);
    setWizardStep(1);
    setWizardData({ age: null, category: 'inteira', takeDonation: false, isPCD: false, isMember: false });
    setWizardQuantities({});
    setSingleWizardQty(1);
    setAcknowledgedProofs({});
  };

  const handleStartWizard = (type: WizardType) => {
    if (!entry.visitDate) {
      toast({
        title: "Selecione a data primeiro",
        description: "É obrigatório escolher a data da visita antes de adicionar pessoas.",
        variant: "destructive"
      });
      return;
    }

    resetWizard();
    setWizardType(type);

    if (type === 'senior') {
      setWizardData({ age: 60, category: 'inteira', isPCD: false });
      setWizardStep(7); // Senior warning step
      setIsWizardOpen(true);
      return;
    } else if (type === 'pcd') {
      setWizardData({ age: 30, category: 'pcd', isPCD: true });
      setWizardStep(4);
      setIsWizardOpen(true);
      return;
    } else if (type === 'child') {
      setWizardData({ age: 5, category: 'inteira', isPCD: false });
      setWizardStep(6); // New age check step
      setIsWizardOpen(true);
      return;
    } else if (type === 'adult') {
      setWizardData({ age: 30, category: 'inteira', isPCD: false });
      setWizardStep(3);
      setIsWizardOpen(true);
    }
  };

  const handleFinishWizard = (categoryOverride?: string, takeDonationOverride?: boolean, qtyOverride?: number) => {
    const qtyToAdd = Math.max(1, qtyOverride ?? 1);
    const { age, isPCD } = wizardData;
    const category = categoryOverride ?? wizardData.category;
    const isNoSolidarioDay = isDateIn2027OrLater(entry.visitDate)
      ? isSolidariaBlockedForDate(entry.visitDate)
      : (entry.dayOfWeek === 'domingo' || isSundayOrHoliday(entry.visitDate));
    // Se for domingo ou feriado, entrada solidária NÃO é permitida
    const takeDonation = isNoSolidarioDay ? false : (takeDonationOverride ?? wizardData.takeDonation);
    const flags: any = {
      age: age || (wizardType === 'child' ? 5 : 30),
      quantity: qtyToAdd,
      isPCD: isPCD || category === 'pcd',
      isTeacher: category === 'professor',
      isStudent: category === 'estudante',
      isServer: category === 'servidor',
      isBloodDonor: category === 'doador',
      isBirthday: category === 'aniversariante',
      isMember: category === 'assinante' || category === 'associado',
      isCounterPayment: category === 'balcao',
      takeDonation: !!takeDonation
    };

    const isSamePerson = (p1: any, p2: any) => 
      p1.age === p2.age && 
      p1.isPCD === p2.isPCD && 
      p1.isTeacher === p2.isTeacher && 
      p1.isStudent === p2.isStudent && 
      p1.isServer === p2.isServer && 
      p1.isBloodDonor === p2.isBloodDonor && 
      p1.isBirthday === p2.isBirthday && 
      p1.takeDonation === p2.takeDonation &&
      p1.isMember === p2.isMember &&
      p1.isCounterPayment === p2.isCounterPayment;

    if (wizardType === 'child' || (flags.age && flags.age <= 11)) {
      const existingIdx = entry.children.findIndex(c => isSamePerson(c, flags));
      if (existingIdx >= 0) {
        onUpdateChild(existingIdx, { quantity: (entry.children[existingIdx].quantity || 1) + qtyToAdd });
      } else {
        onUpdateEntry({ children: [...entry.children, flags] });
      }
    } else {
      const existingIdx = entry.adults.findIndex(a => isSamePerson(a, flags));
      if (existingIdx >= 0) {
        onUpdateAdult(existingIdx, { quantity: (entry.adults[existingIdx].quantity || 1) + qtyToAdd });
      } else {
        onUpdateEntry({ adults: [...entry.adults, flags] });
      }
    }

    setIsWizardOpen(false);
    resetWizard();
  };

  const handleAdjustWizardQty = (catId: string, delta: number) => {
    setWizardQuantities((prev) => {
      const next = Math.max(0, (prev[catId] || 0) + delta);
      if (next === 0) {
        const { [catId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [catId]: next };
    });
  };

  const handleFinishAdultBatch = () => {
    const selectedEntries = Object.entries(wizardQuantities).filter(([, qty]) => qty > 0);
    if (selectedEntries.length === 0) return;

    const isNoSolidarioDay = isDateIn2027OrLater(entry.visitDate)
      ? isSolidariaBlockedForDate(entry.visitDate)
      : (entry.dayOfWeek === 'domingo' || isSundayOrHoliday(entry.visitDate));

    const isSamePerson = (p1: any, p2: any) =>
      p1.age === p2.age &&
      p1.isPCD === p2.isPCD &&
      p1.isTeacher === p2.isTeacher &&
      p1.isStudent === p2.isStudent &&
      p1.isServer === p2.isServer &&
      p1.isBloodDonor === p2.isBloodDonor &&
      p1.isBirthday === p2.isBirthday &&
      p1.takeDonation === p2.takeDonation &&
      p1.isMember === p2.isMember &&
      p1.isCounterPayment === p2.isCounterPayment;

    const nextAdults = [...entry.adults];

    selectedEntries.forEach(([catId, qty]) => {
      const isSolidaria = catId === 'solidaria';
      const flags: any = {
        age: 30,
        quantity: qty,
        isPCD: false,
        isTeacher: catId === 'professor',
        isStudent: catId === 'estudante',
        isServer: catId === 'servidor',
        isBloodDonor: catId === 'doador',
        isBirthday: catId === 'aniversariante',
        isMember: catId === 'associado' || catId === 'assinante',
        isCounterPayment: catId === 'balcao',
        takeDonation: isSolidaria && !isNoSolidarioDay,
      };

      const existingIdx = nextAdults.findIndex((a) => isSamePerson(a, flags));
      if (existingIdx >= 0) {
        nextAdults[existingIdx] = {
          ...nextAdults[existingIdx],
          quantity: (nextAdults[existingIdx].quantity || 1) + qty,
        };
      } else {
        nextAdults.push(flags);
      }
    });

    onUpdateEntry({ adults: nextAdults });
    setIsWizardOpen(false);
    resetWizard();
  };


  const handleOpenAvailability = async () => {
    if (!entry.visitDate) return;
    setIsAvailabilityOpen(true);
    setIsFetchingKiosks(true);
    try {
      const ids = await getBookedKioskIds(format(entry.visitDate, 'yyyy-MM-dd'));
      setBookedKioskIds(ids);
    } catch (err) {
      console.error("Error fetching kiosks:", err);
    } finally {
      setIsFetchingKiosks(false);
    }
  };

  const renderWizardStep = () => {
    switch (wizardStep) {
      case 1: // Age Question
        return (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6 py-4">
            <div className="text-center">
              <h4 className="text-xl font-bold text-primary mb-2">Qual a idade do participante?</h4>
              <p className="text-sm text-primary/60 font-bold">Escolha uma das opções abaixo:</p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <Button
                variant="outline"
                className="min-h-[64px] h-auto rounded-[1.5rem] border-2 border-primary/20 text-base font-black bg-primary/5 hover:bg-primary hover:text-white hover:border-primary transition-all flex flex-col items-center justify-center gap-0.5 shadow-sm p-3"
                onClick={() => {
                  setWizardData({ ...wizardData, age: 5 });
                  setWizardStep(2);
                }}
              >
                Até 11 anos
                <span className="text-[9px] uppercase font-bold opacity-80">Entrada Kids (Grátis)</span>
              </Button>

              <Button
                variant="outline"
                className="min-h-[64px] h-auto rounded-[1.5rem] border-2 border-primary/20 text-base font-black bg-primary/5 hover:bg-primary hover:text-white hover:border-primary transition-all shadow-sm p-3"
                onClick={() => {
                  setWizardData({ ...wizardData, age: 30 });
                  setWizardStep(3); // Adult flow
                }}
              >
                Entre 12 e 59 anos
              </Button>

              <Button
                variant="outline"
                className="min-h-[64px] h-auto rounded-[1.5rem] border-2 border-primary/20 text-base font-black bg-primary/5 hover:bg-primary hover:text-white hover:border-primary transition-all flex flex-col items-center justify-center gap-0.5 shadow-sm p-3"
                onClick={() => {
                  setWizardData({ ...wizardData, age: 60, isPCD: false });
                  handleFinishWizard('inteira', false);
                }}
              >
                Acima de 60 anos
                <span className="text-[9px] uppercase font-bold opacity-80">Melhor Idade (Grátis)</span>
              </Button>
            </div>
          </motion.div>
        );

      case 2: // Special Condition Check (PCD/TEA)
        const isChildOrSenior = wizardData.age <= 11 || wizardData.age >= 60;
        return (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6 py-4">
            <div className="text-center">
              <Accessibility className="h-12 w-12 text-whatsapp-dark mx-auto mb-3" />
              <h4 className="text-xl font-black text-primary mb-2">Possui alguma condição especial?</h4>
              <p className="text-sm text-primary/60 font-bold px-8">Essa pessoa é portadora de necessidades especiais (PCD ou TEA)?</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Button
                className="min-h-[80px] h-auto rounded-[1.5rem] bg-[#0077b6] text-white font-black text-lg hover:bg-[#03045e] shadow-lg flex flex-col gap-0.5 transition-all p-3"
                onClick={() => {
                  setWizardData({ ...wizardData, isPCD: true });
                  setWizardStep(4); // Final display for special case
                }}
              >
                Sim
                <span className="text-[9px] font-bold uppercase opacity-90">(PCD ou TEA)</span>
              </Button>

              <Button
                variant="outline"
                className="min-h-[80px] h-auto rounded-[1.5rem] border-2 border-primary/20 text-lg font-black opacity-80 hover:opacity-100 transition-all shadow-sm p-3"
                onClick={() => handleFinishWizard()}
              >
                Não
              </Button>
            </div>

            <div className="flex gap-2 mt-4">
              <Button
                variant="ghost"
                className={cn(
                  "flex-1 text-xs font-black uppercase text-muted-foreground hover:text-primary hover:bg-transparent hover:underline transition-all",
                  (wizardType === 'child' || wizardType === 'senior') && "hidden"
                )}
                onClick={() => setWizardStep(1)}
              >
                ← Voltar
              </Button>
            </div>
          </motion.div>
        );

      case 3: // Adult Categories (Professor/Student/Server)
        const scheduledEntryPrices = getEntryPricesForDate(entry.visitDate);
        const entryFullVal = scheduledEntryPrices.is2027 ? scheduledEntryPrices.full : getPrice('entry_full', scheduledEntryPrices.full);
        const entryHalfVal = scheduledEntryPrices.is2027 ? scheduledEntryPrices.half : getPrice('entry_half', scheduledEntryPrices.half);
        const entryFullStr = formatCurrency(entryFullVal).replace(',00', '');
        const entryHalfStr = formatCurrency(entryHalfVal).replace(',00', '');

        const isBlockedForSolidario = entry.visitDate ? isSolidariaBlockedForDate(entry.visitDate) : false;

        const categories = [
          { id: 'inteira', label: 'Inteira', sublabel: 'Acesso Normal', price: entryFullStr, emoji: '🎟️', bg: 'bg-emerald-50', border: 'border-emerald-100', selectedBg: 'bg-emerald-100', selectedBorder: 'border-emerald-500', priceColor: 'text-emerald-700', labelColor: 'text-emerald-900' },
          { id: 'solidaria', label: 'Solidária', sublabel: isBlockedForSolidario ? getSolidariaRuleText(entry.visitDate) : 'Leve 1kg de donativo', price: entryHalfStr, emoji: '❤️', bg: 'bg-sun/10', border: 'border-sun/20', selectedBg: 'bg-sun/20', selectedBorder: 'border-sun-dark', priceColor: 'text-sun-dark', labelColor: 'text-sun-dark' },
          { id: 'professor', label: 'Professor', sublabel: '', price: entryHalfStr, emoji: '📚', bg: 'bg-blue-50', border: 'border-blue-100', selectedBg: 'bg-blue-100', selectedBorder: 'border-blue-500', priceColor: 'text-blue-700', labelColor: 'text-blue-900' },
          { id: 'estudante', label: 'Estudante', sublabel: '', price: entryHalfStr, emoji: '🎓', bg: 'bg-violet-50', border: 'border-violet-100', selectedBg: 'bg-violet-100', selectedBorder: 'border-violet-500', priceColor: 'text-violet-700', labelColor: 'text-violet-900' },
          { id: 'servidor', label: 'Servidor Público', sublabel: '', price: entryHalfStr, emoji: '🏛️', bg: 'bg-indigo-50', border: 'border-indigo-100', selectedBg: 'bg-indigo-100', selectedBorder: 'border-indigo-500', priceColor: 'text-indigo-700', labelColor: 'text-indigo-900' },
          { id: 'aniversariante', label: 'Aniversariante', sublabel: 'Do dia com comprovação', price: 'GRÁTIS', emoji: '🎂', bg: 'bg-amber-50', border: 'border-amber-100', selectedBg: 'bg-amber-100', selectedBorder: 'border-amber-500', priceColor: 'text-amber-700', labelColor: 'text-amber-900' },
        ];

        const totalSelectedAdult = Object.values(wizardQuantities).reduce((sum, q) => sum + q, 0);
        const hasProofCategorySelected = ['professor', 'estudante', 'servidor', 'aniversariante'].some((id) => (wizardQuantities[id] || 0) > 0);
        const associadoQty = wizardQuantities['associado'] || 0;
        const balcaoQty = wizardQuantities['balcao'] || 0;

        return (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-2 pt-1 pb-0 overflow-hidden no-scrollbar">
            <div className="grid grid-cols-2 gap-1.5 px-0.5">
              {/* Já sou Associado */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (associadoQty === 0) handleAdjustWizardQty('associado', 1);
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && associadoQty === 0) {
                    e.preventDefault();
                    handleAdjustWizardQty('associado', 1);
                  }
                }}
                className={cn(
                  "py-1.5 px-2 flex flex-col items-center justify-center rounded-xl border-2 transition-all duration-200 relative overflow-hidden bg-gold-metallic cursor-pointer select-none",
                  associadoQty > 0
                    ? "border-[#8a6d3b] text-[#332200] shadow-md ring-2 ring-amber-400/60"
                    : "border-[#bf953f]/50 text-[#332200] shadow-xs hover:border-[#bf953f]"
                )}
              >
                <div className="flex items-center gap-1 relative z-10 text-center">
                  <span className="text-sm leading-none">👑</span>
                  <span className="font-black text-[10px] uppercase tracking-tight leading-tight">
                    Já sou Associado
                  </span>
                </div>
                {associadoQty > 0 && (
                  <div
                    className="flex items-center gap-2 mt-1.5 bg-white/90 rounded-full px-1.5 py-0.5 shadow-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleAdjustWizardQty('associado', -1)}
                      className="w-5 h-5 rounded-full bg-amber-200 hover:bg-amber-300 text-amber-950 flex items-center justify-center cursor-pointer"
                      aria-label="Diminuir Associado"
                    >
                      <Minus className="w-3 h-3 stroke-[3]" />
                    </button>
                    <span className="text-xs font-black text-slate-950 min-w-[14px] text-center">{associadoQty}</span>
                    <button
                      type="button"
                      onClick={() => handleAdjustWizardQty('associado', 1)}
                      className="w-5 h-5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Aumentar Associado"
                    >
                      <Plus className="w-3 h-3 stroke-[3]" />
                    </button>
                  </div>
                )}
              </div>

              {/* Pagar no Balcão */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (balcaoQty === 0) handleAdjustWizardQty('balcao', 1);
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && balcaoQty === 0) {
                    e.preventDefault();
                    handleAdjustWizardQty('balcao', 1);
                  }
                }}
                className={cn(
                  "py-1.5 px-2 flex flex-col items-center justify-center rounded-xl border-2 transition-all duration-200 relative overflow-hidden cursor-pointer select-none",
                  balcaoQty > 0
                    ? "bg-[#006020] border-[#004d1a] text-white shadow-md ring-2 ring-green-500/50"
                    : "bg-white border-slate-200 text-slate-700 hover:border-green-400 hover:bg-green-50/50 shadow-xs"
                )}
              >
                <div className="flex flex-col items-center gap-0.5 relative z-10 text-center">
                  <div className="flex items-center gap-1">
                    <span className="text-sm leading-none">💵</span>
                    <span className="font-black text-[10px] uppercase tracking-tight leading-tight">
                      Pagar no Balcão
                    </span>
                  </div>
                  <span className={cn(
                    "text-[8px] font-bold uppercase tracking-tight",
                    balcaoQty > 0 ? "text-green-100" : "text-amber-800"
                  )}>
                    Sem desconto online
                  </span>
                </div>
                {balcaoQty > 0 && (
                  <div
                    className="flex items-center gap-2 mt-1.5 bg-white/95 rounded-full px-1.5 py-0.5 shadow-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleAdjustWizardQty('balcao', -1)}
                      className="w-5 h-5 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-900 flex items-center justify-center cursor-pointer"
                      aria-label="Diminuir Balcão"
                    >
                      <Minus className="w-3 h-3 stroke-[3]" />
                    </button>
                    <span className="text-xs font-black text-slate-950 min-w-[14px] text-center">{balcaoQty}</span>
                    <button
                      type="button"
                      onClick={() => handleAdjustWizardQty('balcao', 1)}
                      className="w-5 h-5 rounded-full bg-[#006020] hover:bg-[#004d1a] text-white flex items-center justify-center cursor-pointer"
                      aria-label="Aumentar Balcão"
                    >
                      <Plus className="w-3 h-3 stroke-[3]" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 px-0.5">
              {categories.map((cat) => {
                const qty = wizardQuantities[cat.id] || 0;
                const isSelected = qty > 0;
                const isSundayBlocked = isBlockedForSolidario && cat.id === 'solidaria';
                return (
                  <div
                    key={cat.id}
                    role="button"
                    tabIndex={isSundayBlocked ? -1 : 0}
                    aria-disabled={isSundayBlocked}
                    className={cn(
                      "flex flex-col items-center justify-center py-1.5 px-1.5 rounded-xl border-2 transition-all text-center select-none relative overflow-hidden",
                      isSundayBlocked
                        ? "opacity-50 grayscale cursor-not-allowed bg-slate-50 border-slate-100"
                        : (isSelected
                            ? `${cat.selectedBg} ${cat.selectedBorder} shadow-md ring-2 ring-emerald-500/30 cursor-pointer`
                            : `${cat.bg} ${cat.border} hover:border-primary/25 shadow-xs cursor-pointer`)
                    )}
                    onClick={() => {
                      if (isSundayBlocked) return;
                      if (qty === 0) {
                        const needsProof = ['solidaria', 'professor', 'estudante', 'servidor', 'aniversariante'].includes(cat.id);
                        if (needsProof && !acknowledgedProofs[cat.id]) {
                          setWizardData((prev: any) => ({ ...prev, category: cat.id }));
                          setWizardStep(5);
                        } else {
                          handleAdjustWizardQty(cat.id, 1);
                        }
                      }
                    }}
                    onKeyDown={(e) => {
                      if (isSundayBlocked) return;
                      if ((e.key === 'Enter' || e.key === ' ') && qty === 0) {
                        e.preventDefault();
                        const needsProof = ['solidaria', 'professor', 'estudante', 'servidor', 'aniversariante'].includes(cat.id);
                        if (needsProof && !acknowledgedProofs[cat.id]) {
                          setWizardData((prev: any) => ({ ...prev, category: cat.id }));
                          setWizardStep(5);
                        } else {
                          handleAdjustWizardQty(cat.id, 1);
                        }
                      }
                    }}
                  >
                    {isSundayBlocked && (
                      <span className="absolute top-0 left-0 w-full text-[8px] bg-orange-500 text-white font-black py-0.5 uppercase">Indisponível</span>
                    )}
                    <span className="text-base leading-none">{cat.emoji}</span>
                    <div className="flex flex-col items-center mt-0.5">
                      <span className={cn("text-[11px] font-black leading-tight", cat.labelColor)}>{cat.label}</span>
                    </div>
                    {!isSelected ? (
                      <span className={cn("mt-1 text-[10px] px-2 py-0.5 rounded-full font-black", cat.priceColor, "bg-white/95 shadow-xs")}>
                        {cat.price === 'GRÁTIS' ? cat.price : (cat.price.startsWith('R$') ? cat.price : `R$ ${cat.price}`)}
                      </span>
                    ) : (
                      <div
                        className="mt-1 flex items-center gap-2 bg-white/95 rounded-full px-1.5 py-0.5 shadow-xs border border-black/10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleAdjustWizardQty(cat.id, -1)}
                          className="w-5 h-5 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-900 flex items-center justify-center cursor-pointer"
                          aria-label={`Diminuir ${cat.label}`}
                        >
                          <Minus className="w-3 h-3 stroke-[3]" />
                        </button>
                        <span className="text-xs font-black text-slate-950 min-w-[14px] text-center">{qty}</span>
                        <button
                          type="button"
                          onClick={() => handleAdjustWizardQty(cat.id, 1)}
                          className="w-5 h-5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center cursor-pointer"
                          aria-label={`Aumentar ${cat.label}`}
                        >
                          <Plus className="w-3 h-3 stroke-[3]" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {hasProofCategorySelected && (
              <div className="mx-0.5 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 text-[10px] text-amber-950 font-bold leading-snug text-center">
                ⚠️ Para o benefício de meia-entrada para professores, servidores, estudante e aniversariante exigem comprovação na entrada.
              </div>
            )}

            <div className="flex items-center gap-2 pt-1.5 px-0.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsWizardOpen(false);
                  resetWizard();
                }}
                className="flex-1 h-10 rounded-xl border-2 border-slate-200 text-slate-700 font-black uppercase tracking-wider text-[11px] hover:bg-slate-100"
              >
                ← Voltar
              </Button>
              <Button
                type="button"
                disabled={totalSelectedAdult === 0}
                onClick={handleFinishAdultBatch}
                className="flex-[1.5] h-10 rounded-xl bg-[#006020] hover:bg-[#004d1a] disabled:opacity-45 text-white font-black uppercase tracking-wider text-[11px] shadow-md"
              >
                ✓ Adicionar{totalSelectedAdult > 0 ? ` (${totalSelectedAdult})` : ''}
              </Button>
            </div>
          </motion.div>
        );

      case 6: { // Child age check
        return (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3 py-1 text-center">
            <div className="flex flex-col items-center gap-1">
              <span className="text-3xl leading-none">👶</span>
              <h4 className="text-base font-black text-primary leading-tight">A criança tem até 11 anos?</h4>
              <p className="text-xs text-muted-foreground font-bold leading-tight">Crianças até 11 anos têm entrada gratuita.</p>
            </div>

            <div className="flex items-center justify-center gap-3 bg-emerald-50/80 border border-emerald-200 rounded-xl py-1.5 px-3 mx-1">
              <span className="text-[11px] font-black text-emerald-950 uppercase">Quantidade:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSingleWizardQty((q) => Math.max(1, q - 1))}
                  className="w-6 h-6 rounded-full bg-white border border-emerald-300 text-emerald-900 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5 stroke-[3]" />
                </button>
                <span className="text-sm font-black text-emerald-950 min-w-[20px] text-center">{singleWizardQty}</span>
                <button
                  type="button"
                  onClick={() => setSingleWizardQty((q) => q + 1)}
                  className="w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                </button>
              </div>
            </div>

            <div className="space-y-2 px-1">
              <Button
                className="w-full h-10 rounded-xl bg-[#006020] text-white font-black text-sm hover:bg-[#004d1a] transition-all shadow-md active:scale-95"
                onClick={() => handleFinishWizard('inteira', false, singleWizardQty)}
              >
                ✅ Sim, tem até 11 anos{singleWizardQty > 1 ? ` (${singleWizardQty})` : ''}
              </Button>
              <Button
                variant="outline"
                className="w-full h-auto rounded-xl border-2 border-amber-300 bg-amber-50 text-amber-900 font-black text-xs hover:bg-amber-100 hover:text-amber-900 transition-all leading-tight flex flex-col items-center justify-center py-2 active:scale-95 text-center whitespace-normal"
                onClick={() => {
                  setWizardType('adult');
                  setWizardStep(3);
                }}
              >
                <span className="flex items-center gap-1">❌ Não — Adicionar como Adulto</span>
                <span className="block text-[10px] font-semibold opacity-75 mt-0.5 leading-tight">Use as opções de adulto</span>
              </Button>
            </div>

            <div className="mx-1 bg-amber-100/50 border border-amber-200 rounded-xl px-3 py-2 text-[10px] text-amber-900 font-bold leading-snug">
              ⚠️ <span className="font-black">Importante:</span> Leve um documento (RG ou certidão) para comprovar a idade se solicitado.
            </div>

            <div className="flex justify-center pt-0.5">
              <Button
                variant="ghost"
                className="h-8 text-[11px] font-black uppercase text-muted-foreground hover:text-primary hover:bg-primary/5"
                onClick={() => setIsWizardOpen(false)}
              >
                ← Voltar
              </Button>
            </div>
          </motion.div>
        );
      }

      case 5: { // Proof required warning for professional categories
        const proofLabels: Record<string, { label: string; emoji: string; color: string; headerTitle?: string; docs: string | string[] }> = {
          solidaria: {
            label: 'Entrada Solidária',
            emoji: '❤️',
            color: 'text-amber-900',
            headerTitle: 'Doação por pessoa (em bom estado):',
            docs: [
              '🎁 Traga 1 opção POR PESSOA na entrada:',
              '✅ Alimentos não perecíveis (1kg por pessoa)',
              '✅ Roupas ou calçados (1 peça/par por pessoa)',
              '✅ Livros ou brinquedos (1 unid. por pessoa)',
              '🩸 Doador de sangue/medula (com carteirinha)'
            ]
          },
          professor: {
            label: 'Professor',
            emoji: '📚',
            color: 'text-blue-800',
            docs: [
              '📄 Documentos aceitos (basta 1):',
              '✅ Contracheque ou holerite recente (constando função docente)',
              '✅ Declaração da instituição de ensino privada (em papel timbrado e assinada)',
              '✅ Carteira funcional emitida pela instituição ou sindicato',
              '✅ Registro na Carteira de Trabalho (CTPS) na função de professor, junto a documento com foto'
            ]
          },
          estudante: {
            label: 'Estudante',
            emoji: '🎓',
            color: 'text-violet-800',
            docs: [
              '📄 Documentos aceitos (basta 1):',
              '✅ Carteirinha estudantil válida',
              '✅ Declaração de matrícula atualizada',
              '✅ Comprovante de matrícula ou boleto escolar vigente',
              '✅ Documento oficial da instituição de ensino com nome do aluno e período letivo'
            ]
          },
          servidor: {
            label: 'Servidor Público',
            emoji: '🏛️',
            color: 'text-emerald-800',
            docs: [
              '📄 Documentos aceitos (basta 1):',
              '✅ Carteira funcional de servidor público',
              '✅ Contracheque ou holerite recente',
              '✅ Declaração do órgão público (em papel timbrado e assinada)',
              '✅ Portaria de nomeação ou termo de posse'
            ]
          },
          doador: { label: 'Doador de Sangue/Medula', emoji: '🩸', color: 'text-red-800', docs: 'foto do comprovante de doação ou carteirinha de doador' },
          aniversariante: { label: 'Aniversariante do Dia', emoji: '🎂', color: 'text-amber-800', docs: 'RG ou documento com foto comprovando nascimento no dia da visita' },
        };
        const info = proofLabels[wizardData.category] || { label: 'Categoria', emoji: '📄', color: 'text-primary', docs: 'documento comprobatório' };
        const step5Prices = getEntryPricesForDate(entry.visitDate);
        const step5Half = step5Prices.is2027 ? step5Prices.half : getPrice('entry_half', step5Prices.half);
        return (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3 py-1 text-center">
            <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200 flex flex-col items-center gap-2.5">
              <span className="text-3xl leading-none">{info.emoji}</span>
              <div>
                <h4 className={`text-base font-black leading-tight ${info.color}`}>
                  {wizardData.category === 'aniversariante' ? 'Benefício de Gratuidade' : 'Benefício de Meia-Entrada'}
                </h4>
                <p className="text-xs text-muted-foreground font-bold mt-0.5">
                  {wizardData.category === 'aniversariante' ? 'Aniversariante do Dia — Grátis' : `${info.label} — ${formatCurrency(step5Half)}`}
                </p>
              </div>
              <div className="bg-amber-100/80 border border-amber-300 rounded-xl px-2.5 sm:px-3 py-2.5 text-[10px] sm:text-[11px] text-amber-950 font-bold leading-snug text-left w-full shadow-2xs">
                <div className="flex items-center gap-1.5 mb-1.5 text-amber-900">
                  <span className="text-xs shrink-0">⚠️</span>
                  <span className="font-black uppercase tracking-tight text-[9.5px] sm:text-[10px] whitespace-nowrap">
                    {info.headerTitle || 'Comprovação obrigatória na entrada:'}
                  </span>
                </div>
                {Array.isArray(info.docs) ? (
                  <div className="space-y-1">
                    {info.docs.map((line, idx) => (
                      <p
                        key={idx}
                        className={cn(
                          idx === 0 ? "mb-1 text-amber-900/85 font-black" : "pl-0.5",
                          wizardData.category === 'solidaria' && "whitespace-nowrap tracking-tighter sm:tracking-tight"
                        )}
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p>{info.docs}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-10 rounded-xl border-2 border-slate-200 text-[11px] font-black uppercase text-slate-700"
                onClick={() => setWizardStep(3)}
              >
                ← Voltar
              </Button>
              <Button
                type="button"
                className="flex-[1.6] h-10 rounded-xl bg-[#006020] text-white font-black text-xs uppercase tracking-wider hover:bg-[#004d1a] transition-all shadow-md"
                onClick={() => {
                  const catId = wizardData.category;
                  setAcknowledgedProofs((prev) => ({ ...prev, [catId]: true }));
                  handleAdjustWizardQty(catId, 1);
                  setWizardStep(3);
                }}
              >
                ✅ Entendido — Selecionar
              </Button>
            </div>
          </motion.div>
        );
      }

      case 4: {
        if (wizardData.isPCD) {
          return (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3 py-1 text-center">
              <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 flex flex-col items-center gap-2.5 shadow-xs">
                <div className="bg-[#0077b6] text-white p-2.5 rounded-full shadow-md">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="text-base font-black text-[#0077b6]">PCD / TEA Identificado</h4>
                  <p className="text-xs font-bold text-[#0077b6]/85 mt-1 leading-snug">
                    Entrada gratuita e <span className="underline">+1 acompanhante também grátis!</span>
                  </p>
                </div>
                <div className="bg-blue-100/80 border border-blue-200 rounded-xl px-3 py-2 text-[10px] text-[#0077b6] font-bold leading-snug">
                  ⚠️ Comprovação na entrada: <span className="font-black">laudo médico, carteirinha PCD/TEA ou documento comprobatório</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3 bg-blue-50/70 border border-blue-200 rounded-xl py-1.5 px-3">
                <span className="text-[11px] font-black text-[#0077b6] uppercase">Quantidade:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSingleWizardQty((q) => Math.max(1, q - 1))}
                    className="w-6 h-6 rounded-full bg-white border border-blue-300 text-[#0077b6] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                  <span className="text-sm font-black text-[#0077b6] min-w-[20px] text-center">{singleWizardQty}</span>
                  <button
                    type="button"
                    onClick={() => setSingleWizardQty((q) => q + 1)}
                    className="w-6 h-6 rounded-full bg-[#0077b6] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1 h-10 rounded-xl border-2 border-slate-200 text-[11px] font-black uppercase text-slate-700"
                  onClick={() => {
                    if (wizardType === 'pcd') {
                      setIsWizardOpen(false);
                      resetWizard();
                    } else {
                      setWizardStep(2);
                    }
                  }}
                >
                  ← Voltar
                </Button>
                <Button
                  onClick={() => handleFinishWizard(undefined, undefined, singleWizardQty)}
                  className="flex-[1.6] h-10 rounded-xl bg-[#0077b6] text-white font-black text-xs uppercase tracking-wider hover:bg-[#03045e] transition-all shadow-md"
                >
                  ✓ Adicionar{singleWizardQty > 1 ? ` (${singleWizardQty})` : ''}
                </Button>
              </div>
            </motion.div>
          );
        }

        const step4Prices = getEntryPricesForDate(entry.visitDate);
        const step4Half = step4Prices.is2027 ? step4Prices.half : getPrice('entry_half', step4Prices.half);
        const step4Full = step4Prices.is2027 ? step4Prices.full : getPrice('entry_full', step4Prices.full);

        return (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6 py-4">
            <div className="text-center">
              <Heart className="h-12 w-12 text-sun mx-auto mb-3 animate-pulse" />
              <h4 className="text-xl font-black text-primary">Deseja ativar a Ação Solidária?</h4>
              <p className="text-sm text-primary/60 font-bold px-4 leading-relaxed">Leve 1kg de alimento, livros, roupas ou brinquedos e pague apenas <span className="text-sun-dark font-black underline">{formatCurrency(step4Half)} (Meia-Entrada)</span>.</p>
            </div>

            <div className="space-y-3 mt-6">
              <Button
                className="w-full h-14 rounded-2xl bg-sun text-sun-dark font-black text-lg hover:bg-yellow-400 hover:text-sun-dark transition-all shadow-lg flex flex-col leading-tight py-2"
                onClick={() => handleFinishWizard(undefined, true)}
              >
                Sim, trará doação
                <span className="text-[10px] opacity-80 uppercase font-black">Pagar Meia-Entrada</span>
              </Button>
              <Button
                variant="outline"
                className="w-full h-14 rounded-2xl border-2 border-primary/20 text-lg font-black opacity-80 hover:opacity-100 hover:border-primary/40 transition-all flex flex-col leading-tight py-2"
                onClick={() => handleFinishWizard(undefined, false)}
              >
                Não, prefiro Inteira
                <span className="text-[10px] opacity-60 uppercase font-black">Pagar {formatCurrency(step4Full)}</span>
              </Button>
            </div>

            <div className="flex gap-2 mt-6">
              <Button
                variant="ghost"
                className="flex-1 text-xs font-black uppercase text-muted-foreground hover:text-primary hover:bg-primary/5 hover:underline transition-all"
                onClick={() => setWizardStep(3)}
              >
                ← Voltar
              </Button>
            </div>
          </motion.div>
        );
      }

      case 7: {
        return (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3 py-1 text-center">
            <div className="flex flex-col items-center gap-1">
              <span className="text-3xl leading-none">🧓</span>
              <h4 className="text-base font-black text-primary leading-tight">O participante tem 60 anos ou mais?</h4>
              <p className="text-xs text-muted-foreground font-bold leading-tight">Idosos acima de 60 anos têm entrada gratuita.</p>
            </div>

            <div className="flex items-center justify-center gap-3 bg-emerald-50/80 border border-emerald-200 rounded-xl py-1.5 px-3">
              <span className="text-[11px] font-black text-emerald-950 uppercase">Quantidade:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSingleWizardQty((q) => Math.max(1, q - 1))}
                  className="w-6 h-6 rounded-full bg-white border border-emerald-300 text-emerald-900 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5 stroke-[3]" />
                </button>
                <span className="text-sm font-black text-emerald-950 min-w-[20px] text-center">{singleWizardQty}</span>
                <button
                  type="button"
                  onClick={() => setSingleWizardQty((q) => q + 1)}
                  className="w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 h-10 rounded-xl border-2 border-slate-200 text-[11px] font-black uppercase text-slate-700"
                onClick={() => {
                  resetWizard();
                  setIsWizardOpen(false);
                }}
              >
                ← Voltar
              </Button>
              <Button
                className="flex-[1.6] h-10 rounded-xl bg-[#006020] text-white font-black text-xs uppercase tracking-wider hover:bg-[#004d1a] transition-all shadow-md"
                onClick={() => handleFinishWizard('inteira', false, singleWizardQty)}
              >
                ✓ Adicionar{singleWizardQty > 1 ? ` (${singleWizardQty})` : ''}
              </Button>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 text-[10px] text-blue-900 font-bold leading-snug">
              ⚠️ <span className="font-black text-blue-950">Importante:</span> Leve um documento com foto (RG ou CNH) para comprovar a idade se solicitado.
            </div>
          </motion.div>
        );
      }

      case 8: {
        return (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5 py-4 text-center">
            <div className="bg-amber-50/60 p-6 rounded-3xl border-2 border-amber-200 flex flex-col items-center gap-4">
              <span className="text-5xl">💵</span>
              <div>
                <h4 className="text-xl font-black text-amber-950">Pagamento no Balcão</h4>
                <p className="text-xs text-amber-900 font-bold mt-1 bg-amber-100/90 px-3 py-1 rounded-full border border-amber-300 inline-block">
                  Sem desconto online — Valor normal na bilheteria (R$ {getEntryPricesForDate(entry.visitDate).full} Inteira / R$ {getEntryPricesForDate(entry.visitDate).half} Solidária ou Meia)
                </p>
              </div>
              <div className="bg-white border border-amber-300 rounded-2xl px-5 py-4 text-xs text-amber-950 font-bold leading-relaxed text-left w-full shadow-sm">
                <div className="flex items-center gap-2 mb-2 text-amber-900">
                  <span className="text-sm">⚠️</span>
                  <span className="font-black uppercase tracking-tight">Regras do pagamento presencial:</span>
                </div>
                <ul className="space-y-2 ml-1 text-amber-950">
                  <li className="flex items-start gap-1.5">
                    <span className="font-bold">•</span>
                    <span><strong>Sem desconto na bilheteria:</strong> O desconto de 10% da reserva antecipada só é válido para o que for pago pelo site (aplicável a ambas as opções: Inteira R$ {getEntryPricesForDate(entry.visitDate).full} e Solidária/Meia R$ {getEntryPricesForDate(entry.visitDate).half}). Entradas pagas no balcão serão cobradas pelo valor normal correspondente, sem o desconto de 10%.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="font-bold">•</span>
                    <span><strong>Outros serviços:</strong> Se adicionar Quiosques, eles deverão ser pagos antecipadamente pelo site para que sua reserva do espaço seja garantida.</span>
                  </li>
                </ul>
              </div>
            </div>
            <div className="space-y-3">
              <Button
                className="w-full h-14 rounded-2xl bg-[#006020] text-white font-black text-base hover:bg-[#004d1a] transition-all shadow-lg"
                onClick={() => handleFinishWizard('balcao')}
              >
                ✅ Entendido — Adicionar Entrada no Balcão
              </Button>
              <Button
                variant="ghost"
                className="w-full text-xs font-black uppercase text-muted-foreground hover:text-primary hover:bg-primary/5 hover:underline transition-all"
                onClick={() => setWizardStep(3)}
              >
                ← Voltar
              </Button>
            </div>
          </motion.div>
        );
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className={cn(
        "bg-white/50 backdrop-blur-md rounded-[2.5rem] border border-white/60 p-4 sm:p-6 shadow-xl space-y-6",
        hideMainInfo && "bg-transparent backdrop-blur-none border-none shadow-none p-0"
      )}>
        {!hideTitle && (
          <div className="flex flex-col items-center justify-center gap-1 mb-2 border-b border-emerald-100 pb-4">
             <h2 className="font-sans font-semibold text-2xl text-primary text-center">
               Quem vai e Quando?
             </h2>
          </div>
        )}

        {/* Nome/Telefone + Escolha a Data (lado a lado no desktop) */}
        {!hideMainInfo && (
          <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch">
          <div className="bg-white text-slate-900 p-5 sm:p-6 rounded-[2rem] border-2 border-emerald-100 shadow-md flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg shrink-0">
                  <User className="h-4 w-4" />
                </span>
                <span className="text-xs font-black uppercase tracking-wider text-emerald-950 truncate">
                  WhatsApp para Contato & Voucher
                </span>
              </div>
              <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 shrink-0 whitespace-nowrap">
                Campo Obrigatório *
              </span>
            </div>

            <div className="space-y-2 flex-1 flex flex-col justify-center">
              <label className="text-[11px] font-black uppercase text-emerald-950 tracking-tight flex items-center gap-1.5">
                <span>📱</span> WhatsApp com DDD *
              </label>
              <Input
                placeholder="(00) 00000-0000"
                value={formatPhone(entry.phone || '')}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 11);
                  onUpdateEntry({ phone: val });
                }}
                className="bg-slate-50 border-2 border-slate-200 hover:border-emerald-400 focus-visible:border-emerald-600 focus-visible:ring-emerald-600 h-12 rounded-xl text-xs sm:text-sm font-bold text-slate-800 shadow-xs transition-all"
                maxLength={15}
                type="tel"
              />
              <p className="text-[11px] text-slate-500 font-medium">
                Nome completo e CPF serão solicitados apenas na etapa final de pagamento.
              </p>
            </div>
          </div>

          <div className="bg-white text-slate-900 p-5 sm:p-6 rounded-[2rem] border-2 border-emerald-100 shadow-md flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="p-1.5 bg-amber-100 text-amber-800 rounded-lg shrink-0">
                  <CalendarIcon className="h-4 w-4" />
                </span>
                <span className="text-xs font-black uppercase tracking-wider text-emerald-950 truncate">
                  Data da Visita no Balneário
                </span>
              </div>
              <span className="text-[10px] text-amber-800 font-bold bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 shrink-0 whitespace-nowrap">
                Sex, Sáb, Dom e Feriados
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 items-center flex-1">
              <div className="space-y-1">
                <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen} modal={false}>
                  <PopoverTrigger asChild>
                    {entry.visitDate ? (
                      <Button
                        variant="outline"
                        className="w-full h-12 justify-between px-4 font-sans font-black text-xs sm:text-sm rounded-xl border-2 border-amber-400 bg-emerald-950 text-white shadow-md hover:bg-emerald-900 hover:text-white transition-all uppercase tracking-tight group"
                      >
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="h-4 w-4 text-amber-400 group-hover:scale-110 transition-transform" />
                          <span>{format(entry.visitDate, "dd/MM/yyyy (EEEE)", { locale: ptBR })}</span>
                        </div>
                        <Badge className="bg-amber-400 text-slate-950 text-[9px] font-black uppercase tracking-wider px-2 py-0.5">
                          Mudar
                        </Badge>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        className="w-full h-12 justify-start px-4 font-sans font-black text-xs sm:text-sm rounded-xl border-2 border-emerald-500/80 bg-emerald-50 text-emerald-950 shadow-sm hover:border-amber-400 hover:bg-emerald-100 hover:text-emerald-950 transition-all uppercase tracking-tight group"
                        style={{ color: '#022c22' }}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-amber-600 animate-pulse group-hover:scale-110 transition-transform" />
                        <span className="font-black tracking-tight" style={{ color: '#022c22' }}>
                          Clique para escolher a data...
                        </span>
                      </Button>
                    )}
                  </PopoverTrigger>

                  <PopoverContent className="w-[310px] sm:w-[330px] max-w-[calc(100vw-32px)] p-0 rounded-3xl border-2 border-amber-400 bg-white shadow-2xl overflow-hidden" align="start">
                    {/* Header do Calendário */}
                    <div className="bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white p-3 sm:p-3.5 border-b border-amber-400/50">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="p-1.5 bg-amber-400 text-slate-950 rounded-lg">
                            <CalendarIcon className="w-4 h-4" />
                          </span>
                          <div>
                            <h5 className="font-sans font-black text-xs sm:text-sm text-white uppercase tracking-tight">
                              Calendário de Reservas
                            </h5>
                            <p className="text-[10px] text-emerald-200">
                              Balneário Família Lessa
                            </p>
                          </div>
                        </div>
                        <Badge className="bg-amber-400 text-slate-950 font-black text-[9px] uppercase px-2 py-0.5 shadow-sm">
                          10% OFF
                        </Badge>
                      </div>
                    </div>

                    {/* Componente Calendário */}
                    <div className="p-1 sm:p-2 bg-white text-slate-900 flex justify-center">
                      <CalendarUI
                        mode="single"
                        selected={entry.visitDate || undefined}
                        onSelect={(d) => {
                          if (d) {
                            const dayMap: Record<number, any> = { 0: 'domingo', 1: 'segunda', 2: 'terca', 3: 'quarta', 4: 'quinta', 5: 'sexta', 6: 'sabado' };
                            const dayOfWeek = dayMap[d.getDay()] || 'sexta';
                            const isBlockedForSolidario = isSolidariaBlockedForDate(d);
                            const datePrices = getEntryPricesForDate(d);
                            
                            // Se o novo dia não aceitar donativo (dom/feriado em 2026; qualquer dia exceto sexta não-feriado em 2027), converte solidária para inteira
                            let updatedAdults = entry.adults;
                            let updatedChildren = entry.children;
                            if (isBlockedForSolidario) {
                              const hadSolidario = entry.adults.some(a => a.takeDonation) || entry.children.some(c => c.takeDonation);
                              updatedAdults = entry.adults.map(a => a.takeDonation ? { ...a, takeDonation: false } : a);
                              updatedChildren = entry.children.map(c => c.takeDonation ? { ...c, takeDonation: false } : c);
                              if (hadSolidario) {
                                const isHoliday = isHolidayDate(d);
                                toast({
                                  title: datePrices.is2027
                                    ? "Regra de Donativo (2027)"
                                    : isHoliday
                                      ? "Feriado Selecionado"
                                      : "Regra de Domingo Aplicada",
                                  description: datePrices.is2027
                                    ? `A partir de 2027, donativos são aceitos somente às sextas-feiras (exceto feriados). Nesta data vale Inteira ${formatCurrency(datePrices.full)} ou meia legal. Seus ingressos foram ajustados automaticamente.`
                                    : isHoliday 
                                      ? `Em feriados não há modalidade Solidária (apenas Inteira ${formatCurrency(datePrices.full)} ou meia legal). Seus ingressos foram ajustados automaticamente.`
                                      : `Aos domingos não há modalidade Solidária (apenas Inteira ${formatCurrency(datePrices.full)} ou meia legal). Seus ingressos foram ajustados automaticamente.`,
                                  className: "bg-amber-600 border-amber-700 text-white font-bold"
                                });
                              }
                            }

                            onUpdateEntry({ 
                              visitDate: d, 
                              dayOfWeek,
                              adults: updatedAdults,
                              children: updatedChildren
                            });
                          }
                          setTimeout(() => setIsCalendarOpen(false), 50);
                        }}
                        disabled={(d) => {
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const dateStr = format(d, 'yyyy-MM-dd');
                          return d < today || !isOperatingDay(d) || blockedDates.includes(dateStr);
                        }}
                        className="p-1 pointer-events-auto"
                        locale={ptBR}
                      />
                    </div>

                    {/* Legenda Informativa no Rodapé do Calendário */}
                    <div className="bg-emerald-950 text-white p-2.5 sm:p-3 border-t border-emerald-800/80 space-y-1 text-[10px] font-bold">
                      {isDateIn2027OrLater(entry.visitDate) ? (
                        <>
                          <div className="flex items-start gap-1.5 text-emerald-300">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 mt-0.5" />
                            <span className="leading-tight">Sextas (exceto feriados): Meia Solidária (R$ 30) c/ donativo</span>
                          </div>
                          <div className="flex items-start gap-1.5 text-amber-300">
                            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0 mt-0.5" />
                            <span className="leading-tight">Sáb, Dom e Feriados: Inteira R$ 60 / Meia Legal R$ 30</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-start gap-1.5 text-emerald-300">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 mt-0.5" />
                            <span className="leading-tight">Sex e Sáb: Meia Solidária (R$ 25) c/ donativo</span>
                          </div>
                          <div className="flex items-start gap-1.5 text-amber-300">
                            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0 mt-0.5" />
                            <span className="leading-tight">Dom e Feriados: Inteira R$ 50 / Meia Legal R$ 25</span>
                          </div>
                        </>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={!entry.visitDate}
                  onClick={handleOpenAvailability}
                  className={cn(
                    "w-full h-12 px-2 sm:px-3 rounded-xl border-2 font-black text-[9.5px] sm:text-[10px] uppercase tracking-tight sm:tracking-wider transition-all whitespace-normal leading-tight text-center shadow-xs",
                    entry.visitDate 
                      ? "border-emerald-600 bg-emerald-700 hover:bg-emerald-800 text-white hover:text-amber-300 hover:border-amber-400" 
                      : "border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed"
                  )}
                >
                  <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 shrink-0" />
                  <span>Veja: Quiosques Disponíveis</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsHospedagemPricesOpen(true)}
                  className="w-full h-12 px-2 sm:px-3 rounded-xl border-2 border-amber-500 bg-amber-400 hover:bg-amber-300 text-emerald-950 hover:text-emerald-950 font-black text-[9.5px] sm:text-[10px] uppercase tracking-tight sm:tracking-wider transition-all whitespace-normal leading-tight text-center shadow-xs"
                >
                  <Ticket className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 shrink-0" />
                  <span>Valores de Hospedagem</span>
                </Button>
              </div>
            </div>

            <Dialog
              open={isHospedagemPricesOpen}
              onOpenChange={(open) => {
                setIsHospedagemPricesOpen(open);
                if (!open) setHospedagemZoom(1);
              }}
            >
              <DialogContent className="w-[96vw] sm:max-w-4xl rounded-3xl p-0 overflow-hidden border-2 border-amber-400 bg-white shadow-2xl max-h-[94dvh] flex flex-col">
                <div className="bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 px-4 py-3 sm:px-5 sm:py-3.5 pr-12 text-white flex items-center justify-between gap-2 shrink-0 border-b border-amber-400/50">
                  <DialogTitle className="text-xs sm:text-base font-black uppercase tracking-tight flex items-center gap-2 text-amber-300">
                    <Ticket className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                    <span>Tabela de Valores — Hospedagem em Chalés</span>
                  </DialogTitle>
                </div>

                {/* Barra de controles de Zoom */}
                <div className="bg-emerald-950/95 px-3 py-2 sm:px-4 border-b border-emerald-800/80 flex items-center justify-between gap-2 flex-wrap shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setHospedagemZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
                      disabled={hospedagemZoom <= 1}
                      className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white font-black text-xs flex items-center gap-1 transition-all cursor-pointer"
                      title="Diminuir zoom"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Diminuir</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setHospedagemZoom(1)}
                      className="h-8 px-2.5 rounded-lg bg-amber-400 text-emerald-950 font-black text-xs tabular-nums min-w-[54px] text-center cursor-pointer"
                      title="Resetar zoom para 100%"
                    >
                      {Math.round(hospedagemZoom * 100)}%
                    </button>

                    <button
                      type="button"
                      onClick={() => setHospedagemZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
                      disabled={hospedagemZoom >= 3}
                      className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-black text-xs flex items-center gap-1 transition-all cursor-pointer"
                      title="Ampliar zoom"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>Ampliar</span>
                    </button>

                    {hospedagemZoom > 1 && (
                      <button
                        type="button"
                        onClick={() => setHospedagemZoom(1)}
                        className="h-8 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 font-bold text-xs flex items-center gap-1 transition-all cursor-pointer"
                        title="Voltar ao tamanho normal"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-emerald-200 hidden md:inline">
                      Clique na imagem ou use pinça para dar zoom
                    </span>
                    <a
                      href="/images/tabela-hospedagem.jpg"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-100 hover:text-white font-bold text-[11px] flex items-center gap-1 transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Tela Cheia</span>
                    </a>
                  </div>
                </div>

                <div
                  className="p-2 sm:p-4 bg-emerald-50/40 overflow-auto flex-1"
                  style={{ touchAction: 'pan-x pan-y' }}
                  onTouchStart={(e) => {
                    if (e.touches.length === 2) {
                      const dx = e.touches[0].clientX - e.touches[1].clientX;
                      const dy = e.touches[0].clientY - e.touches[1].clientY;
                      pinchStartDistRef.current = Math.hypot(dx, dy);
                      pinchStartZoomRef.current = hospedagemZoom;
                    }
                  }}
                  onTouchMove={(e) => {
                    if (e.touches.length === 2 && pinchStartDistRef.current) {
                      const dx = e.touches[0].clientX - e.touches[1].clientX;
                      const dy = e.touches[0].clientY - e.touches[1].clientY;
                      const dist = Math.hypot(dx, dy);
                      const scaleFactor = dist / pinchStartDistRef.current;
                      const nextZoom = Math.min(3, Math.max(1, Number((pinchStartZoomRef.current * scaleFactor).toFixed(2))));
                      setHospedagemZoom(nextZoom);
                    }
                  }}
                  onTouchEnd={() => {
                    pinchStartDistRef.current = null;
                  }}
                >
                  <div className={cn("min-h-full flex", hospedagemZoom === 1 ? "items-center justify-center" : "items-start justify-start")}>
                    <img
                      src="/images/tabela-hospedagem.jpg"
                      alt="Tabela de Valores de Hospedagem - Chalés Balneário Lessa"
                      onClick={() => setHospedagemZoom((z) => (z === 1 ? 2 : 1))}
                      style={{
                        width: hospedagemZoom === 1 ? '100%' : `${hospedagemZoom * 100}%`,
                        maxWidth: hospedagemZoom === 1 ? '100%' : 'none',
                      }}
                      className={cn(
                        "h-auto rounded-2xl shadow-md transition-[width] duration-150 select-none",
                        hospedagemZoom === 1 ? "max-h-[74dvh] object-contain cursor-zoom-in" : "cursor-zoom-out"
                      )}
                      draggable={false}
                    />
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={isAvailabilityOpen} onOpenChange={setIsAvailabilityOpen}>
              <DialogContent 
                onPointerDownOutside={(e) => {
                  const originalTarget = (e as any).detail?.originalEvent?.target as HTMLElement | undefined;
                  if (
                    document.querySelector('[data-kiosk-portal="true"]') ||
                    (e.target instanceof HTMLElement && e.target.closest('[data-kiosk-portal="true"]')) ||
                    (originalTarget instanceof HTMLElement && originalTarget.closest('[data-kiosk-portal="true"]'))
                  ) {
                    e.preventDefault();
                  }
                }}
                onInteractOutside={(e) => {
                  if (document.querySelector('[data-kiosk-portal="true"]')) {
                    e.preventDefault();
                  }
                }}
                onFocusOutside={(e) => {
                  if (document.querySelector('[data-kiosk-portal="true"]')) {
                    e.preventDefault();
                  }
                }}
                onEscapeKeyDown={(e) => {
                  if (document.querySelector('[data-kiosk-portal="true"]')) {
                    e.preventDefault();
                  }
                }}
                className="w-[95vw] sm:max-w-2xl rounded-[2.5rem] p-0 overflow-hidden border-none shadow-2xl max-h-[95dvh] overflow-y-auto no-scrollbar"
              >
                <div className="bg-gradient-to-br from-emerald-600 to-teal-700 p-5 sm:p-6 text-white relative">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <DialogTitle className="text-xl sm:text-2xl font-black uppercase tracking-tight flex items-center gap-2.5">
                      <Home className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
                      <span className="whitespace-nowrap">Consulta de Quiosques</span>
                    </DialogTitle>
                    <KioskPhotoButton className="w-full sm:w-auto shrink-0 justify-center scale-95 sm:scale-100" />
                  </div>
                  <p className="text-emerald-50/80 text-[10px] sm:text-xs font-bold mt-2 sm:mt-1.5">
                    {entry.visitDate && format(entry.visitDate, "dd 'de' MMMM", { locale: ptBR })}
                  </p>
                </div>
                <div className="p-3 sm:p-6 space-y-4 bg-emerald-50/30 w-full max-w-full min-w-0 overflow-hidden">
                  <div className="bg-white/80 backdrop-blur-sm rounded-3xl border border-emerald-100 p-3 sm:p-5 shadow-inner w-full max-w-full min-w-0 overflow-hidden">
                     <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                           <MapPin className="h-4 w-4 text-emerald-600" />
                           <span className="text-[10px] font-black text-emerald-800/70 uppercase tracking-widest">Representação do Local</span>
                        </div>
                        {isFetchingKiosks && <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />}
                     </div>

                      <div className="grid grid-cols-4 gap-2 mb-3">
                        {KIOSK_MAP.filter(k => k.row === 'top').map(k => {
                           const isBooked = bookedKioskIds.includes(k.id);
                           const price = getPrice('kiosk_menor', 100);
                           return (
                             <div key={k.id} className={cn(
                               "h-14 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all duration-300 shadow-sm",
                               isBooked 
                                 ? "bg-rose-50 border-rose-200 text-rose-300 opacity-80" 
                                 : "bg-white border-emerald-500 hover:border-amber-500 hover:shadow-md text-emerald-700 hover:-translate-y-0.5"
                             )}>
                               <span className={cn("text-xs sm:text-base font-black", isBooked ? "text-rose-400/50" : "text-emerald-950")}>
                                 {String(k.id).padStart(2, '0')}
                               </span>
                               <span className={cn(
                                 "text-[6px] sm:text-[8px] font-black uppercase tracking-tighter",
                                 isBooked ? "text-rose-400" : "text-emerald-600"
                               )}>
                                 {isBooked ? 'Ocupado' : 'Livre'}
                               </span>
                               <span className={cn(
                                 "text-[8px] font-black tracking-tight",
                                 isBooked ? "text-rose-400/50" : "text-emerald-800"
                               )}>
                                 {formatCurrency(price).replace(',00', '')}
                               </span>
                             </div>
                           );
                         })}
                       </div>
                       
                       {KIOSK_MAP.filter(k => k.row === 'bottom').map(k => {
                         const isBooked = bookedKioskIds.includes(k.id);
                         const price = getPrice('kiosk_maior', 150);
                         return (
                           <div key={k.id} className={cn(
                             "w-full py-2 px-2.5 sm:px-4 rounded-xl border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 transition-all duration-300 mt-2",
                             isBooked 
                               ? "bg-rose-50 border-rose-200 text-rose-300 opacity-80" 
                               : "bg-white border-emerald-500 hover:border-amber-500 hover:shadow-md text-emerald-700 hover:-translate-y-0.5"
                           )}>
                              <div className="flex items-center gap-2">
                                <div className={cn(
                                  "w-8 h-8 rounded-lg flex items-center justify-center font-black text-base shrink-0",
                                  isBooked ? "bg-rose-100 text-rose-400" : "bg-emerald-100 text-emerald-900"
                                )}>
                                  {String(k.id).padStart(2, '0')}
                                </div>
                                <div className="flex flex-col">
                                  <span className={cn("text-[9px] sm:text-[10px] font-black uppercase tracking-wider", isBooked ? "text-rose-400" : "text-emerald-900")}>Quiosque Grande</span>
                                  <span className="text-[7px] sm:text-[8px] font-bold text-slate-400 uppercase">Capacidade: 20-25 pessoas</span>
                                </div>
                              </div>
                              <div className="flex flex-col items-end shrink-0 gap-0.5">
                                <Badge variant="outline" className={cn(
                                  "font-black text-[7px] sm:text-[8px] uppercase tracking-wider border px-2 py-0.5 rounded-full shrink-0",
                                  isBooked ? "bg-rose-100 border-rose-300 text-rose-700" : "bg-emerald-100 border-emerald-300 text-emerald-700"
                                )}>
                                  {isBooked ? 'Ocupado' : 'Livre'}
                                </Badge>
                                <span className={cn("text-[10px] font-black", isBooked ? "text-rose-400/50" : "text-emerald-800")}>
                                  {formatCurrency(price).replace(',00', '')}
                                </span>
                              </div>
                           </div>
                         );
                       })}
                    </div>

                    <div className="pt-3 border-t border-emerald-100 w-full max-w-full min-w-0 overflow-hidden">
                       <div className="flex items-center justify-between gap-2 mb-2">
                         <span className="text-[9px] font-black text-teal-700/80 uppercase tracking-widest">⛺ Quiosques Familiares — Até 5 pessoas</span>
                         <span className="animate-pulse text-[8px] font-black text-teal-600 flex items-center gap-0.5">
                           Arraste para o lado <span className="text-xs">➡️</span>
                         </span>
                       </div>
                       <div className="w-full max-w-full flex sm:grid sm:grid-cols-7 overflow-x-auto sm:overflow-x-visible gap-2 pb-2 sm:pb-0 snap-x scroll-smooth custom-scrollbar">
                         {KIOSK_MAP.filter(k => k.row === 'familiar').map(k => {
                           const isBooked = bookedKioskIds.includes(k.id);
                           const price = getPrice('kiosk_familiar', 75);
                           return (
                             <div key={k.id} className={cn(
                               "relative flex flex-col items-center justify-center p-1.5 rounded-lg border transition-all duration-300 shrink-0 sm:shrink snap-center min-w-[65px] sm:min-w-0 h-16 sm:h-18 w-auto sm:w-full",
                               isBooked 
                                 ? "bg-rose-50 border-rose-200 text-rose-300 opacity-80" 
                                 : "bg-teal-50/80 border-teal-400/50 hover:border-teal-500 hover:shadow-md text-teal-700 hover:-translate-y-0.5"
                             )}>
                                  <div className={cn(
                                    "w-7 h-7 sm:w-8 sm:h-8 rounded flex items-center justify-center font-black text-xs sm:text-sm mb-0.5",
                                    isBooked ? "bg-rose-100 text-rose-400" : "bg-teal-100 text-teal-900"
                                  )}>
                                    {String(k.id).padStart(2, '0')}
                                  </div>
                                <Badge variant="outline" className={cn(
                                  "font-black text-[6px] uppercase tracking-tighter border px-1.5 py-0.2 rounded-full",
                                  isBooked ? "bg-rose-100 border-rose-300 text-rose-700" : "bg-teal-100 border-teal-300 text-teal-700"
                                )}>
                                  {isBooked ? 'Ocupado' : 'Livre'}
                                </Badge>
                                <span className={cn("text-[8px] font-black mt-1", isBooked ? "text-rose-400/50" : "text-teal-800")}>
                                  {formatCurrency(price).replace(',00', '')}
                                </span>
                             </div>
                           );
                         })}
                       </div>
                    </div>
                </div>

                <DialogFooter className="p-4 sm:p-6 bg-slate-50 border-t border-slate-200">
                  <Button 
                    onClick={() => {
                      setIsAvailabilityOpen(false);
                      setTimeout(() => {
                        const el = document.getElementById("adicionar-pessoas-secao");
                        if (el) {
                          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                        toast({
                          title: "Próximo Passo",
                          description: "Adicione as Entradas (Adulto / Criança) abaixo para continuar o agendamento.",
                          className: "bg-emerald-600 border-emerald-700 text-white font-bold"
                        });
                      }, 400);
                    }}
                    className="w-full h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest shadow-xl shadow-emerald-200 transition-all active:scale-95 group"
                  >
                    <span>Continuar Agendamento</span>
                    <ArrowRight className="w-5 h-5 ml-3 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
          </div>

          {primaryAction ? (
            <div className="pt-2 flex flex-col sm:flex-row justify-center items-center gap-3">
              {primaryAction}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 pt-1">
              <a
                href="#video-balneario"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-emerald-950 hover:bg-emerald-900 text-amber-300 border border-amber-400/50 text-[11px] sm:text-xs font-bold shadow-sm transition-all whitespace-nowrap max-w-full"
              >
                <PlayCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">Conheça o Balneário e todas as atrações em 1 vídeo</span>
              </a>

              <div className="inline-flex items-center justify-center gap-1.5 sm:gap-2 bg-emerald-50 border border-emerald-200 px-3.5 sm:px-4 py-2 rounded-full shadow-xs max-w-full">
                <span className="text-xs sm:text-sm shrink-0">📍</span>
                <span className="text-emerald-950 font-black text-[10px] sm:text-xs uppercase tracking-wide text-center">
                  Aberto das 9h às 17h • Sextas, Sábados, Domingos e Feriados
                </span>
              </div>
            </div>
          )}
          </div>
        )}

        {!onlyMainInfo && (
        <div className="space-y-6 pt-2">
          <div className="flex flex-col gap-4">
            <div id="adicionar-pessoas-secao" className="flex items-center justify-between border-b-2 border-emerald-200/60 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-950 text-amber-400 border-2 border-amber-400 rounded-2xl shadow-sm shrink-0">
                  <Ticket className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-gliker text-xl sm:text-2xl text-emerald-950 leading-tight">
                    Entradas Day Use
                  </h4>
                  <p className="text-xs font-black text-emerald-800 uppercase tracking-widest">
                    {entry.visitDate ? format(entry.visitDate, "dd/MM/yyyy (EEEE)", { locale: ptBR }) : ''}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* ADULTO */}
              <button
                type="button"
                onClick={() => handleStartWizard('adult')}
                className="group relative rounded-xl bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white px-2.5 py-2.5 sm:px-3.5 sm:py-3 border-2 border-emerald-600/70 hover:border-amber-400 transition-all duration-200 flex items-center justify-between gap-1.5 sm:gap-2 shadow-md text-left hover:scale-[1.01] active:scale-[0.98]"
              >
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <span className="text-lg sm:text-2xl p-1 sm:p-1.5 bg-emerald-900/60 rounded-lg border border-emerald-700/60 group-hover:scale-105 transition-transform shrink-0">🎟️</span>
                  <div className="min-w-0 flex-1">
                    <span className="font-sans font-black text-[11px] sm:text-xs md:text-[13px] text-white group-hover:text-amber-300 transition-colors block uppercase tracking-tight whitespace-nowrap leading-tight">
                      Adulto (12 a 59 anos)
                    </span>
                    <span className="text-[9.5px] sm:text-[10px] text-emerald-200/90 font-medium block whitespace-nowrap leading-tight mt-0.5 truncate">
                      Inteira, Solidária ou Meia-Entrada
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center justify-center rounded-full bg-amber-400 group-hover:bg-amber-300 text-slate-950 text-[9px] sm:text-[10px] font-black uppercase px-2 py-0.5 shadow-sm shrink-0 transition-colors whitespace-nowrap">
                  A partir {formatCurrency(getEntryPricesForDate(entry.visitDate).half)}
                </span>
              </button>

              {/* CRIANÇA */}
              <button
                type="button"
                onClick={() => handleStartWizard('child')}
                className="group relative rounded-xl bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white px-2.5 py-2.5 sm:px-3.5 sm:py-3 border-2 border-emerald-600/70 hover:border-amber-400 transition-all duration-200 flex items-center justify-between gap-1.5 sm:gap-2 shadow-md text-left hover:scale-[1.01] active:scale-[0.98]"
              >
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <span className="text-lg sm:text-2xl p-1 sm:p-1.5 bg-emerald-900/60 rounded-lg border border-emerald-700/60 group-hover:scale-105 transition-transform shrink-0">👶</span>
                  <div className="min-w-0 flex-1">
                    <span className="font-sans font-black text-[11px] sm:text-xs md:text-[13px] text-white group-hover:text-amber-300 transition-colors block uppercase tracking-tight whitespace-nowrap leading-tight">
                      Lessa Kids (0 a 11 anos)
                    </span>
                    <span className="text-[9.5px] sm:text-[10px] text-emerald-200/90 font-medium block whitespace-nowrap leading-tight mt-0.5 truncate">
                      Entrada gratuita comprovada
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center justify-center rounded-full bg-emerald-400 group-hover:bg-emerald-300 text-slate-950 text-[9px] sm:text-[10px] font-black uppercase px-2 py-0.5 shadow-sm shrink-0 transition-colors whitespace-nowrap">
                  100% Grátis
                </span>
              </button>

              {/* IDOSO */}
              <button
                type="button"
                onClick={() => handleStartWizard('senior')}
                className="group relative rounded-xl bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white px-2.5 py-2.5 sm:px-3.5 sm:py-3 border-2 border-emerald-600/70 hover:border-amber-400 transition-all duration-200 flex items-center justify-between gap-1.5 sm:gap-2 shadow-md text-left hover:scale-[1.01] active:scale-[0.98]"
              >
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <span className="text-lg sm:text-2xl p-1 sm:p-1.5 bg-emerald-900/60 rounded-lg border border-emerald-700/60 group-hover:scale-105 transition-transform shrink-0">🧓</span>
                  <div className="min-w-0 flex-1">
                    <span className="font-sans font-black text-[11px] sm:text-xs md:text-[13px] text-white group-hover:text-amber-300 transition-colors block uppercase tracking-tight whitespace-nowrap leading-tight">
                      Lessa Vitalício (60+ anos)
                    </span>
                    <span className="text-[9.5px] sm:text-[10px] text-emerald-200/90 font-medium block whitespace-nowrap leading-tight mt-0.5 truncate">
                      Melhor Idade gratuita com RG
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center justify-center rounded-full bg-emerald-400 group-hover:bg-emerald-300 text-slate-950 text-[9px] sm:text-[10px] font-black uppercase px-2 py-0.5 shadow-sm shrink-0 transition-colors whitespace-nowrap">
                  100% Grátis
                </span>
              </button>

              {/* PCD & TEA */}
              <button
                type="button"
                onClick={() => handleStartWizard('pcd')}
                className="group relative rounded-xl bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white px-2.5 py-2.5 sm:px-3.5 sm:py-3 border-2 border-emerald-600/70 hover:border-amber-400 transition-all duration-200 flex items-center justify-between gap-1.5 sm:gap-2 shadow-md text-left hover:scale-[1.01] active:scale-[0.98]"
              >
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <span className="text-lg sm:text-2xl p-1 sm:p-1.5 bg-emerald-900/60 rounded-lg border border-emerald-700/60 group-hover:scale-105 transition-transform shrink-0">♿</span>
                  <div className="min-w-0 flex-1">
                    <span className="font-sans font-black text-[11px] sm:text-xs md:text-[13px] text-white group-hover:text-amber-300 transition-colors block uppercase tracking-tight whitespace-nowrap leading-tight">
                      Lessa Inclusão (PCD & TEA)
                    </span>
                    <span className="text-[9.5px] sm:text-[10px] text-emerald-200/90 font-medium block whitespace-nowrap leading-tight mt-0.5 truncate">
                      Acesso livre mediante laudo
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center justify-center rounded-full bg-emerald-400 group-hover:bg-emerald-300 text-slate-950 text-[9px] sm:text-[10px] font-black uppercase px-2 py-0.5 shadow-sm shrink-0 transition-colors whitespace-nowrap">
                  100% Grátis
                </span>
              </button>
            </div>

          </div>

          <div className="space-y-3">
            <h4 className="font-bold text-primary/60 text-xs uppercase tracking-widest pl-2">Lista de Acesso:</h4>

            {/* Adult Cards Ultra-Compact */}
            <AnimatePresence mode="popLayout">
              {entry.adults.map((adult, i) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -10 }}
                  key={`adult-${i}`}
                  className="bg-white/80 border border-primary/5 rounded-2xl px-3 py-2.5 shadow-sm hover:shadow-md transition-all group overflow-hidden"
                >
                  {/* Row 1: icon + name + badges */}
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="bg-primary/5 p-1.5 rounded-lg text-primary shrink-0">
                      {adult.isTeacher || adult.isStudent ? <GraduationCap className="h-3.5 w-3.5" /> :
                        adult.isServer ? <Briefcase className="h-3.5 w-3.5" /> :
                          adult.isBirthday ? <Gift className="h-3.5 w-3.5" /> :
                            adult.isPCD ? <Accessibility className="h-3.5 w-3.5" /> :
                              (adult as any).isBloodDonor ? <Heart className="h-3.5 w-3.5" /> :
                                adult.age >= 60 ? <UserPlus className="h-3.5 w-3.5" /> :
                                  <User className="h-3.5 w-3.5" />}
                    </div>
                    <span className="font-bold text-xs text-foreground truncate min-w-0 flex-1">
                      {adult.quantity && adult.quantity > 1 ? `${adult.quantity}× ` : ''}
                      {adult.isTeacher ? 'Prof. Pass' :
                        adult.isStudent ? 'Estudante Pass' :
                          adult.isServer ? 'Servidor Pass' :
                            (adult as any).isBloodDonor ? 'Doador de Sangue' :
                              adult.isBirthday ? 'Aniversariante' :
                                (adult.age >= 60 && adult.isPCD) ? 'Vitalício PCD' :
                                  adult.isPCD ? 'PCD & TEA' :
                                    adult.age >= 60 ? 'Lessa Vitalício' :
                                      adult.isMember ? 'Associado 👑' :
                                      adult.isCounterPayment ? (adult.quantity && adult.quantity > 1 ? 'Entradas no Balcão' : 'Entrada no Balcão') :
                                      adult.takeDonation ? 'Adulto Solidário' :
                                        'Adulto'}
                    </span>
                    {adult.isPCD && <span className="text-[7px] bg-whatsapp/20 text-whatsapp-dark px-1.5 py-0.5 rounded-full font-black uppercase shrink-0">♿</span>}
                    {(adult.isTeacher || adult.isStudent || adult.isServer || (adult as any).isBloodDonor) && <span className="text-[7px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-black shrink-0">½</span>}
                  </div>
                  {/* Row 2: price + stepper + delete */}
                  <div className="flex items-center justify-between mt-2 pl-7">
                    <span className={cn(
                      "font-black text-sm tabular-nums",
                      (adult.age >= 60 || adult.isPCD || adult.isBirthday || adult.isMember) ? "text-whatsapp-dark" : adult.isCounterPayment ? "text-amber-900" : "text-primary"
                    )}>
                      {(adult.age >= 60 || adult.isPCD || adult.isBirthday || adult.isMember)
                         ? (adult.isMember ? "ASSOC." : "GRÁTIS")
                         : adult.isCounterPayment
                         ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="bg-amber-100 text-amber-950 border border-amber-300 px-2 py-0.5 rounded-full text-[10px] font-black uppercase">BALCÃO</span>
                              <span className="text-[10px] text-amber-900/80 font-bold hidden sm:inline">(valor normal na bilheteria - sem desconto)</span>
                            </span>
                          )
                        : formatCurrency(getPersonPrice(adult, adult.age >= 60, isSolidariaBlockedForDate(entry.visitDate), getPrice, entry.visitDate) * (adult.quantity || 1))
                      }
                    </span>
                    <div className="flex items-center gap-1.5">
                      <QuantityStepper 
                        value={adult.quantity || 1}
                        onChange={(val) => onUpdateAdult(i, { quantity: val })}
                        min={1}
                        max={20}
                        size="sm"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onRemoveAdult(i)}
                        className="h-7 w-7 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Child Cards Ultra-Compact */}
            <AnimatePresence mode="popLayout">
              {entry.children.map((child, i) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -10 }}
                  key={`child-${i}`}
                  className="bg-white/80 border border-primary/5 rounded-2xl px-3 py-2.5 shadow-sm hover:shadow-md transition-all group overflow-hidden"
                >
                  {/* Row 1: icon + name + badges */}
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="bg-primary/5 p-1.5 rounded-lg text-primary shrink-0">
                      <Baby className="h-3.5 w-3.5" />
                    </div>
                    <span className="font-bold text-xs text-foreground truncate min-w-0 flex-1">
                      {child.quantity && child.quantity > 1 ? `${child.quantity}× ` : ''}
                      {child.isPCD && child.age <= 11 ? 'Kids PCD & TEA' :
                        child.isPCD ? 'PCD & TEA' :
                          'Lessa Kids'}
                    </span>
                    {child.isPCD && <span className="text-[7px] bg-whatsapp/20 text-whatsapp-dark px-1.5 py-0.5 rounded-full font-black shrink-0">♿</span>}
                    {child.isBirthday && <span className="text-[7px] bg-sun/20 text-sun-dark px-1.5 py-0.5 rounded-full font-black shrink-0">🎂</span>}
                  </div>
                  {/* Row 2: price + stepper + delete */}
                  <div className="flex items-center justify-between mt-2 pl-7">
                    <span className="font-black text-sm text-whatsapp-dark tabular-nums">GRÁTIS</span>
                    <div className="flex items-center gap-1.5">
                      <QuantityStepper 
                        value={child.quantity || 1}
                        onChange={(val) => onUpdateChild(i, { quantity: val })}
                        min={1}
                        max={20}
                        size="sm"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onRemoveChild(i)}
                        className="h-7 w-7 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {(entry.adults.length === 0 && entry.children.length === 0) && (
              <div className="h-4" />
            )}
          </div>
        </div>
        )}

        {/* Info Box (apenas na etapa de ingressos, removido da tela de início) */}
        {!onlyMainInfo && (
          <div className="bg-emerald-50 border border-emerald-100 rounded-[2rem] p-4 flex items-start gap-3 shadow-sm shadow-emerald-500/5">
            <div className="bg-emerald-100 p-1.5 rounded-full">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="text-[11px] font-bold text-emerald-800 leading-relaxed">
              {entry.dayOfWeek === 'domingo'
                ? `✅ DOMINGO: Valor único de ${formatCurrency(getEntryPricesForDate(entry.visitDate).full)} Inteira. PCD e TEA, Crianças, Idosos e Aniversariantes mantêm gratuidade. Professores, Estudantes e Servidores têm meia-entrada mediante comprovação.`
                : `✅ DICA POSITIVA: Traga 1kg de alimento, livro, brinquedo ou roupas em bom estado e pague apenas meia-Entrada (${formatCurrency(getEntryPricesForDate(entry.visitDate).half)}) nas sextas-feiras (exceto feriados) e ajude quem precisa!`}
            </p>
          </div>
        )}
      </div>

      {/* Simplified Guided Wizard Modal */}
      <Dialog open={isWizardOpen} onOpenChange={(open) => { if (!open) resetWizard(); setIsWizardOpen(open); }}>
        <DialogContent className="w-[calc(100vw-28px)] max-w-[360px] sm:max-w-[400px] bg-white rounded-2xl sm:rounded-3xl border-white shadow-2xl p-3 sm:p-4 overflow-x-hidden overflow-y-auto max-h-[90dvh]">
          <DialogHeader className="mb-0 top-0 bg-white z-20 pt-1 pb-1 border-b border-slate-100 sm:border-none">
            <div className="flex items-center justify-center relative">
              <DialogTitle className="text-base sm:text-lg font-bold text-center text-primary font-sans mt-0">
                {wizardType === 'pcd' ? 'Lessa Inclusão (PCD / TEA)' :
                  wizardType === 'senior' ? 'Lessa Vitalício (60+)' :
                    wizardType === 'child' ? 'Lessa Kids (0 a 11 anos)' :
                      'Já deixe suas entradas pagas'}
              </DialogTitle>
            </div>
            {wizardType === 'adult' && wizardStep === 3 && (
              <div className="mx-0.5 mt-1 mb-0 bg-blue-50/90 border border-blue-200/80 rounded-xl px-2.5 py-1.5 flex flex-col items-center justify-center gap-0.5 text-center shadow-xs">
                <p className="text-[10.5px] text-blue-900 font-bold leading-tight">
                  💡 <span className="font-black text-blue-950">10% OFF no site</span> em todas as entradas.
                </p>
                <p className="text-[10.5px] font-black text-red-600 leading-tight">
                  Pagar no Balcão não tem desconto.
                </p>
              </div>
            )}
          </DialogHeader>

          <div className="relative px-0.5 pb-1">
            <AnimatePresence mode="wait">
              {renderWizardStep()}
            </AnimatePresence>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
