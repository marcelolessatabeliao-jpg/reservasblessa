import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  getChaleInclusions,
  parseChaleMetadata,
  formatChaleIdsLabel,
  splitChaleUnitsFromMetadata
} from '@/lib/chale-voucher-utils';
import { 
  Home,
  DoorOpen,
  ShoppingBag, 
  CheckCircle2, 
  CheckCircle,
  XCircle, 
  Users, 
  Clock, 
  Calendar, 
  Search, 
  Filter,
  Coffee,
  Bed,
  Sparkles,
  Tent,
  Phone,
  UserCheck,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Info,
  Plus,
  Minus,
  Trash2,
  CalendarDays,
  X,
  Edit,
  FileCheck,
  StickyNote,
  QrCode,
  CreditCard,
  Share2,
  Check,
  RotateCcw,
  Paperclip,
  Copy,
  DollarSign,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Loader2,
  ExternalLink,
  Upload,
  Baby,
  ClipboardList,
  FileText,
  Eye,
  Lock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarUI } from '@/components/ui/calendar';
import { Label } from '@/components/ui/label';
import {
  formatCurrency,
  CHALE_UNITS,
  CHALE_PACKAGES,
  ChalePackageType,
  calculateStayPricing,
  calculateChaleTotal,
  calculateChaleGrossTotal,
  isChaleCheckInDay,
  isChaleCheckOutDay,
  QUAD_TIMES,
  KIOSK_INFO,
  QUAD_PRICES,
  QUAD_REGULAR_PRICES,
  QUAD_BLACK_FRIDAY_PRICES
} from '@/lib/booking-types';
import { AddItemsToBookingDialog } from './AddItemsToBookingDialog';
import { PaymentModal } from '@/components/booking/PaymentModal';
import { cn } from '@/lib/utils';
import { format, parseISO, addDays, differenceInCalendarDays } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { ptBR } from 'date-fns/locale';
import { TIMEZONE, getROTodayStr } from '@/utils/date-utils';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { getGlobalSetting, updateGlobalSetting, getChaleBlockedDatesMap, getBookedChaleIds, rescheduleReservation } from '@/lib/booking-service';
import {
  HarmoniaBookingEntry,
  HarmoniaOwnerRecord,
  HARMONIA_ADMIN_FEE_PCT,
  adminUpsertHarmoniaOwner,
  fetchHarmoniaBookings,
  fetchHarmoniaOwners,
  markHarmoniaPayoutPaid,
} from '@/lib/chale-owner-service';
import type { DateRange } from 'react-day-picker';
import html2canvas from 'html2canvas';

export interface ChaleReservation {
  id: string;
  chaleId: number;
  allChaleIds?: number[];
  chaletsCount?: number;
  chaleItemId?: string;
  orderHolderName?: string;
  guestName: string;
  phone: string;
  cpf?: string;
  checkInDate: string;  // 'yyyy-MM-dd'
  checkInTime: string;  // '15:00'
  checkOutDate: string; // 'yyyy-MM-dd'
  checkOutTime: string; // '12:00'
  packageTitle: string;
  packageType?: string;
  occupancyType: 'individual' | 'casal';
  adults: number;
  children: number;
  adultNames?: string[];
  childNames?: { name: string; ageLabel: string; ageGroup?: 'under11' | '12plus' }[];
  extraItems?: { name: string; quantity: number; price: number; timeSlot?: string }[];
  grossPrice?: number;
  discountAmount?: number;
  totalPrice: number;
  paymentMethod: string;
  status: 'paid' | 'pending' | 'cancelled';
  isCheckedIn: boolean;
  notes?: string;
  receiptUrl?: string | null;
  isOrder?: boolean;
  orderId?: string;
  confirmationCode?: string;
  last_voucher_sent_at?: string | null;
}

interface AdminChaleTabProps {
  orders?: any[];
  onRefresh?: () => void;
  onStatusChange?: (id: string, newStatus: string, isOrder: boolean) => Promise<void>;
  onAddNote?: (id: string, note: string, isOrder: boolean) => Promise<void>;
}

export function AdminChaleTab({ 
  orders = [], 
  onRefresh,
  onStatusChange,
  onAddNote 
}: AdminChaleTabProps) {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'todos' | 'disponivel' | 'indisponivel' | 'ocupado'>('todos');
  const [activeSubTab, setActiveSubTab] = useState<'mapa' | 'chales' | 'camping' | 'harmonia'>('mapa');
  const [harmoniaOwners, setHarmoniaOwners] = useState<HarmoniaOwnerRecord[]>([]);
  const [harmoniaBookings, setHarmoniaBookings] = useState<HarmoniaBookingEntry[]>([]);
  const [isLoadingHarmonia, setIsLoadingHarmonia] = useState(false);
  const [editingHarmoniaOwner, setEditingHarmoniaOwner] = useState<HarmoniaOwnerRecord | null>(null);
  const [isSavingHarmoniaOwner, setIsSavingHarmoniaOwner] = useState(false);

  const loadHarmoniaAdminData = async () => {
    setIsLoadingHarmonia(true);
    try {
      const owners = await fetchHarmoniaOwners();
      setHarmoniaOwners(owners);
      const bks = await fetchHarmoniaBookings(undefined, owners);
      setHarmoniaBookings(bks);
    } finally {
      setIsLoadingHarmonia(false);
    }
  };

  useEffect(() => {
    loadHarmoniaAdminData();
  }, []);

  const [pendingFocusTarget, setPendingFocusTarget] = useState<{
    search?: string;
    date?: string;
    bookingId?: string;
    chaleId?: number;
    openVoucher?: boolean;
  } | null>(null);

  // Permitir que navegações externas (ex: Agenda) filtrem diretamente o cliente, abram o mapa na data da reserva e abram o voucher
  useEffect(() => {
    const applyFocus = (detail: any) => {
      if (!detail) return;
      if (detail.date) {
        const cleanDate = String(detail.date).split('T')[0];
        if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
          setMapTargetDate(new Date(`${cleanDate}T12:00:00`));
        }
      }
      if (detail.search !== undefined) {
        setSearchTerm(detail.search);
        setActiveSubTab(detail.date ? 'mapa' : 'chales');
      }
      if (detail.openVoucher || detail.bookingId || detail.search) {
        setPendingFocusTarget({
          search: detail.search,
          date: detail.date ? String(detail.date).split('T')[0] : undefined,
          bookingId: detail.bookingId,
          chaleId: detail.chaleId ? Number(detail.chaleId) : undefined,
          openVoucher: Boolean(detail.openVoucher),
        });
      }
    };

    try {
      const rawPending = sessionStorage.getItem('admin_pending_chale_focus');
      if (rawPending) {
        sessionStorage.removeItem('admin_pending_chale_focus');
        applyFocus(JSON.parse(rawPending));
      }
    } catch {}

    const handleFilterChales = (e: any) => {
      try {
        sessionStorage.removeItem('admin_pending_chale_focus');
      } catch {}
      applyFocus(e?.detail);
    };
    window.addEventListener('admin:filter-chales', handleFilterChales);
    return () => window.removeEventListener('admin:filter-chales', handleFilterChales);
  }, []);

  // Marcação imediata (otimista) de voucher enviado por chalé, até o próximo refresh do banco
  const [voucherSentOverrides, setVoucherSentOverrides] = useState<Record<string, string>>({});

  // RESERVAS MANUAIS SALVAS LOCALMENTE
  const [localReservations, setLocalReservations] = useState<ChaleReservation[]>(() => {
    try {
      const saved = localStorage.getItem('lessa_admin_chale_reservations_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      
      return [
        {
          id: 'res-default-1',
          chaleId: 1,
          guestName: 'Carlos Oliveira',
          phone: '(69) 99341-2290',
          cpf: '123.456.789-00',
          checkInDate: '2026-11-06',
          checkInTime: '15:00',
          checkOutDate: '2026-11-08',
          checkOutTime: '12:00',
          packageTitle: 'Combo 2 Noites — Sex a Dom (10% OFF)',
          packageType: 'combo-2n-sex-dom',
          occupancyType: 'casal',
          adults: 2,
          children: 1,
          adultNames: ['Carlos Oliveira (Titular)', 'Fernanda Oliveira (Acompanhante)'],
          childNames: [{ name: 'Lucas Oliveira (8 anos)', ageLabel: 'Até 11 anos • Filho(a) Hóspede', ageGroup: 'under11' }],
          extraItems: [
            { name: 'Quiosque 02 (Churrasqueira, Pia e Grelha)', quantity: 1, price: 90.00 },
            { name: 'Passeio de Quadriciclo — De Dupla', quantity: 1, price: 175.50, timeSlot: '10:00' }
          ],
          totalPrice: 1174.50,
          paymentMethod: 'PIX',
          status: 'paid',
          isCheckedIn: true,
          confirmationCode: 'CHA-8931',
          notes: 'Reserva online - 10% OFF aplicado. Day use de domingo incluso até 17h (saída chalé 12h).'
        }
      ];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('lessa_admin_chale_reservations_v2', JSON.stringify(localReservations));
    } catch (err) {
      console.error('Erro ao salvar reservas de chalé:', err);
    }
  }, [localReservations]);

  // Status de bloqueio manual (Manutenção: amarelo) - Default: Chalé 06 e Vidros 07 a 12 indisponíveis
  const [manualStatuses, setManualStatuses] = useState<Record<number, 'disponivel' | 'indisponivel'>>(() => {
    try {
      const saved = localStorage.getItem('lessa_admin_chale_statuses_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
      return {
        7: 'indisponivel',
        8: 'indisponivel',
        9: 'indisponivel',
        10: 'indisponivel',
        11: 'indisponivel',
        12: 'indisponivel'
      };
    } catch {
      return {
        7: 'indisponivel',
        8: 'indisponivel',
        9: 'indisponivel',
        10: 'indisponivel',
        11: 'indisponivel',
        12: 'indisponivel'
      };
    }
  });

  // Ocupação indeterminada (ex: Chalé 06 com hóspede de permanência indeterminada - só desocupa ao clicar em Desocupar)
  const [indeterminateOccupiedIds, setIndeterminateOccupiedIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('lessa_admin_chale_indeterminate_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.map(Number).filter((n) => !isNaN(n));
      }
    } catch {}
    return [6];
  });

  useEffect(() => {
    try {
      localStorage.setItem('lessa_admin_chale_indeterminate_v1', JSON.stringify(indeterminateOccupiedIds));
    } catch {}
  }, [indeterminateOccupiedIds]);

  useEffect(() => {
    let active = true;
    getGlobalSetting('indeterminate_occupied_chale_ids', null).then((remoteIds) => {
      if (!active) return;
      if (Array.isArray(remoteIds)) {
        setIndeterminateOccupiedIds(remoteIds.map(Number).filter((n) => !isNaN(n)));
      } else {
        updateGlobalSetting('indeterminate_occupied_chale_ids', indeterminateOccupiedIds);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('lessa_admin_chale_statuses_v2', JSON.stringify(manualStatuses));
    } catch (err) {
      console.error('Erro ao salvar statuses de chalé:', err);
    }
  }, [manualStatuses]);

  // Sincronizar bloqueios de manutenção com Supabase (site_settings -> disabled_chale_ids)
  useEffect(() => {
    let active = true;
    getGlobalSetting('disabled_chale_ids', null).then((remoteDisabled) => {
      if (!active) return;
      if (Array.isArray(remoteDisabled)) {
        const disabledSet = new Set(remoteDisabled.map(Number).filter((n) => !isNaN(n)));
        const synced: Record<number, 'disponivel' | 'indisponivel'> = {};
        CHALE_UNITS.forEach((unit) => {
          synced[unit.id] = disabledSet.has(unit.id) ? 'indisponivel' : 'disponivel';
        });
        setManualStatuses(synced);
      } else {
        const currentDisabled = Object.entries(manualStatuses)
          .filter(([, status]) => status === 'indisponivel')
          .map(([id]) => Number(id))
          .filter((n) => !isNaN(n));
        updateGlobalSetting('disabled_chale_ids', currentDisabled);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Datas e períodos específicos bloqueados por chalé (sincronizado com site_settings -> chale_blocked_dates)
  const [chaleBlockedDatesMap, setChaleBlockedDatesMap] = useState<Record<number, string[]>>(() => {
    try {
      const saved = localStorage.getItem('lessa_admin_chale_blocked_dates_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });
  const [calendarModalChaleId, setCalendarModalChaleId] = useState<number | null>(null);
  const [calendarSelectMode, setCalendarSelectMode] = useState<'multiple' | 'range'>('multiple');
  const [rangeSelection, setRangeSelection] = useState<DateRange | undefined>(undefined);
  const [isSavingBlockedDates, setIsSavingBlockedDates] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('lessa_admin_chale_blocked_dates_v1', JSON.stringify(chaleBlockedDatesMap));
    } catch {}
  }, [chaleBlockedDatesMap]);

  useEffect(() => {
    let active = true;
    getChaleBlockedDatesMap().then((remoteMap) => {
      if (!active) return;
      if (remoteMap && typeof remoteMap === 'object') {
        setChaleBlockedDatesMap(remoteMap);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Edição de notas inline
  const [editingNoteChaleId, setEditingNoteChaleId] = useState<number | null>(null);
  const [currentNoteText, setCurrentNoteText] = useState('');

  // Modal: Nova Reserva / Alterar Reserva
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingResId, setEditingResId] = useState<string | null>(null);
  const [selectedOriginalReservation, setSelectedOriginalReservation] = useState<ChaleReservation | null>(null);
  const [modalTab, setModalTab] = useState<'original' | 'edit'>('original');
  const [isChaleLocked, setIsChaleLocked] = useState(false);

  // Form Fields
  const [formChaleId, setFormChaleId] = useState<number>(1);
  const [formGuestName, setFormGuestName] = useState('');
  const [formAdult2Name, setFormAdult2Name] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formCpf, setFormCpf] = useState('');
  const [formCheckInDate, setFormCheckInDate] = useState('2026-11-06');
  const [formCheckInTime, setFormCheckInTime] = useState('15:00');
  const [formCheckOutDate, setFormCheckOutDate] = useState('2026-11-08');
  const [formCheckOutTime, setFormCheckOutTime] = useState('12:00');
  const [formOccupancyType, setFormOccupancyType] = useState<'casal' | 'individual'>('casal');
  const [formPackageType, setFormPackageType] = useState<ChalePackageType | 'custom'>('combo-2n-sex-dom');
  const [formKids, setFormKids] = useState<{ name: string; ageGroup: 'under11' | '12plus' }[]>([]);
  const [formApplySiteDiscount, setFormApplySiteDiscount] = useState<boolean>(true);
  const [formCustomPriceOverride, setFormCustomPriceOverride] = useState<number | null>(null);
  const [formPaymentMethod, setFormPaymentMethod] = useState('PIX');
  const [formInstallments, setFormInstallments] = useState(1);
  const [formPaymentStatus, setFormPaymentStatus] = useState<'paid' | 'pending'>('paid');
  const [formNotes, setFormNotes] = useState('');

  // Disponibilidade em tempo real dos chalés para as datas selecionadas no modal interno
  const [modalBookedChaleIds, setModalBookedChaleIds] = useState<number[]>([]);
  const [modalCheckingAvailability, setModalCheckingAvailability] = useState(false);

  // Calendários Popover dentro do Modal
  const [isInCalendarOpen, setIsInCalendarOpen] = useState(false);
  const [isOutCalendarOpen, setIsOutCalendarOpen] = useState(false);

  useEffect(() => {
    if (!isModalOpen || !formCheckInDate) return;
    let active = true;
    const excludeOrderId = isEditing
      ? (selectedOriginalReservation?.orderId || (editingResId?.includes('__ch') ? editingResId.split('__ch')[0] : editingResId) || null)
      : null;

    setModalCheckingAvailability(true);
    getBookedChaleIds(formCheckInDate, formCheckOutDate || formCheckInDate, excludeOrderId)
      .then((remoteBooked) => {
        if (!active) return;
        const blockedSet = new Set<number>(remoteBooked);

        // Incluir também bloqueios manuais e reservas locais sobrepostas
        Object.entries(manualStatuses).forEach(([idStr, st]) => {
          if (st === 'indisponivel') {
            const idNum = Number(idStr);
            if (!isNaN(idNum)) blockedSet.add(idNum);
          }
        });

        const reqIn = formCheckInDate;
        const reqOut = formCheckOutDate || formCheckInDate;
        localReservations.forEach((r) => {
          if (r.status === 'cancelled') return;
          if (isEditing && editingResId && (r.id === editingResId || (excludeOrderId && r.orderId === excludeOrderId))) return;
          const rIn = (r.checkInDate || '').split('T')[0];
          const rOut = (r.checkOutDate || rIn).split('T')[0];
          if (!rIn) return;
          const overlaps =
            rIn === rOut
              ? (reqIn === reqOut ? rIn === reqIn : (rIn >= reqIn && rIn < reqOut))
              : (reqIn === reqOut ? (reqIn >= rIn && reqIn < rOut) : (rIn < reqOut && rOut > reqIn));
          if (overlaps) {
            if (Array.isArray(r.allChaleIds) && r.allChaleIds.length > 0) {
              r.allChaleIds.forEach((id) => blockedSet.add(Number(id)));
            } else if (r.chaleId) {
              blockedSet.add(Number(r.chaleId));
            }
          }
        });

        const finalBooked = Array.from(blockedSet);
        setModalBookedChaleIds(finalBooked);

        // Em nova reserva sem chalé travado, se o chalé selecionado estiver ocupado, muda automaticamente para o primeiro livre
        if (!isEditing && !isChaleLocked && blockedSet.has(formChaleId)) {
          const firstAvailable = CHALE_UNITS.find((u) => !blockedSet.has(u.id));
          if (firstAvailable) {
            setFormChaleId(firstAvailable.id);
          }
        }
      })
      .finally(() => {
        if (active) setModalCheckingAvailability(false);
      });

    return () => {
      active = false;
    };
  }, [isModalOpen, formCheckInDate, formCheckOutDate, isEditing, editingResId, selectedOriginalReservation, manualStatuses, localReservations, isChaleLocked]);

  // Adição de Serviços Extras na Reserva Interna
  const [extraKioskType, setExtraKioskType] = useState<'none' | 'familiar' | 'menor' | 'maior'>('none');
  const [extraKioskNumber, setExtraKioskNumber] = useState<number>(1);
  const [extraQuadType, setExtraQuadType] = useState<'none' | 'individual' | 'dupla'>('none');
  const [extraQuadTime, setExtraQuadTime] = useState<string>('10:00');
  const [extraQuadQty, setExtraQuadQty] = useState<number>(1);
  const [extraQuadPriceMode, setExtraQuadPriceMode] = useState<'regular' | 'black'>('regular');
  const [extraPescaQty, setExtraPescaQty] = useState<number>(0);
  const [extraSabaoQty, setExtraSabaoQty] = useState<number>(0);

  // PaymentModal para gerar QR Code PIX ou Cartão diretamente pela reserva interna
  const [adminPaymentData, setAdminPaymentData] = useState<{
    open: boolean;
    orderId: string;
    name: string;
    phone: string;
    cpf: string;
    totalAmount: number;
    initialMethod: 'PIX' | 'CREDIT_CARD';
    initialInstallments?: number;
    chaleId: number;
  } | null>(null);
  const [generatingPayment, setGeneratingPayment] = useState(false);

  // Modal: Reagendar Rápido
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [rescheduleRes, setRescheduleRes] = useState<ChaleReservation | null>(null);
  const [rescheduleChaleId, setRescheduleChaleId] = useState<number | null>(null);
  const [rescheduleInDate, setRescheduleInDate] = useState('');
  const [rescheduleOutDate, setRescheduleOutDate] = useState('');
  const [isSavingReschedule, setIsSavingReschedule] = useState(false);

  // Modal: Gerador de Imagem do Voucher
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [voucherRes, setVoucherRes] = useState<ChaleReservation | null>(null);
  const [voucherImageGenerated, setVoucherImageGenerated] = useState<string | null>(null);
  const [isGeneratingVoucherImage, setIsGeneratingVoucherImage] = useState(false);
  const voucherPrintRef = useRef<HTMLDivElement>(null);

  // Modal: Adicionar Itens / Produtos e Serviços manualmente à reserva
  const [isAddItemsOpen, setIsAddItemsOpen] = useState(false);
  const [addItemsBooking, setAddItemsBooking] = useState<any>(null);

  // Modal: Gerenciador de Anexos / Comprovantes
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [receiptRes, setReceiptRes] = useState<ChaleReservation | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Datas de referência (Quinta, Sexta, Sábado, Domingo, Segunda) para os pacotes do modal
  const refWeekendDates = useMemo(() => {
    const base = formCheckInDate ? new Date(`${formCheckInDate}T12:00:00`) : new Date();
    const validBase = isNaN(base.getTime()) ? new Date() : base;
    const day = validBase.getDay();
    let thursday = new Date(validBase);
    if (day === 4) {
      // quinta
    } else if (day === 5) {
      thursday = addDays(validBase, -1);
    } else if (day === 6) {
      thursday = addDays(validBase, -2);
    } else if (day === 0) {
      thursday = addDays(validBase, -3);
    } else if (day === 1) {
      thursday = addDays(validBase, -4);
    } else {
      const diff = (4 - day + 7) % 7;
      thursday = addDays(validBase, diff);
    }
    return {
      thursday,
      friday: addDays(thursday, 1),
      saturday: addDays(thursday, 2),
      sunday: addDays(thursday, 3),
      monday: addDays(thursday, 4),
    };
  }, [formCheckInDate]);

  // Motor automático de cálculo de valores da reserva interna
  const modalStayPricing = useMemo(() => {
    const inDate = formCheckInDate ? new Date(`${formCheckInDate}T12:00:00`) : null;
    const outDate = formCheckOutDate ? new Date(`${formCheckOutDate}T12:00:00`) : null;
    return calculateStayPricing(inDate, outDate);
  }, [formCheckInDate, formCheckOutDate]);

  const modalPricingBreakdown = useMemo(() => {
    const inDate = formCheckInDate ? new Date(`${formCheckInDate}T12:00:00`) : null;
    const outDate = formCheckOutDate ? new Date(`${formCheckOutDate}T12:00:00`) : null;
    const pkgType: ChalePackageType = formPackageType === 'custom' ? 'combo-2n-sex-dom' : formPackageType;
    const adultsCount = formOccupancyType === 'casal' ? 2 : 1;
    const kidsAges = formKids.map(k => k.ageGroup);

    const chaleGross = calculateChaleGrossTotal(
      pkgType,
      adultsCount,
      kidsAges.length,
      1,
      inDate,
      outDate,
      { [formChaleId]: formOccupancyType },
      [formChaleId],
      kidsAges
    );

    const chaleComboOrTable = calculateChaleTotal(
      pkgType,
      adultsCount,
      kidsAges.length,
      undefined,
      true,
      1,
      inDate,
      outDate,
      { [formChaleId]: formOccupancyType },
      [formChaleId],
      kidsAges
    );

    // Se for diária avulsa (1 noite) e o desconto online de 10% estiver ativo, aplica 10% OFF sobre a diária avulsa também
    const isSingleNight = modalStayPricing.nightsCount === 1;
    const chaleFinal = formApplySiteDiscount
      ? (isSingleNight ? Math.round(chaleGross * 0.90 * 100) / 100 : chaleComboOrTable)
      : chaleGross;

    // Serviços extras
    const discountFactor = formApplySiteDiscount ? 0.90 : 1.0;
    const kioskGross = extraKioskType !== 'none' ? KIOSK_INFO[extraKioskType].price : 0;
    const kioskNet = Math.round(kioskGross * discountFactor * 100) / 100;

    const activeQuadTable = extraQuadPriceMode === 'black' ? QUAD_BLACK_FRIDAY_PRICES : QUAD_REGULAR_PRICES;
    const quadGross = extraQuadType !== 'none' ? activeQuadTable[extraQuadType] * extraQuadQty : 0;
    const quadNet = extraQuadPriceMode === 'black'
      ? quadGross
      : Math.round(quadGross * discountFactor * 100) / 100;

    const pescaGross = extraPescaQty * 20;
    const pescaNet = Math.round(pescaGross * discountFactor * 100) / 100;

    const sabaoGross = extraSabaoQty * 10;
    const sabaoNet = Math.round(sabaoGross * discountFactor * 100) / 100;

    const extrasGross = kioskGross + quadGross + pescaGross + sabaoGross;
    const extrasNet = kioskNet + quadNet + pescaNet + sabaoNet;

    const grandGross = chaleGross + extrasGross;
    const calculatedGrandTotal = Math.round((chaleFinal + extrasNet) * 100) / 100;
    const finalTotal = formCustomPriceOverride !== null ? formCustomPriceOverride : calculatedGrandTotal;

    return {
      chaleGross,
      chaleFinal,
      kioskGross,
      kioskNet,
      quadGross,
      quadNet,
      pescaGross,
      pescaNet,
      sabaoGross,
      sabaoNet,
      extrasGross,
      extrasNet,
      grandGross,
      calculatedGrandTotal,
      finalTotal
    };
  }, [
    formCheckInDate,
    formCheckOutDate,
    formPackageType,
    formOccupancyType,
    formKids,
    formChaleId,
    formApplySiteDiscount,
    formCustomPriceOverride,
    modalStayPricing.nightsCount,
    extraKioskType,
    extraQuadType,
    extraQuadQty,
    extraQuadPriceMode,
    extraPescaQty,
    extraSabaoQty
  ]);

  // Aplicar pacote comercial e atualizar datas/horários automaticamente
  const handleSelectPackagePreset = (pkg: ChalePackageType | 'custom') => {
    setFormPackageType(pkg);
    setFormCustomPriceOverride(null);
    if (pkg === 'custom') return;

    const { thursday, friday, saturday, sunday, monday } = refWeekendDates;
    let inD = friday;
    let outD = sunday;
    let inTime = '15:00';

    if (pkg === 'combo-2n-sex-dom') {
      inD = friday; outD = sunday; inTime = '15:00';
    } else if (pkg === 'combo-2n-qui-sab') {
      inD = thursday; outD = saturday; inTime = '15:00';
    } else if (pkg === 'combo-2n-sab-seg') {
      inD = saturday; outD = monday; inTime = '15:00';
    } else if (pkg === 'combo-3n-qui-dom') {
      inD = thursday; outD = sunday; inTime = '15:00';
    } else if (pkg === 'combo-3n-sex-seg') {
      inD = friday; outD = monday; inTime = '15:00';
    } else if (pkg === 'combo-4n-qui-seg') {
      inD = thursday; outD = monday; inTime = '15:00';
    } else if (pkg === 'diaria-qui-sex') {
      inD = thursday; outD = friday; inTime = '15:00';
    } else if (pkg === 'diaria-sex-sab') {
      inD = friday; outD = saturday; inTime = '15:00';
    } else if (pkg === 'diaria-sab-dom') {
      inD = saturday; outD = sunday; inTime = '15:00';
    } else if (pkg === 'diaria-dom-seg') {
      inD = sunday; outD = monday; inTime = '15:00';
    }

    setFormCheckInDate(format(inD, 'yyyy-MM-dd'));
    setFormCheckOutDate(format(outD, 'yyyy-MM-dd'));
    setFormCheckInTime(inTime);
    setFormCheckOutTime('12:00');
  };

  // Atualizar data de entrada pelo calendário do modal
  const handleModalSelectCheckIn = (d: Date) => {
    const day = d.getDay();
    const inStr = format(d, 'yyyy-MM-dd');
    setFormCheckInDate(inStr);
    setFormCheckInTime('15:00');
    setFormCheckOutTime('12:00');
    setFormCustomPriceOverride(null);

    let outDate = addDays(d, 2);
    let nextPkg: ChalePackageType = 'combo-2n-sex-dom';
    if (day === 4) {
      outDate = addDays(d, 3);
      nextPkg = 'combo-3n-qui-dom';
    } else if (day === 5) {
      outDate = addDays(d, 2);
      nextPkg = 'combo-2n-sex-dom';
    } else if (day === 6) {
      outDate = addDays(d, 1);
      nextPkg = 'diaria-sab-dom';
    } else if (day === 0) {
      outDate = addDays(d, 1);
      nextPkg = 'diaria-dom-seg';
    }
    setFormCheckOutDate(format(outDate, 'yyyy-MM-dd'));
    setFormPackageType(nextPkg);
    setIsInCalendarOpen(false);
  };

  // Atualizar data de saída pelo calendário do modal
  const handleModalSelectCheckOut = (d: Date) => {
    const inDate = formCheckInDate ? new Date(`${formCheckInDate}T12:00:00`) : new Date();
    let validOut = d <= inDate ? addDays(inDate, 1) : d;
    setFormCheckOutDate(format(validOut, 'yyyy-MM-dd'));
    setFormCheckOutTime('12:00');
    setFormCustomPriceOverride(null);

    const inDay = inDate.getDay();
    const outDay = validOut.getDay();
    const diffNights = Math.round(Math.abs(validOut.getTime() - inDate.getTime()) / (1000 * 60 * 60 * 24));

    let nextPkg: ChalePackageType = 'combo-2n-sex-dom';
    if (inDay === 5 && outDay === 0 && diffNights === 2) nextPkg = 'combo-2n-sex-dom';
    else if (inDay === 4 && outDay === 6 && diffNights === 2) nextPkg = 'combo-2n-qui-sab';
    else if (inDay === 6 && outDay === 1 && diffNights === 2) nextPkg = 'combo-2n-sab-seg';
    else if (inDay === 4 && outDay === 0 && diffNights === 3) nextPkg = 'combo-3n-qui-dom';
    else if (inDay === 5 && outDay === 1 && diffNights === 3) nextPkg = 'combo-3n-sex-seg';
    else if (inDay === 4 && outDay === 1 && diffNights === 4) nextPkg = 'combo-4n-qui-seg';
    else if (inDay === 4 && outDay === 5 && diffNights === 1) nextPkg = 'diaria-qui-sex';
    else if (inDay === 5 && outDay === 6 && diffNights === 1) nextPkg = 'diaria-sex-sab';
    else if (inDay === 6 && outDay === 0 && diffNights === 1) nextPkg = 'diaria-sab-dom';
    else if (inDay === 0 && outDay === 1 && diffNights === 1) nextPkg = 'diaria-dom-seg';

    setFormPackageType(nextPkg);
    setIsOutCalendarOpen(false);
  };

  // Extrair reservas reais de Chalés e Camping a partir de orders
  const { realChaleOrders, campingBookings } = useMemo(() => {
    const list: ChaleReservation[] = [];
    const campings: any[] = [];

    (orders || []).forEach((order: any) => {
      if (!order) return;
      const orderStatus = (order.status || '').toLowerCase();
      if (['cancelled', 'canceled', 'desocupado'].includes(orderStatus)) return;
      const items = Array.isArray(order.order_items) ? order.order_items : [];
      const orderDate = order.visit_date || (typeof order.created_at === 'string' ? order.created_at.split('T')[0] : '');

      items.forEach((item: any) => {
        if (!item) return;
        const prod = (item.product_id || item.product_name || '').toLowerCase();
        
        if (prod.includes('chalé') || prod.includes('chale') || prod.includes('hospedagem')) {
          const meta = parseChaleMetadata(item.metadata);
          const effectiveMeta = !meta.guest_names && order.metadata?.guest_names
            ? { ...meta, guest_names: order.metadata.guest_names }
            : meta;

          const pkgId = meta.package_type || 'combo-2n-sex-dom';
          const pkg = CHALE_PACKAGES[pkgId as keyof typeof CHALE_PACKAGES];
          const pkgTitle = meta.package_title || (pkg ? pkg.title : (item.product_name || item.product_id || 'Hospedagem em Chalé'));
          const cInDate = meta.check_in_date || orderDate || format(new Date(), 'yyyy-MM-dd');
          const cOutDate = meta.check_out_date || cInDate;

          // Extrair itens adicionais deste mesmo pedido (pesca esportiva, futebol de sabão, quiosques, quadriciclos, etc.)
          const orderExtraItems: { name: string; quantity: number; price: number; timeSlot?: string }[] = [];
          items.forEach((otherIt: any) => {
            const otherProd = (otherIt.product_id || otherIt.product_name || '').toLowerCase();
            if (!otherProd.includes('chalé') && !otherProd.includes('chale') && !otherProd.includes('hospedagem')) {
              const oMeta = parseChaleMetadata(otherIt.metadata);
              orderExtraItems.push({
                name: otherIt.product_name || otherIt.product_id,
                quantity: Number(otherIt.quantity || 1),
                price: Number((otherIt.unit_price ?? 0) * (otherIt.quantity || 1)),
                timeSlot: oMeta?.time || oMeta?.time_slot
              });
            }
          });

          const grossPrice = Number(meta.chale_gross_price || (order.total_amount ? Math.round(order.total_amount / 0.9) : 0));
          const finalPrice = Number(order.total_amount !== undefined && order.total_amount !== null ? order.total_amount : item.unit_price || 0);
          const orderHolderName = String(order.customer_name || 'Hóspede Lessa').trim();

          // Divide corretamente reservas com 1 ou múltiplos chalés (ex: Chalés 01, 02 e 03)
          const unitSplits = splitChaleUnitsFromMetadata(effectiveMeta, orderHolderName);
          const allChaleIds = unitSplits.map((u) => u.chaleId);
          const isMultiUnit = unitSplits.length > 1;

          unitSplits.forEach((unit) => {
            const unitAdultNames = unit.adultNames.length > 0 ? unit.adultNames : [orderHolderName];
            const unitLeadGuest = unitAdultNames[0] || orderHolderName;
            const unitResId = isMultiUnit ? `${order.id}__ch${unit.chaleId}` : order.id;
            const sentMap = (meta.voucher_sent_by_chale && typeof meta.voucher_sent_by_chale === 'object')
              ? meta.voucher_sent_by_chale
              : {};
            // Reserva conjunta: cada chalé tem status de voucher independente
            const unitVoucherSentAt = isMultiUnit
              ? (voucherSentOverrides[unitResId] || sentMap[String(unit.chaleId)] || null)
              : (voucherSentOverrides[unitResId] || order.last_voucher_sent_at || (order.notes?.includes('[VOUCHER ENVIADO]') ? order.updated_at || new Date().toISOString() : null));

            list.push({
              id: unitResId,
              chaleId: unit.chaleId,
              allChaleIds,
              chaletsCount: unitSplits.length,
              chaleItemId: item.id,
              orderHolderName,
              guestName: unitLeadGuest,
              phone: order.customer_phone || '(Não informado)',
              cpf: order.customer_cpf,
              checkInDate: cInDate,
              checkInTime: meta.check_in_time || '15:00',
              checkOutDate: cOutDate,
              checkOutTime: meta.check_out_time || '12:00',
              packageTitle: pkgTitle,
              packageType: pkgId,
              occupancyType: unit.occupancyType,
              adults: unit.adults,
              children: unit.children,
              adultNames: unitAdultNames,
              childNames: unit.childNames,
              extraItems: orderExtraItems,
              grossPrice,
              totalPrice: finalPrice,
              paymentMethod: order.payment_method || 'PIX',
              status: ['paid', 'pago', 'confirmed', 'confirmado'].includes(orderStatus) ? 'paid' : 'pending',
              isCheckedIn: false,
              notes: order.notes || 'Reserva online realizada pelo cliente',
              receiptUrl: order.receipt_url || null,
              isOrder: true,
              orderId: order.id,
              confirmationCode: order.confirmation_code,
              last_voucher_sent_at: unitVoucherSentAt
            });
          });
        }

        if (prod.includes('camping')) {
          let formattedCampingDate = '—';
          if (orderDate) {
            try {
              const d = new Date(orderDate);
              if (!isNaN(d.getTime())) {
                formattedCampingDate = format(d, 'dd/MM/yyyy');
              } else {
                formattedCampingDate = String(orderDate);
              }
            } catch {
              formattedCampingDate = String(orderDate);
            }
          }

          campings.push({
            orderId: order.id,
            customerName: order.customer_name || 'Campista Lessa',
            phone: order.customer_phone || 'Não informado',
            peopleCount: item.quantity || 1,
            unitPrice: item.unit_price || 100,
            totalPrice: (item.quantity || 1) * (item.unit_price || 100),
            date: formattedCampingDate,
            confirmationCode: order.confirmation_code,
            status: order.status || 'Confirmado'
          });
        }
      });
    });

    return { realChaleOrders: list, campingBookings: campings };
  }, [orders, voucherSentOverrides]);

  // Sincronização e Limpeza: Remove de localReservations qualquer reserva pendente ou cancelada que colida com pedidos online reais
  useEffect(() => {
    if (!orders) return;
    setLocalReservations(prev => {
      let changed = false;
      const filtered = prev.filter(localRes => {
        // Se a reserva local tiver correspondência com pedido cancelado no Supabase
        const isCancelledInDb = (orders || []).some(o => 
          (o.id === localRes.orderId || o.confirmation_code === localRes.confirmationCode || (localRes.guestName && o.customer_name && o.customer_name.trim().toLowerCase() === localRes.guestName.trim().toLowerCase())) &&
          ['cancelled', 'canceled', 'desocupado'].includes((o.status || '').toLowerCase())
        );
        if (isCancelledInDb) {
          changed = true;
          return false;
        }

        // Se a reserva local tiver correspondência com pedido online real ativo no Supabase, remover local para usar a do banco como verdade absoluta
        const hasRealOnlineOrder = (realChaleOrders || []).some(onlineRes =>
          onlineRes.id === localRes.orderId ||
          (onlineRes.orderId && onlineRes.orderId === localRes.orderId) ||
          (onlineRes.confirmationCode && onlineRes.confirmationCode === localRes.confirmationCode) ||
          (localRes.guestName && onlineRes.guestName && onlineRes.guestName.trim().toLowerCase() === localRes.guestName.trim().toLowerCase())
        );
        if (hasRealOnlineOrder) {
          changed = true;
          return false;
        }

        // Se for pendente e houver pedido online PAGO para a mesma unidade
        if (localRes.status === 'pending') {
          const hasPaidConflict = (realChaleOrders || []).some(onlineRes => 
            onlineRes.chaleId === localRes.chaleId &&
            (onlineRes.status === 'paid' || onlineRes.status === 'confirmed') &&
            onlineRes.checkInDate === localRes.checkInDate
          );
          if (hasPaidConflict) {
            changed = true;
            return false;
          }
        }
        return true;
      });
      return changed ? filtered : prev;
    });
  }, [orders, realChaleOrders]);

  // Relógio em tempo real (fuso America/Porto_Velho) para liberar automaticamente chalés após horário de check-out (12:00)
  const [nowRODateTimeStr, setNowRODateTimeStr] = useState<string>(() =>
    formatInTimeZone(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm')
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setNowRODateTimeStr(formatInTimeZone(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm'));
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const isReservationCheckoutPassed = (r: ChaleReservation | null | undefined): boolean => {
    if (!r) return false;
    const outStr = (r.checkOutDate || r.checkInDate || '').split('T')[0];
    if (!outStr) return false;
    const rawTime = String(r.checkOutTime || '12:00').trim();
    const match = rawTime.match(/(\d{1,2}):?(\d{2})?/);
    const hh = match ? match[1].padStart(2, '0') : '12';
    const mm = match && match[2] ? match[2].padStart(2, '0') : '00';
    const outDateTimeStr = `${outStr} ${hh}:${mm}`;
    return nowRODateTimeStr >= outDateTimeStr;
  };

  // TODAS AS RESERVAS ATIVAS (Exclui canceladas e reservas cujo horário de check-out já passou)
  const allActiveReservations = useMemo(() => {
    const localList = Array.isArray(localReservations) ? localReservations : [];
    const onlineList = Array.isArray(realChaleOrders) ? realChaleOrders : [];
    const combined = [...onlineList, ...localList].filter(
      r => r && r.status !== 'cancelled' && !isReservationCheckoutPassed(r)
    );
    // Ordenar de forma que reservas pagas/confirmadas venham com maior precedência
    return combined.sort((a, b) => {
      const aPaid = (a.status === 'paid' || a.status === 'confirmed') ? 1 : 0;
      const bPaid = (b.status === 'paid' || b.status === 'confirmed') ? 1 : 0;
      return bPaid - aPaid;
    });
  }, [localReservations, realChaleOrders, nowRODateTimeStr]);

  // Ao navegar a partir da Agenda, foca diretamente na data e abre o voucher da reserva correspondente
  useEffect(() => {
    if (!pendingFocusTarget || allActiveReservations.length === 0) return;

    const targetBookingId = String(pendingFocusTarget.bookingId || '').trim();
    const targetSearch = String(pendingFocusTarget.search || '').trim().toLowerCase();
    const targetDate = pendingFocusTarget.date || '';
    const targetChaleId = pendingFocusTarget.chaleId;

    const matchByOrderAndChale = targetBookingId
      ? allActiveReservations.find(
          (r) =>
            (r.orderId === targetBookingId || r.id === targetBookingId || r.id.startsWith(`${targetBookingId}-`)) &&
            (!targetChaleId || Number(r.chaleId) === targetChaleId)
        )
      : undefined;

    const matchByOrder = !matchByOrderAndChale && targetBookingId
      ? allActiveReservations.find(
          (r) => r.orderId === targetBookingId || r.id === targetBookingId || r.id.startsWith(`${targetBookingId}-`)
        )
      : undefined;

    const matchByNameAndDate = !matchByOrderAndChale && !matchByOrder && targetSearch
      ? allActiveReservations.find((r) => {
          const nameOk =
            (r.guestName || '').toLowerCase().includes(targetSearch) ||
            (r.orderHolderName || '').toLowerCase().includes(targetSearch);
          const dateOk = !targetDate || (r.checkInDate || '').startsWith(targetDate);
          const chaleOk = !targetChaleId || Number(r.chaleId) === targetChaleId;
          return nameOk && dateOk && chaleOk;
        })
      : undefined;

    const found = matchByOrderAndChale || matchByOrder || matchByNameAndDate;
    if (found) {
      if (found.checkInDate) {
        const cleanIn = found.checkInDate.split('T')[0];
        if (/^\d{4}-\d{2}-\d{2}$/.test(cleanIn)) {
          setMapTargetDate(new Date(`${cleanIn}T12:00:00`));
        }
      }
      if (pendingFocusTarget.openVoucher) {
        setVoucherRes(found);
        setVoucherImageGenerated(null);
        setIsVoucherModalOpen(true);
      }
      setPendingFocusTarget(null);
    }
  }, [pendingFocusTarget, allActiveReservations]);

  // MAPA DE OCUPAÇÃO: DATA SELECIONADA (Inicia na data de hoje em Rondônia)
  const [mapTargetDate, setMapTargetDate] = useState<Date>(() => new Date(`${getROTodayStr()}T12:00:00`));
  const [isMapCalendarOpen, setIsMapCalendarOpen] = useState(false);
  const mapTargetDateStr = format(mapTargetDate, 'yyyy-MM-dd');

  // RESUMO DE DATAS COM RESERVAS (MARCADORES NO CALENDÁRIO E DIAS)
  const bookedDatesSummary = useMemo(() => {
    const map: Record<string, { chaleId: number; guestName: string; code?: string; res: ChaleReservation }[]> = {};
    allActiveReservations.forEach(r => {
      if (!r || !r.checkInDate) return;
      try {
        const inStr = r.checkInDate.split('T')[0];
        const outStr = r.checkOutDate ? r.checkOutDate.split('T')[0] : inStr;
        const inD = parseISO(inStr);
        const outD = parseISO(outStr);
        let curr = new Date(inD);
        // Regra Hoteleira: A hospedagem ocupa a noite da data de check-in até o dia anterior ao check-out.
        // No dia do check-out (12:00), o chalé é liberado para novo hóspede entrar às 15:00.
        const lastNight = inStr === outStr ? outD : addDays(outD, -1);
        while (curr <= lastNight) {
          const dStr = format(curr, 'yyyy-MM-dd');
          if (!map[dStr]) map[dStr] = [];
          const existingIdx = map[dStr].findIndex(x => x.chaleId === r.chaleId);
          if (existingIdx === -1) {
            map[dStr].push({ chaleId: r.chaleId, guestName: r.guestName, code: r.confirmationCode, res: r });
          } else {
            // Se já tem registro nessa data para essa unidade mas a atual for PAGA e a anterior PENDENTE, substitui
            const existing = map[dStr][existingIdx];
            const isCurrPaid = r.status === 'paid' || r.status === 'confirmed';
            const isPrevPaid = existing.res.status === 'paid' || existing.res.status === 'confirmed';
            if (isCurrPaid && !isPrevPaid) {
              map[dStr][existingIdx] = { chaleId: r.chaleId, guestName: r.guestName, code: r.confirmationCode, res: r };
            }
          }
          curr = addDays(curr, 1);
        }
      } catch (err) {
        console.warn('Erro ao processar data para mapa de ocupação:', err);
      }
    });
    return map;
  }, [allActiveReservations]);

  const upcomingBookedDates = useMemo(() => {
    const todayStr = getROTodayStr();
    return Object.keys(bookedDatesSummary)
      .filter(dStr => dStr >= todayStr || bookedDatesSummary[dStr].some(b => !isReservationCheckoutPassed(b.res)))
      .sort()
      .map(dStr => ({
        dateStr: dStr,
        bookings: [...bookedDatesSummary[dStr]].sort((a, b) => a.chaleId - b.chaleId)
      }));
  }, [bookedDatesSummary, nowRODateTimeStr]);

  // STATUS DOS 12 CHALÉS NA DATA SELECIONADA DO MAPA
  const chalesOnTargetDate = useMemo(() => {
    const statuses = (manualStatuses && typeof manualStatuses === 'object') ? manualStatuses : {};

    return (CHALE_UNITS || []).map(unit => {
      // Filtrar todas as reservas que ocupam a noite da data do mapa
      // Regra Hoteleira: O pernoite ocupa mapTargetDateStr >= inStr && mapTargetDateStr < outStr
      // No dia de saída (outStr às 12h), o chalé está livre para novo check-in às 15h
      const matchingReservations = allActiveReservations.filter(r => {
        if (!r || Number(r.chaleId) !== unit.id) return false;
        const inStr = (r.checkInDate || '').split('T')[0];
        const outStr = (r.checkOutDate || inStr).split('T')[0];
        if (!inStr) return false;
        if (inStr === outStr) {
          return mapTargetDateStr === inStr;
        }
        return mapTargetDateStr >= inStr && mapTargetDateStr < outStr;
      });

      // Ordenar por prioridade estrita:
      // 1. Reservas PAGAS ou CONFIRMADAS
      // 2. Check-in na data de hoje (hóspede que vai pernoitar hoje)
      // 3. Pedidos online reais (isOrder)
      matchingReservations.sort((a, b) => {
        const aPaid = (a.status === 'paid' || a.status === 'confirmed') ? 1 : 0;
        const bPaid = (b.status === 'paid' || b.status === 'confirmed') ? 1 : 0;
        if (aPaid !== bPaid) return bPaid - aPaid;

        const aIn = (a.checkInDate || '').split('T')[0];
        const bIn = (b.checkInDate || '').split('T')[0];
        const aIsCheckInToday = (aIn === mapTargetDateStr) ? 1 : 0;
        const bIsCheckInToday = (bIn === mapTargetDateStr) ? 1 : 0;
        if (aIsCheckInToday !== bIsCheckInToday) return bIsCheckInToday - aIsCheckInToday;

        const aOrder = a.isOrder ? 1 : 0;
        const bOrder = b.isOrder ? 1 : 0;
        if (aOrder !== bOrder) return bOrder - aOrder;

        return 0;
      });

      const reservation = matchingReservations[0] || null;
      const isIndeterminateOccupied = indeterminateOccupiedIds.includes(unit.id);
      const isDateBlocked = (chaleBlockedDatesMap[unit.id] || []).includes(mapTargetDateStr);
      const isManualIndisponivel = statuses[unit.id] === 'indisponivel' || isDateBlocked;
      const isPaidOrConfirmed = Boolean((reservation && (reservation.status === 'paid' || reservation.status === 'confirmed')) || isIndeterminateOccupied);
      const isPendingReservation = Boolean(reservation && !(reservation.status === 'paid' || reservation.status === 'confirmed') && !isIndeterminateOccupied);

      let status: 'disponivel' | 'indisponivel' | 'ocupado' = 'disponivel';
      if (isPaidOrConfirmed) {
        status = 'ocupado';
      } else if (isManualIndisponivel) {
        status = 'indisponivel';
      }

      return {
        id: unit.id,
        name: unit.name,
        type: unit.type,
        modelLabel: unit.modelLabel,
        capacity: unit.capacity,
        status,
        reservation,
        isPendingReservation,
        isIndeterminateOccupied
      };
    });
  }, [allActiveReservations, manualStatuses, mapTargetDateStr, indeterminateOccupiedIds, chaleBlockedDatesMap]);

  const mapCountDisponiveis = chalesOnTargetDate.filter(c => c.status === 'disponivel').length;
  const mapCountOcupados = chalesOnTargetDate.filter(c => c.status === 'ocupado').length;
  const mapCountIndisponiveis = chalesOnTargetDate.filter(c => c.status === 'indisponivel').length;

  // NO PAINEL ADMIN: MOSTRA TODOS OS 12 CHALÉS (Chalés 01 a 12: 6 Alvenaria + 6 Vidro)
  const chalesList = useMemo(() => {
    const statuses = (manualStatuses && typeof manualStatuses === 'object') ? manualStatuses : {};

    return (CHALE_UNITS || []).map(unit => {
      const matchingReservations = allActiveReservations.filter(r => {
        if (!r || Number(r.chaleId) !== unit.id) return false;
        const inStr = (r.checkInDate || '').split('T')[0];
        const outStr = (r.checkOutDate || inStr).split('T')[0];
        if (!inStr) return false;
        if (inStr === outStr) {
          return mapTargetDateStr === inStr;
        }
        return mapTargetDateStr >= inStr && mapTargetDateStr < outStr;
      });

      matchingReservations.sort((a, b) => {
        const aPaid = (a.status === 'paid' || a.status === 'confirmed') ? 1 : 0;
        const bPaid = (b.status === 'paid' || b.status === 'confirmed') ? 1 : 0;
        if (aPaid !== bPaid) return bPaid - aPaid;

        const aIn = (a.checkInDate || '').split('T')[0];
        const bIn = (b.checkInDate || '').split('T')[0];
        const aIsCheckInToday = (aIn === mapTargetDateStr) ? 1 : 0;
        const bIsCheckInToday = (bIn === mapTargetDateStr) ? 1 : 0;
        if (aIsCheckInToday !== bIsCheckInToday) return bIsCheckInToday - aIsCheckInToday;

        const aOrder = a.isOrder ? 1 : 0;
        const bOrder = b.isOrder ? 1 : 0;
        if (aOrder !== bOrder) return bOrder - aOrder;

        return 0;
      });

      const reservation = matchingReservations[0] || null;
      const isIndeterminateOccupied = indeterminateOccupiedIds.includes(unit.id);
      const isPaidOrConfirmed = Boolean((reservation && (reservation.status === 'paid' || reservation.status === 'confirmed')) || isIndeterminateOccupied);
      const isDateBlocked = (chaleBlockedDatesMap[unit.id] || []).includes(mapTargetDateStr);
      const isManualIndisponivel = statuses[unit.id] === 'indisponivel' || isDateBlocked;

      let status: 'disponivel' | 'indisponivel' | 'ocupado' = 'disponivel';
      if (isPaidOrConfirmed) {
        status = 'ocupado';
      } else if (isManualIndisponivel) {
        status = 'indisponivel';
      }

      return {
        id: unit.id,
        name: unit.name,
        type: unit.type,
        status,
        reservation,
        isPendingReservation: Boolean(reservation && !(reservation.status === 'paid' || reservation.status === 'confirmed') && !isIndeterminateOccupied),
        isIndeterminateOccupied
      };
    });
  }, [allActiveReservations, manualStatuses, mapTargetDateStr, chaleBlockedDatesMap, indeterminateOccupiedIds]);

  // Filtragem
  const filteredChales = useMemo(() => {
    return (chalesList || []).filter(c => {
      if (!c) return false;
      const q = (searchTerm || '').toLowerCase();
      const res = c.reservation;
      const guestName = String(res?.guestName || '').toLowerCase();
      const holderName = String(res?.orderHolderName || '').toLowerCase();
      const allGuestsText = [
        ...(res?.adultNames || []),
        ...(res?.childNames || []).map(ch => ch.name)
      ].join(' ').toLowerCase();
      const phone = String(res?.phone || '');
      const code = String(res?.confirmationCode || '').toLowerCase();
      const cName = String(c.name || '').toLowerCase();

      const matchesSearch = 
        !searchTerm ||
        cName.includes(q) ||
        (res && (
          guestName.includes(q) ||
          holderName.includes(q) ||
          allGuestsText.includes(q) ||
          phone.includes(q) ||
          code.includes(q)
        ));

      const matchesStatus = filterStatus === 'todos' || c.status === filterStatus;
      return matchesSearch && matchesStatus;
    });
  }, [chalesList, searchTerm, filterStatus]);

  // Contadores
  const countDisponiveis = chalesList.filter(c => c.status === 'disponivel').length;
  const countOcupados = chalesList.filter(c => c.status === 'ocupado').length;
  const countIndisponiveis = chalesList.filter(c => c.status === 'indisponivel').length;

  // Toggle Ocupar / Desocupar com permanência indeterminada (ex: Chalé 06)
  const handleToggleIndeterminateOccupy = async (chaleId: number, occupy: boolean) => {
    const nextIds = occupy
      ? Array.from(new Set([...indeterminateOccupiedIds, chaleId])).sort((a, b) => a - b)
      : indeterminateOccupiedIds.filter((id) => id !== chaleId);

    setIndeterminateOccupiedIds(nextIds);
    const ok = await updateGlobalSetting('indeterminate_occupied_chale_ids', nextIds);
    if (!ok) {
      toast({
        title: 'Erro ao atualizar ocupação no site',
        description: 'Não foi possível sincronizar o status do chalé. Tente novamente.',
        variant: 'destructive'
      });
      return;
    }

    if (occupy && manualStatuses[chaleId] === 'indisponivel') {
      const nextStatuses = { ...manualStatuses, [chaleId]: 'disponivel' as const };
      setManualStatuses(nextStatuses);
      const disabledIds = CHALE_UNITS.map((u) => u.id).filter((id) => nextStatuses[id] === 'indisponivel');
      await updateGlobalSetting('disabled_chale_ids', disabledIds);
    }

    toast({
      title: occupy
        ? `Chalé ${String(chaleId).padStart(2, '0')} marcado como OCUPADO (Permanência Indeterminada)`
        : `Chalé ${String(chaleId).padStart(2, '0')} desocupado e liberado no site`,
    });
  };

  // Toggle Bloquear / Liberar Manutenção (libera também bloqueio na data selecionada)
  const handleToggleBlock = async (chaleId: number) => {
    const isGloballyBlocked = manualStatuses[chaleId] === 'indisponivel';
    const isBlockedOnSelectedDate = (chaleBlockedDatesMap[chaleId] || []).includes(mapTargetDateStr);
    const shouldRelease = isGloballyBlocked || isBlockedOnSelectedDate;

    const nextStatus: 'disponivel' | 'indisponivel' = shouldRelease ? 'disponivel' : 'indisponivel';
    const nextStatuses: Record<number, 'disponivel' | 'indisponivel'> = {
      ...manualStatuses,
      [chaleId]: nextStatus
    };
    setManualStatuses(nextStatuses);

    const disabledIds = CHALE_UNITS
      .map((u) => u.id)
      .filter((id) => nextStatuses[id] === 'indisponivel');

    const ok = await updateGlobalSetting('disabled_chale_ids', disabledIds);
    if (!ok) {
      toast({
        title: 'Erro ao salvar bloqueio no site',
        description: 'Não foi possível sincronizar o bloqueio com o site de reservas. Tente novamente.',
        variant: 'destructive'
      });
      return;
    }

    // Se estava bloqueado na data específica selecionada, remove também essa data do mapa do chalé
    if (shouldRelease && isBlockedOnSelectedDate) {
      const remaining = (chaleBlockedDatesMap[chaleId] || []).filter((d) => d !== mapTargetDateStr);
      const nextMap = { ...chaleBlockedDatesMap };
      if (remaining.length > 0) {
        nextMap[chaleId] = remaining;
      } else {
        delete nextMap[chaleId];
      }
      await persistChaleBlockedDates(nextMap);
    }

    toast({
      title:
        nextStatus === 'disponivel'
          ? `Chalé ${chaleId} liberado (Verde)`
          : `Chalé ${chaleId} bloqueado para manutenção (Amarelo)`,
    });
  };

  // Persistir datas bloqueadas personalizadas por chalé
  const persistChaleBlockedDates = async (nextMap: Record<number, string[]>) => {
    setChaleBlockedDatesMap(nextMap);
    setIsSavingBlockedDates(true);
    const ok = await updateGlobalSetting('chale_blocked_dates', nextMap);
    setIsSavingBlockedDates(false);
    if (!ok) {
      toast({
        title: 'Erro ao salvar datas no site',
        description: 'Não foi possível sincronizar as datas bloqueadas com o site. Tente novamente.',
        variant: 'destructive'
      });
      return false;
    }
    return true;
  };

  const handleSetChaleBlockedDates = async (chaleId: number, dates: string[]) => {
    const clean = Array.from(new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))).sort();
    const nextMap = { ...chaleBlockedDatesMap };
    if (clean.length > 0) {
      nextMap[chaleId] = clean;
    } else {
      delete nextMap[chaleId];
    }
    await persistChaleBlockedDates(nextMap);
  };

  const handleApplyBlockedRange = async (chaleId: number, action: 'block' | 'unblock') => {
    if (!rangeSelection?.from) {
      toast({ title: 'Selecione a data inicial do período no calendário.', variant: 'destructive' });
      return;
    }
    const start = new Date(rangeSelection.from);
    start.setHours(0, 0, 0, 0);
    const end = new Date(rangeSelection.to || rangeSelection.from);
    end.setHours(0, 0, 0, 0);

    const rangeDates: string[] = [];
    let curr = start <= end ? new Date(start) : new Date(end);
    const limit = start <= end ? end : start;
    let guard = 0;
    while (curr <= limit && guard < 365) {
      rangeDates.push(format(curr, 'yyyy-MM-dd'));
      curr = addDays(curr, 1);
      guard++;
    }

    const currentSet = new Set(chaleBlockedDatesMap[chaleId] || []);
    if (action === 'block') {
      rangeDates.forEach((d) => currentSet.add(d));
    } else {
      rangeDates.forEach((d) => currentSet.delete(d));
    }

    const ok = await handleSetChaleBlockedDates(chaleId, Array.from(currentSet))
      .then(() => true)
      .catch(() => false);
    if (ok) {
      setRangeSelection(undefined);
      toast({
        title:
          action === 'block'
            ? `${rangeDates.length} dia(s) bloqueado(s) no Chalé ${String(chaleId).padStart(2, '0')}`
            : `${rangeDates.length} dia(s) liberado(s) no Chalé ${String(chaleId).padStart(2, '0')}`
      });
    }
  };

  // Abrir Modal de Nova Reserva
  const handleOpenNewBooking = (targetChaleId?: number, initialCheckIn?: string, initialCheckOut?: string) => {
    setIsEditing(false);
    setEditingResId(null);
    const locked = typeof targetChaleId === 'number' && targetChaleId > 0;
    setIsChaleLocked(locked);
    setFormChaleId(targetChaleId || 1);
    setFormGuestName('');
    setFormAdult2Name('');
    setFormPhone('');
    setFormCpf('');

    let inDateStr = initialCheckIn;
    let outDateStr = initialCheckOut;

    if (!inDateStr) {
      const minDate = new Date('2026-11-19T00:00:00');
      let base = new Date();
      if (base < minDate) base = minDate;
      const day = base.getDay();
      let diffToFri = 0;
      if (day === 5) diffToFri = 0;
      else if (day < 5) diffToFri = 5 - day;
      else diffToFri = 6;
      const fri = addDays(base, diffToFri);
      inDateStr = format(fri, 'yyyy-MM-dd');
      outDateStr = format(addDays(fri, 2), 'yyyy-MM-dd');
    }

    setFormCheckInDate(inDateStr);
    setFormCheckInTime('15:00');
    setFormCheckOutDate(outDateStr || format(addDays(parseISO(inDateStr), 2), 'yyyy-MM-dd'));
    setFormCheckOutTime('12:00');
    setFormOccupancyType('casal');
    setFormPackageType('combo-2n-sex-dom');
    setFormKids([]);
    setFormApplySiteDiscount(true);
    setFormCustomPriceOverride(null);
    setExtraKioskType('none');
    setExtraKioskNumber(1);
    setExtraQuadType('none');
    setExtraQuadTime('10:00');
    setExtraQuadQty(1);
    setExtraQuadPriceMode('regular');
    setExtraPescaQty(0);
    setExtraSabaoQty(0);
    setFormPaymentMethod('PIX');
    setFormPaymentStatus('paid');
    setFormNotes('');
    setSelectedOriginalReservation(null);
    setModalTab('edit');
    setIsModalOpen(true);
  };

  // Abrir Modal para Alterar Reserva Existente
  const handleOpenEditBooking = (reservation: ChaleReservation) => {
    setIsEditing(true);
    setEditingResId(reservation.id);
    setSelectedOriginalReservation(reservation);
    setModalTab('original');
    setIsChaleLocked(true);
    setFormChaleId(reservation.chaleId);
    setFormGuestName(reservation.guestName);
    setFormAdult2Name(reservation.adultNames?.[1] || '');
    setFormPhone(reservation.phone);
    setFormCpf(reservation.cpf || '');
    setFormCheckInDate(reservation.checkInDate);
    setFormCheckInTime(reservation.checkInTime || '15:00');
    setFormCheckOutDate(reservation.checkOutDate);
    setFormCheckOutTime(reservation.checkOutTime || '12:00');
    setFormOccupancyType(reservation.occupancyType || 'casal');
    const pkgKey = (reservation.packageType && CHALE_PACKAGES[reservation.packageType as ChalePackageType])
      ? (reservation.packageType as ChalePackageType)
      : 'combo-2n-sex-dom';
    setFormPackageType(pkgKey);
    setFormKids(
      (reservation.childNames || []).map(c => ({
        name: c.name,
        ageGroup: c.ageGroup || (c.ageLabel?.includes('12+') ? '12plus' : 'under11')
      }))
    );
    setFormApplySiteDiscount(true);
    setFormCustomPriceOverride(reservation.totalPrice);

    // Mapear itens extras existentes na reserva
    let foundKioskType: 'none' | 'familiar' | 'menor' | 'maior' = 'none';
    let foundKioskNum = 1;
    let foundQuadType: 'none' | 'individual' | 'dupla' = 'none';
    let foundQuadTime = '10:00';
    let foundQuadQty = 1;
    let foundPesca = 0;
    let foundSabao = 0;

    (reservation.extraItems || []).forEach(ext => {
      const low = (ext.name || '').toLowerCase();
      if (low.includes('quiosque')) {
        if (low.includes('maior')) foundKioskType = 'maior';
        else if (low.includes('menor')) foundKioskType = 'menor';
        else foundKioskType = 'familiar';
        const numMatch = ext.name.match(/\d+/);
        if (numMatch) foundKioskNum = Number(numMatch[0]);
      } else if (low.includes('quad')) {
        foundQuadType = low.includes('dupla') ? 'dupla' : 'individual';
        foundQuadQty = ext.quantity || 1;
        if (ext.timeSlot) foundQuadTime = ext.timeSlot;
      } else if (low.includes('pesca')) {
        foundPesca += ext.quantity || 1;
      } else if (low.includes('futebol') || low.includes('sabao') || low.includes('sabão')) {
        foundSabao += ext.quantity || 1;
      }
    });

    setExtraKioskType(foundKioskType);
    setExtraKioskNumber(foundKioskNum);
    setExtraQuadType(foundQuadType);
    setExtraQuadTime(foundQuadTime);
    setExtraQuadQty(foundQuadQty);
    setExtraQuadPriceMode('regular');
    setExtraPescaQty(foundPesca);
    setExtraSabaoQty(foundSabao);

    setFormPaymentMethod(reservation.paymentMethod || 'PIX');
    setFormPaymentStatus(reservation.status === 'paid' ? 'paid' : 'pending');
    setFormNotes(reservation.notes || '');
    setIsModalOpen(true);
  };

  // Montar objeto de reserva estruturado com todos os nomes e itens extras
  const buildReservationFromForm = (overrideStatus?: 'paid' | 'pending', overrideMethod?: string, orderId?: string, confCode?: string): ChaleReservation => {
    const pkgInfo = formPackageType !== 'custom' ? CHALE_PACKAGES[formPackageType] : null;
    const pkgTitle = pkgInfo ? pkgInfo.title : `Hospedagem (${modalStayPricing.nightsCount} Noite${modalStayPricing.nightsCount > 1 ? 's' : ''})`;
    const adultNames = formOccupancyType === 'casal'
      ? [formGuestName.trim(), ...(formAdult2Name.trim() ? [formAdult2Name.trim()] : [])]
      : [formGuestName.trim()];

    const childNames = formKids.map((k, idx) => ({
      name: k.name.trim() || `Criança ${idx + 1}`,
      ageLabel: k.ageGroup === '12plus' ? '12+ anos • Filho(a) Hóspede' : 'Até 11 anos • Filho(a) Hóspede',
      ageGroup: k.ageGroup
    }));

    const extraItems: { name: string; quantity: number; price: number; timeSlot?: string }[] = [];
    if (extraKioskType !== 'none') {
      extraItems.push({
        name: `Quiosque ${String(extraKioskNumber).padStart(2, '0')} (${KIOSK_INFO[extraKioskType].label})`,
        quantity: 1,
        price: modalPricingBreakdown.kioskNet
      });
    }
    if (extraQuadType !== 'none') {
      extraItems.push({
        name: `Passeio de Quadriciclo (${extraQuadType === 'dupla' ? 'Dupla' : 'Individual'})`,
        quantity: extraQuadQty,
        price: modalPricingBreakdown.quadNet,
        timeSlot: extraQuadTime
      });
    }
    if (extraPescaQty > 0) {
      extraItems.push({
        name: 'Pesca Esportiva',
        quantity: extraPescaQty,
        price: modalPricingBreakdown.pescaNet
      });
    }
    if (extraSabaoQty > 0) {
      extraItems.push({
        name: 'Futebol de Sabão',
        quantity: extraSabaoQty,
        price: modalPricingBreakdown.sabaoNet
      });
    }

    return {
      id: editingResId || orderId || `res-${Date.now()}`,
      chaleId: formChaleId,
      guestName: formGuestName.trim(),
      phone: formPhone || '(69) 99999-0000',
      cpf: formCpf,
      checkInDate: formCheckInDate,
      checkInTime: formCheckInTime,
      checkOutDate: formCheckOutDate,
      checkOutTime: formCheckOutTime,
      packageTitle: pkgTitle,
      packageType: formPackageType,
      occupancyType: formOccupancyType,
      adults: formOccupancyType === 'casal' ? 2 : 1,
      children: formKids.length,
      adultNames,
      childNames,
      extraItems,
      totalPrice: Number(modalPricingBreakdown.finalTotal),
      paymentMethod: overrideMethod || formPaymentMethod,
      status: overrideStatus || formPaymentStatus,
      isCheckedIn: false,
      orderId: orderId,
      isOrder: !!orderId,
      confirmationCode: confCode || `CHA-${Math.floor(1000 + Math.random() * 9000)}`,
      notes: formNotes || 'Reserva interna realizada pelo Painel Admin.'
    };
  };

  // Helper para persistir reserva interna de chalé no Supabase (orders + order_items + quad_reservations)
  const persistChaleReservationToSupabase = async (
    res: ChaleReservation,
    breakdown?: { chaleGross?: number; chaleFinal?: number }
  ): Promise<string | null> => {
    try {
      const confCode = res.confirmationCode || `CHA-${Math.floor(1000 + Math.random() * 9000)}`;
      // Idempotência: se já existir pedido com o mesmo confirmation_code no Supabase, reutiliza sem duplicar
      if (confCode) {
        const { data: existing } = await (supabase as any)
          .from('orders')
          .select('id')
          .eq('confirmation_code', confCode)
          .maybeSingle();
        if (existing?.id) {
          return existing.id;
        }
      }

      const dbStatus = res.status === 'paid' ? 'paid' : res.status === 'cancelled' ? 'cancelled' : 'pending';
      const nowIso = new Date().toISOString();
      const notesWithMethod = [
        res.notes && res.notes.trim() ? res.notes.trim() : 'Reserva interna de chalé (Painel Admin)',
        res.paymentMethod ? `Forma: ${res.paymentMethod}` : ''
      ].filter(Boolean).join(' • ');

      const { data: orderData, error: orderErr } = await (supabase as any)
        .from('orders')
        .insert({
          customer_name: res.guestName,
          customer_phone: res.phone || null,
          customer_cpf: res.cpf || null,
          visit_date: res.checkInDate,
          total_amount: Number(res.totalPrice || 0),
          total: Number(res.totalPrice || 0),
          status: dbStatus,
          confirmation_code: confCode,
          notes: notesWithMethod,
          updated_at: nowIso
        })
        .select('id, confirmation_code')
        .single();

      if (orderErr || !orderData?.id) {
        console.error('Erro ao inserir pedido de chalé no Supabase:', orderErr);
        return null;
      }

      const createdOrderId: string = orderData.id;
      const allGuestNames = [
        ...(res.adultNames && res.adultNames.length > 0 ? res.adultNames : [res.guestName]),
        ...(res.childNames || []).map(c => c.name)
      ].filter(Boolean);

      const childAgeGroups = (res.childNames || []).map(c => c.ageGroup || 'under11');
      const extrasSum = (res.extraItems || []).reduce((acc, ext) => acc + Number(ext.price || 0), 0);
      const inferredChaleNet = breakdown?.chaleFinal ?? Math.max(0, Number(res.totalPrice || 0) - extrasSum);
      const inferredChaleGross = breakdown?.chaleGross ?? inferredChaleNet;

      const itemsPayload: any[] = [
        {
          order_id: createdOrderId,
          product_id: `Chalé ${String(res.chaleId).padStart(2, '0')}: ${res.packageTitle}`,
          quantity: 1,
          unit_price: inferredChaleNet,
          metadata: {
            package_type: res.packageType || 'custom',
            package_title: res.packageTitle,
            chale_id: res.chaleId,
            chale_ids: [res.chaleId],
            chalets_count: 1,
            chale_occupancies: { [res.chaleId]: res.occupancyType || 'casal' },
            chale_kids: { [res.chaleId]: childAgeGroups },
            adults: res.adults || (res.occupancyType === 'individual' ? 1 : 2),
            children: res.children || childAgeGroups.length,
            children_ages: childAgeGroups,
            guest_names: allGuestNames,
            check_in_date: res.checkInDate,
            check_in_time: res.checkInTime || '15:00',
            check_out_date: res.checkOutDate,
            check_out_time: res.checkOutTime || '12:00',
            chale_gross_price: inferredChaleGross,
            chale_net_price: inferredChaleNet,
            payment_method: res.paymentMethod || 'PIX'
          }
        }
      ];

      const quadInserts: any[] = [];
      (res.extraItems || []).forEach(ext => {
        const qty = Math.max(1, Number(ext.quantity || 1));
        const totalExtPrice = Number(ext.price || 0);
        itemsPayload.push({
          order_id: createdOrderId,
          product_id: ext.name,
          quantity: qty,
          unit_price: Math.round((totalExtPrice / qty) * 100) / 100,
          metadata: ext.timeSlot ? { time_slot: ext.timeSlot, time: ext.timeSlot } : {}
        });

        const low = (ext.name || '').toLowerCase();
        if (low.includes('quad')) {
          quadInserts.push({
            order_id: createdOrderId,
            quad_type: low.includes('dupla') ? 'dupla' : 'individual',
            reservation_date: res.checkInDate,
            time_slot: ext.timeSlot || '10:00',
            quantity: qty,
            price: totalExtPrice,
            customer_name: res.guestName,
            notes: `Reserva interna Chalé ${String(res.chaleId).padStart(2, '0')} (${confCode})`
          });
        }
      });

      const { error: itemsErr } = await (supabase as any).from('order_items').insert(itemsPayload);
      if (itemsErr) {
        console.error('Erro ao inserir order_items do chalé:', itemsErr);
      }

      if (quadInserts.length > 0) {
        const { error: quadErr } = await (supabase as any).from('quad_reservations').insert(quadInserts);
        if (quadErr) {
          console.warn('Aviso ao inserir quad_reservations do chalé:', quadErr);
        }
      }

      return createdOrderId;
    } catch (err) {
      console.error('Falha ao persistir reserva de chalé no Supabase:', err);
      return null;
    }
  };

  // Sincronizar automaticamente reservas internas antigas salvas apenas no navegador (localStorage) para o Supabase/Agenda
  const syncedLocalIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const unsynced = localReservations.filter(r =>
      r.id !== 'res-default-1' &&
      r.confirmationCode !== 'CHA-8931' &&
      !uuidRegex.test(String(r.orderId || '')) &&
      !uuidRegex.test(String(r.id || '')) &&
      !syncedLocalIdsRef.current.has(r.id)
    );
    if (unsynced.length === 0) return;

    let cancelled = false;
    (async () => {
      const migratedIds: string[] = [];
      for (const localRes of unsynced) {
        syncedLocalIdsRef.current.add(localRes.id);
        const createdId = await persistChaleReservationToSupabase(localRes);
        if (createdId && !cancelled) {
          migratedIds.push(localRes.id);
        }
      }
      if (!cancelled && migratedIds.length > 0) {
        setLocalReservations(prev => prev.filter(r => !migratedIds.includes(r.id)));
        toast({
          title: 'Reservas internas sincronizadas com a Agenda!',
          description: `${migratedIds.length} reserva(s) de chalé enviada(s) para o banco oficial e agora visível(is) na Agenda.`,
        });
        if (onRefresh) onRefresh();
      }
    })();

    return () => { cancelled = true; };
  }, [localReservations]);

  // Salvar Nova Reserva ou Atualização (Confirmação Interna / Balcão)
  const handleSaveBooking = async () => {
    if (!formGuestName.trim()) {
      toast({
        title: 'Informe o nome do titular',
        description: 'Por favor, preencha o nome completo do hóspede responsável.',
        variant: 'destructive'
      });
      return;
    }

    if (formOccupancyType === 'casal') {
      const a2 = formAdult2Name.trim();
      if (!a2 || a2.length < 3 || a2.toLowerCase().includes('acompanhante')) {
        toast({
          title: 'Nome do Acompanhante Obrigatório',
          description: 'Para reservas em modalidade Casal, é obrigatório preencher o nome completo do 2º adulto.',
          variant: 'destructive'
        });
        return;
      }
    }

    const built = buildReservationFromForm();
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    // Varredura em tempo real no banco antes de salvar para impedir overbooking de chalé
    const excludeIdForCheck = isEditing
      ? (selectedOriginalReservation?.orderId || (editingResId?.includes('__ch') ? editingResId.split('__ch')[0] : editingResId) || null)
      : null;
    const liveBookedIds = await getBookedChaleIds(built.checkInDate, built.checkOutDate, excludeIdForCheck);
    if (liveBookedIds.includes(built.chaleId)) {
      setModalBookedChaleIds(liveBookedIds);
      toast({
        title: `Chalé ${String(built.chaleId).padStart(2, '0')} indisponível neste período!`,
        description: `Este chalé já possui reserva confirmada ou bloqueio entre ${format(parseISO(built.checkInDate), 'dd/MM/yyyy')} e ${format(parseISO(built.checkOutDate), 'dd/MM/yyyy')}. Selecione outro chalé disponível.`,
        variant: 'destructive'
      });
      return;
    }

    if (isEditing && editingResId) {
      const targetOrderId = selectedOriginalReservation?.orderId || (editingResId.includes('__ch') ? editingResId.split('__ch')[0] : editingResId);
      const isMultiUnitEdit = (selectedOriginalReservation?.chaletsCount || 1) > 1;

      if (uuidRegex.test(String(targetOrderId || ''))) {
        const datesChanged =
          built.checkInDate !== selectedOriginalReservation?.checkInDate ||
          built.checkOutDate !== selectedOriginalReservation?.checkOutDate;

        // Se as datas mudaram, aplica a mesma regra unificada de reagendamento (com validação de conflito e atualização de order_items/kiosks/quads)
        if (datesChanged) {
          const resch = await rescheduleReservation({
            id: targetOrderId,
            isOrder: true,
            newDate: built.checkInDate,
            newCheckOutDate: built.checkOutDate,
          });
          if (!resch.success) {
            toast({
              title: 'Não foi possível reagendar',
              description: resch.error || 'Verifique a disponibilidade das datas selecionadas.',
              variant: 'destructive',
            });
            return;
          }
        }

        setLocalReservations(prev => prev.map(r => (r.id === editingResId ? { ...r, ...built } : r)));
        try {
          await supabase.from('orders').update({
            customer_name: isMultiUnitEdit ? (selectedOriginalReservation?.orderHolderName || built.guestName) : built.guestName,
            customer_phone: built.phone,
            customer_cpf: built.cpf || null,
            visit_date: built.checkInDate,
            total_amount: isMultiUnitEdit ? (selectedOriginalReservation?.totalPrice ?? built.totalPrice) : built.totalPrice,
            status: built.status,
            notes: built.notes
          }).eq('id', targetOrderId);

          // Atualizar metadados do item de chalé em order_items (datas, horários, pacote e hóspedes)
          const { data: orderItems } = await (supabase as any)
            .from('order_items')
            .select('id, product_id, metadata')
            .eq('order_id', targetOrderId);

          if (Array.isArray(orderItems)) {
            const targetItem = selectedOriginalReservation?.chaleItemId
              ? orderItems.find((it: any) => it.id === selectedOriginalReservation.chaleItemId)
              : orderItems.find((it: any) => {
                  const p = String(it.product_id || '').toLowerCase();
                  return p.includes('chalé') || p.includes('chale') || p.includes('hospedagem');
                });

            if (targetItem) {
              const prevMeta = parseChaleMetadata(targetItem.metadata);
              const allGuestNames = [
                ...(built.adultNames && built.adultNames.length > 0 ? built.adultNames : [built.guestName]),
                ...(built.childNames || []).map(c => c.name)
              ].filter(Boolean);
              const childAgeGroups = (built.childNames || []).map(c => c.ageGroup || 'under11');

              const nextMeta: Record<string, any> = {
                ...prevMeta,
                check_in_date: built.checkInDate,
                check_in_time: built.checkInTime || prevMeta.check_in_time || '15:00',
                check_out_date: built.checkOutDate,
                check_out_time: built.checkOutTime || prevMeta.check_out_time || '12:00',
                package_type: built.packageType || prevMeta.package_type,
                package_title: built.packageTitle || prevMeta.package_title,
              };

              if (!isMultiUnitEdit) {
                nextMeta.guest_names = allGuestNames;
                nextMeta.adults = built.adults;
                nextMeta.children = built.children;
                nextMeta.children_ages = childAgeGroups;
                nextMeta.chale_occupancies = {
                  ...(prevMeta.chale_occupancies || {}),
                  [built.chaleId]: built.occupancyType || 'casal'
                };
                nextMeta.chale_kids = {
                  ...(prevMeta.chale_kids || {}),
                  [built.chaleId]: childAgeGroups
                };
              }

              await (supabase as any)
                .from('order_items')
                .update({ metadata: nextMeta })
                .eq('id', targetItem.id);
            }
          }
        } catch (e) {
          console.error('Erro ao atualizar pedido de chalé:', e);
        }
      } else {
        // Reserva antiga que só existia no localStorage -> migra para o Supabase agora
        const createdOrderId = await persistChaleReservationToSupabase(built, {
          chaleGross: modalPricingBreakdown.chaleGross,
          chaleFinal: modalPricingBreakdown.chaleFinal
        });
        if (createdOrderId) {
          setLocalReservations(prev => prev.filter(r => r.id !== editingResId));
        } else {
          setLocalReservations(prev => prev.map(r => (r.id === editingResId ? { ...r, ...built } : r)));
        }
      }

      toast({ title: `✓ Reserva do Chalé ${String(formChaleId).padStart(2, '0')} atualizada e sincronizada!` });
    } else {
      const createdOrderId = await persistChaleReservationToSupabase(built, {
        chaleGross: modalPricingBreakdown.chaleGross,
        chaleFinal: modalPricingBreakdown.chaleFinal
      });

      if (createdOrderId) {
        toast({
          title: `✓ Chalé ${String(formChaleId).padStart(2, '0')} reservado com sucesso (${formatCurrency(built.totalPrice)})!`,
          description: 'Reserva salva no banco oficial e já disponível na Agenda, Relatórios e site.'
        });
      } else {
        setLocalReservations(prev => [...prev, built]);
        toast({
          title: `Reserva salva localmente (${formatCurrency(built.totalPrice)})`,
          description: 'Houve falha de conexão ao sincronizar com a Agenda. Ela será reenviada automaticamente ao recarregar.',
          variant: 'destructive'
        });
      }
    }

    setIsModalOpen(false);
    if (onRefresh) onRefresh();
  };

  // Gerar Pagamento QR Code PIX ou Cartão diretamente do Modal Interno
  const handleGenerateAdminPayment = async (method: 'PIX' | 'CREDIT_CARD') => {
    if (!formGuestName.trim()) {
      toast({
        title: 'Informe o nome do titular',
        description: 'Preencha o nome do hóspede antes de gerar o pagamento.',
        variant: 'destructive'
      });
      return;
    }

    if (formOccupancyType === 'casal') {
      const a2 = formAdult2Name.trim();
      if (!a2 || a2.length < 3 || a2.toLowerCase().includes('acompanhante')) {
        toast({
          title: 'Nome do Acompanhante Obrigatório',
          description: 'Para reservas em modalidade Casal, preencha o nome do 2º adulto antes de gerar a cobrança.',
          variant: 'destructive'
        });
        return;
      }
    }

    setGeneratingPayment(true);
    try {
      const confCode = `CHA-${Math.floor(1000 + Math.random() * 9000)}`;
      const built = buildReservationFromForm('pending', method === 'PIX' ? 'PIX' : 'Cartão de Crédito', undefined, confCode);

      // Varredura em tempo real antes de gerar cobrança para impedir overbooking
      const liveBookedIds = await getBookedChaleIds(built.checkInDate, built.checkOutDate, null);
      if (liveBookedIds.includes(built.chaleId)) {
        setModalBookedChaleIds(liveBookedIds);
        toast({
          title: `Chalé ${String(built.chaleId).padStart(2, '0')} indisponível neste período!`,
          description: `Este chalé já está ocupado ou bloqueado entre ${format(parseISO(built.checkInDate), 'dd/MM/yyyy')} e ${format(parseISO(built.checkOutDate), 'dd/MM/yyyy')}. Escolha outro chalé disponível.`,
          variant: 'destructive'
        });
        return;
      }

      // 1. Criar pedido no Supabase para permitir cobrança real via Asaas (PaymentModal)
      const persistedOrderId = await persistChaleReservationToSupabase(built, {
        chaleGross: modalPricingBreakdown.chaleGross,
        chaleFinal: modalPricingBreakdown.chaleFinal
      });
      const createdOrderId = persistedOrderId || `local-${Date.now()}`;

      if (!persistedOrderId) {
        const finalReservation: ChaleReservation = {
          ...built,
          id: createdOrderId,
          orderId: createdOrderId,
          isOrder: false
        };
        setLocalReservations(prev => [...prev, finalReservation]);
      } else if (onRefresh) {
        onRefresh();
      }
      setIsModalOpen(false);

      setAdminPaymentData({
        open: true,
        orderId: createdOrderId,
        name: built.guestName,
        phone: built.phone,
        cpf: built.cpf || '',
        totalAmount: built.totalPrice,
        initialMethod: method,
        initialInstallments: method === 'CREDIT_CARD' ? formInstallments : 1,
        chaleId: built.chaleId
      });
    } finally {
      setGeneratingPayment(false);
    }
  };

  // Excluir / Cancelar Reserva (libera o chalé)
  const handleDeleteBooking = async (res: ChaleReservation) => {
    const isMultiUnit = (res.chaletsCount || 1) > 1 && Array.isArray(res.allChaleIds) && res.allChaleIds.length > 1;
    const confirmMsg = isMultiUnit
      ? `ATENÇÃO: O Chalé ${String(res.chaleId).padStart(2, '0')} faz parte de uma reserva conjunta (${formatChaleIdsLabel(res.allChaleIds!)} — ${res.orderHolderName || res.guestName}).\n\nExcluir esta reserva cancelará o pedido inteiro e tornará TODOS os ${res.chaletsCount} chalés LIVRES (Verde) imediatamente. Deseja continuar?`
      : `Deseja realmente excluir/cancelar a reserva de ${res.guestName} no Chalé ${String(res.chaleId).padStart(2, '0')}? O chalé ficará LIVRE (Verde) imediatamente.`;
    if (!confirm(confirmMsg)) {
      return;
    }

    setLocalReservations(prev => prev.filter(r => {
      if (res.orderId && r.orderId === res.orderId) return false;
      return r.id !== res.id && r.chaleId !== res.chaleId;
    }));

    if (res.isOrder && res.orderId) {
      try {
        await supabase.from('order_items').delete().eq('order_id', res.orderId);
        await supabase.from('orders').delete().eq('id', res.orderId);
      } catch (err) {
        console.error('Erro ao deletar pedido no Supabase:', err);
      }
    }

    toast({
      title: isMultiUnit
        ? `✓ Reserva conjunta excluída! ${formatChaleIdsLabel(res.allChaleIds!)} agora estão LIVRES (Verde).`
        : `✓ Reserva excluída! Chalé ${String(res.chaleId).padStart(2, '0')} agora está LIVRE (Verde).`
    });
    if (onRefresh) onRefresh();
  };

  // Toggle PAGO OK
  const handleTogglePayment = async (res: ChaleReservation) => {
    const nextStatus: 'paid' | 'pending' = res.status === 'paid' ? 'pending' : 'paid';
    const targetOrderId = res.orderId || (res.id.includes('__ch') ? res.id.split('__ch')[0] : res.id);
    
    setLocalReservations(prev => prev.map(r => {
      if (r.id === res.id || (res.orderId && r.orderId === res.orderId) || r.chaleId === res.chaleId) {
        return { ...r, status: nextStatus };
      }
      return r;
    }));

    if (res.isOrder && onStatusChange) {
      await onStatusChange(targetOrderId, nextStatus, true);
    } else {
      try {
        await supabase.from('orders').update({ status: nextStatus }).eq('id', targetOrderId);
      } catch (e) {}
    }

    toast({ title: nextStatus === 'paid' ? "✓ Pagamento Confirmado (PAGO OK)" : "Aguardando Pagamento" });
  };

  // Toggle Check-in
  const handleToggleCheckIn = (res: ChaleReservation) => {
    const nextCheckIn = !res.isCheckedIn;
    if (nextCheckIn && res.occupancyType === 'casal') {
      const a2 = res.adultNames?.[1]?.trim();
      if (!a2 || a2.length < 3 || a2.toLowerCase().includes('acompanhante')) {
        toast({
          title: "⚠️ Acompanhante Obrigatório no Check-in",
          description: "Para realizar o Check-in no Chalé de Casal, é obrigatório preencher o nome completo do 2º adulto. Abrindo formulário de edição...",
          variant: "destructive"
        });
        handleOpenEditBooking(res);
        setModalTab('edit');
        return;
      }
    }

    setLocalReservations(prev => prev.map(r => {
      if (r.id === res.id || r.chaleId === res.chaleId) {
        return { ...r, isCheckedIn: nextCheckIn };
      }
      return r;
    }));
    toast({ title: nextCheckIn ? "✓ Check-in Realizado (Hóspede no Chalé)" : "Check-in Desfeito (Pendente)" });
  };

  // Adicionar produtos e serviços manualmente à reserva do chalé
  const handleOpenAddItems = (res: ChaleReservation) => {
    setAddItemsBooking({
      id: res.orderId || res.id,
      order_id: res.orderId || res.id,
      is_order: true,
      total_amount: res.totalPrice,
      visit_date: res.checkInDate,
      name: res.guestName,
      phone: res.phone
    });
    setIsAddItemsOpen(true);
  };

  // Marcar como desocupado e liberar chalé imediatamente para reservas no site
  const handleDesocuparChale = async (res: ChaleReservation) => {
    const isMultiUnit = (res.chaletsCount || 1) > 1 && Array.isArray(res.allChaleIds) && res.allChaleIds.length > 1;
    const confirmMsg = isMultiUnit
      ? `ATENÇÃO: O Chalé ${String(res.chaleId).padStart(2, '0')} faz parte de uma reserva conjunta (${formatChaleIdsLabel(res.allChaleIds!)}).\n\nMarcar como DESOCUPADO liberará TODOS os ${res.chaletsCount} chalés deste pedido para reservas no site imediatamente. Deseja continuar?`
      : `Deseja marcar o Chalé ${String(res.chaleId).padStart(2, '0')} como DESOCUPADO e torná-lo LIVRE imediatamente para reservas no site?`;
    if (!confirm(confirmMsg)) {
      return;
    }

    // 1. Remove da lista local
    setLocalReservations(prev => prev.filter(r => {
      if (res.orderId && r.orderId === res.orderId) return false;
      return r.chaleId !== res.chaleId && r.id !== res.id;
    }));

    // 2. Se for pedido no Supabase, atualiza status para 'desocupado'
    const orderId = res.orderId || (res.id.includes('__ch') ? res.id.split('__ch')[0] : res.id);
    if (orderId) {
      try {
        await supabase.from('orders').update({
          status: 'desocupado',
          notes: `${res.notes ? res.notes + ' | ' : ''}Chalé desocupado pelo admin em ${format(new Date(), 'dd/MM/yyyy HH:mm')}`
        }).eq('id', orderId);
      } catch (err) {
        console.warn('Erro ao atualizar status do pedido para desocupado:', err);
      }
    }

    if (onRefresh) {
      await onRefresh();
    }

    toast({
      title: isMultiUnit
        ? `✓ ${formatChaleIdsLabel(res.allChaleIds!)} Desocupados!`
        : `✓ Chalé ${String(res.chaleId).padStart(2, '0')} Desocupado!`,
      description: isMultiUnit
        ? "Todos os chalés desta reserva conjunta estão LIVRES no painel e liberados no site."
        : "O chalé agora está LIVRE no painel e liberado para novas reservas no site."
    });
  };

  // Salvar Nota Interna
  const handleSaveNote = async (res: ChaleReservation, newNote: string) => {
    const targetOrderId = res.orderId || (res.id.includes('__ch') ? res.id.split('__ch')[0] : res.id);
    setLocalReservations(prev => prev.map(r => {
      if (r.id === res.id || (res.orderId && r.orderId === res.orderId) || r.chaleId === res.chaleId) {
        return { ...r, notes: newNote };
      }
      return r;
    }));

    if (res.isOrder && onAddNote) {
      await onAddNote(targetOrderId, newNote, true);
    } else {
      try {
        await supabase.from('orders').update({ notes: newNote }).eq('id', targetOrderId);
      } catch (e) {}
    }

    setEditingNoteChaleId(null);
    toast({ title: "✓ Nota interna salva com sucesso!" });
  };

  // Abrir Modal de Voucher com Gerador de Imagem
  const handleOpenVoucherModal = (res: ChaleReservation) => {
    setVoucherRes(res);
    setVoucherImageGenerated(null);
    setIsVoucherModalOpen(true);
  };

  // Marcação de voucher gerado / enviado
  const markVoucherAsSent = async (res: ChaleReservation) => {
    const nowIso = new Date().toISOString();
    const isMultiUnit = (res.chaletsCount || 1) > 1;

    // Atualiza estado local SOMENTE do chalé/voucher atual (cada chalé tem seu próprio voucher independente)
    setVoucherSentOverrides(prev => ({ ...prev, [res.id]: nowIso }));
    setLocalReservations(prev => prev.map(r => {
      const sameTarget = isMultiUnit
        ? r.id === res.id
        : (r.id === res.id || (r.orderId && r.orderId === res.orderId) || (r.confirmationCode && r.confirmationCode === res.confirmationCode));
      return sameTarget ? { ...r, last_voucher_sent_at: nowIso } : r;
    }));

    if (voucherRes) {
      setVoucherRes(prev => prev ? { ...prev, last_voucher_sent_at: nowIso } : null);
    }

    // Persiste no banco Supabase
    try {
      if (isMultiUnit && res.chaleItemId) {
        // Reserva conjunta: grava o envio por chalé no metadata do item (não afeta os outros chalés)
        const { data: itemRow } = await (supabase as any)
          .from('order_items')
          .select('metadata')
          .eq('id', res.chaleItemId)
          .single();
        const currentMeta = parseChaleMetadata(itemRow?.metadata);
        const sentMap = (currentMeta.voucher_sent_by_chale && typeof currentMeta.voucher_sent_by_chale === 'object')
          ? currentMeta.voucher_sent_by_chale
          : {};
        await (supabase as any)
          .from('order_items')
          .update({ metadata: { ...currentMeta, voucher_sent_by_chale: { ...sentMap, [String(res.chaleId)]: nowIso } } })
          .eq('id', res.chaleItemId);
      } else {
        const orderTargetId = res.orderId || (res.isOrder ? res.id : null);
        if (orderTargetId) {
          await supabase.from('orders').update({
            last_voucher_sent_at: nowIso,
            notes: (res.notes || '').includes('[VOUCHER ENVIADO]') ? res.notes : ((res.notes ? res.notes + ' ' : '') + '[VOUCHER ENVIADO]')
          }).eq('id', orderTargetId);
        } else if (res.confirmationCode) {
          await supabase.from('orders').update({
            last_voucher_sent_at: nowIso,
            notes: (res.notes || '').includes('[VOUCHER ENVIADO]') ? res.notes : ((res.notes ? res.notes + ' ' : '') + '[VOUCHER ENVIADO]')
          }).eq('confirmation_code', res.confirmationCode);
        }

        if (res.id && !res.id.includes('__ch')) {
          await supabase.from('bookings').update({
            last_voucher_sent_at: nowIso
          }).eq('id', res.id);
        }
      }

      if (onRefresh) {
        onRefresh();
      }
    } catch (e) {
      console.warn('Erro ao salvar last_voucher_sent_at:', e);
    }
  };

  // Gerar Imagem do Voucher via html2canvas (como Day Use)
  const handleGenerateVoucherImage = async () => {
    if (!voucherPrintRef.current) return;
    setIsGeneratingVoucherImage(true);
    try {
      await new Promise(r => setTimeout(r, 100));
      const canvas = await html2canvas(voucherPrintRef.current, {
        backgroundColor: '#022112',
        scale: 3,
        useCORS: true,
        allowTaint: true,
        logging: false,
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc) => {
          // Compensa o deslocamento vertical de baseline do html2canvas nos balões (Chalé XX e PAGO OK ✓)
          clonedDoc.querySelectorAll<HTMLElement>('[data-h2c-pill="chale"]').forEach((el) => {
            el.style.paddingTop = '1px';
            el.style.paddingBottom = '13px';
            el.style.lineHeight = '14px';
          });
          clonedDoc.querySelectorAll<HTMLElement>('[data-h2c-pill="status"]').forEach((el) => {
            el.style.paddingTop = '1px';
            el.style.paddingBottom = '11px';
            el.style.lineHeight = '13px';
          });
        },
      });
      const dataUrl = canvas.toDataURL('image/png');
      setVoucherImageGenerated(dataUrl);

      if (voucherRes) {
        await markVoucherAsSent(voucherRes);
      }

      // Copiar para área de transferência
      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        toast({ title: "✓ Voucher Gerado e Copiado!", description: "Marcado como ENVIADO e copiado para colar no WhatsApp do cliente." });
      } catch (clipErr) {
        toast({ title: "✓ Voucher Gerado!", description: "Marcado como ENVIADO. Clique no botão Baixar Imagem para salvar." });
      }
    } catch (err: any) {
      console.error('Erro ao gerar imagem do voucher:', err);
      toast({ title: "Erro ao gerar imagem", description: err.message, variant: "destructive" });
    } finally {
      setIsGeneratingVoucherImage(false);
    }
  };

  // Baixar imagem do voucher gerada
  const handleDownloadVoucherImage = async () => {
    if (!voucherImageGenerated || !voucherRes) return;
    await markVoucherAsSent(voucherRes);
    const link = document.createElement('a');
    link.href = voucherImageGenerated;
    link.download = `voucher-chale-${voucherRes.chaleId}-${voucherRes.confirmationCode || 'ok'}.png`;
    link.click();
  };

  // Enviar texto no WhatsApp
  const handleSendVoucherWhatsApp = async () => {
    if (!voucherRes) return;
    await markVoucherAsSent(voucherRes);
    const inclusions = getChaleInclusions(voucherRes.checkInDate, voucherRes.checkOutDate);
    const isMultiUnit = (voucherRes.chaletsCount || 1) > 1 && Array.isArray(voucherRes.allChaleIds) && voucherRes.allChaleIds.length > 1;
    const guestsLines = [
      ...(voucherRes.adultNames || [voucherRes.guestName]).map((name, idx) => `• ${idx === 0 ? 'Adulto 1' : 'Acompanhante'}: ${name}`),
      ...(voucherRes.childNames || []).map((c) => `• Criança: ${c.name} (${c.ageLabel})`)
    ].join('\n');
    const msg = `*BALNEÁRIO LESSA - COMPROVANTE OFICIAL DE HOSPEDAGEM* 🌿\n\n` +
      `*Titular do Chalé:* ${voucherRes.guestName}\n` +
      (isMultiUnit && voucherRes.orderHolderName && voucherRes.orderHolderName !== voucherRes.guestName ? `*Reservado por:* ${voucherRes.orderHolderName}\n` : '') +
      `*Chalé:* Chalé ${String(voucherRes.chaleId).padStart(2, '0')} (${voucherRes.occupancyType === 'individual' ? 'Individual • 1 Adulto' : 'Casal • 2 Adultos'})\n` +
      (isMultiUnit ? `*Reserva Conjunta (${voucherRes.chaletsCount} unidades):* ${formatChaleIdsLabel(voucherRes.allChaleIds!)}\n` : '') +
      `*Código:* ${voucherRes.confirmationCode || 'CHA-OK'}\n` +
      `*Entrada (Check-in):* ${voucherRes.checkInDate} às ${voucherRes.checkInTime}\n` +
      `*Saída (Check-out):* ${voucherRes.checkOutDate} às ${voucherRes.checkOutTime}\n` +
      `*Pacote:* ${voucherRes.packageTitle}\n` +
      `*Hóspedes deste Chalé:*\n${guestsLines}\n` +
      `*Café da manhã:* ${inclusions.cafeText}\n` +
      `*Day Use Balneário:* ${inclusions.dayUseText}\n` +
      `*${isMultiUnit ? `Total do Pedido (${voucherRes.chaletsCount} chalés)` : 'Total'}:* ${formatCurrency(voucherRes.totalPrice)} (${voucherRes.status === 'paid' ? 'PAGO ✓' : 'A PAGAR'})\n\n` +
      `*REGRAS ESSENCIAIS DA HOSPEDAGEM:*\n` +
      `• 🚫 Proibida a entrada e consumo de bebidas alcoólicas no local.\n` +
      `• 🍽️ Restaurante/Bar aberto até as 17h (sem alimentação após as 17h).\n` +
      `• 🛖 Permitido alimentos prontos. Quiosques liberados para churrasco exclusivamente entre 17h e 8h da manhã (uso das 9h às 17h requer locação à parte).\n` +
      (inclusions.quintaNotice ? `• ℹ️ ${inclusions.quintaNotice}\n` : '') +
      `\nApresente este voucher na recepção. Estamos ansiosos para recebê-los! ✨`;

    const phoneDigits = (voucherRes.phone || '').replace(/\D/g, '');
    const waLink = `https://api.whatsapp.com/send?phone=55${phoneDigits}&text=${encodeURIComponent(msg)}`;
    window.open(waLink, '_blank');
  };

  // Abrir Modal de Anexo / Comprovante
  const handleOpenReceiptModal = (res: ChaleReservation) => {
    setReceiptRes(res);
    setIsReceiptModalOpen(true);
  };

  // Upload de Comprovante de Pagamento
  const handleUploadReceiptFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !receiptRes) return;

    setUploadingReceipt(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Url = reader.result as string;
        
        // Atualiza localmente
        setLocalReservations(prev => prev.map(r => {
          if (r.id === receiptRes.id || r.chaleId === receiptRes.chaleId) {
            return { ...r, receiptUrl: base64Url };
          }
          return r;
        }));

        setReceiptRes(prev => prev ? { ...prev, receiptUrl: base64Url } : null);

        // Se for pedido Supabase, salva no banco
        if (receiptRes.isOrder && receiptRes.orderId) {
          try {
            await supabase.from('orders').update({ receipt_url: base64Url }).eq('id', receiptRes.orderId);
          } catch (supaErr) {}
        }

        toast({ title: "✓ Comprovante anexado com sucesso!" });
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      toast({ title: "Erro ao anexar comprovante", description: err.message, variant: "destructive" });
    } finally {
      setUploadingReceipt(false);
    }
  };

  // Remover Comprovante
  const handleRemoveReceipt = async () => {
    if (!receiptRes) return;
    setLocalReservations(prev => prev.map(r => {
      if (r.id === receiptRes.id || r.chaleId === receiptRes.chaleId) {
        return { ...r, receiptUrl: null };
      }
      return r;
    }));
    setReceiptRes(prev => prev ? { ...prev, receiptUrl: null } : null);
    if (receiptRes.isOrder && receiptRes.orderId) {
      try {
        await supabase.from('orders').update({ receipt_url: null }).eq('id', receiptRes.orderId);
      } catch (e) {}
    }
    toast({ title: "✓ Comprovante removido." });
  };

  // Reagendar Rápido (usa a mesma regra unificada de reagendamento de reservas no Supabase)
  const handleOpenReschedule = (res: ChaleReservation) => {
    setRescheduleRes(res);
    setRescheduleChaleId(res.chaleId);
    setRescheduleInDate((res.checkInDate || '').split('T')[0]);
    setRescheduleOutDate((res.checkOutDate || res.checkInDate || '').split('T')[0]);
    setIsRescheduleOpen(true);
  };

  const handleRescheduleInDateChange = (newInDate: string) => {
    setRescheduleInDate(newInDate);
    if (newInDate && rescheduleRes) {
      const origIn = (rescheduleRes.checkInDate || '').split('T')[0];
      const origOut = (rescheduleRes.checkOutDate || origIn).split('T')[0];
      let nights = 0;
      try {
        if (origIn && origOut) {
          nights = Math.max(0, differenceInCalendarDays(parseISO(origOut), parseISO(origIn)));
        }
      } catch {
        nights = 0;
      }
      if (!rescheduleOutDate || rescheduleOutDate < newInDate || nights > 0) {
        try {
          setRescheduleOutDate(format(addDays(parseISO(newInDate), nights), 'yyyy-MM-dd'));
        } catch {
          setRescheduleOutDate(newInDate);
        }
      }
    }
  };

  const handleSaveReschedule = async () => {
    if (!rescheduleRes || !rescheduleInDate || !rescheduleOutDate) return;
    if (rescheduleOutDate < rescheduleInDate) {
      toast({
        title: "Datas inválidas",
        description: "A data de saída não pode ser anterior à data de entrada.",
        variant: "destructive"
      });
      return;
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const targetOrderId =
      rescheduleRes.orderId ||
      (rescheduleRes.id.includes('__ch') ? rescheduleRes.id.split('__ch')[0] : rescheduleRes.id);

    setIsSavingReschedule(true);
    try {
      if (uuidRegex.test(String(targetOrderId || ''))) {
        const result = await rescheduleReservation({
          id: targetOrderId,
          isOrder: true,
          newDate: rescheduleInDate,
          newCheckOutDate: rescheduleOutDate,
        });

        if (!result.success) {
          toast({
            title: "Não foi possível reagendar",
            description: result.error || "Erro ao atualizar as datas da reserva.",
            variant: "destructive"
          });
          return;
        }
      }

      // Atualiza também o estado local caso exista uma cópia local correspondente a esta reserva específica
      setLocalReservations(prev => prev.map(r => {
        if (r.id === rescheduleRes.id || (targetOrderId && r.orderId === targetOrderId)) {
          return {
            ...r,
            checkInDate: rescheduleInDate,
            checkOutDate: rescheduleOutDate
          };
        }
        return r;
      }));

      setIsRescheduleOpen(false);
      setRescheduleRes(null);
      if (onRefresh) onRefresh();

      const formattedIn = format(parseISO(rescheduleInDate), 'dd/MM/yyyy');
      const formattedOut = format(parseISO(rescheduleOutDate), 'dd/MM/yyyy');
      toast({
        title: "✓ Reserva reagendada com sucesso!",
        description: `Chalé ${String(rescheduleRes.chaleId).padStart(2, '0')} atualizado para ${formattedIn} até ${formattedOut}.`
      });
    } catch (err: any) {
      console.error('Erro ao reagendar chalé:', err);
      toast({
        title: "Erro ao reagendar",
        description: err?.message || "Falha ao salvar a nova data.",
        variant: "destructive"
      });
    } finally {
      setIsSavingReschedule(false);
    }
  };

  const selectedUnitObj = useMemo(() => {
    return CHALE_UNITS.find(u => u.id === formChaleId) || CHALE_UNITS[0];
  }, [formChaleId]);

  // CARD DO MAPA DE OCUPAÇÃO (Exibição por data selecionada)
  const renderChaleMapCard = (unit: typeof chalesOnTargetDate[0]) => {
    const isOccupied = unit.status === 'ocupado';
    const isAvailable = unit.status === 'disponivel';
    const isMaintenance = unit.status === 'indisponivel';
    const isPending = Boolean(unit.isPendingReservation && unit.reservation);
    const isIndeterminate = Boolean((unit as any).isIndeterminateOccupied);
    const res = unit.reservation;

    return (
      <div
        key={unit.id}
        className={cn(
          "rounded-3xl border-2 transition-all shadow-sm overflow-hidden flex flex-col justify-between bg-white",
          isOccupied
            ? "border-red-400 ring-2 ring-red-100"
            : isPending
            ? "border-amber-400 ring-2 ring-amber-100 bg-amber-50/10"
            : isAvailable
            ? "border-emerald-500 hover:shadow-md"
            : "border-amber-400 bg-amber-50/30"
        )}
      >
        {/* CARD TOP HEADER */}
        <div className={cn(
          "p-4 border-b flex items-center justify-between gap-2",
          isOccupied
            ? "bg-red-50 border-red-200"
            : isPending
            ? "bg-amber-100/70 border-amber-300"
            : isAvailable
            ? "bg-emerald-50/80 border-emerald-200"
            : "bg-amber-100/60 border-amber-200"
        )}>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={cn(
              "w-9 h-9 rounded-xl font-black text-sm flex items-center justify-center shrink-0 shadow-xs",
              isOccupied
                ? "bg-red-600 text-white"
                : isPending
                ? "bg-amber-500 text-slate-950 font-black"
                : isAvailable
                ? "bg-emerald-600 text-white"
                : "bg-amber-500 text-slate-950"
            )}>
              {String(unit.id).padStart(2, '0')}
            </span>
            <div className="min-w-0">
              <h5 className="font-black text-sm text-slate-900 truncate">
                {unit.name}
              </h5>
              <p className="text-[10px] text-slate-500 font-bold uppercase truncate">
                {unit.modelLabel}
              </p>
            </div>
          </div>

          <Badge className={cn(
            "text-[10px] font-black uppercase px-2.5 py-1 tracking-wider shrink-0 shadow-xs",
            isOccupied
              ? "bg-red-600 hover:bg-red-600 text-white"
              : isPending
              ? "bg-amber-500 hover:bg-amber-600 text-slate-950"
              : isAvailable
              ? "bg-emerald-600 hover:bg-emerald-600 text-white"
              : "bg-amber-500 hover:bg-amber-500 text-slate-950"
          )}>
            {isOccupied
              ? 'OCUPADO'
              : isPending
              ? 'AGUARDANDO PAGTO (DISPONÍVEL)'
              : isAvailable
              ? 'LIVRE'
              : 'MANUTENÇÃO'}
          </Badge>
        </div>

        {/* CARD CONTENT */}
        <div className="p-4 space-y-3 flex-1 text-xs">
          {isIndeterminate && !res ? (
            <div className="space-y-3 py-3 text-center">
              <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center mx-auto shadow-xs">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <p className="font-black text-red-950 text-xs uppercase tracking-tight">
                  Ocupado • Permanência Indeterminada
                </p>
                <p className="text-[11px] text-red-700 font-medium">
                  Hóspede com permanência indeterminada. Só desocupa ao clicar em &quot;Desocupar&quot;.
                </p>
              </div>
            </div>
          ) : (isOccupied || isPending) && res ? (
            <div className="space-y-2.5">
              {isPending && (
                <div className="bg-amber-100/80 border border-amber-300 text-amber-900 rounded-xl p-2 text-[10px] font-bold flex items-center gap-1.5 leading-snug">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                  <span>Pagamento não confirmado. O chalé continua <u>DISPONÍVEL</u> no site até ser pago ou confirmado.</span>
                </div>
              )}

              <div className={cn(
                "bg-white rounded-xl border p-3 shadow-xs space-y-1.5",
                isOccupied ? "border-red-200" : "border-amber-200"
              )}>
                {(res.chaletsCount || 1) > 1 && Array.isArray(res.allChaleIds) && res.allChaleIds.length > 1 && (
                  <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-lg px-2 py-1 text-[10px] font-black flex items-center justify-between gap-1 flex-wrap">
                    <span>🏡 Reserva Conjunta ({res.chaletsCount} unid.): {formatChaleIdsLabel(res.allChaleIds)}</span>
                  </div>
                )}

                <div className="flex items-start justify-between gap-1">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight block">
                      {(res.chaletsCount || 1) > 1 && res.orderHolderName && res.orderHolderName !== res.guestName
                        ? `Hóspede do Chalé ${String(unit.id).padStart(2, '0')}`
                        : 'Hóspede Titular'}
                    </span>
                    <h6 className="font-black text-sm text-slate-900">{res.guestName}</h6>
                    {(res.chaletsCount || 1) > 1 && res.orderHolderName && res.orderHolderName !== res.guestName && (
                      <span className="text-[10px] font-bold text-emerald-700 block">
                        Titular do pedido: {res.orderHolderName}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {res.confirmationCode && (
                      <Badge variant="outline" className={cn(
                        "font-mono text-[9px] font-black",
                        isOccupied ? "border-red-300 text-red-700" : "border-amber-400 text-amber-800"
                      )}>
                        {res.confirmationCode}
                      </Badge>
                    )}
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      {res.occupancyType === 'individual' ? 'Individual (1 ad.)' : 'Casal (2 ad.)'}
                    </span>
                  </div>
                </div>

                {res.adultNames && res.adultNames.length > 1 && (
                  <p className="text-[11px] text-slate-600">
                    <span className="font-bold">Acompanhante:</span> {res.adultNames[1]}
                  </p>
                )}

                {res.childNames && res.childNames.length > 0 && (
                  <p className="text-[11px] text-slate-600">
                    <span className="font-bold">Crianças ({res.childNames.length}):</span> {res.childNames.map(c => c.name).join(', ')}
                  </p>
                )}

                <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[11px] gap-2">
                  <span className="font-bold text-emerald-800 truncate">{res.packageTitle}</span>
                  <div className="text-right shrink-0">
                    <span className="font-black text-slate-900 block leading-tight">{formatCurrency(res.totalPrice)}</span>
                    {(res.chaletsCount || 1) > 1 && (
                      <span className="text-[9px] font-bold text-slate-500 block leading-tight">
                        Total ({res.chaletsCount} chalés)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium pt-0.5">
                  <span>Entrada: {res.checkInDate} ({res.checkInTime})</span>
                  <span>Saída: {res.checkOutDate} ({res.checkOutTime})</span>
                </div>
              </div>

              {/* CONTATO DO HÓSPEDE */}
              <div className="flex items-center justify-between text-xs text-slate-700 px-1">
                <span className="font-bold flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {res.phone || 'Sem telefone'}
                </span>
                <Badge className={cn("text-[9px] font-black uppercase px-2 py-0.5", res.status === 'paid' ? "bg-emerald-100 text-emerald-800 border border-emerald-300" : "bg-amber-100 text-amber-800 border border-amber-300")}>
                  {res.status === 'paid' ? 'PAGO OK' : 'PENDENTE'}
                </Badge>
              </div>
            </div>
          ) : isAvailable ? (() => {
            const departingRes = allActiveReservations.find(r => {
              if (!r || Number(r.chaleId) !== unit.id) return false;
              const inStr = (r.checkInDate || '').split('T')[0];
              const outStr = (r.checkOutDate || inStr).split('T')[0];
              return outStr === mapTargetDateStr && inStr !== outStr && !isReservationCheckoutPassed(r);
            });

            return (
              <div className="space-y-3 py-2 text-center">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto shadow-xs">
                  <DoorOpen className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-slate-900 text-xs uppercase tracking-tight">
                    Chalé Totalmente Disponível
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {unit.capacity} • Cama casal, ar-condicionado, café e Day Use.
                  </p>
                  {departingRes && (
                    <span className="inline-block mt-1.5 text-[10px] font-bold text-teal-900 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-md shadow-xs">
                      ✓ Desocupação às 12h ({departingRes.guestName}) · Livre para nova entrada às 15h
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  onClick={() => handleOpenNewBooking(unit.id, mapTargetDateStr, format(addDays(mapTargetDate, 1), 'yyyy-MM-dd'))}
                  className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs uppercase tracking-wider rounded-xl h-10 shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4 stroke-[3]" /> Reservar Este Chalé
                </Button>
              </div>
            );
          })() : (
            <div className="space-y-3 py-3 text-center">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto shadow-xs">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="font-black text-slate-900 text-xs uppercase tracking-tight">
                  Chalé Bloqueado para Manutenção
                </p>
                <p className="text-[11px] text-slate-500 font-medium">
                  Unidade indisponível para reservas de hóspedes.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* CARD FOOTER ACTIONS */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-1.5 flex-wrap">
          {isIndeterminate && !res ? (
            <div className="w-full flex items-center justify-between gap-2">
              <span className="text-[10px] font-black text-red-800 uppercase">
                Permanência indeterminada
              </span>
              <Button
                type="button"
                size="sm"
                onClick={() => handleToggleIndeterminateOccupy(unit.id, false)}
                className="bg-teal-600 hover:bg-teal-700 text-white font-black text-xs h-8 px-3 rounded-lg cursor-pointer flex items-center gap-1"
              >
                <DoorOpen className="w-3.5 h-3.5" /> Desocupar
              </Button>
            </div>
          ) : (isOccupied || isPending) && res ? (
            <>
              {isPending && (
                <button
                  type="button"
                  onClick={() => handleTogglePayment(res)}
                  className="text-[11px] font-black text-emerald-950 bg-emerald-400 hover:bg-emerald-500 border border-emerald-500 px-2.5 py-1.5 rounded-lg flex items-center gap-1 shadow-xs cursor-pointer transition-all"
                  title="Confirmar pagamento e ocupar chalé"
                >
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-950" /> Confirmar Pagto
                </button>
              )}

              <button
                type="button"
                onClick={() => handleOpenVoucherModal(res)}
                className={cn(
                  "text-[11px] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 shadow-xs cursor-pointer transition-all",
                  res.last_voucher_sent_at
                    ? "bg-emerald-50 text-emerald-800 border-2 border-emerald-500 hover:bg-emerald-100 font-black"
                    : "text-slate-700 hover:text-emerald-800 bg-white hover:bg-emerald-50 border border-slate-200"
                )}
                title={res.last_voucher_sent_at ? "Voucher já enviado para o hóspede" : "Visualizar e Imprimir Voucher"}
              >
                <FileCheck className="w-3.5 h-3.5 text-emerald-600" /> Voucher
                {res.last_voucher_sent_at && (
                  <span className="text-[7.5px] font-black uppercase px-1 py-0.2 rounded bg-emerald-600 text-white ml-0.5">
                    ENVIADO
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleOpenReschedule(res)}
                className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50/70 hover:bg-indigo-100 border border-indigo-300 px-2.5 py-1.5 rounded-lg flex items-center gap-1 shadow-xs cursor-pointer transition-all"
                title="Reagendar data da reserva"
              >
                <CalendarDays className="w-3.5 h-3.5 text-indigo-600" /> Reagendar
              </button>

              <button
                type="button"
                onClick={() => handleOpenEditBooking(res)}
                className="text-[11px] font-bold text-slate-700 hover:text-blue-800 bg-white hover:bg-blue-50 border border-slate-200 px-2.5 py-1.5 rounded-lg flex items-center gap-1 shadow-xs cursor-pointer transition-all"
                title="Editar dados da reserva"
              >
                <Edit className="w-3.5 h-3.5 text-blue-600" /> Editar
              </button>

              <button
                type="button"
                onClick={() => handleDesocuparChale(res)}
                className="text-[11px] font-black text-amber-900 hover:text-white bg-amber-100 hover:bg-amber-600 border border-amber-300 px-2.5 py-1.5 rounded-lg flex items-center gap-1 shadow-xs cursor-pointer transition-all ml-auto"
                title="Desocupar e liberar chalé imediatamente"
              >
                <RotateCcw className="w-3 h-3" /> Desocupar
              </button>
            </>
          ) : isAvailable ? (
            <div className="w-full flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setRangeSelection(undefined);
                  setCalendarModalChaleId(unit.id);
                }}
                className="text-[10px] font-black text-emerald-900 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1"
                title="Bloquear datas ou períodos específicos para este chalé"
              >
                <Calendar className="w-3 h-3" />
                Datas / Períodos
                {(chaleBlockedDatesMap[unit.id]?.length || 0) > 0 && (
                  <span className="bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded-full text-[9px] font-black">
                    {chaleBlockedDatesMap[unit.id].length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleToggleIndeterminateOccupy(unit.id, true)}
                className="text-[10px] font-black text-red-800 bg-red-100 hover:bg-red-200 border border-red-300 px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1"
                title="Ocupar chalé por permanência indeterminada"
              >
                <Lock className="w-3 h-3" />
                Ocupar
              </button>
              <button
                type="button"
                onClick={() => handleToggleBlock(unit.id)}
                className="text-[10px] font-bold text-amber-800 hover:text-amber-900 hover:bg-amber-100 px-2.5 py-1 rounded-lg transition-all ml-auto cursor-pointer"
              >
                Bloquear p/ Manutenção
              </button>
            </div>
          ) : (
            <div className="w-full flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRangeSelection(undefined);
                  setCalendarModalChaleId(unit.id);
                }}
                className="text-[10px] font-black text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 shrink-0"
                title="Gerenciar datas/períodos bloqueados deste chalé"
              >
                <Calendar className="w-3 h-3" />
                Datas
                {(chaleBlockedDatesMap[unit.id]?.length || 0) > 0 && (
                  <span className="bg-amber-400 text-slate-950 px-1.5 rounded-full text-[9px] font-black">
                    {chaleBlockedDatesMap[unit.id].length}
                  </span>
                )}
              </button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleToggleBlock(unit.id)}
                className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs h-8 rounded-lg cursor-pointer"
              >
                ✓ Liberar Chalé
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* HEADER PRINCIPAL COM ESTATÍSTICAS E CONTROLE */}
      <div className="bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white rounded-3xl border-2 border-amber-400 shadow-2xl p-5 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-6 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-2 bg-amber-400 text-slate-950 rounded-xl font-black">
                <Home className="w-5 h-5 stroke-[2.5]" />
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-amber-400">
                Painel Host & Hospedagem (Chalés 01 ao 12 e Camping)
              </h3>
            </div>
            <p className="text-xs text-emerald-200/90 font-medium">
              Gestão administrativa de todos os 12 chalés (6 Alvenaria + 6 Vidro), controle de reservas, geração de voucher em imagem e anexos.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* BOTÃO NOVA RESERVA DE CHALÉ */}
            <Button
              onClick={() => handleOpenNewBooking()}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl h-11 px-5 shadow-lg flex items-center gap-2 border-2 border-emerald-300"
            >
              <Plus className="w-4 h-4 stroke-[3]" /> Nova Reserva de Chalé
            </Button>

            {/* Sub-abas: Mapa de Ocupação / Chalés Geral / Camping */}
            <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-2xl border border-white/15">
              <button
                onClick={() => setActiveSubTab('mapa')}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2",
                  activeSubTab === 'mapa'
                    ? "bg-amber-400 text-slate-950 shadow-md scale-[1.02]"
                    : "text-white/80 hover:text-white hover:bg-white/10"
                )}
              >
                <CalendarDays className="w-4 h-4" /> Mapa de Ocupação
              </button>
              <button
                onClick={() => setActiveSubTab('chales')}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2",
                  activeSubTab === 'chales'
                    ? "bg-amber-400 text-slate-950 shadow-md scale-[1.02]"
                    : "text-white/80 hover:text-white hover:bg-white/10"
                )}
              >
                <Bed className="w-4 h-4" /> Chalés Geral (12)
              </button>
              <button
                onClick={() => setActiveSubTab('camping')}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2",
                  activeSubTab === 'camping'
                    ? "bg-amber-400 text-slate-950 shadow-md scale-[1.02]"
                    : "text-white/80 hover:text-white hover:bg-white/10"
                )}
              >
                <Tent className="w-4 h-4" /> Camping ({campingBookings.length})
              </button>
              <button
                onClick={() => {
                  setActiveSubTab('harmonia');
                  loadHarmoniaAdminData();
                }}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2",
                  activeSubTab === 'harmonia'
                    ? "bg-amber-400 text-slate-950 shadow-md scale-[1.02]"
                    : "text-white/80 hover:text-white hover:bg-white/10"
                )}
              >
                <Sparkles className="w-4 h-4" /> Harmonia (Proprietários)
              </button>
            </div>
          </div>
        </div>

        {/* INDICADORES VISUAIS: Ocupado=Vermelho, Livres=Verde, Manutenção=Amarelo */}
        <div className="pt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-emerald-900/80 border-2 border-emerald-400/50 rounded-2xl p-3.5 text-center shadow-md">
            <span className="text-[11px] font-black text-emerald-300 uppercase block tracking-wider">
              {activeSubTab === 'mapa' ? 'Chalés Livres na Data' : 'Chalés Livres'}
            </span>
            <span className="text-3xl font-black text-white">
              {activeSubTab === 'mapa' ? mapCountDisponiveis : countDisponiveis}
            </span>
          </div>

          <div className="bg-red-950/80 border-2 border-red-500/60 rounded-2xl p-3.5 text-center shadow-md">
            <span className="text-[11px] font-black text-red-300 uppercase block tracking-wider">
              {activeSubTab === 'mapa' ? 'Chalés Ocupados na Data' : 'Chalés Ocupados'}
            </span>
            <span className="text-3xl font-black text-white">
              {activeSubTab === 'mapa' ? mapCountOcupados : countOcupados}
            </span>
          </div>

          <div className="bg-amber-950/80 border-2 border-amber-400/60 rounded-2xl p-3.5 text-center shadow-md">
            <span className="text-[11px] font-black text-amber-300 uppercase block tracking-wider">
              Manutenção
            </span>
            <span className="text-3xl font-black text-white">
              {activeSubTab === 'mapa' ? mapCountIndisponiveis : countIndisponiveis}
            </span>
          </div>

          <div className="bg-purple-950/80 border-2 border-purple-400/50 rounded-2xl p-3.5 text-center shadow-md">
            <span className="text-[11px] font-black text-purple-300 uppercase block tracking-wider">
              {activeSubTab === 'mapa' ? 'Data Selecionada' : 'Campistas'}
            </span>
            <span className={cn("font-black text-white", activeSubTab === 'mapa' ? "text-xl sm:text-2xl mt-1 block" : "text-3xl")}>
              {activeSubTab === 'mapa' 
                ? format(mapTargetDate, 'dd/MM/yyyy')
                : campingBookings.reduce((sum, c) => sum + (c.peopleCount || 0), 0)
              }
            </span>
          </div>
        </div>
      </div>

      {/* ABA: MAPA DE OCUPAÇÃO DOS CHALÉS */}
      {activeSubTab === 'mapa' && (
        <div className="space-y-6">
          {/* BARRA DE CONTROLE DE DATA DO MAPA COM MARCADORES NOS DIAS */}
          <div className="bg-white rounded-3xl border-2 border-emerald-300 p-5 sm:p-6 shadow-md space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h4 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-emerald-700" />
                  Mapa de Ocupação dos Chalés por Período
                </h4>
                <p className="text-xs text-slate-600 font-medium">
                  Selecione a data ou fim de semana para visualizar em tempo real quais chalés estarão ocupados ou livres.
                </p>
              </div>

              {/* CONTROLES DE NAVEGAÇÃO DE DATA */}
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setMapTargetDate(prev => addDays(prev, -1))}
                  className="h-10 px-3 rounded-xl border-slate-200 text-slate-700 font-black text-xs hover:bg-slate-100 cursor-pointer"
                >
                  ◀ Dia Anterior
                </Button>

                {/* POPOVER CALENDÁRIO COM MARCADORES */}
                <Popover open={isMapCalendarOpen} onOpenChange={setIsMapCalendarOpen}>
                  <PopoverTrigger asChild>
                    <div
                      role="button"
                      tabIndex={0}
                      className="h-10 px-4 rounded-xl border-2 border-emerald-600 bg-emerald-50 text-emerald-950 font-black text-xs sm:text-sm flex items-center gap-2 cursor-pointer shadow-xs hover:bg-emerald-100 transition-all select-none"
                    >
                      <Calendar className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>{format(mapTargetDate, "dd/MM/yyyy (EEEE)", { locale: ptBR })}</span>
                      <Badge className={cn("text-[9px] font-black uppercase px-1.5 py-0.5", mapCountOcupados > 0 ? "bg-red-600 text-white" : "bg-emerald-600 text-white")}>
                        {mapCountOcupados > 0 ? `${mapCountOcupados} ocupado(s)` : '100% Livre'}
                      </Badge>
                    </div>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 rounded-3xl border-2 border-emerald-600 bg-white shadow-2xl overflow-hidden" align="center">
                    <div className="bg-emerald-950 text-white p-3 border-b border-emerald-800">
                      <h5 className="text-xs font-black uppercase tracking-tight flex items-center gap-2">
                        <CalendarDays className="w-4 h-4 text-amber-400" />
                        Escolha a Data do Mapa
                      </h5>
                      <p className="text-[10px] text-emerald-300">
                        Dias com reservas possuem marcadores no calendário
                      </p>
                    </div>
                    <div className="p-2 flex justify-center">
                      <CalendarUI
                        mode="single"
                        selected={mapTargetDate}
                        onSelect={(d) => {
                          if (d) {
                            setMapTargetDate(d);
                            setIsMapCalendarOpen(false);
                          }
                        }}
                        locale={ptBR}
                        className="p-1"
                      />
                    </div>
                  </PopoverContent>
                </Popover>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setMapTargetDate(prev => addDays(prev, 1))}
                  className="h-10 px-3 rounded-xl border-slate-200 text-slate-700 font-black text-xs hover:bg-slate-100 cursor-pointer"
                >
                  Próximo Dia ▶
                </Button>
              </div>
            </div>

            {/* ATALHOS RÁPIDOS DE FINS DE SEMANA */}
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="font-black text-slate-500 uppercase text-[10px] tracking-wider shrink-0">
                Atalhos de Fins de Semana:
              </span>
              {(() => {
                const todayStr = getROTodayStr();
                const todayDate = new Date(`${todayStr}T12:00:00`);
                const dow = todayDate.getDay();
                const offsetToFri = dow === 5 ? 0 : dow === 6 ? -1 : dow === 0 ? -2 : (5 - dow + 7) % 7;
                const baseFri = addDays(todayDate, offsetToFri);
                const shortcuts = [
                  { label: `Hoje (${format(todayDate, 'dd/MM')})`, date: todayStr },
                  ...Array.from({ length: 5 }, (_, idx) => {
                    const fri = addDays(baseFri, idx * 7);
                    const sun = addDays(fri, 2);
                    return {
                      label: `Sex ${format(fri, 'dd/MM')} a Dom ${format(sun, 'dd/MM')}`,
                      date: format(fri, 'yyyy-MM-dd')
                    };
                  })
                ];
                return shortcuts.map(shortcut => {
                  const isSelected = mapTargetDateStr === shortcut.date;
                  const hasReservations = Boolean(bookedDatesSummary[shortcut.date]);
                  return (
                    <button
                      key={shortcut.label}
                      type="button"
                      onClick={() => setMapTargetDate(new Date(`${shortcut.date}T12:00:00`))}
                      className={cn(
                        "px-3 py-1.5 rounded-xl font-black text-[11px] transition-all flex items-center gap-1.5 shadow-xs cursor-pointer",
                        isSelected
                          ? "bg-emerald-800 text-white shadow-sm ring-2 ring-emerald-500"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200"
                      )}
                    >
                      {hasReservations && <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />}
                      {shortcut.label}
                    </button>
                  );
                });
              })()}
            </div>

            {/* MARCADORES NOS DIAS: PRÓXIMAS DATAS COM RESERVAS REGISTRADAS */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-black text-slate-800 uppercase tracking-tight flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-red-500" />
                  Datas com Marcadores de Reservas Ativas:
                </span>
                <span className="text-[11px] font-bold text-slate-500">
                  {upcomingBookedDates.length} data(s) com chalés ocupados
                </span>
              </div>

              {upcomingBookedDates.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  Nenhuma reserva registrada para datas futuras. Todos os chalés estão disponíveis.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {upcomingBookedDates.map(item => {
                    const isCurrent = item.dateStr === mapTargetDateStr;
                    const dateFormatted = format(parseISO(item.dateStr), 'dd/MM (EEE)', { locale: ptBR });
                    const chaletsListText = item.bookings.map(b => `Ch ${String(b.chaleId).padStart(2, '0')}`).join(', ');
                    return (
                      <button
                        key={item.dateStr}
                        type="button"
                        onClick={() => setMapTargetDate(new Date(`${item.dateStr}T12:00:00`))}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all flex items-center gap-1.5 border shadow-xs cursor-pointer",
                          isCurrent
                            ? "bg-red-600 text-white border-red-700 ring-2 ring-red-400"
                            : "bg-white text-slate-800 border-red-200 hover:bg-red-50"
                        )}
                      >
                        <span className={cn("w-2 h-2 rounded-full", isCurrent ? "bg-white" : "bg-red-500")} />
                        <span>{dateFormatted}:</span>
                        <span className={cn("text-[10px] font-bold uppercase", isCurrent ? "text-red-100" : "text-red-700")}>
                          {chaletsListText} ({item.bookings.length})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* GRADE DOS 12 CHALÉS NA DATA SELECIONADA */}
          {/* GRUPO 1: CHALÉS DE ALVENARIA (01 AO 06) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b-2 border-emerald-800 pb-2">
              <h4 className="text-base sm:text-lg font-black text-emerald-950 flex items-center gap-2">
                <Home className="w-5 h-5 text-emerald-700" />
                Chalés de Alvenaria Tradicional (Chalés 01 ao 06)
              </h4>
              <Badge className="bg-emerald-100 text-emerald-900 border border-emerald-300 font-black text-[10px] uppercase">
                6 Unidades
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {chalesOnTargetDate.filter(c => c.type === 'alvenaria').map(unit => renderChaleMapCard(unit))}
            </div>
          </div>

          {/* GRUPO 2: CHALÉS DE VIDRO PANORÂMICO (07 AO 12) */}
          <div className="space-y-4 pt-4">
            <div className="flex items-center justify-between border-b-2 border-amber-600 pb-2">
              <h4 className="text-base sm:text-lg font-black text-amber-950 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-600" />
                Chalés de Vidro Panorâmico — Luxo (Chalés 07 ao 12)
              </h4>
              <Badge className="bg-amber-100 text-amber-900 border border-amber-300 font-black text-[10px] uppercase">
                6 Unidades
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {chalesOnTargetDate.filter(c => c.type === 'vidro').map(unit => renderChaleMapCard(unit))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL ADMIN: CADASTRAR / EDITAR PROPRIETÁRIO E ACESSOS HARMONIA */}
      <Dialog open={Boolean(editingHarmoniaOwner)} onOpenChange={(o) => !o && !isSavingHarmoniaOwner && setEditingHarmoniaOwner(null)}>
        <DialogContent className="sm:max-w-lg bg-white text-slate-900 border-2 border-emerald-200 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-emerald-950">
              {editingHarmoniaOwner
                ? `Gestão de Proprietário • Chalé ${String(editingHarmoniaOwner.chaleId).padStart(2, '0')} (Harmonia)`
                : ''}
            </DialogTitle>
          </DialogHeader>
          {editingHarmoniaOwner && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSavingHarmoniaOwner(true);
                try {
                  await adminUpsertHarmoniaOwner(editingHarmoniaOwner.chaleId, editingHarmoniaOwner);
                  await loadHarmoniaAdminData();
                  setEditingHarmoniaOwner(null);
                  toast({ title: 'Dados e acessos do proprietário salvos!' });
                } finally {
                  setIsSavingHarmoniaOwner(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'OWNED' } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'OWNED' ? "border-emerald-600 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Vendido / Com Proprietário
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'AVAILABLE_FOR_SALE', allowThirdPartyRentals: false } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'AVAILABLE_FOR_SALE' ? "border-amber-500 bg-amber-50 text-amber-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Disponível p/ Venda
                </button>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Nome do Chalé</label>
                <Input
                  value={editingHarmoniaOwner.customName}
                  onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, customName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Nome do Proprietário</label>
                  <Input
                    value={editingHarmoniaOwner.ownerName}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">CPF</label>
                  <Input
                    value={editingHarmoniaOwner.ownerCpf}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerCpf: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">E-mail</label>
                  <Input
                    value={editingHarmoniaOwner.ownerEmail}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerEmail: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">WhatsApp</label>
                  <Input
                    value={editingHarmoniaOwner.ownerPhone}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Chave PIX (para repasse de 75%)</label>
                  <Input
                    value={editingHarmoniaOwner.pixKey}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, pixKey: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Login do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessLogin}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessLogin: e.target.value })}
                    placeholder="CPF ou e-mail"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Senha do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessPassword}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessPassword: e.target.value })}
                    placeholder="Senha de acesso"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingHarmoniaOwner(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSavingHarmoniaOwner} className="bg-emerald-700 hover:bg-emerald-800 text-white font-black cursor-pointer">
                  {isSavingHarmoniaOwner ? 'Salvando...' : 'Salvar Proprietário'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ABA: HARMONIA (PROPRIETÁRIOS & REPASSES 25%) */}
      {activeSubTab === 'harmonia' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border-2 border-amber-300 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-black text-emerald-950 text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" /> Chalés Harmonia (07 ao 12) — Proprietários & Repasses (Taxa {HARMONIA_ADMIN_FEE_PCT}%)
                </h4>
                <p className="text-xs text-slate-600">
                  Acompanhe os proprietários da Coleção Fundadores, suas configurações de diárias e os repasses de 75% das reservas recebidas no Asaas.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a href="/proprietario?adminDemo=1" target="_blank" rel="noreferrer">
                  <Button
                    type="button"
                    size="sm"
                    className="bg-amber-400 hover:bg-amber-300 text-[#022112] font-black text-xs cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 mr-1.5" />
                    Visualizar Portal Demo (Admin)
                  </Button>
                </a>
                <Button variant="outline" size="sm" onClick={loadHarmoniaAdminData} disabled={isLoadingHarmonia}>
                  {isLoadingHarmonia ? 'Atualizando...' : 'Atualizar'}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {harmoniaOwners.map((ho) => (
                <div
                  key={ho.chaleId}
                  className={cn(
                    "rounded-2xl border-2 p-4 space-y-2 text-xs",
                    ho.status === 'OWNED' ? "border-emerald-300 bg-emerald-50/30" : "border-slate-200 bg-slate-50"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm text-slate-900">
                      Chalé {String(ho.chaleId).padStart(2, '0')}
                    </span>
                    <Badge className={ho.status === 'OWNED' ? 'bg-emerald-600 text-white' : 'bg-slate-400 text-white'}>
                      {ho.status === 'OWNED' ? 'VENDIDO' : 'DISPONÍVEL P/ VENDA'}
                    </Badge>
                  </div>
                  <div className="font-bold text-emerald-900">{ho.customName}</div>
                  {ho.status === 'OWNED' ? (
                    <div className="space-y-1 text-[11px] text-slate-700 pt-1 border-t border-slate-200">
                      <div>Proprietário: <strong>{ho.ownerName}</strong> ({ho.ownerCpf})</div>
                      <div>WhatsApp: <strong>{ho.ownerPhone}</strong> · PIX: <strong>{ho.pixKey}</strong></div>
                      <div>Login Portal: <strong className="font-mono">{ho.accessLogin}</strong> · Senha: <strong className="font-mono">{ho.accessPassword}</strong></div>
                      <div>
                        Locação terceiros:{' '}
                        <strong className={ho.allowThirdPartyRentals ? 'text-emerald-700' : 'text-amber-700'}>
                          {ho.allowThirdPartyRentals ? 'Ativada' : 'Uso pessoal exclusivo'}
                        </strong>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Diárias: Qui {formatCurrency(ho.rates.thursday)} · Sex {formatCurrency(ho.rates.friday)} · Sáb {formatCurrency(ho.rates.saturday)} · Dom {formatCurrency(ho.rates.sunday)}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Aguardando aquisição pelo site (/chales) ou cadastro pelo Admin.
                    </p>
                  )}
                  <div className="pt-2 flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingHarmoniaOwner({ ...ho })}
                      className="h-7 px-2.5 text-[11px] font-bold border-emerald-600 text-emerald-900 bg-white hover:bg-emerald-50 cursor-pointer"
                    >
                      <Edit className="w-3 h-3 mr-1" /> {ho.status === 'OWNED' ? 'Editar / Acessos' : 'Cadastrar Proprietário'}
                    </Button>
                    {ho.status === 'OWNED' && (
                      <a
                        href={`/proprietario?chale=${ho.chaleId}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2.5 text-[11px] font-black bg-[#022112] hover:bg-[#063b21] text-amber-300 cursor-pointer"
                        >
                          Abrir Portal
                        </Button>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border-2 border-emerald-200 p-6 shadow-sm space-y-4">
            <h4 className="font-black text-emerald-950 text-base">
              Locações Recebidas no Asaas & Repasses aos Proprietários
            </h4>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700 font-black uppercase">
                  <tr>
                    <th className="py-2.5 px-3 text-left">Chalé / Proprietário</th>
                    <th className="py-2.5 px-3 text-left">Hóspede / Período</th>
                    <th className="py-2.5 px-3 text-right">Bruto (Asaas)</th>
                    <th className="py-2.5 px-3 text-right">Taxa 25%</th>
                    <th className="py-2.5 px-3 text-right">Repasse (75%)</th>
                    <th className="py-2.5 px-3 text-center">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {harmoniaBookings.filter((b) => b.isPaid).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        Nenhuma locação paga nos Chalés Harmonia ainda.
                      </td>
                    </tr>
                  ) : (
                    harmoniaBookings
                      .filter((b) => b.isPaid)
                      .map((b) => {
                        const owner = harmoniaOwners.find((o) => o.chaleId === b.chaleId);
                        return (
                          <tr key={`${b.orderId}_${b.chaleId}`}>
                            <td className="py-2.5 px-3">
                              <div className="font-black text-slate-900">
                                Chalé {String(b.chaleId).padStart(2, '0')} · {owner?.customName || 'Harmonia'}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {owner?.ownerName || '—'} {owner?.pixKey ? `· PIX: ${owner.pixKey}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold">#{b.confirmationCode} · {b.guestName}</div>
                              <div className="text-[11px] text-slate-500">{b.checkInDate} → {b.checkOutDate}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold">{formatCurrency(b.grossAmount)}</td>
                            <td className="py-2.5 px-3 text-right text-emerald-700 font-bold">{formatCurrency(b.adminFeeAmount)}</td>
                            <td className="py-2.5 px-3 text-right font-black text-amber-900">{formatCurrency(b.netOwnerAmount)}</td>
                            <td className="py-2.5 px-3 text-center">
                              {b.payoutStatus === 'PAID' ? (
                                <Badge className="bg-emerald-600 text-white text-[10px]">
                                  ✓ Repassado
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={async () => {
                                    await markHarmoniaPayoutPaid(b.chaleId, b);
                                    await loadHarmoniaAdminData();
                                    toast({ title: `Repasse de ${formatCurrency(b.netOwnerAmount)} marcado como pago!` });
                                  }}
                                  className="h-7 px-2.5 text-[11px] font-black bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                                >
                                  Marcar Repassado
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ADMIN: CADASTRAR / EDITAR PROPRIETÁRIO E ACESSOS HARMONIA */}
      <Dialog open={Boolean(editingHarmoniaOwner)} onOpenChange={(o) => !o && !isSavingHarmoniaOwner && setEditingHarmoniaOwner(null)}>
        <DialogContent className="sm:max-w-lg bg-white text-slate-900 border-2 border-emerald-200 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-emerald-950">
              {editingHarmoniaOwner
                ? `Gestão de Proprietário • Chalé ${String(editingHarmoniaOwner.chaleId).padStart(2, '0')} (Harmonia)`
                : ''}
            </DialogTitle>
          </DialogHeader>
          {editingHarmoniaOwner && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSavingHarmoniaOwner(true);
                try {
                  await adminUpsertHarmoniaOwner(editingHarmoniaOwner.chaleId, editingHarmoniaOwner);
                  await loadHarmoniaAdminData();
                  setEditingHarmoniaOwner(null);
                  toast({ title: 'Dados e acessos do proprietário salvos!' });
                } finally {
                  setIsSavingHarmoniaOwner(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'OWNED' } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'OWNED' ? "border-emerald-600 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Vendido / Com Proprietário
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'AVAILABLE_FOR_SALE', allowThirdPartyRentals: false } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'AVAILABLE_FOR_SALE' ? "border-amber-500 bg-amber-50 text-amber-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Disponível p/ Venda
                </button>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Nome do Chalé</label>
                <Input
                  value={editingHarmoniaOwner.customName}
                  onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, customName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Nome do Proprietário</label>
                  <Input
                    value={editingHarmoniaOwner.ownerName}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">CPF</label>
                  <Input
                    value={editingHarmoniaOwner.ownerCpf}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerCpf: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">E-mail</label>
                  <Input
                    value={editingHarmoniaOwner.ownerEmail}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerEmail: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">WhatsApp</label>
                  <Input
                    value={editingHarmoniaOwner.ownerPhone}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Chave PIX (para repasse de 75%)</label>
                  <Input
                    value={editingHarmoniaOwner.pixKey}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, pixKey: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Login do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessLogin}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessLogin: e.target.value })}
                    placeholder="CPF ou e-mail"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Senha do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessPassword}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessPassword: e.target.value })}
                    placeholder="Senha de acesso"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingHarmoniaOwner(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSavingHarmoniaOwner} className="bg-emerald-700 hover:bg-emerald-800 text-white font-black cursor-pointer">
                  {isSavingHarmoniaOwner ? 'Salvando...' : 'Salvar Proprietário'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ABA: CHALÉS (MOSTRA TODOS OS 12 CHALÉS NO PAINEL ADMIN) */}
      {activeSubTab === 'chales' && (
        <div className="space-y-6">
          
          {/* BARRA DE FILTRO E BUSCA */}
          <div className="bg-white rounded-3xl border-2 border-emerald-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-96">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Buscar chalé, hóspede, telefone ou código..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 rounded-xl border-slate-300 focus-visible:ring-emerald-600 font-bold text-xs sm:text-sm text-slate-900"
                />
              </div>

              {/* Botões de Filtro */}
              <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
                <button
                  onClick={() => setFilterStatus('todos')}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap",
                    filterStatus === 'todos' 
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  )}
                >
                  Todos ({chalesList.length})
                </button>

                <button
                  onClick={() => setFilterStatus('disponivel')}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap border",
                    filterStatus === 'disponivel' 
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-sm"
                      : "bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100"
                  )}
                >
                  Livres ({countDisponiveis})
                </button>

                <button
                  onClick={() => setFilterStatus('ocupado')}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap border",
                    filterStatus === 'ocupado' 
                      ? "bg-red-600 text-white border-red-700 shadow-sm"
                      : "bg-red-50 text-red-900 border-red-300 hover:bg-red-100"
                  )}
                >
                  Ocupados ({countOcupados})
                </button>

                <button
                  onClick={() => setFilterStatus('indisponivel')}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap border",
                    filterStatus === 'indisponivel' 
                      ? "bg-amber-400 text-slate-950 border-amber-500 shadow-sm"
                      : "bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100"
                  )}
                >
                  Manutenção ({countIndisponiveis})
                </button>
              </div>
            </div>
          </div>

          {/* GRID DOS 12 CHALÉS: FUNDO BRANCO E ALTO CONTRASTE */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filteredChales.map((unit) => {
              const isOccupied = unit.status === 'ocupado';
              const isAvailable = unit.status === 'disponivel';
              const isBlocked = unit.status === 'indisponivel';
              const res = unit.reservation;

              return (
                <div
                  key={unit.id}
                  className={cn(
                    "rounded-[2rem] border-2 p-5 sm:p-6 shadow-md transition-all flex flex-col justify-between space-y-4 bg-white",
                    isAvailable && "border-emerald-400",
                    isOccupied && "border-red-400",
                    isBlocked && "border-amber-400 bg-amber-50/10"
                  )}
                >
                  {/* TOPO DO CARD: CHALÉ E STATUS */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        "p-3 rounded-2xl font-black text-sm shrink-0 flex items-center justify-center shadow-xs",
                        isAvailable && "bg-emerald-100 text-emerald-950 border border-emerald-300",
                        isOccupied && "bg-red-100 text-red-950 border border-red-300",
                        isBlocked && "bg-amber-100 text-amber-950 border border-amber-300"
                      )}>
                        <Home className="w-5 h-5 stroke-[2.5]" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-slate-900 text-amber-400">
                            Chalé {String(unit.id).padStart(2, '0')}
                          </span>
                          <span className="text-xs font-black text-slate-900">
                            {unit.type === 'alvenaria' ? 'Alvenaria Tradicional' : 'Vidro Panorâmico (Luxo)'}
                          </span>
                        </div>
                        <h4 className="font-black text-lg text-slate-950 mt-0.5">{unit.name}</h4>
                        <span className="text-xs font-bold text-slate-800 block">
                          Entrada: 15h · Saída: 12h · Café das 07h às 10h
                        </span>
                      </div>
                    </div>

                    {/* BADGES: Ocupado=Vermelho, Livre=Verde, Manutenção=Amarelo */}
                    <Badge className={cn(
                      "font-black uppercase tracking-wider text-xs px-3.5 py-1.5 rounded-xl shadow-xs",
                      isAvailable && "bg-emerald-600 text-white border border-emerald-700",
                      isOccupied && "bg-red-600 text-white border border-red-700 animate-pulse",
                      isBlocked && "bg-amber-400 text-slate-950 border border-amber-500 font-black"
                    )}>
                      {isAvailable ? 'LIVRE' : isOccupied ? 'OCUPADO' : 'MANUTENÇÃO'}
                    </Badge>
                  </div>

                  {/* SE OCUPADO: DADOS DO HÓSPEDE E FERRAMENTAS COM FUNDO BRANCO */}
                  {isOccupied && res ? (
                    <div className="space-y-4">
                      
                      <div className="bg-white rounded-2xl p-4 border-2 border-red-200 shadow-xs space-y-3">
                        {(res.chaletsCount || 1) > 1 && Array.isArray(res.allChaleIds) && res.allChaleIds.length > 1 && (
                          <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl px-3 py-1.5 text-[11px] font-black flex items-center justify-between gap-2 flex-wrap">
                            <span>🏡 Reserva Conjunta ({res.chaletsCount} unidades): {formatChaleIdsLabel(res.allChaleIds)}</span>
                            {res.orderHolderName && res.orderHolderName !== res.guestName && (
                              <span className="text-emerald-800">Comprador: {res.orderHolderName}</span>
                            )}
                          </div>
                        )}
                        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                          <div>
                            <span className="text-[10px] font-black uppercase text-red-700 tracking-wider block">
                              {(res.chaletsCount || 1) > 1 && res.orderHolderName && res.orderHolderName !== res.guestName
                                ? `Hóspede do Chalé ${String(unit.id).padStart(2, '0')}`
                                : 'Responsável da Reserva'}
                            </span>
                            <span className="font-black text-base text-slate-950">{res.guestName}</span>
                            {res.adultNames && res.adultNames.length > 1 && (
                              <span className="text-xs text-slate-700 font-bold block mt-0.5">
                                Acompanhante: {res.adultNames[1]}
                              </span>
                            )}
                            {res.childNames && res.childNames.length > 0 && (
                              <span className="text-xs text-slate-600 font-semibold block mt-0.5">
                                Crianças ({res.childNames.length}): {res.childNames.map(c => c.name).join(', ')}
                              </span>
                            )}
                            <span className="text-xs text-slate-800 font-bold flex items-center gap-1.5 mt-1">
                              <Phone className="w-3.5 h-3.5 text-emerald-600" /> {res.phone}
                            </span>
                          </div>

                          <div className="text-right">
                            <Badge className="font-black text-[11px] bg-amber-400 text-slate-950 border-amber-500 uppercase">
                              {res.packageTitle}
                            </Badge>
                            <span className="text-[10px] text-emerald-800 font-black block mt-1 uppercase">
                              {res.occupancyType === 'individual' ? 'Individual (1 adulto)' : 'Casal (2 adultos)'}
                            </span>
                            <span className="text-[11px] text-slate-600 font-bold block mt-0.5">
                              Cód: {res.confirmationCode || `CHA-${res.chaleId}`}
                            </span>
                          </div>
                        </div>

                        {/* DETALHES DE DATAS E HORÁRIOS */}
                        <div className="grid grid-cols-2 gap-2 text-xs font-bold bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-500 block">Check-in:</span>
                            <span className="text-slate-950 font-black">{res.checkInDate} às {res.checkInTime}</span>
                          </div>
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-500 block">Check-out:</span>
                            <span className="text-slate-950 font-black">{res.checkOutDate} às {res.checkOutTime}</span>
                          </div>
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-500 block">
                              {(res.chaletsCount || 1) > 1 ? `Valor Total (${res.chaletsCount} chalés):` : 'Valor da Reserva:'}
                            </span>
                            <span className="text-emerald-700 font-black text-sm">{formatCurrency(res.totalPrice)}</span>
                          </div>
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-500 block">Forma de Pagamento:</span>
                            <span className="text-slate-900 font-black">{res.paymentMethod || 'PIX'}</span>
                          </div>
                        </div>

                        {/* BOTÕES DE FERRAMENTAS: LEGÍVEIS, COM ÍCONES E FUNDO BRANCO */}
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 block">
                            Ações Rápidas • Controle de Reserva
                          </span>

                          <div className="space-y-1.5">
                            {/* LINHA 1 DE AÇÕES: STATUS, CHECK-IN, ITENS E DESOCUPAR */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              {/* PAGO OK */}
                              <Button
                                size="sm"
                                onClick={() => handleTogglePayment(res)}
                                className={cn(
                                  "h-10 rounded-xl font-black flex items-center justify-center gap-1.5 px-2 border-2 bg-white transition-all shadow-xs",
                                  res.status === 'paid'
                                    ? "border-emerald-600 text-emerald-800 hover:bg-emerald-50"
                                    : "border-amber-500 text-amber-800 hover:bg-amber-50"
                                )}
                                title="Alterar status de pagamento"
                              >
                                <Check className="w-3.5 h-3.5 stroke-[3] text-emerald-600 shrink-0" />
                                <span className="text-slate-900 font-black text-[9px] uppercase tracking-wider">
                                  {res.status === 'paid' ? 'PAGO OK' : 'A PAGAR'}
                                </span>
                              </Button>

                              {/* CHECK-IN */}
                              <Button
                                size="sm"
                                onClick={() => handleToggleCheckIn(res)}
                                className={cn(
                                  "h-10 rounded-xl font-black flex items-center justify-center gap-1.5 px-2 border-2 bg-white transition-all shadow-xs",
                                  res.isCheckedIn
                                    ? "border-blue-600 text-blue-800 hover:bg-blue-50"
                                    : "border-slate-400 text-slate-800 hover:bg-slate-50"
                                )}
                                title="Registrar hóspede no chalé"
                              >
                                <UserCheck className="w-3.5 h-3.5 stroke-[2.5] text-blue-600 shrink-0" />
                                <span className="text-slate-900 font-black text-[9px] uppercase tracking-wider">
                                  {res.isCheckedIn ? 'NO CHALÉ' : 'CHECK-IN'}
                                </span>
                              </Button>

                              {/* + PRODUTOS / SERVIÇOS */}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenAddItems(res)}
                                className="h-10 rounded-xl font-black flex items-center justify-center gap-1.5 px-2 border-2 border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-800 shadow-xs"
                                title="Adicionar produtos e serviços (quiosques, quadriciclos, refeições, pesca)"
                              >
                                <ShoppingBag className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="text-slate-900 font-black text-[9px] uppercase tracking-wider">
                                  + PRODUTOS
                                </span>
                              </Button>

                              {/* DESOCUPAR / LIBERAR CHALÉ */}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDesocuparChale(res)}
                                className="h-10 rounded-xl font-black flex items-center justify-center gap-1.5 px-2 border-2 border-teal-600 bg-white hover:bg-teal-50 text-teal-800 shadow-xs"
                                title="Marcar como desocupado e liberar chalé para novas reservas no site"
                              >
                                <DoorOpen className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                                <span className="text-slate-900 font-black text-[9px] uppercase tracking-wider">
                                  DESOCUPAR
                                </span>
                              </Button>
                            </div>

                            {/* LINHA 2 DE AÇÕES: GESTÃO E COMPROVANTES */}
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                              {/* REAGENDAR */}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenReschedule(res)}
                                className="h-10 rounded-xl font-black flex items-center justify-center gap-1.5 px-2 border-2 border-indigo-500 bg-white hover:bg-indigo-50 shadow-xs"
                                title="Reagendar estadia"
                              >
                                <CalendarDays className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                <span className="text-slate-900 font-black text-[8.5px] uppercase tracking-wider">
                                  REAGENDAR
                                </span>
                              </Button>

                              {/* EDITAR */}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenEditBooking(res)}
                                className="h-10 rounded-xl font-black flex items-center justify-center gap-1.5 px-2 border-2 border-amber-500 bg-white hover:bg-amber-50 shadow-xs"
                                title="Editar dados da reserva"
                              >
                                <Edit className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span className="text-slate-900 font-black text-[8.5px] uppercase tracking-wider">
                                  EDITAR
                                </span>
                              </Button>

                              {/* CANCELAR */}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDeleteBooking(res)}
                                className="h-10 rounded-xl font-black flex items-center justify-center gap-1.5 px-2 border-2 border-rose-500 bg-white hover:bg-rose-50 shadow-xs"
                                title="Cancelar/Excluir reserva e liberar chalé"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span className="text-slate-900 font-black text-[8.5px] uppercase tracking-wider">
                                  CANCELAR
                                </span>
                              </Button>

                              {/* VOUCHER EM IMAGEM */}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenVoucherModal(res)}
                                className={cn(
                                  "h-10 rounded-xl font-black flex items-center justify-center gap-1.5 px-2 border-2 shadow-xs",
                                  res.last_voucher_sent_at
                                    ? "border-emerald-500 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                    : "border-purple-500 bg-white hover:bg-purple-50 text-slate-900"
                                )}
                                title={res.last_voucher_sent_at ? "Voucher já gerado/enviado (clique para reenviar)" : "Gerar e compartilhar voucher oficial em imagem"}
                              >
                                <ImageIcon className={cn("w-3.5 h-3.5 shrink-0", res.last_voucher_sent_at ? "text-emerald-600" : "text-purple-600")} />
                                <span className="font-black text-[8.5px] uppercase tracking-wider">
                                  {res.last_voucher_sent_at ? "REENVIAR" : "VOUCHER"}
                                </span>
                              </Button>

                              {/* ANEXO / COMPROVANTE */}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenReceiptModal(res)}
                                className={cn(
                                  "h-10 rounded-xl font-black flex items-center justify-center gap-1.5 px-2 border-2 bg-white hover:bg-slate-50 shadow-xs col-span-2 sm:col-span-1",
                                  res.receiptUrl ? "border-emerald-500" : "border-slate-400"
                                )}
                                title="Visualizar ou anexar comprovante de pagamento"
                              >
                                <Paperclip className={cn("w-3.5 h-3.5 shrink-0", res.receiptUrl ? "text-emerald-600" : "text-slate-600")} />
                                <span className="text-slate-900 font-black text-[8.5px] uppercase tracking-wider">
                                  {res.receiptUrl ? 'ANEXO ✓' : 'ANEXO'}
                                </span>
                              </Button>
                            </div>
                          </div>
                        </div>

                        {/* NOTAS INTERNAS GERAIS */}
                        <div className="bg-[#0b2b24] text-white p-3.5 rounded-2xl shadow-inner border border-emerald-900 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                              <StickyNote className="w-3.5 h-3.5 text-amber-400" />
                              Notas Internas Gerais
                            </span>
                            {editingNoteChaleId !== unit.id && (
                              <button
                                onClick={() => {
                                  setEditingNoteChaleId(unit.id);
                                  setCurrentNoteText(res.notes || '');
                                }}
                                className="text-[10px] font-bold text-amber-400 hover:underline"
                              >
                                Editar Nota
                              </button>
                            )}
                          </div>

                          {editingNoteChaleId === unit.id ? (
                            <div className="space-y-2">
                              <Textarea
                                value={currentNoteText}
                                onChange={(e) => setCurrentNoteText(e.target.value)}
                                className="bg-black/30 border-emerald-700/60 text-white text-xs rounded-xl min-h-[60px]"
                                placeholder="Digite anotações internas para este chalé..."
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={() => handleSaveNote(res, currentNoteText)}
                                  className="h-7 px-3 bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-[10px] rounded-lg"
                                >
                                  Salvar Nota
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingNoteChaleId(null)}
                                  className="h-7 px-2 text-white/60 hover:text-white text-[10px]"
                                >
                                  Cancelar
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <p 
                              onClick={() => {
                                setEditingNoteChaleId(unit.id);
                                setCurrentNoteText(res.notes || '');
                              }}
                              className="text-xs text-emerald-100 font-medium italic cursor-pointer hover:text-white transition-colors"
                            >
                              "{res.notes || 'Sem anotações internas. Clique para adicionar.'}"
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* SE DISPONÍVEL OU EM MANUTENÇÃO */
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-center space-y-3">
                      <p className="text-sm font-black text-slate-900">
                        {isAvailable ? "✨ Chalé Totalmente Disponível" : "⛔ Bloqueado para Manutenção / Em Breve"}
                      </p>
                      <p className="text-xs text-slate-700 font-medium max-w-sm mx-auto">
                        {isAvailable 
                          ? "Este chalé está limpo, higienizado e pronto para receber hóspedes."
                          : "Temporariamente indisponível para reservas online."}
                      </p>

                      {isAvailable && (
                        <Button
                          onClick={() => handleOpenNewBooking(unit.id)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider rounded-xl h-10 px-6 shadow-sm"
                        >
                          + Reservar este Chalé
                        </Button>
                      )}
                    </div>
                  )}

                  {/* RODAPÉ DO CARD: CAPACIDADE E MANUTENÇÃO COM ALTO CONTRASTE */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                    <span className="text-xs font-black text-slate-950">
                      Capacidade Máx: 2 adultos (+ até 2 crianças)
                    </span>

                    {isOccupied && res ? (
                      <Button
                        size="sm"
                        onClick={() => handleDesocuparChale(res)}
                        className="bg-teal-600 hover:bg-teal-700 text-white font-black text-xs uppercase tracking-wider rounded-xl h-9 px-3 shadow-xs flex items-center gap-1.5 border border-teal-700"
                        title="Desocupar o chalé e torná-lo livre imediatamente no site"
                      >
                        <DoorOpen className="w-3.5 h-3.5" />
                        Desocupar Chalé
                      </Button>
                    ) : (unit as any).isIndeterminateOccupied ? (
                      <Button
                        size="sm"
                        onClick={() => handleToggleIndeterminateOccupy(unit.id, false)}
                        className="bg-teal-600 hover:bg-teal-700 text-white font-black text-xs uppercase tracking-wider rounded-xl h-9 px-3 shadow-xs flex items-center gap-1.5 border border-teal-700"
                        title="Desocupar o chalé (permanência indeterminada) e torná-lo livre imediatamente"
                      >
                        <DoorOpen className="w-3.5 h-3.5" />
                        Desocupar Chalé
                      </Button>
                    ) : isAvailable ? (
                      <Button
                        size="sm"
                        onClick={() => handleToggleIndeterminateOccupy(unit.id, true)}
                        className="bg-red-600 hover:bg-red-700 text-white font-black text-xs uppercase tracking-wider rounded-xl h-9 px-3 shadow-xs flex items-center gap-1.5 border border-red-700"
                        title="Marcar este chalé como ocupado por permanência indeterminada"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        Ocupar Chalé
                      </Button>
                    ) : null}
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRangeSelection(undefined);
                          setCalendarModalChaleId(unit.id);
                        }}
                        className="rounded-xl text-xs font-black uppercase tracking-wider h-9 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 flex items-center gap-1.5"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        Datas / Períodos
                        {(chaleBlockedDatesMap[unit.id]?.length || 0) > 0 && (
                          <span className="bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded-full text-[10px] font-black">
                            {chaleBlockedDatesMap[unit.id].length}
                          </span>
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleBlock(unit.id)}
                        className={cn(
                          "rounded-xl text-xs font-black uppercase tracking-wider h-9 transition-all shadow-xs",
                          isBlocked 
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 font-black" 
                            : "bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-400 font-black"
                        )}
                      >
                        {isBlocked ? "Liberar Disponibilidade" : "Bloquear p/ Manutenção"}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL ADMIN: CADASTRAR / EDITAR PROPRIETÁRIO E ACESSOS HARMONIA */}
      <Dialog open={Boolean(editingHarmoniaOwner)} onOpenChange={(o) => !o && !isSavingHarmoniaOwner && setEditingHarmoniaOwner(null)}>
        <DialogContent className="sm:max-w-lg bg-white text-slate-900 border-2 border-emerald-200 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-emerald-950">
              {editingHarmoniaOwner
                ? `Gestão de Proprietário • Chalé ${String(editingHarmoniaOwner.chaleId).padStart(2, '0')} (Harmonia)`
                : ''}
            </DialogTitle>
          </DialogHeader>
          {editingHarmoniaOwner && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSavingHarmoniaOwner(true);
                try {
                  await adminUpsertHarmoniaOwner(editingHarmoniaOwner.chaleId, editingHarmoniaOwner);
                  await loadHarmoniaAdminData();
                  setEditingHarmoniaOwner(null);
                  toast({ title: 'Dados e acessos do proprietário salvos!' });
                } finally {
                  setIsSavingHarmoniaOwner(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'OWNED' } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'OWNED' ? "border-emerald-600 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Vendido / Com Proprietário
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'AVAILABLE_FOR_SALE', allowThirdPartyRentals: false } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'AVAILABLE_FOR_SALE' ? "border-amber-500 bg-amber-50 text-amber-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Disponível p/ Venda
                </button>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Nome do Chalé</label>
                <Input
                  value={editingHarmoniaOwner.customName}
                  onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, customName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Nome do Proprietário</label>
                  <Input
                    value={editingHarmoniaOwner.ownerName}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">CPF</label>
                  <Input
                    value={editingHarmoniaOwner.ownerCpf}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerCpf: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">E-mail</label>
                  <Input
                    value={editingHarmoniaOwner.ownerEmail}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerEmail: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">WhatsApp</label>
                  <Input
                    value={editingHarmoniaOwner.ownerPhone}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Chave PIX (para repasse de 75%)</label>
                  <Input
                    value={editingHarmoniaOwner.pixKey}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, pixKey: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Login do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessLogin}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessLogin: e.target.value })}
                    placeholder="CPF ou e-mail"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Senha do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessPassword}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessPassword: e.target.value })}
                    placeholder="Senha de acesso"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingHarmoniaOwner(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSavingHarmoniaOwner} className="bg-emerald-700 hover:bg-emerald-800 text-white font-black cursor-pointer">
                  {isSavingHarmoniaOwner ? 'Salvando...' : 'Salvar Proprietário'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ABA: HARMONIA (PROPRIETÁRIOS & REPASSES 25%) */}
      {activeSubTab === 'harmonia' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border-2 border-amber-300 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-black text-emerald-950 text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" /> Chalés Harmonia (07 ao 12) — Proprietários & Repasses (Taxa {HARMONIA_ADMIN_FEE_PCT}%)
                </h4>
                <p className="text-xs text-slate-600">
                  Acompanhe os proprietários da Coleção Fundadores, suas configurações de diárias e os repasses de 75% das reservas recebidas no Asaas.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a href="/proprietario?adminDemo=1" target="_blank" rel="noreferrer">
                  <Button
                    type="button"
                    size="sm"
                    className="bg-amber-400 hover:bg-amber-300 text-[#022112] font-black text-xs cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 mr-1.5" />
                    Visualizar Portal Demo (Admin)
                  </Button>
                </a>
                <Button variant="outline" size="sm" onClick={loadHarmoniaAdminData} disabled={isLoadingHarmonia}>
                  {isLoadingHarmonia ? 'Atualizando...' : 'Atualizar'}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {harmoniaOwners.map((ho) => (
                <div
                  key={ho.chaleId}
                  className={cn(
                    "rounded-2xl border-2 p-4 space-y-2 text-xs",
                    ho.status === 'OWNED' ? "border-emerald-300 bg-emerald-50/30" : "border-slate-200 bg-slate-50"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm text-slate-900">
                      Chalé {String(ho.chaleId).padStart(2, '0')}
                    </span>
                    <Badge className={ho.status === 'OWNED' ? 'bg-emerald-600 text-white' : 'bg-slate-400 text-white'}>
                      {ho.status === 'OWNED' ? 'VENDIDO' : 'DISPONÍVEL P/ VENDA'}
                    </Badge>
                  </div>
                  <div className="font-bold text-emerald-900">{ho.customName}</div>
                  {ho.status === 'OWNED' ? (
                    <div className="space-y-1 text-[11px] text-slate-700 pt-1 border-t border-slate-200">
                      <div>Proprietário: <strong>{ho.ownerName}</strong> ({ho.ownerCpf})</div>
                      <div>WhatsApp: <strong>{ho.ownerPhone}</strong> · PIX: <strong>{ho.pixKey}</strong></div>
                      <div>Login Portal: <strong className="font-mono">{ho.accessLogin}</strong> · Senha: <strong className="font-mono">{ho.accessPassword}</strong></div>
                      <div>
                        Locação terceiros:{' '}
                        <strong className={ho.allowThirdPartyRentals ? 'text-emerald-700' : 'text-amber-700'}>
                          {ho.allowThirdPartyRentals ? 'Ativada' : 'Uso pessoal exclusivo'}
                        </strong>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Diárias: Qui {formatCurrency(ho.rates.thursday)} · Sex {formatCurrency(ho.rates.friday)} · Sáb {formatCurrency(ho.rates.saturday)} · Dom {formatCurrency(ho.rates.sunday)}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Aguardando aquisição pelo site (/chales) ou cadastro pelo Admin.
                    </p>
                  )}
                  <div className="pt-2 flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingHarmoniaOwner({ ...ho })}
                      className="h-7 px-2.5 text-[11px] font-bold border-emerald-600 text-emerald-900 bg-white hover:bg-emerald-50 cursor-pointer"
                    >
                      <Edit className="w-3 h-3 mr-1" /> {ho.status === 'OWNED' ? 'Editar / Acessos' : 'Cadastrar Proprietário'}
                    </Button>
                    {ho.status === 'OWNED' && (
                      <a
                        href={`/proprietario?chale=${ho.chaleId}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2.5 text-[11px] font-black bg-[#022112] hover:bg-[#063b21] text-amber-300 cursor-pointer"
                        >
                          Abrir Portal
                        </Button>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border-2 border-emerald-200 p-6 shadow-sm space-y-4">
            <h4 className="font-black text-emerald-950 text-base">
              Locações Recebidas no Asaas & Repasses aos Proprietários
            </h4>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700 font-black uppercase">
                  <tr>
                    <th className="py-2.5 px-3 text-left">Chalé / Proprietário</th>
                    <th className="py-2.5 px-3 text-left">Hóspede / Período</th>
                    <th className="py-2.5 px-3 text-right">Bruto (Asaas)</th>
                    <th className="py-2.5 px-3 text-right">Taxa 25%</th>
                    <th className="py-2.5 px-3 text-right">Repasse (75%)</th>
                    <th className="py-2.5 px-3 text-center">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {harmoniaBookings.filter((b) => b.isPaid).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        Nenhuma locação paga nos Chalés Harmonia ainda.
                      </td>
                    </tr>
                  ) : (
                    harmoniaBookings
                      .filter((b) => b.isPaid)
                      .map((b) => {
                        const owner = harmoniaOwners.find((o) => o.chaleId === b.chaleId);
                        return (
                          <tr key={`${b.orderId}_${b.chaleId}`}>
                            <td className="py-2.5 px-3">
                              <div className="font-black text-slate-900">
                                Chalé {String(b.chaleId).padStart(2, '0')} · {owner?.customName || 'Harmonia'}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {owner?.ownerName || '—'} {owner?.pixKey ? `· PIX: ${owner.pixKey}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold">#{b.confirmationCode} · {b.guestName}</div>
                              <div className="text-[11px] text-slate-500">{b.checkInDate} → {b.checkOutDate}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold">{formatCurrency(b.grossAmount)}</td>
                            <td className="py-2.5 px-3 text-right text-emerald-700 font-bold">{formatCurrency(b.adminFeeAmount)}</td>
                            <td className="py-2.5 px-3 text-right font-black text-amber-900">{formatCurrency(b.netOwnerAmount)}</td>
                            <td className="py-2.5 px-3 text-center">
                              {b.payoutStatus === 'PAID' ? (
                                <Badge className="bg-emerald-600 text-white text-[10px]">
                                  ✓ Repassado
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={async () => {
                                    await markHarmoniaPayoutPaid(b.chaleId, b);
                                    await loadHarmoniaAdminData();
                                    toast({ title: `Repasse de ${formatCurrency(b.netOwnerAmount)} marcado como pago!` });
                                  }}
                                  className="h-7 px-2.5 text-[11px] font-black bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                                >
                                  Marcar Repassado
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ADMIN: CADASTRAR / EDITAR PROPRIETÁRIO E ACESSOS HARMONIA */}
      <Dialog open={Boolean(editingHarmoniaOwner)} onOpenChange={(o) => !o && !isSavingHarmoniaOwner && setEditingHarmoniaOwner(null)}>
        <DialogContent className="sm:max-w-lg bg-white text-slate-900 border-2 border-emerald-200 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-emerald-950">
              {editingHarmoniaOwner
                ? `Gestão de Proprietário • Chalé ${String(editingHarmoniaOwner.chaleId).padStart(2, '0')} (Harmonia)`
                : ''}
            </DialogTitle>
          </DialogHeader>
          {editingHarmoniaOwner && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSavingHarmoniaOwner(true);
                try {
                  await adminUpsertHarmoniaOwner(editingHarmoniaOwner.chaleId, editingHarmoniaOwner);
                  await loadHarmoniaAdminData();
                  setEditingHarmoniaOwner(null);
                  toast({ title: 'Dados e acessos do proprietário salvos!' });
                } finally {
                  setIsSavingHarmoniaOwner(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'OWNED' } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'OWNED' ? "border-emerald-600 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Vendido / Com Proprietário
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'AVAILABLE_FOR_SALE', allowThirdPartyRentals: false } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'AVAILABLE_FOR_SALE' ? "border-amber-500 bg-amber-50 text-amber-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Disponível p/ Venda
                </button>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Nome do Chalé</label>
                <Input
                  value={editingHarmoniaOwner.customName}
                  onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, customName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Nome do Proprietário</label>
                  <Input
                    value={editingHarmoniaOwner.ownerName}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">CPF</label>
                  <Input
                    value={editingHarmoniaOwner.ownerCpf}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerCpf: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">E-mail</label>
                  <Input
                    value={editingHarmoniaOwner.ownerEmail}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerEmail: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">WhatsApp</label>
                  <Input
                    value={editingHarmoniaOwner.ownerPhone}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Chave PIX (para repasse de 75%)</label>
                  <Input
                    value={editingHarmoniaOwner.pixKey}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, pixKey: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Login do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessLogin}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessLogin: e.target.value })}
                    placeholder="CPF ou e-mail"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Senha do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessPassword}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessPassword: e.target.value })}
                    placeholder="Senha de acesso"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingHarmoniaOwner(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSavingHarmoniaOwner} className="bg-emerald-700 hover:bg-emerald-800 text-white font-black cursor-pointer">
                  {isSavingHarmoniaOwner ? 'Salvando...' : 'Salvar Proprietário'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ABA: CAMPING */}
      {activeSubTab === 'camping' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border-2 border-emerald-200 p-6 shadow-sm">
            <h4 className="font-black text-emerald-950 text-lg flex items-center gap-2 mb-4">
              <Tent className="w-5 h-5 text-emerald-700" /> Reservas de Camping Balneário Lessa
            </h4>
            
            {campingBookings.length === 0 ? (
              <div className="p-8 text-center text-slate-600 text-xs font-bold bg-slate-50 rounded-2xl border border-slate-200">
                Nenhum pernoite de camping registrado no momento.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {campingBookings.map((camp, idx) => (
                  <div key={idx} className="p-4 rounded-2xl border border-slate-300 bg-slate-50 flex items-center justify-between shadow-xs">
                    <div>
                      <span className="font-black text-base text-emerald-950 block">{camp.customerName}</span>
                      <span className="text-xs font-bold text-slate-700 block">{camp.peopleCount} campista(s) · {camp.phone}</span>
                      <span className="text-xs text-emerald-800 font-black block mt-1">Data: {camp.date}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-sans font-black text-emerald-950 text-lg block">{formatCurrency(camp.totalPrice)}</span>
                      <Badge className="font-black text-[10px] bg-emerald-100 text-emerald-950 border-emerald-400 uppercase">
                        {camp.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL ADMIN: CADASTRAR / EDITAR PROPRIETÁRIO E ACESSOS HARMONIA */}
      <Dialog open={Boolean(editingHarmoniaOwner)} onOpenChange={(o) => !o && !isSavingHarmoniaOwner && setEditingHarmoniaOwner(null)}>
        <DialogContent className="sm:max-w-lg bg-white text-slate-900 border-2 border-emerald-200 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-emerald-950">
              {editingHarmoniaOwner
                ? `Gestão de Proprietário • Chalé ${String(editingHarmoniaOwner.chaleId).padStart(2, '0')} (Harmonia)`
                : ''}
            </DialogTitle>
          </DialogHeader>
          {editingHarmoniaOwner && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSavingHarmoniaOwner(true);
                try {
                  await adminUpsertHarmoniaOwner(editingHarmoniaOwner.chaleId, editingHarmoniaOwner);
                  await loadHarmoniaAdminData();
                  setEditingHarmoniaOwner(null);
                  toast({ title: 'Dados e acessos do proprietário salvos!' });
                } finally {
                  setIsSavingHarmoniaOwner(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'OWNED' } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'OWNED' ? "border-emerald-600 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Vendido / Com Proprietário
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'AVAILABLE_FOR_SALE', allowThirdPartyRentals: false } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'AVAILABLE_FOR_SALE' ? "border-amber-500 bg-amber-50 text-amber-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Disponível p/ Venda
                </button>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Nome do Chalé</label>
                <Input
                  value={editingHarmoniaOwner.customName}
                  onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, customName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Nome do Proprietário</label>
                  <Input
                    value={editingHarmoniaOwner.ownerName}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">CPF</label>
                  <Input
                    value={editingHarmoniaOwner.ownerCpf}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerCpf: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">E-mail</label>
                  <Input
                    value={editingHarmoniaOwner.ownerEmail}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerEmail: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">WhatsApp</label>
                  <Input
                    value={editingHarmoniaOwner.ownerPhone}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Chave PIX (para repasse de 75%)</label>
                  <Input
                    value={editingHarmoniaOwner.pixKey}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, pixKey: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Login do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessLogin}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessLogin: e.target.value })}
                    placeholder="CPF ou e-mail"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Senha do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessPassword}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessPassword: e.target.value })}
                    placeholder="Senha de acesso"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingHarmoniaOwner(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSavingHarmoniaOwner} className="bg-emerald-700 hover:bg-emerald-800 text-white font-black cursor-pointer">
                  {isSavingHarmoniaOwner ? 'Salvando...' : 'Salvar Proprietário'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ABA: HARMONIA (PROPRIETÁRIOS & REPASSES 25%) */}
      {activeSubTab === 'harmonia' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border-2 border-amber-300 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-black text-emerald-950 text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" /> Chalés Harmonia (07 ao 12) — Proprietários & Repasses (Taxa {HARMONIA_ADMIN_FEE_PCT}%)
                </h4>
                <p className="text-xs text-slate-600">
                  Acompanhe os proprietários da Coleção Fundadores, suas configurações de diárias e os repasses de 75% das reservas recebidas no Asaas.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a href="/proprietario?adminDemo=1" target="_blank" rel="noreferrer">
                  <Button
                    type="button"
                    size="sm"
                    className="bg-amber-400 hover:bg-amber-300 text-[#022112] font-black text-xs cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 mr-1.5" />
                    Visualizar Portal Demo (Admin)
                  </Button>
                </a>
                <Button variant="outline" size="sm" onClick={loadHarmoniaAdminData} disabled={isLoadingHarmonia}>
                  {isLoadingHarmonia ? 'Atualizando...' : 'Atualizar'}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {harmoniaOwners.map((ho) => (
                <div
                  key={ho.chaleId}
                  className={cn(
                    "rounded-2xl border-2 p-4 space-y-2 text-xs",
                    ho.status === 'OWNED' ? "border-emerald-300 bg-emerald-50/30" : "border-slate-200 bg-slate-50"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm text-slate-900">
                      Chalé {String(ho.chaleId).padStart(2, '0')}
                    </span>
                    <Badge className={ho.status === 'OWNED' ? 'bg-emerald-600 text-white' : 'bg-slate-400 text-white'}>
                      {ho.status === 'OWNED' ? 'VENDIDO' : 'DISPONÍVEL P/ VENDA'}
                    </Badge>
                  </div>
                  <div className="font-bold text-emerald-900">{ho.customName}</div>
                  {ho.status === 'OWNED' ? (
                    <div className="space-y-1 text-[11px] text-slate-700 pt-1 border-t border-slate-200">
                      <div>Proprietário: <strong>{ho.ownerName}</strong> ({ho.ownerCpf})</div>
                      <div>WhatsApp: <strong>{ho.ownerPhone}</strong> · PIX: <strong>{ho.pixKey}</strong></div>
                      <div>Login Portal: <strong className="font-mono">{ho.accessLogin}</strong> · Senha: <strong className="font-mono">{ho.accessPassword}</strong></div>
                      <div>
                        Locação terceiros:{' '}
                        <strong className={ho.allowThirdPartyRentals ? 'text-emerald-700' : 'text-amber-700'}>
                          {ho.allowThirdPartyRentals ? 'Ativada' : 'Uso pessoal exclusivo'}
                        </strong>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Diárias: Qui {formatCurrency(ho.rates.thursday)} · Sex {formatCurrency(ho.rates.friday)} · Sáb {formatCurrency(ho.rates.saturday)} · Dom {formatCurrency(ho.rates.sunday)}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Aguardando aquisição pelo site (/chales) ou cadastro pelo Admin.
                    </p>
                  )}
                  <div className="pt-2 flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingHarmoniaOwner({ ...ho })}
                      className="h-7 px-2.5 text-[11px] font-bold border-emerald-600 text-emerald-900 bg-white hover:bg-emerald-50 cursor-pointer"
                    >
                      <Edit className="w-3 h-3 mr-1" /> {ho.status === 'OWNED' ? 'Editar / Acessos' : 'Cadastrar Proprietário'}
                    </Button>
                    {ho.status === 'OWNED' && (
                      <a
                        href={`/proprietario?chale=${ho.chaleId}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2.5 text-[11px] font-black bg-[#022112] hover:bg-[#063b21] text-amber-300 cursor-pointer"
                        >
                          Abrir Portal
                        </Button>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border-2 border-emerald-200 p-6 shadow-sm space-y-4">
            <h4 className="font-black text-emerald-950 text-base">
              Locações Recebidas no Asaas & Repasses aos Proprietários
            </h4>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700 font-black uppercase">
                  <tr>
                    <th className="py-2.5 px-3 text-left">Chalé / Proprietário</th>
                    <th className="py-2.5 px-3 text-left">Hóspede / Período</th>
                    <th className="py-2.5 px-3 text-right">Bruto (Asaas)</th>
                    <th className="py-2.5 px-3 text-right">Taxa 25%</th>
                    <th className="py-2.5 px-3 text-right">Repasse (75%)</th>
                    <th className="py-2.5 px-3 text-center">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {harmoniaBookings.filter((b) => b.isPaid).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        Nenhuma locação paga nos Chalés Harmonia ainda.
                      </td>
                    </tr>
                  ) : (
                    harmoniaBookings
                      .filter((b) => b.isPaid)
                      .map((b) => {
                        const owner = harmoniaOwners.find((o) => o.chaleId === b.chaleId);
                        return (
                          <tr key={`${b.orderId}_${b.chaleId}`}>
                            <td className="py-2.5 px-3">
                              <div className="font-black text-slate-900">
                                Chalé {String(b.chaleId).padStart(2, '0')} · {owner?.customName || 'Harmonia'}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {owner?.ownerName || '—'} {owner?.pixKey ? `· PIX: ${owner.pixKey}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold">#{b.confirmationCode} · {b.guestName}</div>
                              <div className="text-[11px] text-slate-500">{b.checkInDate} → {b.checkOutDate}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold">{formatCurrency(b.grossAmount)}</td>
                            <td className="py-2.5 px-3 text-right text-emerald-700 font-bold">{formatCurrency(b.adminFeeAmount)}</td>
                            <td className="py-2.5 px-3 text-right font-black text-amber-900">{formatCurrency(b.netOwnerAmount)}</td>
                            <td className="py-2.5 px-3 text-center">
                              {b.payoutStatus === 'PAID' ? (
                                <Badge className="bg-emerald-600 text-white text-[10px]">
                                  ✓ Repassado
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={async () => {
                                    await markHarmoniaPayoutPaid(b.chaleId, b);
                                    await loadHarmoniaAdminData();
                                    toast({ title: `Repasse de ${formatCurrency(b.netOwnerAmount)} marcado como pago!` });
                                  }}
                                  className="h-7 px-2.5 text-[11px] font-black bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                                >
                                  Marcar Repassado
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ADMIN: CADASTRAR / EDITAR PROPRIETÁRIO E ACESSOS HARMONIA */}
      <Dialog open={Boolean(editingHarmoniaOwner)} onOpenChange={(o) => !o && !isSavingHarmoniaOwner && setEditingHarmoniaOwner(null)}>
        <DialogContent className="sm:max-w-lg bg-white text-slate-900 border-2 border-emerald-200 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-emerald-950">
              {editingHarmoniaOwner
                ? `Gestão de Proprietário • Chalé ${String(editingHarmoniaOwner.chaleId).padStart(2, '0')} (Harmonia)`
                : ''}
            </DialogTitle>
          </DialogHeader>
          {editingHarmoniaOwner && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSavingHarmoniaOwner(true);
                try {
                  await adminUpsertHarmoniaOwner(editingHarmoniaOwner.chaleId, editingHarmoniaOwner);
                  await loadHarmoniaAdminData();
                  setEditingHarmoniaOwner(null);
                  toast({ title: 'Dados e acessos do proprietário salvos!' });
                } finally {
                  setIsSavingHarmoniaOwner(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'OWNED' } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'OWNED' ? "border-emerald-600 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Vendido / Com Proprietário
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHarmoniaOwner((prev) => prev ? { ...prev, status: 'AVAILABLE_FOR_SALE', allowThirdPartyRentals: false } : prev)}
                  className={cn(
                    "p-2 rounded-xl border-2 font-black cursor-pointer",
                    editingHarmoniaOwner.status === 'AVAILABLE_FOR_SALE' ? "border-amber-500 bg-amber-50 text-amber-950" : "border-slate-200 text-slate-500"
                  )}
                >
                  Disponível p/ Venda
                </button>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Nome do Chalé</label>
                <Input
                  value={editingHarmoniaOwner.customName}
                  onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, customName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Nome do Proprietário</label>
                  <Input
                    value={editingHarmoniaOwner.ownerName}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">CPF</label>
                  <Input
                    value={editingHarmoniaOwner.ownerCpf}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerCpf: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">E-mail</label>
                  <Input
                    value={editingHarmoniaOwner.ownerEmail}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerEmail: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">WhatsApp</label>
                  <Input
                    value={editingHarmoniaOwner.ownerPhone}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, ownerPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Chave PIX (para repasse de 75%)</label>
                  <Input
                    value={editingHarmoniaOwner.pixKey}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, pixKey: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Login do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessLogin}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessLogin: e.target.value })}
                    placeholder="CPF ou e-mail"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Senha do Portal</label>
                  <Input
                    value={editingHarmoniaOwner.accessPassword}
                    onChange={(e) => setEditingHarmoniaOwner({ ...editingHarmoniaOwner, accessPassword: e.target.value })}
                    placeholder="Senha de acesso"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingHarmoniaOwner(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSavingHarmoniaOwner} className="bg-emerald-700 hover:bg-emerald-800 text-white font-black cursor-pointer">
                  {isSavingHarmoniaOwner ? 'Salvando...' : 'Salvar Proprietário'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL COMPLETO: NOVA RESERVA INTERNA DE CHALÉ OU ALTERAR RESERVA */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-2xl rounded-3xl p-5 sm:p-6 bg-white border-2 border-emerald-200 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader className="space-y-1 border-b border-slate-100 pb-3">
            <DialogTitle className="text-lg font-black text-emerald-950 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-500" />
              {isEditing
                ? `Alterar Reserva • Chalé ${String(formChaleId).padStart(2, '0')}`
                : isChaleLocked
                ? `Nova Reserva Interna • Chalé ${String(formChaleId).padStart(2, '0')}`
                : 'Nova Reserva Interna de Chalé'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600 font-medium">
              Motor oficial de datas, pacotes comerciais, nomes de todos os ocupantes, adição de serviços e geração de QR Code PIX / Cartão.
            </DialogDescription>
          </DialogHeader>

          {/* ABAS DENTRO DO MESMO CARD: PEDIDO ORIGINAL VS EDIÇÃO */}
          {isEditing && selectedOriginalReservation && (
            <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200 mt-2">
              <button
                type="button"
                onClick={() => setModalTab('original')}
                className={cn(
                  "flex-1 py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer",
                  modalTab === 'original'
                    ? "bg-emerald-950 text-white shadow-md ring-2 ring-emerald-500"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
                )}
              >
                <ClipboardList className="w-4 h-4 text-amber-400" />
                📋 1. Pedido Original do Cliente
              </button>
              <button
                type="button"
                onClick={() => setModalTab('edit')}
                className={cn(
                  "flex-1 py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer",
                  modalTab === 'edit'
                    ? "bg-amber-400 text-slate-950 shadow-md ring-2 ring-amber-500"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
                )}
              >
                <Edit className="w-4 h-4 text-slate-950" />
                ✏️ 2. Ajustar / Editar Reserva
              </button>
            </div>
          )}

          {isEditing && selectedOriginalReservation && modalTab === 'original' ? (
            <div className="space-y-4 py-2">
              {/* Card Principal: Resumo Oficial do Pedido Escolhido pelo Cliente */}
              <div className="bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white p-4 sm:p-5 rounded-2xl border-2 border-emerald-400/80 shadow-lg space-y-4">
                {/* Topo do Resumo */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black">
                      <Home className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider block">
                        Chalé Reservado • Unidade {String(selectedOriginalReservation.chaleId).padStart(2, '0')}
                      </span>
                      <span className="text-sm sm:text-base font-black text-white">
                        {selectedOriginalReservation.packageTitle}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge className={cn(
                      "text-[10px] font-black uppercase px-2.5 py-1",
                      selectedOriginalReservation.status === 'paid' ? "bg-emerald-500 text-slate-950" : "bg-amber-400 text-slate-950"
                    )}>
                      {selectedOriginalReservation.status === 'paid' ? 'PAGO ✓' : 'AGUARDANDO PAGTO'}
                    </Badge>
                    {selectedOriginalReservation.confirmationCode && (
                      <Badge variant="outline" className="text-amber-300 border-amber-400/50 font-black text-[10px]">
                        Cód: {selectedOriginalReservation.confirmationCode}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Grid: Dados do Comprador e Estadia */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Comprador / Titular */}
                  <div className="bg-white/5 p-3 rounded-xl border border-white/10 space-y-1">
                    <span className="text-[10px] font-black uppercase text-emerald-300 block">👤 Dados do Comprador:</span>
                    <div className="font-bold text-white text-sm">{selectedOriginalReservation.guestName}</div>
                    <div className="text-slate-300 text-[11px]">CPF: {selectedOriginalReservation.cpf || 'Não informado'}</div>
                    <div className="text-slate-300 text-[11px]">WhatsApp: {selectedOriginalReservation.phone}</div>
                    <div className="text-emerald-300 text-[11px] font-bold">Forma: {selectedOriginalReservation.paymentMethod}</div>
                  </div>

                  {/* Estadia e Horários */}
                  <div className="bg-white/5 p-3 rounded-xl border border-white/10 space-y-1">
                    <span className="text-[10px] font-black uppercase text-emerald-300 block">📅 Período de Estadia:</span>
                    <div className="text-white text-xs font-bold">
                      Check-in: <span className="text-amber-300">{selectedOriginalReservation.checkInDate} às {selectedOriginalReservation.checkInTime}</span>
                    </div>
                    <div className="text-white text-xs font-bold">
                      Check-out: <span className="text-amber-300">{selectedOriginalReservation.checkOutDate} às {selectedOriginalReservation.checkOutTime}</span>
                    </div>
                    <div className="text-[11px] text-emerald-200">
                      Modalidade: {selectedOriginalReservation.occupancyType === 'casal' ? 'Casal (2 Adultos)' : 'Individual (1 Adulto)'}
                    </div>
                  </div>
                </div>

                {/* Hóspedes Cadastrados */}
                <div className="bg-white/5 p-3 rounded-xl border border-white/10 space-y-2">
                  <span className="text-[10px] font-black uppercase text-amber-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    Hóspedes Cadastrados para Check-in:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="bg-black/20 p-2.5 rounded-lg border border-white/5">
                      <span className="text-[10px] text-emerald-300 uppercase block font-bold">Adulto 1 (Titular):</span>
                      <span className="font-black text-white text-sm">{selectedOriginalReservation.adultNames?.[0] || selectedOriginalReservation.guestName}</span>
                    </div>
                    {selectedOriginalReservation.occupancyType === 'casal' && (
                      <div className="bg-black/20 p-2.5 rounded-lg border border-white/5">
                        <span className="text-[10px] text-emerald-300 uppercase block font-bold">Adulto 2 (Acompanhante):</span>
                        {selectedOriginalReservation.adultNames?.[1] && !selectedOriginalReservation.adultNames[1].toLowerCase().includes('acompanhante') ? (
                          <span className="font-black text-white text-sm">{selectedOriginalReservation.adultNames[1]}</span>
                        ) : (
                          <span className="font-bold text-amber-300 italic">⚠️ Pendente de Preenchimento</span>
                        )}
                      </div>
                    )}
                    {selectedOriginalReservation.childNames && selectedOriginalReservation.childNames.length > 0 && (
                      <div className="col-span-1 sm:col-span-2 bg-black/20 p-2.5 rounded-lg border border-white/5">
                        <span className="text-[10px] text-amber-300 uppercase block font-bold">Crianças ({selectedOriginalReservation.childNames.length}):</span>
                        <div className="space-y-0.5 mt-0.5">
                          {selectedOriginalReservation.childNames.map((c, i) => (
                            <div key={i} className="text-white text-xs font-bold">👶 {c.name} ({c.ageLabel})</div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Serviços Adicionais Contratados no Pedido */}
                <div className="bg-white/5 p-3 rounded-xl border border-white/10 space-y-2">
                  <span className="text-[10px] font-black uppercase text-emerald-300 flex items-center gap-1.5">
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Serviços Adicionais Inclusos no Pedido:
                  </span>
                  {selectedOriginalReservation.extraItems && selectedOriginalReservation.extraItems.length > 0 ? (
                    <div className="space-y-1.5">
                      {selectedOriginalReservation.extraItems.map((ext, i) => (
                        <div key={i} className="flex items-center justify-between bg-black/20 px-2.5 py-1.5 rounded-lg border border-white/5 text-xs">
                          <span className="font-bold text-white">
                            • {ext.quantity}x {ext.name}{ext.timeSlot ? ` (Horário: ${ext.timeSlot})` : ''}
                          </span>
                          <span className="font-black text-amber-300">{formatCurrency(ext.price)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-300 italic bg-black/20 p-2.5 rounded-lg">
                      ✓ Nenhum serviço extra foi adicionado na compra online (apenas a estadia no chalé com Day Use incluso).
                    </div>
                  )}
                </div>

                {/* Composição Financeira e Cálculo */}
                <div className="bg-black/40 p-3.5 rounded-xl border border-amber-400/40 space-y-2">
                  <span className="text-[10px] font-black uppercase text-amber-300 block">
                    💰 Discriminação Financeira Oficial do Pedido:
                  </span>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-slate-300">
                      <span>Hospedagem no Chalé (Valor Tabela):</span>
                      <span className="font-bold">{formatCurrency(selectedOriginalReservation.grossPrice || Math.round(selectedOriginalReservation.totalPrice / 0.9))}</span>
                    </div>
                    {selectedOriginalReservation.extraItems && selectedOriginalReservation.extraItems.length > 0 && (
                      <div className="flex justify-between text-slate-300">
                        <span>Serviços Opcionais ({selectedOriginalReservation.extraItems.length}):</span>
                        <span className="font-bold">
                          {formatCurrency(selectedOriginalReservation.extraItems.reduce((acc, it) => acc + it.price, 0))}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-emerald-400 font-bold">
                      <span>Desconto Reserva Online (10% OFF):</span>
                      <span>- 10% Aplicado</span>
                    </div>
                    <div className="border-t border-white/10 pt-1.5 flex justify-between text-sm sm:text-base font-black text-amber-300">
                      <span>Valor Total da Reserva:</span>
                      <span>{formatCurrency(selectedOriginalReservation.totalPrice)}</span>
                    </div>
                  </div>

                  {/* Caixa de Esclarecimento Amigável */}
                  <div className="bg-emerald-950/80 border border-emerald-500/40 p-2.5 rounded-lg text-[11px] text-emerald-100 leading-snug">
                    ℹ️ <strong>Esclarecimento do Valor:</strong>{' '}
                    {(selectedOriginalReservation.chaletsCount || 1) > 1 && selectedOriginalReservation.allChaleIds ? (
                      <>
                        Esta unidade faz parte de uma <strong>reserva conjunta de {selectedOriginalReservation.chaletsCount} chalés ({formatChaleIdsLabel(selectedOriginalReservation.allChaleIds)})</strong>. Valor de tabela total: <strong>{formatCurrency(selectedOriginalReservation.grossPrice || Math.round(selectedOriginalReservation.totalPrice / 0.9))}</strong>. Com 10% OFF do site, o total do pedido ficou em <strong>{formatCurrency(selectedOriginalReservation.totalPrice)}</strong>.
                      </>
                    ) : (
                      <>
                        Valor de tabela da hospedagem: <strong>{formatCurrency(selectedOriginalReservation.grossPrice || Math.round(selectedOriginalReservation.totalPrice / 0.9))}</strong>. Com o desconto automático de 10% do site, o valor final ficou em <strong>{formatCurrency(selectedOriginalReservation.totalPrice)}</strong>.
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Botões do Rodapé na Aba do Pedido Original */}
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  onClick={() => setModalTab('edit')}
                  className="flex-1 h-11 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Edit className="w-4 h-4 text-slate-950" />
                  ✏️ Ir para Edição desta Reserva
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  className="h-11 rounded-xl border-slate-300 text-slate-700 font-bold text-xs"
                >
                  Fechar Visualização
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-4 py-2">
            {/* 1. UNIDADE DO CHALÉ (TRAVADO QUANDO SELECIONADO NO CARD ESPECÍFICO) */}
            {isChaleLocked ? (
              <div className="bg-gradient-to-r from-emerald-950 via-[#042817] to-slate-950 text-white p-3.5 rounded-2xl border-2 border-amber-400 flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="p-2 bg-amber-400 text-slate-950 rounded-xl font-black">
                    <Home className="w-5 h-5" />
                  </span>
                  <div>
                    <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider block">
                      Unidade Selecionada para Reserva Interna
                    </span>
                    <span className="font-black text-sm sm:text-base text-white">
                      {selectedUnitObj.name} ({selectedUnitObj.modelLabel})
                    </span>
                  </div>
                </div>
                <Badge className="bg-amber-400 text-slate-950 font-black text-[10px] uppercase px-2.5 py-1">
                  Chalé {String(formChaleId).padStart(2, '0')} Fixo
                </Badge>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-black text-slate-900">Selecione o Chalé (01 ao 12):</Label>
                  {modalCheckingAvailability && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                      <Loader2 className="w-3 h-3 animate-spin" /> Verificando disponibilidade...
                    </span>
                  )}
                </div>
                <select
                  value={formChaleId}
                  onChange={(e) => setFormChaleId(Number(e.target.value))}
                  className={cn(
                    "w-full h-11 px-3 rounded-xl border-2 font-black text-xs text-slate-950",
                    modalBookedChaleIds.includes(formChaleId)
                      ? "border-red-400 bg-red-50/70"
                      : "border-emerald-300 bg-emerald-50/40"
                  )}
                >
                  {CHALE_UNITS.map(u => {
                    const isOccupied = modalBookedChaleIds.includes(u.id);
                    return (
                      <option key={u.id} value={u.id} disabled={isOccupied}>
                        {u.name} ({u.type === 'alvenaria' ? 'Alvenaria' : 'Vidro Panorâmico'}) — {isOccupied ? 'OCUPADO / INDISPONÍVEL' : 'LIVRE'}
                      </option>
                    );
                  })}
                </select>
                {modalBookedChaleIds.includes(formChaleId) && (
                  <p className="text-[11px] font-bold text-red-600 flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    O Chalé {String(formChaleId).padStart(2, '0')} já está ocupado ou bloqueado neste período. Escolha outro chalé livre ou altere as datas.
                  </p>
                )}
              </div>
            )}

            {/* 2. MOTOR DE CALENDÁRIO E ATALHOS DE PACOTES COMERCIAIS */}
            <div className="bg-emerald-50/50 p-3.5 rounded-2xl border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-black uppercase text-emerald-950 flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-emerald-700" />
                  Datas, Horários e Pacotes Oficiais de Hospedagem
                </span>
                <span className="text-[10.5px] font-bold text-emerald-800">
                  Check-in: {formCheckInTime} · Check-out: {formCheckOutTime} ({modalStayPricing.nightsCount} noite{modalStayPricing.nightsCount > 1 ? 's' : ''})
                </span>
              </div>

              {/* Atalhos Rápidos de Pacotes Comerciais */}
              <div className="space-y-1">
                <Label className="text-[11px] font-black text-slate-900">Pacote Comercial / Modalidade de Estadia:</Label>
                <select
                  value={formPackageType}
                  onChange={(e) => handleSelectPackagePreset(e.target.value as any)}
                  className="w-full h-10 px-3 rounded-xl border-2 border-emerald-500 bg-white font-black text-xs text-slate-950 shadow-2xs"
                >
                  <optgroup label="🔥 Combos Promocionais (10% OFF Automático)">
                    <option value="combo-2n-sex-dom">Combo 2 Noites — Sexta a Domingo (Casal R$ 819 · Ind. R$ 639)</option>
                    <option value="combo-2n-qui-sab">Combo 2 Noites — Quinta a Sábado (Casal R$ 702 · Ind. R$ 522)</option>
                    <option value="combo-2n-sab-seg">Combo 2 Noites — Sábado a Segunda (Casal R$ 711 · Ind. R$ 531)</option>
                    <option value="combo-3n-qui-dom">Combo 3 Noites — Quinta a Domingo (Casal R$ 1.125 · Ind. R$ 855)</option>
                    <option value="combo-3n-sex-seg">Combo 3 Noites — Sexta a Segunda (Casal R$ 1.107 · Ind. R$ 837)</option>
                    <option value="combo-4n-qui-seg">Combo 4 Noites — Quinta a Segunda (Casal R$ 1.413 · Ind. R$ 1.053)</option>
                  </optgroup>
                  <optgroup label="📅 Diárias Avulsas (1 Noite)">
                    <option value="diaria-qui-sex">Diária Avulsa — Quinta a Sexta (Casal R$ 340 · Ind. R$ 240)</option>
                    <option value="diaria-sex-sab">Diária Avulsa — Sexta a Sábado (Casal R$ 440 · Ind. R$ 340)</option>
                    <option value="diaria-sab-dom">Diária Avulsa — Sábado a Domingo (Casal R$ 470 · Ind. R$ 370)</option>
                    <option value="diaria-dom-seg">Diária Avulsa — Domingo a Segunda (Casal R$ 320 · Ind. R$ 220)</option>
                  </optgroup>
                  <optgroup label="⚙️ Personalizado">
                    <option value="custom">Período / Valor Personalizado</option>
                  </optgroup>
                </select>
              </div>

              {/* Calendário Interativo de Entrada e Saída + Horários */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] font-black text-slate-900">📅 Data de Entrada (Check-in):</Label>
                  <div className="flex gap-1.5">
                    <Popover open={isInCalendarOpen} onOpenChange={setIsInCalendarOpen}>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="flex-1 h-10 px-3 rounded-xl border-2 border-emerald-600 bg-white hover:bg-emerald-50 text-left font-black text-xs text-slate-950 flex items-center justify-between"
                        >
                          <span>
                            {formCheckInDate ? format(new Date(`${formCheckInDate}T12:00:00`), 'dd/MM/yyyy (EEE)', { locale: ptBR }) : 'Selecionar'}
                          </span>
                          <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-2 bg-white rounded-2xl border-2 border-emerald-600 shadow-xl" align="start">
                        <CalendarUI
                          mode="single"
                          selected={formCheckInDate ? new Date(`${formCheckInDate}T12:00:00`) : undefined}
                          onSelect={(d) => d && handleModalSelectCheckIn(d)}
                          disabled={(d) => !isChaleCheckInDay(d)}
                          locale={ptBR}
                        />
                      </PopoverContent>
                    </Popover>
                    <Input
                      type="time"
                      value={formCheckInTime}
                      onChange={(e) => setFormCheckInTime(e.target.value)}
                      className="w-24 h-10 text-xs font-black rounded-xl border-slate-300 bg-white text-slate-950"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-black text-slate-900">📅 Data de Saída (Check-out):</Label>
                  <div className="flex gap-1.5">
                    <Popover open={isOutCalendarOpen} onOpenChange={setIsOutCalendarOpen}>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="flex-1 h-10 px-3 rounded-xl border-2 border-amber-500 bg-white hover:bg-amber-50 text-left font-black text-xs text-slate-950 flex items-center justify-between"
                        >
                          <span>
                            {formCheckOutDate ? format(new Date(`${formCheckOutDate}T12:00:00`), 'dd/MM/yyyy (EEE)', { locale: ptBR }) : 'Selecionar'}
                          </span>
                          <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-2 bg-white rounded-2xl border-2 border-amber-500 shadow-xl" align="end">
                        <CalendarUI
                          mode="single"
                          selected={formCheckOutDate ? new Date(`${formCheckOutDate}T12:00:00`) : undefined}
                          onSelect={(d) => d && handleModalSelectCheckOut(d)}
                          disabled={(d) => !isChaleCheckOutDay(d)}
                          locale={ptBR}
                        />
                      </PopoverContent>
                    </Popover>
                    <Input
                      type="time"
                      value={formCheckOutTime}
                      onChange={(e) => setFormCheckOutTime(e.target.value)}
                      className="w-24 h-10 text-xs font-black rounded-xl border-slate-300 bg-white text-slate-950"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 3. OCUPAÇÃO E NOMES DE TODOS OS OCUPANTES (ADULTOS E CRIANÇAS) */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-black uppercase text-slate-950 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-700" />
                  Ocupação e Identificação de Todos os Hóspedes
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFormOccupancyType('casal');
                      setFormCustomPriceOverride(null);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-black border transition-all cursor-pointer",
                      formOccupancyType === 'casal'
                        ? "bg-amber-400 text-slate-950 border-amber-500 shadow-2xs"
                        : "bg-white text-slate-700 border-slate-300"
                    )}
                  >
                    👥 Casal (2 Adultos)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormOccupancyType('individual');
                      setFormCustomPriceOverride(null);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-black border transition-all cursor-pointer",
                      formOccupancyType === 'individual'
                        ? "bg-amber-400 text-slate-950 border-amber-500 shadow-2xs"
                        : "bg-white text-slate-700 border-slate-300"
                    )}
                  >
                    👤 Individual (1 Adulto)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-black text-slate-900">Adulto 1 • Hóspede Titular:</Label>
                  <Input
                    placeholder="Nome completo do titular"
                    value={formGuestName}
                    onChange={(e) => setFormGuestName(e.target.value)}
                    className="h-10 text-xs font-bold rounded-xl border-slate-300 bg-white text-slate-900"
                  />
                </div>

                {formOccupancyType === 'casal' && (
                  <div className="space-y-1">
                    <Label className="text-xs font-black text-slate-900 flex items-center justify-between">
                      <span>Adulto 2 • Acompanhante:</span>
                      <span className="text-[10px] text-red-600 font-black uppercase">* Obrigatório Check-in</span>
                    </Label>
                    <Input
                      placeholder="Nome completo do acompanhante..."
                      value={formAdult2Name}
                      onChange={(e) => setFormAdult2Name(e.target.value)}
                      className={cn(
                        "h-10 text-xs font-bold rounded-xl bg-white text-slate-900",
                        !formAdult2Name.trim() || formAdult2Name.trim().toLowerCase().includes('acompanhante')
                          ? "border-2 border-amber-500 bg-amber-50/50"
                          : "border-slate-300"
                      )}
                    />
                    {(!formAdult2Name.trim() || formAdult2Name.trim().toLowerCase().includes('acompanhante')) && (
                      <span className="text-[10px] text-amber-700 font-bold block">
                        ⚠️ Nome real obrigatório para realizar o check-in na portaria.
                      </span>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <Label className="text-xs font-black text-slate-900">WhatsApp / Telefone:</Label>
                  <Input
                    placeholder="(69) 99999-0000"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="h-10 text-xs font-bold rounded-xl border-slate-300 bg-white text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-black text-slate-900">CPF do Titular:</Label>
                  <Input
                    placeholder="000.000.000-00"
                    value={formCpf}
                    onChange={(e) => setFormCpf(e.target.value)}
                    className="h-10 text-xs font-bold rounded-xl border-slate-300 bg-white text-slate-900"
                  />
                </div>
              </div>

              {/* Adicional de Crianças (Filhos dos Hóspedes — até 2 por chalé) */}
              <div className="pt-2.5 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                      <Baby className="w-4 h-4 text-amber-600" />
                      Crianças Adicionais neste Chalé (Filhos • Máx 2):
                    </span>
                    <span className="text-[10px] font-bold text-slate-600 block">
                      Até 11 anos: R$ 50/noite (R$ 45 em combo) · 12+ anos: R$ 100/noite (R$ 90 em combo)
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={formKids.length === 0}
                      onClick={() => {
                        setFormKids(prev => prev.slice(0, -1));
                        setFormCustomPriceOverride(null);
                      }}
                      className="h-8 w-8 p-0 rounded-lg border-slate-300"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </Button>
                    <span className="w-6 text-center font-black text-xs text-slate-950">{formKids.length}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={formKids.length >= 2}
                      onClick={() => {
                        if (formKids.length < 2) {
                          setFormKids(prev => [...prev, { name: '', ageGroup: 'under11' }]);
                          setFormCustomPriceOverride(null);
                        }
                      }}
                      className="h-8 w-8 p-0 rounded-lg border-slate-300"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {formKids.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {formKids.map((kid, idx) => (
                      <div key={idx} className="bg-amber-50/70 p-2.5 rounded-xl border border-amber-200 space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-black text-amber-950">Criança {idx + 1}:</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setFormKids(prev => prev.map((k, i) => (i === idx ? { ...k, ageGroup: 'under11' } : k)));
                                setFormCustomPriceOverride(null);
                              }}
                              className={cn(
                                "px-2 py-0.5 rounded text-[10px] font-black border cursor-pointer",
                                kid.ageGroup === 'under11'
                                  ? "bg-amber-400 text-slate-950 border-amber-500"
                                  : "bg-white text-slate-600 border-slate-200"
                              )}
                            >
                              Até 11 anos
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setFormKids(prev => prev.map((k, i) => (i === idx ? { ...k, ageGroup: '12plus' } : k)));
                                setFormCustomPriceOverride(null);
                              }}
                              className={cn(
                                "px-2 py-0.5 rounded text-[10px] font-black border cursor-pointer",
                                kid.ageGroup === '12plus'
                                  ? "bg-amber-400 text-slate-950 border-amber-500"
                                  : "bg-white text-slate-600 border-slate-200"
                              )}
                            >
                              12+ anos
                            </button>
                          </div>
                        </div>
                        <Input
                          placeholder={`Nome e idade da criança ${idx + 1}`}
                          value={kid.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormKids(prev => prev.map((k, i) => (i === idx ? { ...k, name: val } : k)));
                          }}
                          className="h-9 text-xs font-bold bg-white border-amber-300 rounded-lg"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 4. ADIÇÃO DE SERVIÇOS EXTRAS NA RESERVA (QUIOSQUES, QUADRICICLOS, DIVERSÕES) */}
            <div className="bg-white p-3.5 rounded-2xl border-2 border-emerald-100 space-y-3">
              <span className="text-xs font-black uppercase text-emerald-950 flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-emerald-700" />
                Adição de Serviços Opcionais na Mesma Reserva (Quiosque, Quadriciclo, Diversões)
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Quiosque */}
                <div className="space-y-1">
                  <Label className="text-[11px] font-black text-slate-800">Adicionar Quiosque:</Label>
                  <div className="flex gap-1.5">
                    <select
                      value={extraKioskType}
                      onChange={(e) => {
                        setExtraKioskType(e.target.value as any);
                        setFormCustomPriceOverride(null);
                      }}
                      className="flex-1 h-9 px-2.5 rounded-xl border border-slate-300 bg-slate-50 font-bold text-xs text-slate-900"
                    >
                      <option value="none">Nenhum Quiosque</option>
                      <option value="familiar">Quiosque Familiar (R$ 75)</option>
                      <option value="menor">Quiosque Médio (R$ 100)</option>
                      <option value="maior">Quiosque Grande (R$ 150)</option>
                    </select>
                    {extraKioskType !== 'none' && (
                      <Input
                        type="number"
                        min={1}
                        max={22}
                        value={extraKioskNumber}
                        onChange={(e) => setExtraKioskNumber(Number(e.target.value) || 1)}
                        placeholder="Nº"
                        title="Número do Quiosque"
                        className="w-16 h-9 text-xs font-black text-center rounded-xl border-slate-300"
                      />
                    )}
                  </div>
                </div>

                {/* Passeio de Quadriciclo */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-[11px] font-black text-slate-800">Passeio de Quadriciclo:</Label>
                    <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-[10px] font-black">
                      <button
                        type="button"
                        onClick={() => {
                          setExtraQuadPriceMode('regular');
                          setFormCustomPriceOverride(null);
                        }}
                        className={cn(
                          "px-2 py-0.5 rounded-md transition-all cursor-pointer",
                          extraQuadPriceMode === 'regular'
                            ? "bg-emerald-700 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        Original
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExtraQuadPriceMode('black');
                          setFormCustomPriceOverride(null);
                        }}
                        className={cn(
                          "px-2 py-0.5 rounded-md transition-all cursor-pointer",
                          extraQuadPriceMode === 'black'
                            ? "bg-amber-500 text-slate-950 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        Black
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <select
                      value={extraQuadType}
                      onChange={(e) => {
                        const nextType = e.target.value as 'none' | 'individual' | 'dupla';
                        setExtraQuadType(nextType);
                        if (nextType !== 'none' && extraQuadQty < 1) {
                          setExtraQuadQty(1);
                        }
                        setFormCustomPriceOverride(null);
                      }}
                      className="flex-1 h-9 px-2.5 rounded-xl border border-slate-300 bg-slate-50 font-bold text-xs text-slate-900"
                    >
                      <option value="none">Nenhum Quadriciclo</option>
                      <option value="individual">
                        Individual ({formatCurrency(extraQuadPriceMode === 'black' ? QUAD_BLACK_FRIDAY_PRICES.individual : QUAD_REGULAR_PRICES.individual)})
                      </option>
                      <option value="dupla">
                        De Dupla ({formatCurrency(extraQuadPriceMode === 'black' ? QUAD_BLACK_FRIDAY_PRICES.dupla : QUAD_REGULAR_PRICES.dupla)})
                      </option>
                    </select>
                    {extraQuadType !== 'none' && (
                      <select
                        value={extraQuadTime}
                        onChange={(e) => setExtraQuadTime(e.target.value)}
                        className="w-24 h-9 px-2 rounded-xl border border-amber-400 bg-amber-50 font-black text-xs text-slate-950"
                      >
                        {QUAD_TIMES.map(t => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  {extraQuadType !== 'none' && (
                    <div className="flex items-center justify-between bg-amber-50/70 px-3 py-1.5 rounded-xl border border-amber-200">
                      <div>
                        <span className="text-[11px] font-black text-slate-900 block">
                          Qtd. de Quadriciclos ({extraQuadPriceMode === 'black' ? 'Black' : 'Original'})
                        </span>
                        <span className="text-[10px] font-bold text-slate-600">
                          {extraQuadQty}x {formatCurrency(extraQuadPriceMode === 'black' ? QUAD_BLACK_FRIDAY_PRICES[extraQuadType] : QUAD_REGULAR_PRICES[extraQuadType])} = {formatCurrency(modalPricingBreakdown.quadGross)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setExtraQuadQty(q => Math.max(1, q - 1));
                            setFormCustomPriceOverride(null);
                          }}
                          className="h-7 w-7 p-0 rounded-lg bg-white"
                        >
                          <Minus className="w-3 h-3" />
                        </Button>
                        <span className="w-6 text-center font-black text-xs text-slate-950">{extraQuadQty}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setExtraQuadQty(q => Math.min(20, q + 1));
                            setFormCustomPriceOverride(null);
                          }}
                          className="h-7 w-7 p-0 rounded-lg bg-white"
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Pesca Esportiva */}
                <div className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-xs font-black text-slate-900 block">🎣 Pesca Esportiva</span>
                    <span className="text-[10px] font-bold text-slate-500">R$ 20,00 por pessoa</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setExtraPescaQty(q => Math.max(0, q - 1));
                        setFormCustomPriceOverride(null);
                      }}
                      className="h-7 w-7 p-0 rounded-lg"
                    >
                      <Minus className="w-3 h-3" />
                    </Button>
                    <span className="w-5 text-center font-black text-xs">{extraPescaQty}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setExtraPescaQty(q => q + 1);
                        setFormCustomPriceOverride(null);
                      }}
                      className="h-7 w-7 p-0 rounded-lg"
                    >
                      <Plus className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* 5. RESUMO AUTOMÁTICO DE VALORES, PAGAMENTO E STATUS */}
            <div className="bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white p-4 rounded-2xl border-2 border-amber-400 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2 border-b border-white/15 pb-2.5">
                <div>
                  <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                    Cálculo Automático da Reserva
                  </span>
                  <span className="text-xs font-bold text-emerald-100">
                    Hospedagem: {formatCurrency(modalPricingBreakdown.chaleFinal)}
                    {modalPricingBreakdown.extrasNet > 0 ? ` + Extras: ${formatCurrency(modalPricingBreakdown.extrasNet)}` : ''}
                  </span>
                </div>

                <label className="flex items-center gap-2 text-xs font-black text-amber-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formApplySiteDiscount}
                    onChange={(e) => {
                      setFormApplySiteDiscount(e.target.checked);
                      setFormCustomPriceOverride(null);
                    }}
                    className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                  />
                  Aplicar 10% OFF (Desconto Site / Combo)
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] font-black text-amber-300">Valor Final Total (R$):</Label>
                  <Input
                    type="number"
                    value={modalPricingBreakdown.finalTotal}
                    onChange={(e) => setFormCustomPriceOverride(Number(e.target.value))}
                    className="h-10 text-sm font-black rounded-xl border-amber-400 bg-white text-slate-950"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-black text-emerald-200">Forma de Pagamento:</Label>
                  <select
                    value={formPaymentMethod}
                    onChange={(e) => setFormPaymentMethod(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold text-xs text-slate-950"
                  >
                    <option value="PIX">PIX</option>
                    <option value="Cartão de Crédito">Cartão de Crédito</option>
                    <option value="Cartão de Débito">Cartão de Débito</option>
                    <option value="Dinheiro">Dinheiro</option>
                    <option value="Cortesia">Cortesia</option>
                  </select>
                </div>

                {formPaymentMethod === 'Cartão de Crédito' && modalPricingBreakdown.totalFinal >= 30 && (
                  <div className="space-y-1">
                    <Label className="text-[11px] font-black text-amber-300">Parcelas no Cartão:</Label>
                    <select
                      value={formInstallments}
                      onChange={(e) => setFormInstallments(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl border border-amber-400 bg-white font-bold text-xs text-slate-950"
                    >
                      {Array.from({ length: Math.min(12, Math.max(1, Math.floor(modalPricingBreakdown.totalFinal / 15))) }).map((_, idx) => {
                        const times = idx + 1;
                        const val = modalPricingBreakdown.totalFinal / times;
                        return (
                          <option key={times} value={times}>
                            {times}x de {formatCurrency(val)} {times === 1 ? '(à vista)' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <Label className="text-[11px] font-black text-emerald-200">Status da Reserva:</Label>
                  <select
                    value={formPaymentStatus}
                    onChange={(e) => setFormPaymentStatus(e.target.value as any)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-bold text-xs text-slate-950"
                  >
                    <option value="paid">PAGO OK</option>
                    <option value="pending">Aguardando Pagamento</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] font-black text-slate-900">Notas / Observações Internas:</Label>
              <Textarea
                placeholder="Ex: Reserva balcão, solicitou berço, com desconto..."
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                className="text-xs font-medium rounded-xl border-slate-300 min-h-[60px] text-slate-900"
              />
            </div>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              onClick={() => handleGenerateAdminPayment('PIX')}
              disabled={generatingPayment}
              className="flex-1 h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md"
            >
              {generatingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4 text-amber-300" />}
              Gerar QR Code PIX
            </Button>

            <Button
              type="button"
              onClick={() => handleGenerateAdminPayment('CREDIT_CARD')}
              disabled={generatingPayment}
              className="flex-1 h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-400 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md"
            >
              {generatingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4 text-amber-400" />}
              Pagar com Cartão
            </Button>

            <Button
              type="button"
              onClick={handleSaveBooking}
              className="flex-1 h-11 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-md"
            >
              {isEditing ? 'Salvar Alterações' : '✓ Confirmar Reserva'}
            </Button>
          </DialogFooter>
        </>
      )}
    </DialogContent>
      </Dialog>

      {/* MODAL DE PAGAMENTO PIX / CARTÃO DISPARADO PELA RESERVA INTERNA */}
      {adminPaymentData && (
        <PaymentModal
          open={adminPaymentData.open}
          onOpenChange={(op) => setAdminPaymentData(prev => prev ? { ...prev, open: op } : null)}
          orderId={adminPaymentData.orderId}
          name={adminPaymentData.name}
          email=""
          phone={adminPaymentData.phone}
          cpf={adminPaymentData.cpf}
          totalAmount={adminPaymentData.totalAmount}
          initialMethod={adminPaymentData.initialMethod}
          initialInstallments={adminPaymentData.initialInstallments}
          onSuccess={() => {
            setLocalReservations(prev => prev.map(r => (
              r.chaleId === adminPaymentData.chaleId ? { ...r, status: 'paid' } : r
            )));
            setAdminPaymentData(null);
            toast({
              title: '✓ Pagamento Confirmado!',
              description: `A reserva do Chalé ${String(adminPaymentData.chaleId).padStart(2, '0')} foi marcada como PAGO OK.`
            });
            if (onRefresh) onRefresh();
          }}
        />
      )}

      {/* MODAL: GERADOR DE IMAGEM DO VOUCHER COM HTML2CANVAS (COMO DAY USE) */}
      <Dialog open={isVoucherModalOpen} onOpenChange={setIsVoucherModalOpen}>
        <DialogContent className="max-w-[460px] w-full bg-white rounded-3xl p-4 sm:p-6 border-none shadow-2xl flex flex-col max-h-[95vh] overflow-y-auto">
          <DialogHeader className="space-y-1 pb-3 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <DialogTitle className="text-lg font-black text-emerald-950 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Comprovante & Voucher do Chalé {voucherRes?.chaleId}
              </DialogTitle>
              {voucherRes?.last_voucher_sent_at && (
                <span className="bg-emerald-600 text-white text-[9px] font-black uppercase px-2.5 py-1 rounded-full shadow-xs shrink-0">
                  ENVIADO ✓
                </span>
              )}
            </div>
            <DialogDescription className="text-xs text-slate-500">
              Gere a imagem oficial do voucher para salvar ou enviar diretamente no WhatsApp.
            </DialogDescription>
          </DialogHeader>

          {voucherRes && (
            <div className="space-y-4 py-2">
              {/* CARTÃO DO VOUCHER PRONTO PARA CAPTURA POR HTML2CANVAS */}
              <div
                ref={voucherPrintRef}
                style={{
                  backgroundColor: '#022112',
                  backgroundImage: 'linear-gradient(135deg, #022112 0%, #04331c 50%, #01170c 100%)',
                  color: '#ffffff',
                  fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                  border: '4px solid #f59e0b',
                  borderRadius: '2rem',
                  padding: '1.5rem',
                  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
                  width: '100%',
                  maxWidth: '420px',
                  margin: '0 auto',
                  boxSizing: 'border-box'
                }}
                className="space-y-4 relative overflow-hidden text-white"
              >
                {/* Cabeçalho */}
                <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.2)', paddingBottom: '0.75rem', textAlign: 'center' }} className="space-y-1.5">
                  <span style={{ color: '#f59e0b' }} className="text-[10px] font-black uppercase tracking-widest block">
                    🌿 Balneário Lessa • Hospedagem
                  </span>
                  <h3 style={{ color: '#ffffff' }} className="font-sans font-black text-xl tracking-tight">
                    VOUCHER DE HOSPEDAGEM
                  </h3>
                  <div
                    data-h2c-pill="chale"
                    style={{
                      display: 'inline-block',
                      backgroundColor: '#f59e0b',
                      color: '#02170c',
                      textAlign: 'center',
                      lineHeight: '14px',
                      padding: '7px 20px',
                      borderRadius: '9999px',
                      fontSize: '12px',
                      fontWeight: 900,
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      boxSizing: 'border-box'
                    }}
                  >
                    Chalé {String(voucherRes.chaleId).padStart(2, '0')}
                  </div>
                  {(voucherRes.chaletsCount || 1) > 1 && Array.isArray(voucherRes.allChaleIds) && voucherRes.allChaleIds.length > 1 && (
                    <div style={{ color: '#fde047' }} className="text-[10px] font-bold pt-0.5">
                      Reserva Conjunta ({voucherRes.chaletsCount} unid.): {formatChaleIdsLabel(voucherRes.allChaleIds)}
                    </div>
                  )}
                </div>

                {/* Dados da Estadia */}
                <div 
                  style={{ 
                    backgroundColor: 'rgba(255, 255, 255, 0.1)', 
                    borderColor: 'rgba(255, 255, 255, 0.15)',
                    borderWidth: '1px',
                    borderStyle: 'solid',
                    borderRadius: '1rem',
                    padding: '0.875rem'
                  }} 
                  className="space-y-2 text-xs"
                >
                  <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="flex justify-between gap-2">
                    <span style={{ color: '#a7f3d0' }} className="font-bold uppercase text-[10px]">
                      {(voucherRes.chaletsCount || 1) > 1 ? `Titular do Chalé ${String(voucherRes.chaleId).padStart(2, '0')}:` : 'Titular:'}
                    </span>
                    <span style={{ color: '#ffffff' }} className="font-black text-right">{voucherRes.guestName}</span>
                  </div>
                  {(voucherRes.chaletsCount || 1) > 1 && voucherRes.orderHolderName && voucherRes.orderHolderName !== voucherRes.guestName && (
                    <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="flex justify-between gap-2">
                      <span style={{ color: '#a7f3d0' }} className="font-bold uppercase text-[10px]">Reservado por:</span>
                      <span style={{ color: '#ffffff' }} className="font-bold text-right">{voucherRes.orderHolderName}</span>
                    </div>
                  )}
                  <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="flex justify-between">
                    <span style={{ color: '#a7f3d0' }} className="font-bold uppercase text-[10px]">CPF:</span>
                    <span style={{ color: '#fde047' }} className="font-black">{voucherRes.cpf || '123.456.789-00'}</span>
                  </div>
                  <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="flex justify-between">
                    <span style={{ color: '#a7f3d0' }} className="font-bold uppercase text-[10px]">Telefone / WhatsApp:</span>
                    <span style={{ color: '#ffffff' }} className="font-bold">{voucherRes.phone}</span>
                  </div>
                  <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="flex justify-between">
                    <span style={{ color: '#a7f3d0' }} className="font-bold uppercase text-[10px]">Check-in (Entrada):</span>
                    <span style={{ color: '#ffffff' }} className="font-black">{voucherRes.checkInDate} às {voucherRes.checkInTime || '15:00'}</span>
                  </div>
                  <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="flex justify-between">
                    <span style={{ color: '#a7f3d0' }} className="font-bold uppercase text-[10px]">Check-out (Saída):</span>
                    <span style={{ color: '#fde047' }} className="font-black">{voucherRes.checkOutDate} às {voucherRes.checkOutTime || '12:00'}</span>
                  </div>
                  <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="flex justify-between">
                    <span style={{ color: '#a7f3d0' }} className="font-bold uppercase text-[10px]">Pacote & Modalidade:</span>
                    <span style={{ color: '#f59e0b' }} className="font-black text-right">
                      {voucherRes.packageTitle} ({voucherRes.occupancyType === 'individual' ? 'Individual' : 'Casal'})
                    </span>
                  </div>
                  <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="space-y-1">
                    <span style={{ color: '#a7f3d0' }} className="font-bold uppercase text-[10px] block">
                      Hóspedes ({voucherRes.adults} Adulto{voucherRes.adults > 1 ? 's' : ''}{voucherRes.children > 0 ? ` + ${voucherRes.children} Criança(s)` : ''}):
                    </span>
                    <div className="text-[11px] font-bold space-y-1 pl-1">
                      {(() => {
                        const adultList = (voucherRes.adultNames && voucherRes.adultNames.length > 0)
                          ? voucherRes.adultNames
                          : [voucherRes.guestName];
                        const titular = adultList[0] || voucherRes.guestName;
                        const companion = adultList[1];

                        return (
                          <>
                            <div className="flex items-center gap-1.5">
                              <span style={{ color: '#fde047' }} className="font-black">👤 Titular:</span>
                              <span style={{ color: '#ffffff' }} className="font-bold">{titular}</span>
                            </div>
                            {voucherRes.occupancyType === 'casal' && (
                              <div className="flex items-center gap-1.5">
                                <span style={{ color: '#fde047' }} className="font-black">👤 Acompanhante:</span>
                                {companion && !companion.toLowerCase().includes('acompanhante') ? (
                                  <span style={{ color: '#ffffff' }} className="font-bold">{companion}</span>
                                ) : (
                                  <span style={{ color: '#fde047' }} className="font-bold italic">⚠️ Pendente de Identificação (Obrigatório no Check-in)</span>
                                )}
                              </div>
                            )}
                          </>
                        );
                      })()}
                      {(voucherRes.childNames && voucherRes.childNames.length > 0) ? (
                        voucherRes.childNames.map((c, i) => (
                          <div key={i} style={{ color: '#fde047' }}>👶 {c.name} ({c.ageLabel})</div>
                        ))
                      ) : voucherRes.children > 0 ? (
                        <div style={{ color: '#fde047' }}>👶 {voucherRes.children}x Criança adicional (Filho(a) do Hóspede)</div>
                      ) : null}
                    </div>
                  </div>
                  {voucherRes.extraItems && voucherRes.extraItems.length > 0 ? (
                    <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="space-y-1">
                      <span style={{ color: '#a7f3d0' }} className="font-bold uppercase text-[10px] block">
                        Serviços & Itens Extras Inclusos:
                      </span>
                      <div className="text-[11px] font-bold space-y-0.5 pl-1">
                        {voucherRes.extraItems.map((ext, i) => (
                          <div key={i} style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)', color: '#fde047' }} className="flex justify-between items-center px-2 py-0.5 rounded">
                            <span>• {ext.quantity}x {ext.name}{ext.timeSlot ? ` (Horário: ${ext.timeSlot})` : ''}</span>
                            <span style={{ color: '#ffffff' }} className="font-black">{formatCurrency(ext.price)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem', color: '#6ee7b7' }} className="text-[10px] italic">
                      ✓ Apenas Hospedagem e Day Use inclusos (sem serviços adicionais extras contratados).
                    </div>
                  )}
                  {(() => {
                    const inclusions = getChaleInclusions(voucherRes.checkInDate, voucherRes.checkOutDate);
                    return (
                      <>
                        <div style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)', paddingBottom: '0.375rem' }} className="space-y-1">
                          <div className="flex justify-between items-center text-[10px]">
                            <span style={{ color: '#a7f3d0' }} className="font-bold uppercase">☕ Café da Manhã:</span>
                            <span style={{ color: '#6ee7b7' }} className="font-black text-right">{inclusions.cafeText}</span>
                          </div>
                          <div className="flex justify-between items-center text-[10px]">
                            <span style={{ color: '#a7f3d0' }} className="font-bold uppercase">🏊 Day Use Balneário:</span>
                            <span style={{ color: '#6ee7b7' }} className="font-black text-right">{inclusions.dayUseText}</span>
                          </div>
                        </div>

                        {/* Regras Essenciais da Hospedagem */}
                        <div 
                          style={{ 
                            backgroundColor: 'rgba(0, 0, 0, 0.35)', 
                            borderColor: 'rgba(245, 158, 11, 0.45)',
                            borderWidth: '1px',
                            borderStyle: 'solid',
                            borderRadius: '0.75rem',
                            padding: '0.625rem'
                          }} 
                          className="space-y-1 text-[9.5px] leading-tight"
                        >
                          <div style={{ color: '#f59e0b' }} className="font-black uppercase tracking-wider text-[9px]">
                            ⚠️ Regras Essenciais da Estadia:
                          </div>
                          <p style={{ color: '#ffffff' }}>🚫 <strong>Bebidas alcoólicas:</strong> Totalmente proibida a entrada e consumo no local.</p>
                          <p style={{ color: '#ffffff' }}>🍽️ <strong>Alimentação:</strong> Restaurante/bar com vendas até as 17h (sem alimentação após as 17h).</p>
                          <p style={{ color: '#ffffff' }}>🛖 <strong>Churrasco:</strong> Permitido trazer alimentos prontos. Quiosques liberados para churrasco exclusivamente das 17h às 8h da manhã. O uso no Day Use (9h às 17h) é cobrado à parte.</p>
                          {inclusions.quintaNotice && (
                            <p style={{ color: '#fde047' }}>ℹ️ <strong>Quinta-feira:</strong> {inclusions.quintaNotice}</p>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* QR Code e Status */}
                <div className="flex items-center justify-between pt-1">
                  <div className="space-y-1">
                    <span style={{ color: '#a7f3d0' }} className="text-[10px] uppercase font-bold block">Status Pagamento:</span>
                    <div
                      data-h2c-pill="status"
                      style={{
                        display: 'inline-block',
                        backgroundColor: voucherRes.status === 'paid' ? '#10b981' : '#f59e0b',
                        color: '#02170c',
                        textAlign: 'center',
                        lineHeight: '13px',
                        padding: '6px 14px',
                        borderRadius: '8px',
                        fontSize: '11px',
                        fontWeight: 900,
                        letterSpacing: '0.02em',
                        whiteSpace: 'nowrap',
                        verticalAlign: 'middle',
                        boxSizing: 'border-box'
                      }}
                    >
                      {voucherRes.status === 'paid' ? 'PAGO OK ✓' : 'A PAGAR'}
                    </div>
                    <span style={{ color: '#ffffff', lineHeight: '1.3' }} className="text-[12px] font-black block pt-1">
                      {(voucherRes.chaletsCount || 1) > 1
                        ? `Total Pedido (${voucherRes.chaletsCount} chalés): ${formatCurrency(voucherRes.totalPrice)}`
                        : `Total: ${formatCurrency(voucherRes.totalPrice)}`}
                    </span>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: '6px', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
                    <img 
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=https://balneariolessa.com.br/voucher/${voucherRes.confirmationCode || 'CHA-OK'}`}
                      alt="QR Code do Voucher"
                      className="w-16 h-16"
                      crossOrigin="anonymous"
                    />
                  </div>
                </div>

                <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.15)', color: '#a7f3d0', paddingTop: '4px' }} className="text-center text-[9px] font-medium">
                  Apresente este voucher na portaria do Balneário Lessa.
                </div>
              </div>

              {/* Status de Voucher Enviado */}
              {voucherRes.last_voucher_sent_at && (
                <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-2.5 flex items-center justify-center gap-2 text-emerald-900 text-xs font-black shadow-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Voucher marcado como ENVIADO ✓</span>
                </div>
              )}

              {/* Ações do Voucher: Gerar Imagem, Baixar e WhatsApp */}
              <div className="space-y-2 pt-2">
                <Button
                  onClick={handleGenerateVoucherImage}
                  disabled={isGeneratingVoucherImage}
                  className="w-full h-11 bg-purple-600 hover:bg-purple-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-2"
                >
                  {isGeneratingVoucherImage ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Gerando Imagem...</>
                  ) : (
                    <><ImageIcon className="w-4 h-4" /> 📷 Gerar e Copiar Imagem do Voucher</>
                  )}
                </Button>

                {voucherImageGenerated && (
                  <Button
                    onClick={handleDownloadVoucherImage}
                    variant="outline"
                    className="w-full h-10 border-2 border-emerald-600 text-emerald-800 hover:bg-emerald-50 font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" /> Baixar Imagem Gerada (.PNG)
                  </Button>
                )}

                <Button
                  onClick={handleSendVoucherWhatsApp}
                  variant="outline"
                  className="w-full h-10 border-2 border-slate-300 text-slate-900 hover:bg-slate-100 font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2"
                >
                  <Share2 className="w-4 h-4 text-emerald-600" /> Enviar Mensagem no WhatsApp
                </Button>

                <Button
                  onClick={() => window.open(`/voucher/${voucherRes.confirmationCode || 'CHA-8931'}`, '_blank')}
                  variant="outline"
                  className="w-full h-10 border-2 border-amber-400 bg-amber-50 text-emerald-950 hover:bg-amber-100 font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-4 h-4 text-amber-600" /> Ver Página Completa do Voucher ({voucherRes.confirmationCode || 'CHA-8931'})
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: ANEXOS & COMPROVANTES DE PAGAMENTO FUNCIONANDO */}
      <Dialog open={isReceiptModalOpen} onOpenChange={setIsReceiptModalOpen}>
        <DialogContent className="max-w-md bg-white rounded-3xl p-6 border-none shadow-2xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-lg font-black text-emerald-950 flex items-center gap-2">
              <Paperclip className="w-5 h-5 text-emerald-600" />
              Comprovante • Chalé {receiptRes?.chaleId} ({receiptRes?.guestName})
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Anexe ou visualize o comprovante de pagamento Pix, transferência ou cartão.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            {receiptRes?.receiptUrl ? (
              <div className="space-y-3">
                <div className="rounded-2xl border-2 border-emerald-300 overflow-hidden bg-slate-100 flex items-center justify-center max-h-64 shadow-xs">
                  <img 
                    src={receiptRes.receiptUrl} 
                    alt="Comprovante de pagamento" 
                    className="w-full h-full object-contain cursor-pointer"
                    onClick={() => window.open(receiptRes.receiptUrl!, '_blank')}
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={() => window.open(receiptRes.receiptUrl!, '_blank')}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase h-10 rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" /> Abrir em Tela Cheia
                  </Button>
                  <Button
                    onClick={handleRemoveReceipt}
                    variant="outline"
                    className="border-rose-300 text-rose-600 hover:bg-rose-50 font-black text-xs uppercase h-10 rounded-xl"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="p-8 border-2 border-dashed border-slate-300 rounded-2xl text-center space-y-3 bg-slate-50">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <span className="font-black text-xs text-slate-900 block">Nenhum comprovante anexado</span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Selecione uma imagem ou foto do comprovante para anexar a esta reserva.
                  </span>
                </div>

                <input 
                  type="file"
                  ref={fileInputRef}
                  accept="image/*,application/pdf"
                  onChange={handleUploadReceiptFile}
                  className="hidden"
                />

                <Button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingReceipt}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider rounded-xl h-10 px-5 shadow-sm"
                >
                  {uploadingReceipt ? <Loader2 className="w-4 h-4 animate-spin" /> : "+ Anexar Comprovante"}
                </Button>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsReceiptModalOpen(false)}
              className="rounded-xl font-bold text-xs"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: REAGENDAMENTO RÁPIDO */}
      <Dialog open={isRescheduleOpen} onOpenChange={(open) => { if (!isSavingReschedule) setIsRescheduleOpen(open); }}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 bg-white border border-slate-200 shadow-2xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base font-black text-emerald-950 flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-indigo-600" />
              Reagendar Chalé {rescheduleChaleId ? String(rescheduleChaleId).padStart(2, '0') : ''}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600">
              {rescheduleRes
                ? `Hóspede: ${rescheduleRes.guestName}. Altere as datas de entrada e saída para atualizar toda a reserva no banco.`
                : 'Altere as datas de entrada e saída para atualizar o período da estadia.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-3">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-800">Nova Data de Entrada:</Label>
              <Input
                type="date"
                value={rescheduleInDate}
                onChange={(e) => handleRescheduleInDateChange(e.target.value)}
                disabled={isSavingReschedule}
                className="h-10 text-xs font-bold rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-800">Nova Data de Saída:</Label>
              <Input
                type="date"
                value={rescheduleOutDate}
                min={rescheduleInDate || undefined}
                onChange={(e) => setRescheduleOutDate(e.target.value)}
                disabled={isSavingReschedule}
                className="h-10 text-xs font-bold rounded-xl"
              />
            </div>
          </div>

          <DialogFooter className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setIsRescheduleOpen(false)}
              disabled={isSavingReschedule}
              className="rounded-xl text-xs font-bold"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSaveReschedule}
              disabled={isSavingReschedule || !rescheduleInDate || !rescheduleOutDate}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase"
            >
              {isSavingReschedule ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Salvando...
                </>
              ) : (
                'Confirmar Reagendamento'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL ADICIONAR PRODUTOS/SERVIÇOS À RESERVA DO CHALÉ */}
      {isAddItemsOpen && addItemsBooking && (
        <AddItemsToBookingDialog
          booking={addItemsBooking}
          isOpen={isAddItemsOpen}
          setIsOpen={setIsAddItemsOpen}
          onAdded={() => {
            if (onRefresh) onRefresh();
          }}
        />
      )}

      {/* MODAL CALENDÁRIO INDIVIDUAL DE DATAS / PERÍODOS INDISPONÍVEIS POR CHALÉ */}
      <Dialog
        open={calendarModalChaleId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCalendarModalChaleId(null);
            setRangeSelection(undefined);
          }
        }}
      >
        <DialogContent className="max-w-lg rounded-3xl border-2 border-emerald-200 p-0 overflow-hidden bg-white">
          {calendarModalChaleId !== null && (() => {
            const targetId = calendarModalChaleId;
            const targetUnit = CHALE_UNITS.find((u) => u.id === targetId);
            const blockedList = chaleBlockedDatesMap[targetId] || [];
            const blockedDateObjs = blockedList.map((d) => new Date(`${d}T12:00:00`));

            return (
              <>
                <div className="bg-gradient-to-br from-emerald-950 via-[#042817] to-slate-950 text-white p-5 border-b border-amber-400/40">
                  <DialogHeader>
                    <DialogTitle className="text-base font-black uppercase tracking-tight text-white flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-amber-400" />
                      Agenda de Indisponibilidade — Chalé {String(targetId).padStart(2, '0')}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-emerald-200 font-medium">
                      {targetUnit?.name || `Chalé ${targetId}`} • Selecione datas avulsas ou um período para bloquear apenas este chalé no site.
                    </DialogDescription>
                  </DialogHeader>
                </div>

                <div className="p-4 sm:p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                  {/* Alternador de modo: Datas específicas vs Período */}
                  <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarSelectMode('multiple');
                        setRangeSelection(undefined);
                      }}
                      className={cn(
                        "py-2 px-3 rounded-xl text-xs font-black uppercase transition-all cursor-pointer",
                        calendarSelectMode === 'multiple'
                          ? "bg-emerald-800 text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      )}
                    >
                      Datas Específicas
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarSelectMode('range')}
                      className={cn(
                        "py-2 px-3 rounded-xl text-xs font-black uppercase transition-all cursor-pointer",
                        calendarSelectMode === 'range'
                          ? "bg-amber-400 text-slate-950 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      )}
                    >
                      Período (De – Até)
                    </button>
                  </div>

                  <div className="bg-white border-2 border-slate-200 rounded-2xl p-2 flex justify-center">
                    {calendarSelectMode === 'multiple' ? (
                      <CalendarUI
                        mode="multiple"
                        selected={blockedDateObjs}
                        onSelect={(dates) => {
                          const nextStrs = (dates || []).map((d) => format(d, 'yyyy-MM-dd'));
                          handleSetChaleBlockedDates(targetId, nextStrs);
                        }}
                        locale={ptBR}
                        className="p-1"
                      />
                    ) : (
                      <CalendarUI
                        mode="range"
                        selected={rangeSelection}
                        onSelect={setRangeSelection}
                        modifiers={{ blocked: blockedDateObjs }}
                        modifiersClassNames={{
                          blocked: 'bg-red-100 text-red-900 border border-red-300 font-black'
                        }}
                        locale={ptBR}
                        className="p-1"
                      />
                    )}
                  </div>

                  {calendarSelectMode === 'range' && (
                    <div className="flex items-center gap-2 flex-wrap bg-amber-50 border border-amber-200 p-3 rounded-2xl">
                      <div className="text-[11px] font-bold text-amber-950 flex-1 min-w-[160px]">
                        {rangeSelection?.from ? (
                          rangeSelection.to ? (
                            <>Período: <strong>{format(rangeSelection.from, 'dd/MM/yyyy')}</strong> até <strong>{format(rangeSelection.to, 'dd/MM/yyyy')}</strong></>
                          ) : (
                            <>Início: <strong>{format(rangeSelection.from, 'dd/MM/yyyy')}</strong> (selecione o fim)</>
                          )
                        ) : (
                          'Clique no dia inicial e no dia final no calendário.'
                        )}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={!rangeSelection?.from || isSavingBlockedDates}
                        onClick={() => handleApplyBlockedRange(targetId, 'block')}
                        className="bg-red-600 hover:bg-red-700 text-white font-black text-[11px] uppercase rounded-xl h-8"
                      >
                        Bloquear Período
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!rangeSelection?.from || isSavingBlockedDates}
                        onClick={() => handleApplyBlockedRange(targetId, 'unblock')}
                        className="border-emerald-400 text-emerald-900 hover:bg-emerald-50 font-black text-[11px] uppercase rounded-xl h-8"
                      >
                        Liberar Período
                      </Button>
                    </div>
                  )}

                  {/* Lista de datas atualmente bloqueadas */}
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase text-slate-800">
                        Datas bloqueadas neste chalé ({blockedList.length}):
                      </span>
                      {blockedList.length > 0 && (
                        <button
                          type="button"
                          disabled={isSavingBlockedDates}
                          onClick={() => handleSetChaleBlockedDates(targetId, [])}
                          className="text-[10px] font-black text-red-600 hover:text-red-700 uppercase cursor-pointer"
                        >
                          Limpar Todas
                        </button>
                      )}
                    </div>

                    {blockedList.length === 0 ? (
                      <p className="text-xs text-slate-500 font-medium">
                        Nenhuma data específica bloqueada. Este chalé segue apenas o status geral e as reservas existentes.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {blockedList.map((dStr) => (
                          <span
                            key={dStr}
                            className="inline-flex items-center gap-1 bg-amber-100 text-amber-950 border border-amber-300 px-2 py-0.5 rounded-lg text-[11px] font-bold"
                          >
                            {format(parseISO(dStr), 'dd/MM/yyyy')}
                            <button
                              type="button"
                              onClick={() =>
                                handleSetChaleBlockedDates(
                                  targetId,
                                  blockedList.filter((x) => x !== dStr)
                                )
                              }
                              className="text-amber-900 hover:text-red-700 font-black cursor-pointer ml-0.5"
                              title="Remover bloqueio desta data"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <DialogFooter className="p-4 bg-slate-50 border-t border-slate-200">
                  <Button
                    type="button"
                    onClick={() => {
                      setCalendarModalChaleId(null);
                      setRangeSelection(undefined);
                    }}
                    className="w-full sm:w-auto bg-emerald-800 hover:bg-emerald-900 text-white font-black text-xs uppercase rounded-xl"
                  >
                    Concluir
                  </Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

    </div>
  );
}
