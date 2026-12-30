import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { isValidCPF } from '@/utils/cpf-validator';
import { saveBooking, getBookedKioskIds, getQuadAvailability, getGlobalSetting, updateGlobalSetting, getParkClosedDates, saveParkClosedDates, rescheduleReservation, type OrderItemInput } from '@/lib/booking-service';
import { format, isToday, isTomorrow, isThisWeek, parseISO, isBefore, startOfDay, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  Users, Settings, PieChart, TrendingUp, Calendar as CalendarIcon, 
  Search, RefreshCw, LogOut, LayoutDashboard, Tent, Bike, 
  CalendarCheck, ShoppingBag, Trash2, FileText, CheckCircle2, 
  XCircle, Loader2, Pencil, CalendarClock, Plus, Filter,
  Download, Database, FileSpreadsheet, Wallet, Check, X,
  User, Phone, CalendarPlus, Tag, History, ChevronDown, ChevronUp,
  Clock, CheckCircle, AlertTriangle, FileCheck, StickyNote,
  CalendarRange, QrCode, DollarSign, UserCheck, Hash, ArrowRight,
  MessageCircle, Circle, Upload, HelpCircle, CreditCard, Home, Sparkles, Ban
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { AdminLogin } from '@/components/admin/AdminLogin';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency, getQuadDiscount, isOperatingDay, QUAD_PRICES } from '@/lib/booking-types';
import { useCatalogConfig } from '@/hooks/useCatalogConfig';
import { parseToRODate, getRONow, getROTodayStr } from '@/utils/date-utils';
import { BookingTable } from '@/components/admin/BookingTable';
import { AgendaHeader } from '@/components/admin/AgendaHeader';
import { getAdminOrders, markOrderAsPaid } from '@/integrations/supabase/orders';
import { PaymentModal } from '@/components/booking/PaymentModal';
import { InternalBookingAssistant } from '@/components/admin/InternalBookingAssistant';
import { AdminCreditsTab } from '@/components/admin/AdminCreditsTab';
import { AdminCashbackTab } from '@/components/admin/AdminCashbackTab';
import { AdminDashboardTab } from '@/components/admin/AdminDashboardTab';
import { AdminRelatoriosTab } from '@/components/admin/AdminRelatoriosTab';
import { AdminCatalogPanel } from '@/components/admin/AdminCatalogPanel';
import { AdminClubEcosystem } from '@/components/club/AdminClubEcosystem';
import { fetchClubState, compressImageToFile } from '@/lib/club-service';
import {
  getSeenReservationIds,
  markReservationAsSeen,
  markAllReservationsAsSeen,
  getSeenClubSubIds,
  markClubSubAsSeen,
  markAllClubSubsAsSeen,
  initializeReservationBaselineIfNeeded,
  initializeClubBaselineIfNeeded,
  initializeNotificationBaselineIfNeeded,
} from '@/lib/admin-notifications';
import { AdminChaleTab } from '@/components/admin/AdminChaleTab';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { exportToExcel, exportToPDF, exportMultiSheetExcel } from '@/utils/export-utils';

// Constants from common types
import { KIOSKS } from '@/lib/admin-constants';

class ClubErrorBoundary extends React.Component<
  { children: React.ReactNode; title?: string },
  { hasError: boolean; error: any }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }
  componentDidCatch(error: any, errorInfo: any) {
    console.error('TabErrorBoundary caught error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-center bg-white rounded-3xl border border-red-200 shadow-xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto text-xl font-black">
            ⚠️
          </div>
          <h3 className="text-lg font-black text-slate-900">
            {this.props.title || 'Ocorreu uma instabilidade ao carregar este módulo'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {this.state.error?.message || 'Erro ao sincronizar dados locais.'}
          </p>
          <Button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-6"
          >
            Recarregar Módulo
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
const AdminTabErrorBoundary = ClubErrorBoundary;

const QUAD_TIMES = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];
const PAYMENT_METHODS = [
  { value: 'pix', label: 'PIX / Transferência' },
  { value: 'credit_card', label: 'Cartão de Crédito' },
  { value: 'cash', label: 'Dinheiro (Local)' }
];

const QUAD_MODELS_LABELS: Record<string, string> = {
  individual: 'Individual',
  dupla: 'Dupla',
  'adulto-crianca': 'Adulto + Criança'
};

type TabType = 'painel' | 'reservas' | 'quiosques' | 'chales' | 'quads' | 'vendas' | 'creditos' | 'cashback' | 'relatorios' | 'disponibilidade' | 'clube';

const normalizeQuadType = (t: string) => {
  const slow = (t || '').toLowerCase();
  if (slow.includes('dupla')) return 'dupla';
  if (slow.includes('criança')) return 'adulto-crianca';
  return 'individual';
};

const BR_HOLIDAYS_2026 = [
  "2026-01-01", "2026-02-16", "2026-02-17", "2026-04-03", "2026-04-05", 
  "2026-04-21", "2026-05-01", "2026-05-14", "2026-05-24", "2026-06-04", 
  "2026-07-09", "2026-09-07", "2026-10-12", "2026-11-02", "2026-11-15", 
  "2026-11-20", "2026-12-25", "2026-12-31", "2027-01-01"
];

const isHoliday = (date: Date) => {
  const dateStr = format(date, 'yyyy-MM-dd');
  return BR_HOLIDAYS_2026.includes(dateStr);
};

const isAllowedDay = (date: Date) => {
  return isOperatingDay(date);
};

const syncKiosksForOrder = async (orderId: string) => {
  if (!orderId || String(orderId).startsWith('order-')) return;

  try {
    // 1. Fetch the order details
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();
    
    if (orderErr || !order) {
      console.error('[syncKiosksForOrder] Order not found:', orderId, orderErr);
      return;
    }

    // Only sync if order status is paid/confirmed/checked-in/completed
    const isValidStatus = ['paid', 'pago', 'confirmed', 'checked-in', 'completed', 'pending', 'pendente', 'awaiting_payment', 'waiting_local', 'waiting_confirmation'].includes(order.status?.toLowerCase());
    
    // 2. Fetch all kiosk order items for this order
    const { data: orderItems, error: itemsErr } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', orderId)
      .ilike('product_id', '%quiosque%');

    if (itemsErr) {
      console.error('[syncKiosksForOrder] Error fetching order items:', itemsErr);
      return;
    }

    // 3. Fetch all existing kiosk reservations for this order
    const { data: existingReservations, error: resErr } = await supabase
      .from('kiosk_reservations')
      .select('*')
      .eq('order_id', orderId);

    if (resErr) {
      console.error('[syncKiosksForOrder] Error fetching existing reservations:', resErr);
      return;
    }

    if (!isValidStatus || !orderItems || orderItems.length === 0) {
      // If order is cancelled/pending or has no kiosk items, remove any existing reservations
      if (existingReservations && existingReservations.length > 0) {
        for (const res of existingReservations) {
          await supabase.from('kiosk_reservations').delete().eq('id', res.id);
        }
      }
      return;
    }

    // 4. Align reservations with order items
    const targets = orderItems.map(item => {
      let meta = item.metadata;
      if (typeof meta === 'string') { try { meta = JSON.parse(meta); } catch(e) {} }
      const sIds = meta?.selectedIds || [];
      
      const pIdOrig = (item.product_id || '').toLowerCase();
      const kioskIdMatch = pIdOrig.match(/quiosque\s*(\d+)/i);
      let kId: any = kioskIdMatch ? parseInt(kioskIdMatch[1], 10) : (pIdOrig.includes('maior') ? 1 : (pIdOrig.includes('familiar') ? 'FAMILIAR' : 'MENOR'));
      
      if (sIds.length > 0) kId = sIds[0];
      
      let kioskType = 'menor';
      if (kId === 1 || kId === 'MAIOR' || kId === '1') kioskType = 'maior';
      else if ((typeof kId === 'number' && kId >= 6 && kId <= 12) || kId === 'FAMILIAR') kioskType = 'familiar';
      
      return {
        kioskId: kId,
        kioskType,
        unitPrice: item.unit_price,
        orderItem: item
      };
    });

    const unmatchedTargets = [...targets];
    const unmatchedReservations = [...existingReservations];

    // Match by kiosk_id first
    for (let i = unmatchedTargets.length - 1; i >= 0; i--) {
      const target = unmatchedTargets[i];
      const matchIndex = unmatchedReservations.findIndex(r => String(r.kiosk_id) === String(target.kioskId));
      if (matchIndex !== -1) {
        const matchedRes = unmatchedReservations[matchIndex];
        unmatchedReservations.splice(matchIndex, 1);
        unmatchedTargets.splice(i, 1);

        // Update fields if they differ
        const needsUpdate = 
          String(matchedRes.reservation_date) !== String(order.visit_date) ||
          String(matchedRes.customer_name) !== String(order.customer_name) ||
          matchedRes.price !== target.unitPrice ||
          matchedRes.status !== order.status ||
          matchedRes.kiosk_type !== target.kioskType;

        if (needsUpdate) {
          await supabase.from('kiosk_reservations').update({
            reservation_date: order.visit_date,
            customer_name: order.customer_name,
            price: target.unitPrice,
            status: order.status,
            kiosk_type: target.kioskType
          }).eq('id', matchedRes.id);
        }
      }
    }

    // Pair up remaining targets with remaining reservations
    while (unmatchedTargets.length > 0 && unmatchedReservations.length > 0) {
      const target = unmatchedTargets.shift()!;
      const resToUpdate = unmatchedReservations.shift()!;

      await supabase.from('kiosk_reservations').update({
        kiosk_id: target.kioskId,
        kiosk_type: target.kioskType,
        reservation_date: order.visit_date,
        customer_name: order.customer_name,
        price: target.unitPrice,
        status: order.status
      }).eq('id', resToUpdate.id);
    }

    // Insert any remaining targets
    for (const target of unmatchedTargets) {
      await supabase.from('kiosk_reservations').insert({
        order_id: order.id,
        kiosk_id: target.kioskId,
        kiosk_type: target.kioskType,
        reservation_date: order.visit_date,
        customer_name: order.customer_name,
        price: target.unitPrice,
        status: order.status
      });
    }

    // Delete any remaining unmatched reservations (duplicates/orphans)
    for (const resToDelete of unmatchedReservations) {
      await supabase.from('kiosk_reservations').delete().eq('id', resToDelete.id);
    }

    // Sync Product ID in order_items if needed
    for (const target of targets) {
      const item = target.orderItem;
      const kId = target.kioskId;
      const correctLabel = String(kId).padStart(2, '0');
      const correctName = kId === 1 ? 'QUIOSQUE - 01 (Grande)' : `QUIOSQUE ${correctLabel}`;
      if (kId !== 'MENOR' && (item.product_id || '').trim().toUpperCase() !== correctName.toUpperCase()) {
         await supabase.from('order_items').update({ product_id: correctName }).eq('id', item.id);
      }
    }
  } catch (err) {
    console.error('[syncKiosksForOrder] Unexpected error:', err);
  }
};

const syncQuadsForOrder = async (orderId: string) => {
  if (!orderId || String(orderId).startsWith('order-')) return;

  try {
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();
    
    if (orderErr || !order) {
      console.error('[syncQuadsForOrder] Order not found:', orderId, orderErr);
      return;
    }

    const isValidStatus = ['paid', 'pago', 'confirmed', 'checked-in', 'completed', 'pending', 'pendente', 'awaiting_payment', 'waiting_local', 'waiting_confirmation'].includes(order.status?.toLowerCase());
    
    const { data: orderItems, error: itemsErr } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', orderId)
      .or('product_id.ilike.%quad%,product_name.ilike.%quad%');

    if (itemsErr) {
      console.error('[syncQuadsForOrder] Error fetching order items:', itemsErr);
      return;
    }

    const { data: existingReservations, error: resErr } = await supabase
      .from('quad_reservations')
      .select('*')
      .eq('order_id', orderId);

    if (resErr) {
      console.error('[syncQuadsForOrder] Error fetching existing reservations:', resErr);
      return;
    }

    if (!isValidStatus || !orderItems || orderItems.length === 0) {
      if (existingReservations && existingReservations.length > 0) {
        for (const res of existingReservations) {
          await supabase.from('quad_reservations').delete().eq('id', res.id);
        }
      }
      return;
    }

    const targets: any[] = [];
    orderItems.forEach(item => {
      const pName = (item.product_name || item.product_id || '').toLowerCase();
      const quadType = normalizeQuadType(pName);
      
      let meta = item.metadata;
      if (typeof meta === 'string') { try { meta = JSON.parse(meta); } catch(e) {} }
      const timeSlot = meta?.time_slot || meta?.time || '09:00';
      const qty = Number(item.quantity) || 1;

      for (let i = 0; i < qty; i++) {
        targets.push({
          quadType,
          timeSlot,
          unitPrice: item.unit_price,
          orderItem: item
        });
      }
    });

    const unmatchedTargets = [...targets];
    const unmatchedReservations = [...existingReservations];

    for (let i = unmatchedTargets.length - 1; i >= 0; i--) {
      const target = unmatchedTargets[i];
      const matchIndex = unmatchedReservations.findIndex(r => 
        normalizeQuadType(r.quad_type) === target.quadType && 
        String(r.time_slot) === String(target.timeSlot)
      );
      if (matchIndex !== -1) {
        const matchedRes = unmatchedReservations[matchIndex];
        unmatchedReservations.splice(matchIndex, 1);
        unmatchedTargets.splice(i, 1);

        const needsUpdate = 
          String(matchedRes.reservation_date) !== String(order.visit_date) ||
          String(matchedRes.customer_name) !== String(order.customer_name) ||
          matchedRes.price !== target.unitPrice ||
          matchedRes.quantity !== 1 ||
          matchedRes.order_item_id !== target.orderItem.id;

        if (needsUpdate) {
          await supabase.from('quad_reservations').update({
            reservation_date: order.visit_date,
            customer_name: order.customer_name,
            price: target.unitPrice,
            quantity: 1,
            order_item_id: target.orderItem.id
          }).eq('id', matchedRes.id);
        }
      }
    }

    while (unmatchedTargets.length > 0 && unmatchedReservations.length > 0) {
      const target = unmatchedTargets.shift()!;
      const resToUpdate = unmatchedReservations.shift()!;

      await supabase.from('quad_reservations').update({
        quad_type: target.quadType,
        time_slot: target.timeSlot,
        reservation_date: order.visit_date,
        customer_name: order.customer_name,
        price: target.unitPrice,
        quantity: 1,
        order_item_id: target.orderItem.id
      }).eq('id', resToUpdate.id);
    }

    for (const target of unmatchedTargets) {
      await supabase.from('quad_reservations').insert({
        order_id: order.id,
        quad_type: target.quadType,
        time_slot: target.timeSlot,
        reservation_date: order.visit_date,
        customer_name: order.customer_name,
        price: target.unitPrice,
        quantity: 1,
        order_item_id: target.orderItem.id
      });
    }

    for (const resToDelete of unmatchedReservations) {
      await supabase.from('quad_reservations').delete().eq('id', resToDelete.id);
    }

  } catch (err) {
    console.error('[syncQuadsForOrder] Unexpected error:', err);
  }
};

const ADMIN_CACHE_KEY = 'balneario_admin_reservations_cache_v1';

const loadAdminCache = () => {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(ADMIN_CACHE_KEY) : null;
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.warn('[Admin] Erro ao carregar cache local:', err);
  }
  return null;
};

const saveAdminCache = (data: any) => {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(ADMIN_CACHE_KEY, JSON.stringify(data));
    }
  } catch (err) {
    console.warn('[Admin] Erro ao salvar cache local:', err);
  }
};

export default function Admin() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('admin_token'));
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('admin_active_tab') as TabType;
      const validTabs: TabType[] = ['painel', 'reservas', 'quiosques', 'chales', 'quads', 'vendas', 'relatorios', 'creditos', 'cashback', 'disponibilidade', 'clube'];
      if (saved && validTabs.includes(saved)) return saved;
    }
    return 'painel';
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && activeTab) {
      sessionStorage.setItem('admin_active_tab', activeTab);
    }
  }, [activeTab]);
  const [search, setSearch] = useState('');
  const [filterDate, setFilterDate] = useState<string>('');
  const [totals, setTotals] = useState({ adults: 0, children: 0 });
  const [loading, setLoading] = useState(false);
  const [kioskSubTab, setKioskSubTab] = useState<'hoje' | 'futuras' | 'historico'>('hoje');
  const [quadSubTab, setQuadSubTab] = useState<'hoje' | 'futuras' | 'historico'>('hoje');
  const [isCapacityUnlocked, setIsCapacityUnlocked] = useState(false);
  const [agendaSubTab, setAgendaSubTab] = useState<'hoje' | 'futuras' | 'historico'>('hoje');
  const [isSyncingData, setIsSyncingData] = useState(false);
  const [clubMovementsCount, setClubMovementsCount] = useState(0);
  const [notificationsRefreshTrigger, setNotificationsRefreshTrigger] = useState(0);
  useCatalogConfig();

  useEffect(() => {
    const handler = () => {
      setNotificationsRefreshTrigger((v) => v + 1);
    };
    window.addEventListener('admin_notifications_updated', handler);
    return () => window.removeEventListener('admin_notifications_updated', handler);
  }, []);

  useEffect(() => {
    const handleNavigateTab = (e: any) => {
      if (e?.detail?.tab) {
        setActiveTab(e.detail.tab);
      }
    };
    window.addEventListener('admin:navigate-tab', handleNavigateTab);
    return () => window.removeEventListener('admin:navigate-tab', handleNavigateTab);
  }, []);

  const refreshClubNotifications = useCallback(async () => {
    try {
      const clubState = await fetchClubState();
      const subIds = (clubState.subscriptions || []).map((s) => s.id);
      initializeClubBaselineIfNeeded(subIds);

      const seenClubIds = getSeenClubSubIds();
      let count = 0;

      (clubState.subscriptions || []).forEach((sub) => {
        if (sub && sub.id && !seenClubIds.has(sub.id)) {
          count++;
        }
      });

      setClubMovementsCount(count);
    } catch (err) {
      console.warn('Erro ao carregar notificações do Lessa Club:', err);
    }
  }, []);

  useEffect(() => {
    refreshClubNotifications();
  }, [refreshClubNotifications, notificationsRefreshTrigger]);

  const repairKioskAssignments = async () => {
    setIsSyncingData(true);
    try {
      // 1. Get all orders with kiosk items
      const { data: orderItems, error: itemsErr } = await supabase
        .from('order_items')
        .select('*, orders!inner(id, status)')
        .ilike('product_id', '%quiosque%');
      
      if (itemsErr || !orderItems) return;

      // Group by order_id and filter by valid statuses
      const orderIds = new Set<string>();
      for (const item of orderItems) {
        const order = (item as any).orders;
        if (order && ['paid', 'confirmed', 'checked-in', 'completed'].includes(order.status?.toLowerCase())) {
          orderIds.add(order.id);
        }
      }

      let fixedCount = 0;
      // For each order, run the sync function
      for (const orderId of orderIds) {
        await syncKiosksForOrder(orderId);
        fixedCount++;
      }

      // Extra Cleanup: Remove reservations for orders that are NOT in orderIds or have no kiosk items
      const { data: allRes } = await supabase.from('kiosk_reservations').select('id, order_id').not('order_id', 'is', null);
      if (allRes) {
        for (const res of allRes) {
          if (!orderIds.has(res.order_id)) {
            await supabase.from('kiosk_reservations').delete().eq('id', res.id);
            fixedCount++;
          }
        }
      }
      
      toast({ title: "Sincronização Concluída", description: "Reservas de quiosques sincronizadas com sucesso." });
      fetchData();
    } catch (err) {
      console.error(err);
      toast({ title: "Erro na sincronização", variant: "destructive" });
    } finally {
      setIsSyncingData(false);
    }
  };

  const repairQuadAssignments = async () => {
    setIsSyncingData(true);
    try {
      // 1. Get all orders with quad items
      const { data: orderItems, error: itemsErr } = await supabase
        .from('order_items')
        .select('*, orders!inner(id, status)')
        .or('product_id.ilike.%quad%,product_name.ilike.%quad%');
      
      if (itemsErr || !orderItems) return;

      const orderIds = new Set<string>();
      for (const item of orderItems) {
        const order = (item as any).orders;
        if (order && ['paid', 'confirmed', 'checked-in', 'completed'].includes(order.status?.toLowerCase())) {
          orderIds.add(order.id);
        }
      }

      let fixedCount = 0;
      for (const orderId of orderIds) {
        await syncQuadsForOrder(orderId);
        fixedCount++;
      }

      const { data: allRes } = await supabase.from('quad_reservations').select('id, order_id').not('order_id', 'is', null);
      if (allRes) {
        for (const res of allRes) {
          if (!orderIds.has(res.order_id)) {
            await supabase.from('quad_reservations').delete().eq('id', res.id);
            fixedCount++;
          }
        }
      }
      
      toast({ title: "Sincronização Concluída", description: "Reservas de quadriciclos sincronizadas com sucesso." });
      fetchData();
    } catch (err) {
      console.error(err);
      toast({ title: "Erro na sincronização", variant: "destructive" });
    } finally {
      setIsSyncingData(false);
    }
  };

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [kioskStatusFilter, setKioskStatusFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedQuadGroupId, setExpandedQuadGroupId] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<Date>(new Date());
  const { toast } = useToast();

  // Data States
  const initialCache = useMemo(() => loadAdminCache(), []);
  const [bookings, setBookings] = useState<any[]>(() => initialCache?.bookings || []);
  const [kioskReservations, setKioskReservations] = useState<any[]>(() => initialCache?.kioskReservations || []);
  const [quadReservations, setQuadReservations] = useState<any[]>(() => initialCache?.quadReservations || []);
  const [orders, setOrders] = useState<any[]>(() => initialCache?.orders || []);
  const [credits, setCredits] = useState<any[]>(() => initialCache?.credits || []);
  const [dbConnectionError, setDbConnectionError] = useState<string | null>(null);
  const [isUsingCachedData, setIsUsingCachedData] = useState<boolean>(() => !!(initialCache?.orders?.length || initialCache?.bookings?.length));

  const unseenAgendaItems = useMemo(() => {
    const seenIds = getSeenReservationIds();
    const list: Array<{
      id: string;
      code: string;
      name: string;
      visitDate: string;
      totalAmount: number;
      isOrder: boolean;
    }> = [];

    (bookings || []).forEach((b: any) => {
      if (b && b.id) {
        const isSeen = seenIds.has(b.id) || (b.confirmation_code && seenIds.has(b.confirmation_code));
        if (!isSeen) {
          list.push({
            id: b.id,
            code: String(b.confirmation_code || ''),
            name: String(b.name || b.customer_name || 'Cliente'),
            visitDate: String(b.visit_date || (typeof b.created_at === 'string' ? b.created_at.split('T')[0] : '')),
            totalAmount: Number(b.total_amount ?? b.total ?? 0),
            isOrder: false,
          });
        }
      }
    });

    (orders || []).forEach((o: any) => {
      if (o && o.id) {
        const isSeen = seenIds.has(o.id) || (o.confirmation_code && seenIds.has(o.confirmation_code));
        if (!isSeen) {
          const isLinked = (bookings || []).some(
            (b: any) =>
              b.id === o.id ||
              (b.confirmation_code && o.confirmation_code && b.confirmation_code === o.confirmation_code)
          );
          if (!isLinked) {
            list.push({
              id: o.id,
              code: String(o.confirmation_code || ''),
              name: String(o.customer_name || o.name || 'Cliente'),
              visitDate: String(o.visit_date || (typeof o.created_at === 'string' ? o.created_at.split('T')[0] : '')),
              totalAmount: Number(o.total_amount ?? o.total ?? 0),
              isOrder: true,
            });
          }
        }
      }
    });

    return list;
  }, [bookings, orders, notificationsRefreshTrigger]);

  const agendaMovementsCount = unseenAgendaItems.length;

  const [targetDate, setTargetDate] = useState<Date>(new Date());
  const [totalQuads, setTotalQuads] = useState<number>(5);
  const [disableFutebolSabao, setDisableFutebolSabao] = useState(false);
  const [disablePesca, setDisablePesca] = useState(false);
  const [disableChales, setDisableChales] = useState(false);
  const [disableCamping, setDisableCamping] = useState(false);
  const [parkClosedDates, setParkClosedDates] = useState<string[]>([]);
  const [newParkClosedDate, setNewParkClosedDate] = useState<string>('');
  const [isSavingParkClosedDates, setIsSavingParkClosedDates] = useState(false);
  const [disableQuads, setDisableQuads] = useState(false);
  const [disabledQuadSlots, setDisabledQuadSlots] = useState<string[]>([]);
  const [disableKiosks, setDisableKiosks] = useState(false);
  const [disabledKioskTypes, setDisabledKioskTypes] = useState<string[]>([]);
  const [disabledKioskIds, setDisabledKioskIds] = useState<number[]>([]);

  // Editing States
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<any>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{item: any, type: 'kiosk' | 'quad' | 'order' | 'reservas'} | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  
  
  
  // New Rescheduling Dialog States
  const [rescheduleData, setRescheduleData] = useState<{type: 'kiosk' | 'quad', group: any} | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<Date | undefined>(new Date());

  // History States
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set());
  const [pixData, setPixData] = useState<{ qrCode: string, payload: string, amount: number, name: string } | null>(null);
  const [isGeneratingPix, setIsGeneratingPix] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedPaymentBooking, setSelectedPaymentBooking] = useState<any | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [editingKioskGroup, setEditingKioskGroup] = useState<any | null>(null);
  const [editingQuadItem, setEditingQuadItem] = useState<any | null>(null);
  const [isUpdatingKiosk, setIsUpdatingKiosk] = useState(false);
  const [isUpdatingQuad, setIsUpdatingQuad] = useState(false);


  const normalizeString = (str: any) => 
    String(str || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const normalizePhone = (phone: any) => 
    String(phone || '').replace(/\D/g, '');

  const matchDate = (d1: any, d2: any) => {
    if (!d1 || !d2) return false;
    const s1 = typeof d1 === 'string' ? d1.split('T')[0] : format(d1, 'yyyy-MM-dd');
    const s2 = typeof d2 === 'string' ? d2.split('T')[0] : format(d2, 'yyyy-MM-dd');
    return s1 === s2;
  };
  const nameMatch = (n1: string, n2: string) => (n1 || '').toLowerCase().trim() === (n2 || '').toLowerCase().trim();
  const updateOrderTotal = async (orderId: string) => {
    if (!orderId || orderId.startsWith('order-')) return;
    const isOrder = orderId.length < 36;
    const table = isOrder ? 'orders' : 'bookings';
    try {
      let manualDiscount = 0;
      let manualDiscountType = 'fixed';
      
      if (isOrder) {
        const { data: order } = await supabase.from('orders').select('manual_discount, manual_discount_type').eq('id', orderId).maybeSingle();
        if (order) {
          manualDiscount = order.manual_discount || 0;
          manualDiscountType = order.manual_discount_type || 'fixed';
        }
      }
      
      const { data: items } = await supabase.from('order_items').select('unit_price, quantity').eq('order_id', orderId);
      
      if (items) {
        let subtotal = items.reduce((acc, it) => acc + (Number(it.unit_price) * (Number(it.quantity) || 1)), 0);
        let finalTotal = subtotal;
        
        if (manualDiscount > 0) {
          const disc = manualDiscountType === 'percent' ? (subtotal * (manualDiscount / 100)) : manualDiscount;
          finalTotal = Math.max(0, subtotal - disc);
        }
        
        await supabase.from(table).update({ 
          total_amount: finalTotal, 
          updated_at: new Date().toISOString() 
        }).eq('id', orderId);
      }
    } catch(e) { console.error("Error syncing total:", e); }
  };
  const fetchData = useCallback(async (isBackground: boolean | unknown = false) => {
    const silent = isBackground === true;
    if (!silent) setLoading(true);

    const abortController = new AbortController();
    const abortTimeout = setTimeout(() => {
      try { abortController.abort(); } catch (_) {}
    }, 15000);

    try {
      const [
        orderDataRes,
        bksRes,
        kiosksRes,
        quadsRes,
        credsRes,
      ] = await Promise.allSettled([
        getAdminOrders(abortController.signal),
        ((supabase.from('bookings').select('*').order('visit_date', { ascending: false }) as any).abortSignal?.(abortController.signal) ||
          supabase.from('bookings').select('*').order('visit_date', { ascending: false })),
        ((supabase.from('kiosk_reservations') as any)
          .select('*, orders(customer_name, status), bookings(name)')
          .order('reservation_date', { ascending: false })),
        ((supabase.from('quad_reservations') as any)
          .select('*, orders(customer_name, status), bookings(name)')
          .order('reservation_date', { ascending: false })),
        supabase.from('internal_credits').select('*').order('created_at', { ascending: false }),
      ]);

      const orderData = orderDataRes.status === 'fulfilled' ? orderDataRes.value : [];
      if (orderDataRes.status === 'rejected') {
        console.warn('[Admin] Falha parcial em getAdminOrders:', orderDataRes.reason);
      }

      const bks =
        bksRes.status === 'fulfilled' && !bksRes.value.error ? bksRes.value.data : [];
      const kiosks =
        kiosksRes.status === 'fulfilled' && !kiosksRes.value.error ? kiosksRes.value.data : [];
      const quads =
        quadsRes.status === 'fulfilled' && !quadsRes.value.error ? quadsRes.value.data : [];
      const creds =
        credsRes.status === 'fulfilled' && !credsRes.value.error ? credsRes.value.data : [];

      if (
        (orderDataRes.status === 'rejected' && (bksRes.status === 'rejected' || bksRes.value?.error)) ||
        (orderDataRes.status === 'rejected' && (!orderData || orderData.length === 0) && (!bks || bks.length === 0))
      ) {
        throw new Error(
          (orderDataRes.reason as any)?.message ||
            (bksRes.status === 'fulfilled'
              ? bksRes.value?.error?.message
              : 'Falha de conexão com o banco de dados (Supabase temporariamente indisponível).')
        );
      }

      const tQuads = await getGlobalSetting('total_quads', 3);
      setTotalQuads(Number(tQuads) || 3);

      const fsBlocked = await getGlobalSetting('disable_futebol_sabao', false);
      setDisableFutebolSabao(!!fsBlocked);
      
      const pescaBlocked = await getGlobalSetting('disable_pesca', false);
      setDisablePesca(!!pescaBlocked);
      const chalesBlocked = await getGlobalSetting('disable_chales', false);
      setDisableChales(!!chalesBlocked);
      const campingBlocked = await getGlobalSetting('disable_camping', false);
      setDisableCamping(!!campingBlocked);
      const closedDatesLoaded = await getParkClosedDates();
      if (Array.isArray(closedDatesLoaded)) setParkClosedDates(closedDatesLoaded);
      
      const quadsBlocked = await getGlobalSetting('disable_quads', false);
      setDisableQuads(!!quadsBlocked);
      
      const blockedQuadSlots = await getGlobalSetting('disabled_quad_slots', []);
      if (Array.isArray(blockedQuadSlots)) setDisabledQuadSlots(blockedQuadSlots);
      
      const kiosksBlocked = await getGlobalSetting('disable_kiosks', false);
      setDisableKiosks(!!kiosksBlocked);
      
      const blockedKioskTypes = await getGlobalSetting('disabled_kiosk_types', []);
      if (Array.isArray(blockedKioskTypes)) setDisabledKioskTypes(blockedKioskTypes);
      
      const blockedKioskIds = await getGlobalSetting('disabled_kiosk_ids', []);
      if (Array.isArray(blockedKioskIds)) setDisabledKioskIds(blockedKioskIds.map(Number));

      setCredits(creds || []);
      
      // Filter out awaiting_payment from reservations too
      // Include direct reservations (no order) AND paid orders, exclude only awaiting_payment orders
      const filteredKiosks = (kiosks || []);
      const filteredQuads = (quads || []);
      
      // Enrich bookings with their order items from the orders table
      const enrichedBookings = (bks || []).map(b => {
        const relatedOrder = (orderData || []).find(o => 
          (o.confirmation_code && b.confirmation_code && o.confirmation_code === b.confirmation_code) || 
          (nameMatch(o.customer_name, b.name) && matchDate(o.visit_date, b.visit_date))
        );
        return { 
          ...b, 
          order_items: relatedOrder?.order_items || [],
          confirmation_code: b.confirmation_code || relatedOrder?.confirmation_code,
          customer_phone: b.phone || relatedOrder?.customer_phone,
          last_voucher_sent_at: relatedOrder?.last_voucher_sent_at || (relatedOrder?.notes?.includes('[VOUCHER ENVIADO]') ? new Date().toISOString() : null),
          voucher_accessed_at: relatedOrder?.voucher_accessed_at || null,
          voucher_access_count: relatedOrder?.voucher_access_count || 0
        };
      });
      
      // Map reservations to include customer names correctly and status
      let parsedKiosks = filteredKiosks.map((k: any) => {
         let isRedeemed = false;
         if (orderData && k.order_id) {
            const relOrder = orderData.find((o: any) => o.id === k.order_id);
            if (relOrder && relOrder.order_items) {
               // Check if any kiosk item in this order is redeemed
               isRedeemed = relOrder.order_items.some((i: any) => i.is_redeemed && (i.product_name || i.product_id || '').toLowerCase().includes('quiosque'));
            }
         }
         return {
           ...k,
           customer_name: k.customer_name || k.orders?.customer_name || k.bookings?.name || 'Reserva Direta',
           status: k.orders?.status || 'confirmed',
           confirmation_code: k.confirmation_code || k.orders?.confirmation_code,
           customer_phone: k.customer_phone || k.orders?.customer_phone || k.bookings?.phone,
           last_voucher_sent_at: k.last_voucher_sent_at || k.orders?.last_voucher_sent_at || (k.orders?.notes?.includes('[VOUCHER ENVIADO]') ? new Date().toISOString() : null),
           is_redeemed: isRedeemed || k.orders?.status === 'checked-in' || k.is_redeemed
         };
      }).filter((k: any) => {
        const s = (k.status || '').toLowerCase();
        return ['paid', 'pago', 'confirmed', 'checked-in', 'completed'].includes(s);
      });
      
      let parsedQuads = filteredQuads.map((q: any) => {
         let isRedeemed = false;
         if (orderData && q.order_id) {
            const relOrder = orderData.find((o: any) => o.id === q.order_id);
            if (relOrder && relOrder.order_items) {
               isRedeemed = relOrder.order_items.some((i: any) => i.is_redeemed && (i.product_name || i.product_id || '').toLowerCase().includes('quad'));
            }
         }
         return {
           ...q,
           customer_name: q.customer_name || q.orders?.customer_name || q.bookings?.name || 'Reserva Direta',
           status: q.orders?.status || 'confirmed',
           confirmation_code: q.confirmation_code || q.orders?.confirmation_code,
           customer_phone: q.customer_phone || q.orders?.customer_phone || q.bookings?.phone,
           last_voucher_sent_at: q.last_voucher_sent_at || q.orders?.last_voucher_sent_at || (q.orders?.notes?.includes('[VOUCHER ENVIADO]') ? new Date().toISOString() : null),
           is_redeemed: isRedeemed || q.orders?.status === 'checked-in' || q.is_redeemed
         };
      }).filter((q: any) => {
        const s = (q.status || '').toLowerCase();
        return ['paid', 'pago', 'confirmed', 'checked-in', 'completed'].includes(s);
      });

      if (orderData) {
         orderData.forEach((o: any) => {
            o.last_voucher_sent_at = o.last_voucher_sent_at || (o.notes?.includes('[VOUCHER ENVIADO]') ? o.updated_at || new Date().toISOString() : null);
            if (['cancelled', 'cancelado'].includes(o.status?.toLowerCase())) return;
            if (!o.order_items) return;
            const resDate = o.visit_date || (typeof o.created_at === 'string' ? o.created_at.split('T')[0] : getROTodayStr());
            const customerName = o.customer_name || 'Venda Loja';
            
            let orderAdults = 0;
            let orderChildren = 0;
            // Categories for counting people
            const adultKeywords = ['adulto', 'solidário', 'solidario', 'professor', 'estudante', 'servidor', 'assinante'];
            const gratuityKeywords = ['criança', 'crianca', 'idoso', 'pcd', 'aniversariante', 'kids'];

            // 1. Process Order Items for People Count
            o.order_items.forEach((item: any) => {
              const pId = (item.product_id || '').toLowerCase();
              const pName = (item.product_name || '').toLowerCase();
              const qty = item.quantity || 1;
              
              const isChale = pId.includes('chalé') || pId.includes('chale') || pId.includes('hospedagem') || pName.includes('chalé') || pName.includes('chale') || pName.includes('hospedagem');

              if (isChale) {
                let meta = item.metadata;
                if (typeof meta === 'string') {
                  try { meta = JSON.parse(meta); } catch(e) { meta = {}; }
                }
                meta = meta || {};
                const chAdults = Number(meta.adults || (meta.occupancy_type === 'individual' ? 1 : 2));
                const chChildren = Number(meta.children || 0);
                orderAdults += chAdults;
                orderChildren += chChildren;
              } else {
                const isAdult = adultKeywords.some(key => pName.includes(key) || pId.includes(key));
                const isGratuity = gratuityKeywords.some(key => pName.includes(key) || pId.includes(key));

                if (isAdult && !isGratuity) {
                  orderAdults += qty;
                } else if (isGratuity) {
                  orderChildren += qty;
                }
              }
            });

            // 2. Track which real reservations are already accounted for to avoid double counting
            const matchedKioskIds = new Set();
            const matchedQuadIds = new Set();

            // 3. Process Order Items for Kiosks and Quads
            if (['paid', 'pago', 'confirmed', 'checked-in', 'completed'].includes(o.status?.toLowerCase() || '')) {
              o.order_items.forEach((item: any) => {
               const pId = (item.product_id || '').toLowerCase();
               const pName = (item.product_name || '').toLowerCase();
               const searchStr = `${pName} ${pId} ${JSON.stringify(item.metadata || {})} ${o.notes || ''}`.toUpperCase();
               
               // KIOSKS
               if (pId.includes('quiosque') || pName.includes('quiosque')) {
                 let matchCount = 0;
                 while (matchCount < item.quantity) {
                   const realMatch = parsedKiosks.find(pk => !pk.is_from_order && pk.order_id === o.id && !matchedKioskIds.has(pk.id));
                   if (realMatch) {
                      realMatch.order_item_id = item.id;
                      realMatch.is_redeemed = item.is_redeemed;
                      matchedKioskIds.add(realMatch.id);
                      matchCount++;
                   } else {
                      break;
                   }
                 }
                 
                 if (matchCount < item.quantity) {
                   // Virtual Kiosks
                   let meta = item.metadata;
                   if (typeof meta === 'string') { try { meta = JSON.parse(meta); } catch(e) {} }
                   const sIds = meta?.selectedIds || [];
                   
                   for(let i=matchCount; i<item.quantity; i++) {
                     let kioskIdVal: any = (pId.includes('maior') || pName.includes('maior') || pId.includes('grande') || pName.includes('grande')) ? 1 : 'MENOR';
                     if (sIds.length > i) kioskIdVal = sIds[i];
                     else {
                       const match = (pId + ' ' + pName).match(/quiosque\D*(\d+)/i);
                       if (match && match[1]) kioskIdVal = parseInt(match[1], 10);
                     }

                     parsedKiosks.push({
                       id: `order-${o.id}-k-${item.id}-${i}`,
                       kiosk_id: kioskIdVal,
                       reservation_date: resDate,
                       customer_name: customerName,
                       customer_phone: o.customer_phone,
                       confirmation_code: o.confirmation_code,
                       last_voucher_sent_at: o.last_voucher_sent_at || (o.notes?.includes('[VOUCHER ENVIADO]') ? new Date().toISOString() : null),
                       voucher_accessed_at: o.voucher_accessed_at || null,
                       voucher_access_count: o.voucher_access_count || 0,
                       price: item.unit_price,
                       order_id: o.id,
                       order_item_id: item.id,
                       is_from_order: true,
                       status: o.status,
                       is_redeemed: item.is_redeemed
                     });
                   }
                 }
               }

               // QUADS
               if (pId.includes('quad') || pName.includes('quad')) {
                  let matchCount = 0;
                  while (matchCount < item.quantity) {
                    const realMatch = parsedQuads.find(pq => 
                      !pq.is_from_order &&
                      pq.order_id === o.id && 
                      !matchedQuadIds.has(pq.id) && 
                      normalizeQuadType(pq.quad_type) === normalizeQuadType(pName || pId)
                    );

                    if (realMatch) {
                      realMatch.order_item_id = item.id;
                      realMatch.is_redeemed = item.is_redeemed;
                      matchedQuadIds.add(realMatch.id);
                      matchCount++;
                    } else {
                      break;
                    }
                  }

                  if (matchCount < item.quantity) {
                    // Virtual Quads
                    const timeMatch = searchStr.match(/(\d{1,2}[:H]\d{2})/);
                    let finalSlot = null;
                    if (timeMatch) {
                      let raw = timeMatch[1].replace('H', ':');
                      if (raw.length === 4) raw = '0' + raw;
                      finalSlot = raw;
                    }
                    let meta = item.metadata;
                    if (typeof meta === 'string') { try { meta = JSON.parse(meta); } catch(e) {} }
                    if (!finalSlot && meta?.time) {
                      finalSlot = meta.time;
                      if (finalSlot && finalSlot.length === 4 && finalSlot.includes(':')) finalSlot = '0' + finalSlot;
                    }
                    if (!finalSlot) {
                      const standardSlot = QUAD_TIMES.find(t => {
                        const short = t.replace(/^0/, '');
                        return searchStr.includes(t) || searchStr.includes(short);
                      });
                      finalSlot = standardSlot || (searchStr.includes('DUPLA') ? 'DUPLA' : 'INDIV');
                    }

                    for(let i=matchCount; i<item.quantity; i++) {
                      parsedQuads.push({
                        id: `order-${o.id}-q-${item.id}-${i}`,
                        time_slot: finalSlot,
                        quad_type: normalizeQuadType(pName || pId),
                        quantity: 1,
                        reservation_date: resDate,
                        customer_name: customerName,
                        customer_phone: o.customer_phone,
                        confirmation_code: o.confirmation_code,
                        last_voucher_sent_at: o.last_voucher_sent_at || (o.notes?.includes('[VOUCHER ENVIADO]') ? new Date().toISOString() : null),
                        voucher_accessed_at: o.voucher_accessed_at || null,
                        voucher_access_count: o.voucher_access_count || 0,
                        price: item.unit_price,
                        order_id: o.id,
                        order_item_id: item.id,
                        is_from_order: true,
                        status: o.status,
                        is_redeemed: item.is_redeemed
                      });
                    }
                  }
               }
            });
            }
            
            // Atribuir contagens extraídas se não estiverem presentes
            o.adults = o.adults || orderAdults;
            o.children = o.children || orderChildren;
         });
      }

      // Merge booking data with order payment info for display
      const flattenedBks = (enrichedBookings || []).map(b => {
        // Match by confirmation_code or fuzzy name/phone
        const order = (orderData || []).find((o: any) => 
          (o.confirmation_code && b.confirmation_code && o.confirmation_code === b.confirmation_code) ||
          (normalizeString(o.customer_name || '') === normalizeString(b.name || '') && 
           (normalizePhone(o.customer_phone || '') === normalizePhone(b.phone || '') || !b.phone))
        );
        
        return {
          ...b,
          payments: order?.payments || [],
          customer_phone: order?.customer_phone || (b as any).phone,
          customer_cpf: order?.customer_cpf || (b as any).cpf,
          voucher_accessed_at: (b as any).voucher_accessed_at || order?.voucher_accessed_at || null,
          voucher_access_count: (b as any).voucher_access_count || order?.voucher_access_count || 0,
          is_order: !!order
        };
      });

      setBookings(flattenedBks);
      console.log('[Admin] parsedKiosks count:', parsedKiosks.length, parsedKiosks.map(k => ({ id: k.id, kiosk_id: k.kiosk_id, customer_name: k.customer_name, status: k.status, date: k.reservation_date })));
      setKioskReservations(parsedKiosks);
      setQuadReservations(parsedQuads);
      setOrders(orderData || []);
      
      const allCurrentResIds: string[] = [
        ...(flattenedBks || []).map((b: any) => b.id),
        ...(orderData || []).map((o: any) => o.id),
      ].filter(Boolean);
      initializeReservationBaselineIfNeeded(allCurrentResIds);
      
      // Calculate totals for dashboard
      let tAdults = 0;
      let tChildren = 0;
      const adultKeywords = ['adulto', 'solidario', 'professor', 'estudante', 'servidor', 'assinante'];
      const gratuityKeywords = ['criança', 'kids', 'idoso', 'pcd', 'aniversariante'];

      [...(enrichedBookings || []), ...(orderData || [])].forEach(b => {
        if (b.status === 'confirmed' || b.status === 'paid' || b.status === 'pending') {
          // Additional check: exclude guest-side awaiting_payment from totals
          if (b.status === 'awaiting_payment') return;
          
          const items = b.order_items || [];
          items.forEach((item: any) => {
            const pId = (item.product_id || '').toLowerCase();
            const pName = (item.product_name || '').toLowerCase();
            const name = normalizeString(pName || pId);
            const qty = Number(item.quantity) || 1;
            const isChale = pId.includes('chalé') || pId.includes('chale') || pId.includes('hospedagem') || pName.includes('chalé') || pName.includes('chale') || pName.includes('hospedagem');

            if (isChale) {
              let meta = item.metadata;
              if (typeof meta === 'string') { try { meta = JSON.parse(meta); } catch(e) { meta = {}; } }
              meta = meta || {};
              tAdults += Number(meta.adults || (meta.occupancy_type === 'individual' ? 1 : 2));
              tChildren += Number(meta.children || 0);
            } else {
              const isAdult = adultKeywords.some(k => name.includes(k));
              const isGratuity = gratuityKeywords.some(k => name.includes(k));
              if (isAdult) tAdults += qty;
              else if (isGratuity) tChildren += qty;
              else if (name.includes('entrada')) tAdults += qty;
            }
          });
        }
      });
      setTotals({ adults: tAdults, children: tChildren });
      setLastSync(new Date());

      // Atualiza o cache local para contingência offline
      saveAdminCache({
        bookings: flattenedBks,
        kioskReservations: parsedKiosks,
        quadReservations: parsedQuads,
        orders: orderData || [],
        credits: creds || [],
        totals: { adults: tAdults, children: tChildren },
        savedAt: new Date().toISOString()
      });
      setDbConnectionError(null);
      setIsUsingCachedData(false);

    } catch (err: any) {
      console.error('[Admin] Erro ao carregar dados:', err);
      const isAbort = err?.name === 'AbortError' || String(err?.message || '').includes('aborted');
      setDbConnectionError(err?.message || 'Falha de comunicação com o Supabase');

      // Contingência: se a memória estava vazia, restaura do cache local para não mostrar tela em branco
      const cached = loadAdminCache();
      if (cached) {
        setIsUsingCachedData(true);
        setBookings(prev => prev.length > 0 ? prev : (cached.bookings || []));
        setKioskReservations(prev => prev.length > 0 ? prev : (cached.kioskReservations || []));
        setQuadReservations(prev => prev.length > 0 ? prev : (cached.quadReservations || []));
        setOrders(prev => prev.length > 0 ? prev : (cached.orders || []));
        setCredits(prev => prev.length > 0 ? prev : (cached.credits || []));
        if (cached.totals) setTotals(cached.totals);
      }

      if (isBackground !== true && !isAbort) {
        toast({
          title: "Erro ao conectar com o banco",
          description: "O Supabase está temporariamente reiniciando ou offline. Exibindo dados locais seguros.",
          variant: "destructive",
        });
      }
    } finally {
      clearTimeout(abortTimeout);
      if (isBackground !== true) setLoading(false);
    }
  }, [toast]);

  const lastSyncTimeRef = useRef<number>(0);

  const syncAllPendingPayments = useCallback(async (force = false) => {
    try {
      // Evita requisições se a aba do navegador estiver em segundo plano / minimizada (a menos que forçado)
      if (!force && typeof document !== 'undefined' && document.hidden) return;

      // Throttle: não executa em loop curto (a menos que forçado)
      const now = Date.now();
      if (!force && now - lastSyncTimeRef.current < 60 * 1000) return;
      lastSyncTimeRef.current = now;

      // Busca pedidos recentes (últimas 72 horas) OU com visita futura pendente
      const recentThreshold = new Date(Date.now() - 72 * 3600 * 1000).toISOString();
      const todayStr = format(new Date(), 'yyyy-MM-dd');

      const { data: pendingOrders } = await supabase
        .from('orders')
        .select('id, visit_date, created_at')
        .in('status', ['pending', 'awaiting_payment', 'aguardando pgto', 'waiting_local', 'waiting_confirmation'])
        .or(`created_at.gte.${recentThreshold},visit_date.gte.${todayStr}`)
        .order('created_at', { ascending: false })
        .limit(20);

      if (!pendingOrders || pendingOrders.length === 0) return;

      console.log(`[Admin] Sincronizando ${pendingOrders.length} pagamentos pendentes com Asaas...`);
      
      let anyUpdated = false;
      for (const order of pendingOrders) {
        try {
          const { data } = await supabase.functions.invoke('check-payment', {
            body: { orderId: order.id }
          });
          if (data?.updated) {
            anyUpdated = true;
          }
        } catch (_) {}
      }
      
      // Refresh UI com status atualizados
      if (anyUpdated || force) {
        fetchData(true);
      }
    } catch (err) {
      console.error('[Admin] Error in auto-payment sync:', err);
    }
  }, [fetchData]);

  const handleFullRefresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.allSettled([
        fetchData(false),
        syncAllPendingPayments(true),
        refreshClubNotifications()
      ]);
      toast({
        title: "Atualização Concluída",
        description: "Dados locais e pagamentos do Asaas sincronizados com sucesso.",
      });
    } catch (e: any) {
      console.error("Full refresh error:", e);
    } finally {
      setLoading(false);
    }
  }, [fetchData, syncAllPendingPayments, refreshClubNotifications, toast]);

  useEffect(() => {
    if (!token) return;

    console.log("[Admin] Setting up initial data and subscriptions...");
    fetchData(false);
    syncAllPendingPayments(true);
    refreshClubNotifications();

    // Debounce de eventos em tempo real para evitar enxurrada de queries no banco
    let realtimeDebounceTimer: any = null;
    const triggerDebouncedFetch = () => {
      if (realtimeDebounceTimer) clearTimeout(realtimeDebounceTimer);
      realtimeDebounceTimer = setTimeout(() => {
        fetchData(true);
      }, 2500);
    };

    const channel = supabase.channel("admin_db_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => triggerDebouncedFetch())
      .on("postgres_changes", { event: "*", schema: "public", table: "order_items" }, () => triggerDebouncedFetch())
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () => triggerDebouncedFetch())
      .on("postgres_changes", { event: "*", schema: "public", table: "kiosk_reservations" }, () => triggerDebouncedFetch())
      .on("postgres_changes", { event: "*", schema: "public", table: "quad_reservations" }, () => triggerDebouncedFetch())
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => triggerDebouncedFetch())
      .subscribe((status) => {
        console.log("[Admin] Realtime subscription status:", status);
        if (status === 'SUBSCRIBED') {
          console.log("[Admin] Listening for live changes...");
        }
      });

    // Fallback: Realtime já ouve alterações via WebSocket. Polling leve a cada 10 minutos e apenas quando a aba estiver ativa!
    // (Não dispara refreshClubNotifications em loop para evitar leituras pesadas repetidas em club_records/Disk IO no Supabase.)
    const pollInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      console.log("[Admin] Periodic gentle sync...");
      fetchData(true);
    }, 10 * 60 * 1000);

    // Sync silencioso quando a janela volta ao foco (somente se passou mais de 10 minutos — evita rajadas ao alternar abas)
    let lastFocusTime = Date.now();
    const handleFocus = () => {
      if (Date.now() - lastFocusTime < 10 * 60 * 1000) return;
      lastFocusTime = Date.now();
      console.log("[Admin] Window focused, syncing data...");
      fetchData(true);
    };
    window.addEventListener('focus', handleFocus);

    return () => { 
      console.log("[Admin] Cleaning up subscriptions and pollers...");
      if (realtimeDebounceTimer) clearTimeout(realtimeDebounceTimer);
      supabase.removeChannel(channel);
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [token, fetchData, syncAllPendingPayments, refreshClubNotifications]);

  // Auto-Healer Watchdog com Backoff Exponencial Gradual (15s, 30s, 60s)
  // Substitui o antigo timer agressivo de 5s que esgotava o pool de conexões do Supabase
  useEffect(() => {
    if (!dbConnectionError) return;

    let attempt = 0;
    let timer: any = null;
    let isCancelled = false;

    const scheduleNextAttempt = () => {
      if (isCancelled || attempt >= 3) return;
      attempt++;
      // Backoff progressivo: 15s na 1ª tentativa, 30s na 2ª, 60s na 3ª
      const delay = attempt === 1 ? 15000 : attempt === 2 ? 30000 : 60000;
      console.log(`[Admin Watchdog] Tentativa de reconexão #${attempt} em ${delay / 1000}s...`);

      timer = setTimeout(async () => {
        if (typeof document !== 'undefined' && document.hidden) {
          scheduleNextAttempt();
          return;
        }
        try {
          await fetchData(true);
        } catch {
          scheduleNextAttempt();
        }
      }, delay);
    };

    scheduleNextAttempt();

    return () => {
      isCancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [dbConnectionError, fetchData]);

  // --- ACTIONS ---
  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    setToken(null);
  };



  const startEditing = (item: any) => {
    setEditingId(item.id);
    setEditData({ ...item });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditData({});
  };

  const convertToCredit = async (item: any, type: 'reservas' | 'order') => {
    const amount = type === 'order' ? item.total_amount : (item.total_price || 0);
    const name = item.customer_name || item.name;
    const phone = item.customer_phone || item.phone;
    const cpf = item.customer_cpf || item.cpf;
    
    if (window.confirm(`Deseja cancelar esta reserva e gerar um crédito de R$ ${amount.toFixed(2)} para ${name}?`)) {
      setLoading(true);
      try {
        let itemsList = '';
        if (type === 'order' && item.order_items && item.order_items.length > 0) {
          itemsList = '\\nItens: ' + item.order_items.map((i: any) => `${i.quantity}x ${i.product_name || i.product_id}`).join(', ');
        }
        
        await supabase.from('internal_credits').insert({
          customer_name: name,
          customer_phone: phone,
          customer_cpf: cpf,
          amount: amount,
          notes: `Gerado a partir do pedido #${item.id.slice(0,8)}${itemsList}\\n[REF:${item.id}]`
        });
        const table = type === 'order' ? 'orders' : 'bookings';
        await supabase.from(table).update({ status: 'cancelled', notes: (item.notes || '') + ' [Convertido em Crédito]' }).eq('id', item.id);
        toast({ title: "Sucesso!", description: "Crédito gerado e reserva cancelada." });
        fetchData();
        return true;
      } catch (e: any) {
        toast({ title: "Erro", description: e.message, variant: "destructive" });
        return false;
      } finally {
        setLoading(false);
      }
    }
    return false;
  };

  const saveEditing = async (type: 'kiosk' | 'quad') => {
    try {
      const table = type === 'kiosk' ? 'kiosk_reservations' : 'quad_reservations';
      const payload: any = {};
      const fields = type === 'kiosk' 
        ? ['kiosk_id', 'reservation_date', 'notes', 'price', 'receipt_url', 'customer_name'] 
        : ['time_slot', 'quad_type', 'quantity', 'reservation_date', 'notes', 'price', 'receipt_url', 'customer_name'];
      
      fields.forEach(f => {
        if (editData[f] !== undefined) payload[f] = editData[f];
      });

      let orderId = editData.order_id;

      if (type === 'quad') {
        const { data: dbItem } = await supabase.from('quad_reservations').select('*').eq('id', editingId).single();
        if (dbItem || editingId.toString().startsWith('order-')) {
          const finalModel = editData.quad_type || dbItem?.quad_type || 'individual';
          const finalDate = editData.reservation_date || dbItem?.reservation_date || todayStr;
          const finalQty = editData.quantity || dbItem?.quantity || 1;
          const finalTime = editData.time_slot || dbItem?.time_slot;
          
          const discount = getQuadDiscount(parseToRODate(finalDate));
          const unitPrice = (QUAD_PRICES[finalModel as keyof typeof QUAD_PRICES] || 150) * (1 - discount);
          
          payload.price = unitPrice * finalQty;
          payload.quad_type = finalModel;
          payload.quantity = finalQty;
          payload.time_slot = finalTime;
          
          orderId = dbItem?.order_id || editData.order_id;
          const orderItemId = dbItem?.order_item_id || editData.order_item_id;

          if (orderId && !String(orderId).startsWith('order-')) {
            if (orderItemId) {
              const { data: currentOi } = await supabase.from('order_items').select('metadata, quantity').eq('id', orderItemId).single();
              let currentMeta = currentOi?.metadata;
              if (typeof currentMeta === 'string') { try { currentMeta = JSON.parse(currentMeta); } catch(e) {} }
              currentMeta = currentMeta || {};

              const itemQty = currentOi?.quantity || finalQty;

              await supabase.from('order_items').update({ 
                unit_price: unitPrice, 
                quantity: itemQty,
                product_id: `Quadriciclo ${QUAD_MODELS_LABELS[finalModel as keyof typeof QUAD_MODELS_LABELS] || 'Individual'}`,
                metadata: { ...currentMeta, time: finalTime, time_slot: finalTime, quad_type: finalModel } 
              }).eq('id', orderItemId);
            } else {
              // Fallback if no order_item_id: try to find the item
              const { data: oItems } = await supabase.from('order_items').select('*').eq('order_id', orderId);
              // Match by the old quad_type instead of the new finalModel in case it changed
              const oldModel = dbItem?.quad_type || finalModel;
              const quadItem = oItems?.find(oi => 
                (oi.product_id?.toLowerCase().includes('quad') || (oi as any).product_name?.toLowerCase().includes('quad')) &&
                (normalizeQuadType((oi as any).product_name || oi.product_id) === normalizeQuadType(oldModel))
              );
              if (quadItem) {
                let currentMeta = quadItem.metadata;
                if (typeof currentMeta === 'string') { try { currentMeta = JSON.parse(currentMeta); } catch(e) {} }
                currentMeta = currentMeta || {};

                // Use the existing quantity to prevent deleting other grouped items
                const itemQty = quadItem.quantity || 1;

                await supabase.from('order_items').update({ 
                  unit_price: unitPrice, 
                  quantity: itemQty,
                  product_id: `Quadriciclo ${QUAD_MODELS_LABELS[finalModel as keyof typeof QUAD_MODELS_LABELS] || 'Individual'}`,
                  metadata: { ...currentMeta, time: finalTime, time_slot: finalTime, quad_type: finalModel } 
                }).eq('id', quadItem.id);
              }
            }
          }
          editData.order_id = orderId;
        }
      }

      if (type === 'kiosk') {
        const { data: dbItem } = await supabase.from('kiosk_reservations').select('*').eq('id', editingId).maybeSingle();
        orderId = dbItem?.order_id || editData.order_id;
        const orderItemId = dbItem?.order_item_id || editData.order_item_id;

        const finalKId = editData.kiosk_id || dbItem?.kiosk_id;
        const finalDate = editData.reservation_date || dbItem?.reservation_date || todayStr;

        if (orderId && !String(orderId).startsWith('order-') && orderItemId && finalKId) {
          const kioskType = (finalKId === 1 || finalKId === 'MAIOR' || finalKId === '1') ? 'Maior' : 'Menor';
          const kioskPrice = kioskType === 'Maior' ? 100 : 75;
          
          await supabase.from('order_items').update({
            product_id: `Quiosque ${kioskType}`,
            unit_price: kioskPrice,
            metadata: { selectedIds: [finalKId] }
          }).eq('id', orderItemId);
        }
        editData.order_id = orderId;
      }

      // Always update the reservation row directly
      if (typeof editingId === 'string' && editingId.startsWith('order-')) {
        payload.order_id = editData.order_id;
        
        // Strip fields that don't exist on the DB table
        const QUAD_COLS = ['time_slot','quad_type','quantity','reservation_date','notes','price','receipt_url','customer_name','order_id','status','order_item_id'];
        const KIOSK_COLS = ['kiosk_id','reservation_date','notes','price','receipt_url','customer_name','order_id','status','order_item_id'];
        const allowedCols = type === 'quad' ? QUAD_COLS : KIOSK_COLS;
        const cleanPayload: any = {};
        allowedCols.forEach(col => { if (payload[col] !== undefined) cleanPayload[col] = payload[col]; });

        const { error } = await supabase.from(table).insert([cleanPayload]);
        if (error) throw error;
      } else {
        const { error } = await supabase.from(table).update(payload).eq('id', editingId);
        if (error) throw error;
      }

      if (editData.order_id && !String(editData.order_id).startsWith('order-')) {
        await updateOrderTotal(editData.order_id);
        if (type === 'quad') {
          await syncQuadsForOrder(editData.order_id);
        }
      }
      
      toast({ title: "✓ Alterações salvas" });
      setEditingId(null);
      setEditData({});
      await fetchData();
    } catch (err: any) {
      console.error('Save error:', err);
      toast({ title: `Erro ao salvar: ${err.message || err.details || 'Erro desconhecido'}`, variant: "destructive" });
    }
  };

  const openPaymentModal = (bookingId: string, isOrder?: boolean) => {
    const list = isOrder ? orders : bookings;
    const item = list.find((b: any) => b.id === bookingId);
    if (item) {
      setSelectedPaymentBooking(item);
      setIsPaymentModalOpen(true);
    }
  };

  const handleSyncPayment = async (orderId: string) => {
    setUpdatingId(orderId);
    try {
      const { data, error } = await supabase.functions.invoke('check-payment', {
        body: { orderId }
      });

      if (error) throw error;

      if (data?.success) {
        if (data.updated) {
          toast({ title: "Pagamento Sincronizado!", description: `Status: ${data.status}. O pedido foi marcado como PAGO.` });
          fetchData();
        } else {
          toast({ title: "Sincronização Concluída", description: `Status: ${data.status}. Nenhuma alteração necessária.` });
        }
      } else {
        toast({ title: "Erro na Sincronização", description: data?.error || "Erro desconhecido", variant: "destructive" });
      }
    } catch (err: any) {
      console.error('Sync error:', err);
      toast({ title: "Erro ao sincronizar", description: err.message, variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };


  // Original handleGeneratePayment kept for legacy references and as a fallback
  const handleGeneratePayment = async (bookingId: string, isOrder?: boolean) => {
    openPaymentModal(bookingId, isOrder);
  };

  const handleRemoveItem = async (orderId: string, itemId: string, productName: string) => {
    if (!window.confirm(`Deseja realmente remover o item "${productName}" desta reserva? O valor total será recalculado.`)) return;

    setLoading(true);
    try {
      // 1. Delete related kiosk/quad reservations if they exist
      await supabase.from('kiosk_reservations').delete().eq('order_item_id', itemId);
      await supabase.from('quad_reservations').delete().eq('order_item_id', itemId);

      // 2. Delete the order item
      const { error: deleteError } = await supabase.from('order_items').delete().eq('id', itemId);
      if (deleteError) throw deleteError;

      // 3. Recalculate total amount for the order
      const { data: remainingItems, error: itemsError } = await supabase
        .from('order_items')
        .select('unit_price, quantity')
        .eq('order_id', orderId);

      if (itemsError) throw itemsError;

      const newTotal = (remainingItems || []).reduce((acc, item) => acc + (item.unit_price * item.quantity), 0);

      // 4. Update the order total and clear any pending payments
      await supabase.from('payments').delete().eq('order_id', orderId).eq('status', 'pending');
      
      const { error: updateError } = await supabase
        .from('orders')
        .update({ total_amount: newTotal })
        .eq('id', orderId);

      if (updateError) throw updateError;

      toast({ title: "Item removido!", description: `Novo total: ${formatCurrency(newTotal)}` });
      fetchData();
    } catch (err: any) {
      console.error('Error removing item:', err);
      toast({ title: "Erro ao remover item", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = async (orderId: string, product: { product_id: string; product_name: string; unit_price: number; quantity: number; metadata?: any }) => {
    setLoading(true);
    try {
      const { error: insertError } = await supabase.from('order_items').insert({
        order_id: orderId,
        product_id: product.product_id,
        product_name: product.product_name,
        unit_price: product.unit_price,
        quantity: product.quantity,
        metadata: product.metadata || null,
        is_redeemed: false,
        created_at: new Date().toISOString(),
      });
      if (insertError) throw insertError;

      // Recalculate total
      const { data: allItems, error: itemsError } = await supabase
        .from('order_items')
        .select('unit_price, quantity')
        .eq('order_id', orderId);
      if (itemsError) throw itemsError;

      const newTotal = (allItems || []).reduce((acc, item) => acc + (item.unit_price * item.quantity), 0);
      await supabase.from('orders').update({ total_amount: newTotal }).eq('id', orderId);

      toast({ title: '✅ Produto adicionado!', description: `${product.quantity}x ${product.product_name} — Novo total: ${formatCurrency(newTotal)}` });
      fetchData();
    } catch (err: any) {
      console.error('Error adding item:', err);
      toast({ title: 'Erro ao adicionar produto', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const updateBookingStatus = async (bookingId: string, status: string, isOrder?: boolean) => {
    setUpdatingId(bookingId);
    try {
      if (isOrder && ['paid', 'confirmed', 'checked-in', 'pending', 'waiting_local'].includes(status)) {
        const { resolveChaleConflictBeforeActivate } = await import('@/lib/booking-service');
        const conflictCheck = await resolveChaleConflictBeforeActivate(bookingId);
        if (!conflictCheck.ok) {
          toast({
            title: '⚠️ Chalé indisponível para reativação',
            description: conflictCheck.error || 'Já existe outra reserva paga ocupando este chalé na mesma data.',
            variant: 'destructive',
          });
          return;
        }
        if (conflictCheck.reallocated && conflictCheck.details) {
          toast({
            title: '🔄 Chalé realocado automaticamente',
            description: `O chalé original já estava ocupado e a reserva foi movida para unidade livre (${conflictCheck.details}).`,
          });
        }
      }

      const table = isOrder ? 'orders' : 'bookings';
      const { error } = await supabase.from(table).update({ status }).eq('id', bookingId);
      if (error) throw error;
      if (status === 'checked-in' && isOrder) {
        await supabase.from('order_items').update({ is_redeemed: true }).eq('order_id', bookingId);
      }
      toast({ title: "✓ Status atualizado" });
      fetchData();
    } catch (err) {
      console.error('Update status error:', err);
      toast({ title: "Erro ao atualizar", variant: "destructive" });
    } finally { setUpdatingId(null); }
  };

  const addBookingNote = async (bookingId: string, notes: string, isOrder?: boolean) => {
    setUpdatingId(bookingId);
    try {
      const table = isOrder ? 'orders' : 'bookings';
      const { error } = await supabase.from(table).update({ notes }).eq('id', bookingId);
      if (error) throw error;
      toast({ title: "✓ Nota adicionada" });
      fetchData();
    } catch (err) {
      toast({ title: "Erro ao adicionar nota", variant: "destructive" });
    } finally { setUpdatingId(null); }
  };

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    try {
      const { file: optimizedFile, fileName } = await compressImageToFile(file);
      const { error: uploadError } = await supabase.storage.from('receipts').upload(fileName, optimizedFile);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('receipts').getPublicUrl(fileName);
      setEditData((prev: any) => ({ ...prev, receipt_url: publicUrl }));
      toast({ title: "Comprovante otimizado e enviado com sucesso!" });
    } catch (err) {
      toast({ title: "Erro no upload", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const requestDelete = (item: any, type: 'kiosk' | 'quad' | 'order' | 'reservas') => {
    setItemToDelete({ item, type });
    setDeleteDialogOpen(true);
  };
  const confirmDelete = async () => {
    if (!itemToDelete) return;
    const { item, type } = itemToDelete;
    
    setLoading(true);
    try {
      let table = '';
      if (type === 'kiosk') table = 'kiosk_reservations';
      else if (type === 'quad') table = 'quad_reservations';
      else if (type === 'order') table = 'orders';
      else if (type === 'reservas') table = 'bookings';

      // 1. Delete the reservation row
      if (type === 'order' && item.id) {
        // Cancela eventuais cobranças PIX/Boleto pendentes no Asaas deste pedido para desocupar o CPF do cliente
        const { data: pendingPays } = await supabase
          .from('payments')
          .select('external_id')
          .eq('order_id', item.id)
          .eq('status', 'pending');
        if (pendingPays && pendingPays.length > 0) {
          for (const p of pendingPays) {
            if (p.external_id && p.external_id.startsWith('pay_')) {
              await supabase.functions.invoke('create-payment', {
                body: { action: 'delete', paymentId: p.external_id },
              }).catch(console.warn);
            }
          }
        }
      }

      const { error } = await supabase.from(table).delete().eq('id', item.id);
      if (error) throw error;

      // 2. If it's a kiosk or quad reservation linked to a real order/booking, update order items and total amount
      const orderId = item.order_id;
      if ((type === 'kiosk' || type === 'quad') && orderId && !String(orderId).startsWith('order-')) {
        const orderItemId = item.order_item_id;
        
        if (orderItemId) {
          // Fetch current order item
          const { data: orderItem } = await supabase
            .from('order_items')
            .select('id, quantity, unit_price')
            .eq('id', orderItemId)
            .maybeSingle();
            
          if (orderItem) {
            const currentQty = Number(orderItem.quantity) || 1;
            if (currentQty > 1) {
              // Decrement quantity
              await supabase
                .from('order_items')
                .update({ quantity: currentQty - 1 })
                .eq('id', orderItemId);
            } else {
              // Delete the order item
              await supabase
                .from('order_items')
                .delete()
                .eq('id', orderItemId);
            }
          }
        } else {
          // Fallback: search by product keywords
          const { data: oItems } = await supabase
            .from('order_items')
            .select('*')
            .eq('order_id', orderId);
            
          if (oItems) {
            const keyword = type === 'kiosk' ? 'quiosque' : 'quad';
            const matchedItem = oItems.find(oi => 
              (oi.product_id || '').toLowerCase().includes(keyword) || 
              (oi.product_name || '').toLowerCase().includes(keyword)
            );
            
            if (matchedItem) {
              const currentQty = Number(matchedItem.quantity) || 1;
              if (currentQty > 1) {
                await supabase
                  .from('order_items')
                  .update({ quantity: currentQty - 1 })
                  .eq('id', matchedItem.id);
              } else {
                await supabase
                  .from('order_items')
                  .delete()
                  .eq('id', matchedItem.id);
              }
            }
          }
        }
        
        // Recalculate order/booking total amount
        await updateOrderTotal(orderId);
      }
      
      toast({ title: "Removido com sucesso" });
      fetchData();
    } catch (err: any) {
      console.error('Delete error:', err);
      toast({ title: "Erro ao remover", variant: "destructive" });
    } finally {
      setLoading(false);
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    }
  };

  const handleRescheduleConfirm = async () => {
    if (!rescheduleData || !rescheduleDate) return;
    const { type, group } = rescheduleData;
    const newDateStr = format(rescheduleDate, 'yyyy-MM-dd');
    
    setLoading(true);
    try {
      // 1. Availability Check
      if (type === 'kiosk') {
        const bookedIds = await getBookedKioskIds(newDateStr);
        const currentIds = group.items.map((r: any) => r.kiosk_id).filter((id: any) => !isNaN(id)).map(Number);
        const conflicts = currentIds.filter((id: number) => bookedIds.includes(id));
        if (conflicts.length > 0) {
          throw new Error(`O(s) quiosque(s) ${conflicts.join(', ')} já estão ocupados nesta data.`);
        }
      } else {
        const timeSlot = group.items[0]?.time_slot || '09:00';
        const booked = await getQuadAvailability(newDateStr, timeSlot);
        const available = Math.max(0, 2 - booked);
        const requested = group.items.reduce((s: number, r: any) => s + (Number(r.quantity) || 1), 0);
        if (available < requested) {
          throw new Error(`Não há quadriciclos disponíveis suficientes para esta data (${available} disponíveis).`);
        }
      }

      const table = type === 'kiosk' ? 'kiosk_reservations' : 'quad_reservations';
      const orderId = group.items[0]?.order_id;
      const isRealOrder = orderId && !String(orderId).startsWith('order-');

      // 2. Perform Updates
      if (type === 'kiosk' && isRealOrder) {
        // For kiosks with real orders, update the order visit_date and sync
        const { error } = await supabase.from('orders').update({ visit_date: newDateStr }).eq('id', orderId);
        if (error) throw error;
        await syncKiosksForOrder(orderId);
      } else if (type === 'quad' && isRealOrder) {
        const { error } = await supabase.from('orders').update({ visit_date: newDateStr }).eq('id', orderId);
        if (error) throw error;
        await syncQuadsForOrder(orderId);
      } else {
        // Otherwise, perform standard updates individually
        await Promise.all(group.items.map(async (r: any) => {
          let updatePayload: any = { reservation_date: newDateStr };
          
          if (type === 'quad') {
            const discount = getQuadDiscount(parseToRODate(newDateStr));
            const prices: any = { individual: 150, dupla: 250, 'adulto-crianca': 200 };
            const unitPrice = (prices[r.quad_type] || 150) * (1 - discount);
            updatePayload.price = unitPrice * (r.quantity || 1);
            
            if (orderId && !String(orderId).startsWith('order-') && r.order_item_id) {
               await supabase.from('order_items').update({ unit_price: unitPrice }).eq('id', r.order_item_id);
            }
          }
          
          if (String(r.id).startsWith('order-')) {
             const cleanPayload: any = {
                order_id: orderId,
                reservation_date: newDateStr,
                customer_name: r.customer_name || group.customer_name,
                price: updatePayload.price || r.price,
             };
             if (type === 'kiosk') {
                cleanPayload.kiosk_id = r.kiosk_id;
                cleanPayload.kiosk_type = r.kiosk_type;
             } else {
                cleanPayload.quad_type = r.quad_type;
                cleanPayload.time_slot = r.time_slot;
                cleanPayload.quantity = r.quantity;
             }
             const { error } = await supabase.from(table).insert(cleanPayload);
             if (error) throw error;
          } else {
             const { error } = await supabase.from(table).update(updatePayload).eq('id', r.id);
             if (error) throw error;
          }
        }));
      }
      
      // 3. Update Order Level (if not already done via kiosk path)
      if (orderId && !String(orderId).startsWith('order-')) {
        if (type !== 'kiosk') {
          await supabase.from('orders').update({ visit_date: newDateStr }).eq('id', orderId);
        }
        await updateOrderTotal(orderId);
      }
      
      toast({ title: '✓ Reagendado com sucesso' });
      fetchData();
      setRescheduleData(null);
    } catch (err: any) {
      console.error('Reschedule error:', err);
      toast({ title: 'Erro ao reagendar', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleExportBackup = async () => {
    try {
      toast({ title: "Iniciando Backup...", description: "Buscando todos os dados do banco..." });
      const { data: ordersData } = await supabase.from('orders').select('*');
      const { data: bksData } = await supabase.from('bookings').select('*');
      const { data: kioskData } = await supabase.from('kiosk_reservations').select('*');
      const { data: quadData } = await supabase.from('quad_reservations').select('*');
      
      const sheets = [
        { name: 'Pedidos', data: ordersData || [] },
        { name: 'Entradas', data: bksData || [] },
        { name: 'Quiosques', data: kioskData || [] },
        { name: 'Quadriciclos', data: quadData || [] }
      ];
      
      exportMultiSheetExcel(sheets, `backup_reserva_lessa_${format(new Date(), 'yyyy-MM-dd_HH-mm')}`);
      toast({ title: "✓ Backup concluído", description: "O arquivo Excel foi baixado com sucesso." });
    } catch (err) {
      console.error(err);
      toast({ title: "Erro no backup", description: "Não foi possível gerar o arquivo.", variant: "destructive" });
    }
  };

  
  const resolveGroup = (group: any) => {
    const dayKiosks = (kioskReservations || []).filter(k => k.reservation_date === group.reservation_date);
    const resolved = group.items.map((r: any) => {
      const bid = r.kiosk_id;
      if (bid === 1 || bid === '1' || bid === 'MAIOR') return KIOSKS.find(k => k.id === 1);
      if (bid === 'MENOR') {
        const menors = dayKiosks.filter(dk => dk.kiosk_id === 'MENOR');
        const idx = menors.findIndex(dk => dk.id === r.id);
        return KIOSKS.find(k => k.id === idx + 2) || { id: 99, name: 'Quiosque Extra', capacity: 'Até 15 pessoas' };
      }
      return KIOSKS.find(k => k.id === Number(bid)) || { id: 99, name: `Q-${bid}`, capacity: 'Até 15 pessoas' };
    });
    const names = resolved.map((k: any) => k?.name.replace('Quiosque ', 'Q-')).join(', ');
    const capacity = resolved.reduce((s: number, k: any) => s + parseInt((k?.capacity || '0').replace(/\D/g, '') || '15'), 0);
    return { names, capacity };
  };

  const handleExportReport = (type: 'excel' | 'pdf', groups: any[], title: string) => {
    const reportData = groups.map(g => {
      const { names } = resolveGroup(g);
      return {
        'Data': format(parseISO(g.reservation_date), 'dd/MM/yyyy'),
        'Cliente': g.customer_name,
        'Reservas': names,
        'Valor Total': formatCurrency(g.total_price),
        'Itens': g.items.length
      };
    });

    const fileName = `relatorio_${title.toLowerCase().replace(/\s+/g, '_')}_${format(new Date(), 'yyyy-MM-dd')}`;
    
    if (type === 'excel') {
      exportToExcel(reportData, fileName);
    } else {
      exportToPDF(reportData, title, fileName);
    }
    toast({ title: "Relatório gerado!" });
  };

  // --- GROUPING & FILTERING ---
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  
  const currentKiosks = (kioskReservations || []).filter(r => !isBefore(parseISO(r.reservation_date), startOfDay(new Date())));
  const pastKiosks = (kioskReservations || []).filter(r => isBefore(parseISO(r.reservation_date), startOfDay(new Date())));

  const currentQuads = (quadReservations || []).filter(r => !isBefore(parseISO(r.reservation_date), startOfDay(new Date())));
  const pastQuads = (quadReservations || []).filter(r => isBefore(parseISO(r.reservation_date), startOfDay(new Date())));

  const kioskHistory = useMemo(() => {
    const groups: Record<string, any[]> = {};
    pastKiosks.forEach(r => {
      const month = format(parseISO(r.reservation_date), 'yyyy-MM');
      if (!groups[month]) groups[month] = [];
      groups[month].push(r);
    });
    return Object.entries(groups).sort((a,b) => b[0].localeCompare(a[0]));
  }, [pastKiosks]);

  const quadHistory = useMemo(() => {
    const groups: Record<string, any[]> = {};
    pastQuads.forEach(r => {
      const month = format(parseISO(r.reservation_date), 'yyyy-MM');
      if (!groups[month]) groups[month] = [];
      groups[month].push(r);
    });
    return Object.entries(groups).sort((a,b) => b[0].localeCompare(a[0]));
  }, [pastQuads]);

  const toggleMonth = (month: string) => {
    setExpandedMonths(prev => {
      const next = new Set(prev);
      next.has(month) ? next.delete(month) : next.add(month);
      return next;
    });
  };

  if (!token) return <AdminLogin onLogin={setToken} />;

  // --- VIEW RENDERERS ---

 
  const handleKioskFileUpload = async (file: File, resId: string) => {
    setIsUploading(true);
    try {
      const { file: optimizedFile, fileName } = await compressImageToFile(file);
      const { error: uploadError } = await supabase.storage.from('receipts').upload(fileName, optimizedFile);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('receipts').getPublicUrl(fileName);
      
      const isOrder = resId.toString().startsWith('order-');
      if (isOrder) {
         // It's a virtual reservation from an order, we might need to update the order instead or just toast
         toast({ title: "Esta é uma reserva de pedido. O comprovante deve ser anexado ao pedido na aba Reservas." });
      } else {
         const { error: updateError } = await supabase.from('kiosk_reservations').update({ receipt_url: publicUrl }).eq('id', resId);
         if (updateError) throw updateError;
         toast({ title: "Comprovante otimizado e salvo!" });
         fetchData();
      }
    } catch (err) { toast({ title: "Erro no upload", variant: "destructive" }); }
    finally { setIsUploading(false); }
  };

  const handleQuadFileUpload = async (file: File, resId: string) => {
    setIsUploading(true);
    try {
      const { file: optimizedFile, fileName } = await compressImageToFile(file);
      const { error: uploadError } = await supabase.storage.from('receipts').upload(fileName, optimizedFile);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('receipts').getPublicUrl(fileName);
      
      const isOrder = resId.toString().startsWith('order-');
      if (isOrder) {
         toast({ title: "Esta é uma reserva de pedido. O comprovante deve ser anexado ao pedido na aba Reservas." });
      } else {
         const { error: updateError } = await supabase.from('quad_reservations').update({ receipt_url: publicUrl }).eq('id', resId);
         if (updateError) throw updateError;
         toast({ title: "Comprovante otimizado e salvo!" });
         fetchData();
      }
    } catch (err) { toast({ title: "Erro no upload", variant: "destructive" }); }
    finally { setIsUploading(false); }
  };

  const renderDashboard = () => {
    const dayKiosks = (kioskReservations || []).filter(r => {
      try {
        const d = typeof r.reservation_date === 'string' ? r.reservation_date.split('T')[0] : format(r.reservation_date, 'yyyy-MM-dd');
        return matchDate(d, targetDate);
      } catch { return false; }
    });
    
    const dayQuads = (quadReservations || []).filter(r => {
      try {
        const d = typeof r.reservation_date === 'string' ? r.reservation_date.split('T')[0] : format(r.reservation_date, 'yyyy-MM-dd');
        return d === format(targetDate, 'yyyy-MM-dd');
      } catch { return false; }
    });

    const dayBookings = bookings.filter(b => 
      matchDate(b.visit_date, targetDate) && 
      ['paid', 'pago', 'confirmed', 'checked-in', 'completed'].includes((b.status || '').toLowerCase())
    );

    
    // Add manual bookings representing kiosks to dayKiosks to show in visual map
    dayBookings.forEach(b => {
      const bItems = b.order_items || [];
      
      // BROADENED KIOSK DETECTION
      bItems.forEach(item => {
        const pNameLower = (item.product_name || '').toLowerCase();
        if (pNameLower.includes('quiosque') || pNameLower.includes('camping')) {
           // Extract numeric ID from "Quiosque 04" or similar
           const kioskIdMatch = pNameLower.match(/quiosque\s*(\d+)/i);
           const kId = kioskIdMatch ? parseInt(kioskIdMatch[1], 10) : (pNameLower.includes('maior') ? 1 : 'MENOR');

           if (!dayKiosks.some(dk => dk.id === b.id && dk.kiosk_id === kId)) {
              dayKiosks.push({
                 id: b.id + '-' + item.id,
                 kiosk_id: kId,
                 customer_name: b.name || 'Cliente (Interno)',
                 reservation_date: b.visit_date,
                 status: b.status
              });
           }
        }
      });
      
      // BROADENED QUAD DETECTION
      // Manual bookings use "Passeio" keywords instead of "Quadri"
      const quadKeywords = ['quadri', 'passeio', 'quadriciclo', 'quadriciclo'];
      const quadItems = bItems.filter(i => quadKeywords.some(k => (i.product_name || '').toLowerCase().includes(k)));
      
      quadItems.forEach(qi => {
         const qiId = b.id + '-' + qi.id;
         if (!dayQuads.some(dq => dq.id === qiId)) {
            dayQuads.push({
               id: qiId,
               customer_name: b.name || 'Cliente (Interno)',
               reservation_date: b.visit_date,
               time_slot: b.quad_time_slot || '09:00',
               quantity: qi.quantity || 1,
               status: b.status
            });
         }
      });
    });
    const dayOrders = orders.filter(o => 
      matchDate(o.visit_date || o.created_at, targetDate) && 
      ['paid', 'pago', 'confirmed', 'checked-in', 'completed'].includes((o.status || '').toLowerCase())
    );

    
    return (
      <AdminDashboardTab
        targetDate={targetDate}
        setTargetDate={setTargetDate}
        kioskReservations={kioskReservations}
        quadReservations={quadReservations}
        bookings={bookings}
        orders={orders}
        isAllowedDay={isAllowedDay}
        isHoliday={isHoliday}
        totalQuads={totalQuads}
        onBookingClick={(id) => {
          setSearch(id);
          setActiveTab('reservas');
        }}
      />
    );
  };

  const handleToggleSetting = async (key: string, value: any, setter: Function) => {
    const ok = await updateGlobalSetting(key, value);
    if (ok) {
      setter(value);
      toast({ title: "✓ Configuração salva!" });
    } else {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    }
  };

  const handleAddParkClosedDate = async () => {
    if (!newParkClosedDate || !/^\d{4}-\d{2}-\d{2}$/.test(newParkClosedDate)) return;
    if (parkClosedDates.includes(newParkClosedDate)) {
      setNewParkClosedDate('');
      return;
    }
    setIsSavingParkClosedDates(true);
    const next = Array.from(new Set([...parkClosedDates, newParkClosedDate])).sort();
    const ok = await saveParkClosedDates(next);
    setParkClosedDates(next);
    setNewParkClosedDate('');
    setIsSavingParkClosedDates(false);
    toast({
      title: ok ? 'Dia fechado adicionado!' : 'Erro ao salvar dia fechado',
      description: ok
        ? 'Todas as reservas (Day Use, Quiosques, Quads, Camping e Chalés) foram bloqueadas nesta data.'
        : 'Não foi possível sincronizar com o servidor.',
      variant: ok ? 'default' : 'destructive',
    });
  };

  const handleRemoveParkClosedDate = async (dateStrToRemove: string) => {
    setIsSavingParkClosedDates(true);
    const next = parkClosedDates.filter((d) => d !== dateStrToRemove);
    const ok = await saveParkClosedDates(next);
    setParkClosedDates(next);
    setIsSavingParkClosedDates(false);
    toast({
      title: ok ? 'Data reaberta!' : 'Erro ao reabrir data',
      description: ok
        ? 'As reservas para esta data voltaram a ficar liberadas no site.'
        : 'Não foi possível sincronizar com o servidor.',
      variant: ok ? 'default' : 'destructive',
    });
  };

  const renderDisponibilidadeTab = () => {
    return (
      <div className="space-y-8 animate-in fade-in duration-500">
        {/* CONTROLE DE DIAS FECHADOS DO BALNEÁRIO (BLOQUEIO TOTAL DE RESERVAS) */}
        <Card className="bg-white border-2 border-rose-200 shadow-lg rounded-3xl overflow-hidden">
          <div className="p-5 border-b border-rose-200 bg-rose-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Ban className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="font-black text-sm sm:text-base text-rose-950 uppercase tracking-wide">
                  Dias Fechados do Balneário (Bloqueio Total)
                </h4>
                <p className="text-xs font-bold text-rose-700/90 leading-tight">
                  Bloqueia automaticamente Day Use, Quiosques, Quadriciclos, Camping e Chalés no site
                </p>
              </div>
            </div>
            <Badge className="bg-rose-600 text-white font-black text-xs uppercase px-3 py-1 shrink-0 w-fit">
              {parkClosedDates.length} {parkClosedDates.length === 1 ? 'Dia Fechado' : 'Dias Fechados'}
            </Badge>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 max-w-md">
              <input
                type="date"
                value={newParkClosedDate}
                onChange={(e) => setNewParkClosedDate(e.target.value)}
                className="flex-1 h-10 rounded-xl border-2 border-slate-200 px-3 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-rose-500"
              />
              <Button
                type="button"
                disabled={!newParkClosedDate || isSavingParkClosedDates}
                onClick={handleAddParkClosedDate}
                className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs uppercase shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 mr-1" /> Bloquear Dia
              </Button>
            </div>

            {parkClosedDates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs font-semibold text-slate-500">
                Nenhum dia fechado cadastrado. Todas as datas de funcionamento estão liberadas.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {parkClosedDates.map((dStr) => {
                  let formattedLabel = dStr;
                  try {
                    formattedLabel = format(parseISO(dStr), "dd/MM/yyyy (EEEE)", { locale: ptBR });
                  } catch {}
                  return (
                    <span
                      key={dStr}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-black text-xs"
                    >
                      <span>{formattedLabel}</span>
                      <button
                        type="button"
                        disabled={isSavingParkClosedDates}
                        onClick={() => handleRemoveParkClosedDate(dStr)}
                        title="Reabrir esta data"
                        className="w-5 h-5 rounded-full bg-rose-200 hover:bg-rose-600 hover:text-white text-rose-800 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {/* CENTRAL DE CATÁLOGO, PREÇOS, QUANTIDADES E NOVOS PRODUTOS */}
        <AdminCatalogPanel />

        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-white/70 p-6 rounded-3xl border border-slate-200 shadow-md">
          <div>
            <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Controle de Bloqueios e Disponibilidade</h3>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Ative ou desative serviços e recursos do sistema em tempo real</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Pesca Esportiva */}
          <div className="bg-white rounded-3xl border-2 border-slate-300 p-6 shadow-lg flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600 border border-blue-200">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-slate-800 text-sm uppercase">Pesca Esportiva</h4>
                  <p className="text-[10px] text-slate-400 font-bold uppercase">Taxa por vara de pesca</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 mb-6 font-medium leading-relaxed">
                Ao desativar este serviço, os clientes verão a mensagem <strong className="text-red-600">"indisponível no momento"</strong> e não conseguirão adicioná-lo na reserva.
              </p>
            </div>
            <button
              onClick={() => handleToggleSetting('disable_pesca', !disablePesca, setDisablePesca)}
              className={cn(
                "w-full h-12 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer",
                disablePesca
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              )}
            >
              {disablePesca ? "🔴 Indisponível (Bloqueado)" : "🟢 Disponível (Ativo)"}
            </button>
          </div>

          {/* Quadriciclos */}
          <div className="bg-white rounded-3xl border-2 border-slate-300 p-6 shadow-lg space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600 border border-blue-200">
                <Bike className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-slate-800 text-sm uppercase">Quadriciclos</h4>
                <p className="text-[10px] text-slate-400 font-bold uppercase">Frota de passeios de aventura</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 font-medium leading-relaxed">
              Desative o serviço por completo ou selecione horários específicos para bloquear.
            </p>
            <button
              onClick={() => handleToggleSetting('disable_quads', !disableQuads, setDisableQuads)}
              className={cn(
                "w-full h-12 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer",
                disableQuads
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              )}
            >
              {disableQuads ? "🔴 Frota Total Indisponível" : "🟢 Frota Total Disponível"}
            </button>

            {!disableQuads && (
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">Bloquear Horários (8h às 16h):</span>
                  <span className="text-[10px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">{totalQuads} Quadriciclos / Horário</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {QUAD_TIMES.map(t => {
                    const isBlocked = disabledQuadSlots.includes(t);
                    return (
                      <button
                        key={t}
                        onClick={() => {
                          const newSlots = isBlocked
                            ? disabledQuadSlots.filter(s => s !== t)
                            : [...disabledQuadSlots, t];
                          handleToggleSetting('disabled_quad_slots', newSlots, setDisabledQuadSlots);
                        }}
                        className={cn(
                          "h-10 rounded-lg text-xs font-bold transition-all border cursor-pointer",
                          isBlocked
                            ? "bg-red-50 border-red-200 text-red-700"
                            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                        )}
                      >
                        {t} {isBlocked ? '❌ Bloqueado' : '✅ Ativo'}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Quiosques */}
          <div className="bg-white rounded-3xl border-2 border-slate-300 p-6 shadow-lg space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600 border border-blue-200">
                <Tent className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-slate-800 text-sm uppercase">Quiosques</h4>
                <p className="text-[10px] text-slate-400 font-bold uppercase">Locação de quiosques de lazer</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 font-medium leading-relaxed">
              Desative todos os quiosques ou escolha quiosques/categorias para bloquear.
            </p>
            <button
              onClick={() => handleToggleSetting('disable_kiosks', !disableKiosks, setDisableKiosks)}
              className={cn(
                "w-full h-12 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer",
                disableKiosks
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              )}
            >
              {disableKiosks ? "🔴 Todos os Quiosques Indisponíveis" : "🟢 Todos os Quiosques Disponíveis"}
            </button>

            {!disableKiosks && (
              <>
                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">Bloquear por Categoria:</span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { key: 'maior', label: 'Grande' },
                      { key: 'menor', label: 'Médio' },
                      { key: 'familiar', label: 'Familiar' }
                    ].map(cat => {
                      const isBlocked = disabledKioskTypes.includes(cat.key);
                      return (
                        <button
                          key={cat.key}
                          onClick={() => {
                            const newTypes = isBlocked
                              ? disabledKioskTypes.filter(t => t !== cat.key)
                              : [...disabledKioskTypes, cat.key];
                            handleToggleSetting('disabled_kiosk_types', newTypes, setDisabledKioskTypes);
                          }}
                          className={cn(
                            "h-10 rounded-lg text-[10px] font-bold transition-all border cursor-pointer",
                            isBlocked
                              ? "bg-red-50 border-red-200 text-red-700"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                          )}
                        >
                          {cat.label} {isBlocked ? '❌' : '✅'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">Bloquear Quiosques Específicos:</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map(id => {
                      const isBlocked = disabledKioskIds.includes(id);
                      return (
                        <button
                          key={id}
                          onClick={() => {
                            const newIds = isBlocked
                              ? disabledKioskIds.filter(x => x !== id)
                              : [...disabledKioskIds, id];
                            handleToggleSetting('disabled_kiosk_ids', newIds, setDisabledKioskIds);
                          }}
                          className={cn(
                            "h-9 rounded-lg text-[10px] font-black transition-all border cursor-pointer",
                            isBlocked
                              ? "bg-red-600 border-red-700 text-white"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                          )}
                        >
                          Nº {String(id).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Hospedagem em Chalés */}
          <div className="bg-white rounded-3xl border-2 border-slate-300 p-6 shadow-lg flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-purple-100 rounded-2xl flex items-center justify-center text-purple-700 border border-purple-200">
                  <Home className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-slate-800 text-sm uppercase">Hospedagem em Chalés</h4>
                  <p className="text-[10px] text-slate-400 font-bold uppercase">Bloqueio geral de chalés no site</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 mb-6 font-medium leading-relaxed">
                Desative temporariamente todas as reservas de Chalés no site (para bloqueios por unidade ou data, use a aba <strong>Chalés</strong> ou o calendário acima).
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleToggleSetting('disable_chales', !disableChales, setDisableChales)}
              className={cn(
                "w-full h-12 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer",
                disableChales
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              )}
            >
              {disableChales ? "🔴 Chalés Indisponíveis (Bloqueado)" : "🟢 Chalés Disponíveis (Ativo)"}
            </button>
          </div>

          {/* Área de Camping & Motorhome */}
          <div className="bg-white rounded-3xl border-2 border-slate-300 p-6 shadow-lg flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-emerald-100 rounded-2xl flex items-center justify-center text-emerald-700 border border-emerald-200">
                  <Tent className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-slate-800 text-sm uppercase">Área de Camping & Motorhome</h4>
                  <p className="text-[10px] text-slate-400 font-bold uppercase">Bloqueio geral do camping no site</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 mb-6 font-medium leading-relaxed">
                Ao desativar este serviço, os clientes verão o aviso de indisponibilidade na etapa de Camping & Motorhome.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleToggleSetting('disable_camping', !disableCamping, setDisableCamping)}
              className={cn(
                "w-full h-12 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer",
                disableCamping
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              )}
            >
              {disableCamping ? "🔴 Camping Indisponível (Bloqueado)" : "🟢 Camping Disponível (Ativo)"}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderKioskTab = () => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const allGroups = Object.values((kioskReservations || []).reduce((acc, curr) => {
      const key = `${curr.reservation_date}_${curr.customer_name || 'Venda'}`;
      if (!acc[key]) acc[key] = { group_key: key, reservation_date: curr.reservation_date, customer_name: curr.customer_name || (curr as any).bookings?.name || 'Venda', items: [], total_price: 0 };
      acc[key].items.push(curr);
      acc[key].total_price += (curr.price || (KIOSKS.find(k => k.id === Number(curr.kiosk_id))?.price || 75));
      return acc;
    }, {} as Record<string, any>));

    const groupsByTab: Record<string, any[]> = {
      hoje: allGroups.filter((g: any) => g.reservation_date === todayStr),
      futuras: allGroups.filter((g: any) => g.reservation_date > todayStr),
      historico: allGroups.filter((g: any) => g.reservation_date < todayStr),
    };

    let tabGroups = groupsByTab[kioskSubTab];
    
    // Status Filtering
    if (kioskStatusFilter !== 'all') {
      tabGroups = tabGroups.filter(g => 
        g.items.some((item: any) => item.status === kioskStatusFilter)
      );
    }

    // Search Filtering
    if (search) {
      tabGroups = tabGroups.filter((g: any) => normalizeString(g.customer_name).includes(normalizeString(search)));
    }

    const resolveGroup = (group: any) => {
      const dayKiosks = (kioskReservations || []).filter(k => k.reservation_date === group.reservation_date);
      const resolved = group.items.map((r: any) => {
        const bid = r.kiosk_id;
        if (bid === 1 || bid === '1' || bid === 'MAIOR') return KIOSKS.find(k => k.id === 1);
        if (bid === 'MENOR') {
          const menors = dayKiosks.filter(dk => dk.kiosk_id === 'MENOR');
          const idx = menors.findIndex(dk => dk.id === r.id);
          return KIOSKS.find(k => k.id === idx + 2) || { id: 99, name: 'Quiosque Extra', capacity: 'Até 15 pessoas' };
        }
        return KIOSKS.find(k => k.id === Number(bid)) || { id: 99, name: `Q-${bid}`, capacity: 'Até 15 pessoas' };
      });
      const names = resolved.map((k: any) => k?.name.replace('Quiosque ', 'Q-')).join(', ');
      const capacity = resolved.reduce((s: number, k: any) => s + parseInt((k?.capacity || '0').replace(/\D/g, '') || '15'), 0);
      return { names, capacity };
    };

    const subTabConfig = [
      { key: 'hoje', label: 'Ativos Hoje', count: groupsByTab.hoje.length, color: 'bg-emerald-600 text-white' },
      { key: 'futuras', label: 'Reservas Futuras', count: groupsByTab.futuras.length, color: 'bg-blue-100 text-blue-700' },
      { key: 'historico', label: 'Histórico', count: groupsByTab.historico.length, color: 'bg-slate-100 text-slate-600' },
    ];

    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        {/* TAB HEADER - CLEAN & PREMIUM PILLS */}
        <div className="bg-white rounded-3xl border-2 border-slate-300 shadow-xl overflow-hidden">
          <div className="p-6 border-b-2 border-slate-200 bg-slate-50 space-y-4">
            <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-black text-emerald-900 uppercase tracking-tight">Reservas de Quiosques</h3>
                <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-widest">Controle total por status e período</p>
              </div>
              <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 w-full xl:w-auto overflow-hidden">
                <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => handleExportReport('excel', tabGroups, `Quiosques_${kioskSubTab}`)}
                    className="rounded-xl border-blue-200 text-blue-700 font-black text-[10px] h-9 shrink-0 flex-1 md:flex-none"
                  >
                    <FileSpreadsheet className="w-4 h-4 mr-2" /> EXPORTAR EXCEL
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={repairKioskAssignments} 
                    disabled={isSyncingData}
                    className="rounded-xl border-emerald-200 text-emerald-700 font-black text-[10px] h-9 shrink-0 flex-1 md:flex-none"
                  >
                    {isSyncingData ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-2" /> : <RefreshCw className="w-3.5 h-3.5 mr-2" />}
                    SINCRONIZAR BANCO
                  </Button>
                </div>
                <div className="flex flex-row overflow-x-auto gap-2 bg-slate-100 p-1 rounded-2xl w-full md:w-auto shadow-inner border border-slate-200 hide-scrollbar">
                {subTabConfig.map(t => (
                  <button
                    key={t.key}
                    onClick={() => setKioskSubTab(t.key as any)}
                    className={cn(
                      'flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 whitespace-nowrap shrink-0',
                      kioskSubTab === t.key ? t.color + ' shadow-lg scale-105 ring-4 ring-emerald-500/10' : 'text-slate-500 hover:text-slate-900 hover:bg-white/50'
                    )}
                  >
                    {t.label}
                    <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-black shadow-sm', kioskSubTab === t.key ? 'bg-white/30 text-white' : 'bg-slate-200 text-slate-700')}>
                      {t.count}
                    </span>
                  </button>
                ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-white/50 p-3 rounded-2xl border border-emerald-100 shadow-sm">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-emerald-600" />
                <span className="text-[10px] font-black uppercase text-emerald-800">Filtrar Status:</span>
              </div>
              <Select value={kioskStatusFilter} onValueChange={setKioskStatusFilter}>
                <SelectTrigger className="w-[200px] h-9 rounded-xl border-emerald-200 bg-white font-bold text-xs">
                  <SelectValue placeholder="Todos os Status" />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl shadow-xl border-emerald-100">
                  <SelectItem value="all" className="font-bold text-xs">Todos os Pedidos</SelectItem>
                  <SelectItem value="paid" className="font-bold text-xs">Pagos</SelectItem>
                  <SelectItem value="pending" className="font-bold text-xs">Pendentes</SelectItem>
                  <SelectItem value="confirmed" className="font-bold text-xs">Confirmados</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            {/* Mobile Cards View */}
            <div className="md:hidden space-y-4 p-4 bg-slate-50/50">
              {tabGroups.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground/40 font-bold uppercase text-[10px] tracking-widest">Nenhuma reserva</div>
              ) : (
                tabGroups.map((group: any) => {
                  const { names } = resolveGroup(group);
                  const isToday = group.reservation_date === todayStr;
                  return (
                    <div key={group.group_key} className="bg-white rounded-2xl border-2 border-emerald-100 shadow-sm overflow-hidden animate-in slide-in-from-bottom-2 duration-300">
                      <div className={cn("p-4 border-b border-emerald-100 flex justify-between items-center", isToday ? "bg-emerald-50" : "bg-white")}>
                         <div className="flex flex-col">
                            <span className="text-[10px] font-black text-emerald-800/60 uppercase tracking-widest">Data da Visita</span>
                            <span className="font-black text-emerald-900">{format(parseISO(group.reservation_date), 'dd/MM/yyyy')}</span>
                         </div>
                         {isToday && <span className="bg-emerald-600 text-white text-[9px] font-black px-3 py-1 rounded-full uppercase shadow-sm">Hoje</span>}
                      </div>
                      <div className="p-4 space-y-3">
                         <div>
                            <span className="text-[10px] font-black text-emerald-800/60 uppercase tracking-widest block mb-1">Cliente</span>
                            <span className="font-black text-emerald-950 uppercase text-sm block">{group.customer_name}</span>
                            <span className="text-[10px] text-emerald-700 font-bold">{group.items.length} reserva(s) - {formatCurrency(group.total_price)}</span>
                         </div>
                         <div>
                            <span className="text-[10px] font-black text-emerald-800/60 uppercase tracking-widest block mb-1">Quiosques</span>
                            <div className="flex flex-wrap gap-1.5">
                               {(names.split(', ') as string[]).map((n, i) => (
                                 <span key={i} className="px-2.5 py-1 bg-emerald-100 text-emerald-900 rounded-lg text-[10px] font-black border border-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors">{n}</span>
                               ))}
                            </div>
                         </div>
                         <div className="pt-2 flex items-center justify-end gap-2 border-t border-emerald-50">
                            {group.items.some((r: any) => r.receipt_url) && (
                               <Button size="sm" variant="outline" className="h-9 px-3 rounded-xl border-emerald-200 text-emerald-700 font-black text-[10px]" onClick={() => window.open(group.items.find((r: any) => r.receipt_url)?.receipt_url)}>
                                 <FileText className="w-4 h-4 mr-2" /> Recibo
                               </Button>
                            )}
                            <Button size="icon" variant="ghost" className="h-9 w-9 text-blue-600 bg-blue-50 rounded-xl" title="Alterar Quiosque" onClick={() => setEditingKioskGroup(group)}><Pencil className="w-4 h-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-9 w-9 text-blue-600 bg-blue-50 rounded-xl" onClick={() => {setRescheduleData({ type: 'kiosk', group }); setRescheduleDate(parseISO(group.reservation_date));}}><CalendarClock className="w-4 h-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-9 w-9 text-red-500 bg-red-50 rounded-xl" onClick={() => requestDelete(group.items[0], 'kiosk')}><Trash2 className="w-4 h-4" /></Button>
                         </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block">
              {tabGroups.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground/40 font-bold uppercase text-xs tracking-widest">
                  {kioskSubTab === 'hoje' ? 'Nenhuma reserva ativa hoje' : kioskSubTab === 'futuras' ? 'Sem reservas futuras' : 'Sem histórico'}
                </div>
              ) : (
                <table className="w-full text-left">
                  <thead className="bg-[#0b2b24] text-[10px] font-black uppercase text-emerald-100/80 tracking-widest border-b-4 border-emerald-900">
                    <tr>
                      <th className="px-6 py-4">Data</th>
                      <th className="px-6 py-4">Cliente</th>
                      <th className="px-6 py-4">Quiosques / Capacidade</th>
                      <th className="px-6 py-4">Valor</th>
                      <th className="px-6 py-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-slate-100">
                    {tabGroups.map((group: any) => {
                      const { names } = resolveGroup(group);
                      const isToday = group.reservation_date === todayStr;
                      return (
                        <tr key={group.group_key} className={cn(
                          'border-b-2 border-slate-100 transition-all duration-300 hover:scale-[1.01] hover:shadow-lg hover:z-10 relative cursor-pointer',
                          isToday ? 'bg-emerald-50/50 hover:bg-emerald-100' : 'bg-slate-50 hover:bg-white'
                        )}>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1.5 w-fit">
                              <span className={cn('font-black text-sm px-3 py-1 rounded-lg border', isToday ? 'text-emerald-900 border-emerald-200 bg-white shadow-sm' : 'text-slate-700 border-slate-200 bg-white')}>
                                {format(parseISO(group.reservation_date), 'dd/MM/yyyy')}
                              </span>
                              {isToday && <span className="text-[9px] bg-emerald-600 text-white font-black uppercase px-2 py-0.5 rounded-full w-fit mx-auto shadow-sm">HOJE</span>}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-black text-slate-900 uppercase text-base">{group.customer_name}</span>
                            <div className="text-[10px] text-slate-500 font-bold mt-0.5">{group.items.length} reserva(s)</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1">
                              <Badge className="bg-emerald-100 text-emerald-900 border-2 border-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors font-bold px-3 py-1 shadow-sm">{names}</Badge>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-black text-lg text-emerald-700">{formatCurrency(group.total_price)}</td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {group.items.some((r: any) => r.receipt_url) && (
                                <Button size="icon" variant="ghost" className="h-8 w-8 text-primary hover:bg-emerald-600 hover:text-white transition-all shadow-sm" onClick={() => window.open(group.items.find((r: any) => r.receipt_url)?.receipt_url)}>
                                  <FileText className="w-4 h-4" />
                                </Button>
                              )}
                                <Button
                                  size="icon" variant="ghost"
                                  className="h-8 w-8 text-blue-600 hover:bg-blue-600 hover:text-white transition-all shadow-sm"
                                  title="Alterar Quiosque"
                                  onClick={() => setEditingKioskGroup(group)}
                                ><Pencil className="w-4 h-4" /></Button>
                                <Button
                                  size="icon" variant="ghost"
                                  className="h-8 w-8 text-blue-600 hover:bg-blue-600 hover:text-white transition-all shadow-sm"
                                  title="Reagendar Data"
                                  onClick={() => {
                                    setRescheduleData({ type: 'kiosk', group });
                                    setRescheduleDate(parseISO(group.reservation_date));
                                  }}
                                ><CalendarClock className="w-4 h-4" /></Button>
                              <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500 hover:bg-red-600 hover:text-white transition-all shadow-sm" onClick={() => requestDelete(group.items[0], 'kiosk')}>
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderQuadTab = () => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    // Group by date + customer (ignoring timeslot to allow expansion)
    const allGroups = Object.values((quadReservations || []).reduce((acc, curr) => {
      const key = `${curr.reservation_date}_${curr.customer_name || 'Venda'}`;
      if (!acc[key]) acc[key] = { group_key: key, reservation_date: curr.reservation_date, customer_name: curr.customer_name || (curr as any).bookings?.name || 'Cliente', items: [], total_price: 0, total_quantity: 0 };
      acc[key].items.push(curr);
      acc[key].total_price += (curr.price || 0);
      acc[key].total_quantity += (Number(curr.quantity) || 1);
      return acc;
    }, {} as Record<string, any>));

    const groupsByTab: Record<string, any[]> = {
      hoje: allGroups.filter((g: any) => g.reservation_date === todayStr),
      futuras: allGroups.filter((g: any) => g.reservation_date > todayStr),
      historico: allGroups.filter((g: any) => g.reservation_date < todayStr),
    };
    const tabGroups = search 
      ? allGroups.filter((g: any) => normalizeString(g.customer_name).includes(normalizeString(search)))
      : groupsByTab[quadSubTab];

    const subTabConfig = [
      { key: 'hoje', label: 'Ativos Hoje', count: groupsByTab.hoje.length, color: 'bg-blue-600 text-white' },
      { key: 'futuras', label: 'Reservas Futuras', count: groupsByTab.futuras.length, color: 'bg-blue-100 text-blue-700' },
      { key: 'historico', label: 'Histórico', count: groupsByTab.historico.length, color: 'bg-slate-100 text-slate-600' },
    ];

    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="bg-white rounded-3xl border-2 border-slate-300 shadow-xl overflow-hidden mt-6">
          <div className="p-6 border-b-2 border-slate-200 bg-blue-50/50 space-y-4">
            <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-black text-blue-900 uppercase tracking-tight">Reservas de Quadriciclos</h3>
                <p className="text-[10px] text-blue-600 font-bold uppercase tracking-widest">Gestão de frota e horários</p>
              </div>
              <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 w-full xl:w-auto overflow-hidden">
                <div className="flex flex-row overflow-x-auto gap-2 bg-slate-100 p-1 rounded-2xl w-full md:w-auto shadow-inner border border-slate-200 hide-scrollbar">
                  {subTabConfig.map(t => (
                    <button
                      key={t.key}
                      onClick={() => setQuadSubTab(t.key as any)}
                      className={cn(
                        'flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 whitespace-nowrap shrink-0',
                        quadSubTab === t.key ? t.color + ' shadow-lg scale-105 ring-4 ring-blue-500/10' : 'text-slate-500 hover:text-slate-900 hover:bg-white/50'
                      )}
                    >
                      {t.label}
                      <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-black shadow-sm', quadSubTab === t.key ? 'bg-white/30 text-white' : 'bg-slate-200 text-slate-700')}>
                        {t.count}
                      </span>
                    </button>
                  ))}
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={repairQuadAssignments} 
                  disabled={isSyncingData}
                  className="rounded-xl border-blue-200 text-blue-700 font-black text-[10px] h-9 shrink-0 flex-1 md:flex-none"
                >
                  {isSyncingData ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-2" /> : <RefreshCw className="w-3.5 h-3.5 mr-2" />}
                  SINCRONIZAR BANCO
                </Button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            {/* Mobile Cards View */}
            <div className="md:hidden space-y-4 p-4 bg-blue-50/30">
               {tabGroups.length === 0 ? (
                 <div className="text-center py-10 text-muted-foreground/40 font-bold uppercase text-[10px] tracking-widest">Nenhuma reserva</div>
               ) : (
                 tabGroups.map((group: any) => {
                   const isExpanded = expandedQuadGroupId === group.group_key;
                   const isToday = group.reservation_date === todayStr;
                   const uniqueModels = Array.from(new Set(group.items.map((r: any) => QUAD_MODELS_LABELS[r.quad_type || (r.time_slot === 'DUPLA' ? 'dupla' : 'individual')] || 'Individual')));
                   
                   return (
                     <div key={group.group_key} className="bg-white rounded-2xl border-2 border-blue-100 shadow-sm overflow-hidden box-border">
                        <div className={cn("p-4 flex justify-between items-center cursor-pointer", isToday ? "bg-blue-50/50" : "bg-white")} onClick={() => setExpandedQuadGroupId(isExpanded ? null : group.group_key)}>
                           <div className="flex flex-col">
                              <span className="text-[9px] font-black text-blue-700/60 uppercase tracking-widest">Cliente</span>
                              <span className="font-black text-blue-950 uppercase">{group.customer_name}</span>
                              <span className="text-[10px] font-bold text-blue-800">{format(parseISO(group.reservation_date), 'dd/MM/yyyy')}</span>
                           </div>
                           <div className="flex items-center gap-3">
                              {isToday && <span className="bg-blue-600 text-white text-[9px] font-black px-2.5 py-1 rounded-full uppercase">Hoje</span>}
                              <ChevronDown className={cn('w-5 h-5 text-blue-400 transition-transform', isExpanded && 'rotate-180')} />
                           </div>
                        </div>
                        
                        {isExpanded && (
                           <div className="p-4 bg-blue-50/30 border-t border-blue-100 space-y-4 animate-in slide-in-from-top-2 duration-300">
                              <div className="grid grid-cols-2 gap-4">
                                 <div>
                                    <span className="text-[9px] font-black text-blue-700/60 uppercase tracking-widest block mb-1">Modelos</span>
                                    <div className="flex flex-wrap gap-1">
                                       {(uniqueModels as string[]).map((m, i) => <span key={i} className="px-2 py-0.5 bg-white border border-blue-200 text-blue-800 rounded text-[9px] font-black">{m}</span>)}
                                    </div>
                                 </div>
                                 <div className="text-right">
                                    <span className="text-[9px] font-black text-blue-700/60 uppercase tracking-widest block mb-1">Total</span>
                                    <span className="font-black text-blue-900 text-xs">{formatCurrency(group.total_price)}</span>
                                 </div>
                              </div>
                              
                              <div className="space-y-2">
                                 <span className="text-[9px] font-black text-blue-700/60 uppercase tracking-widest block mb-1">Horários Reservados</span>
                                 {group.items.map((r: any, i: number) => {
                                   const isEditing = editingId === r.id;
                                   return isEditing ? (
                                     <div key={r.id} className="bg-amber-50 p-3 rounded-xl border border-amber-200 shadow-sm space-y-3">
                                        <div className="flex items-center gap-2">
                                           <Select value={editData.time_slot} onValueChange={v => setEditData({...editData, time_slot: v})}>
                                             <SelectTrigger className="h-8 text-[11px] font-black w-32 border-blue-200 bg-white"><SelectValue /></SelectTrigger>
                                             <SelectContent>
                                                {QUAD_TIMES.map(t => <SelectItem key={t} value={t} className="text-[11px] font-bold">{t}</SelectItem>)}
                                             </SelectContent>
                                           </Select>
                                        </div>
                                        <div className="flex items-center justify-between">
                                           <Select value={editData.quad_type || 'individual'} onValueChange={v => setEditData({...editData, quad_type: v})}>
                                              <SelectTrigger className="h-8 text-[11px] font-bold w-32 bg-white border-blue-200"><SelectValue /></SelectTrigger>
                                              <SelectContent>
                                                 {Object.entries(QUAD_MODELS_LABELS).map(([k, v]) => <SelectItem key={k} value={k} className="text-[11px] font-bold">{v}</SelectItem>)}
                                              </SelectContent>
                                           </Select>
                                           <div className="flex items-center gap-2">
                                              <input type="number" min="1" max="20" className="w-16 h-8 text-[12px] font-black border-2 border-blue-300 rounded-lg px-2 text-center bg-white" value={editData.quantity ?? r.quantity ?? 1} onChange={e => setEditData({...editData, quantity: parseInt(e.target.value) || 1})} />
                                           </div>
                                        </div>
                                        <div className="flex justify-end gap-2 pt-2 border-t border-amber-200/50">
                                           <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 bg-emerald-50 hover:bg-emerald-600 hover:text-white border border-emerald-200 shadow-sm" onClick={() => saveEditing('quad')}><Check className="w-4 h-4" /></Button>
                                           <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-400 bg-white hover:bg-slate-100 border border-slate-200 shadow-sm" onClick={cancelEditing}><X className="w-4 h-4" /></Button>
                                        </div>
                                     </div>
                                   ) : (
                                     <div key={i} className="flex justify-between items-center bg-white p-3 rounded-xl border border-blue-100 shadow-sm">
                                        <div className="flex items-center gap-2">
                                           <Clock className="w-3.5 h-3.5 text-blue-500" />
                                           <span className="text-[11px] font-black text-blue-900">{r.time_slot}</span>
                                           <span className="text-[10px] font-bold text-blue-600/60">- {QUAD_MODELS_LABELS[r.quad_type] || 'Individual'}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                           <span className="text-[10px] font-black text-blue-900">{r.quantity} un.</span>
                                           <Button size="icon" variant="ghost" className="h-7 w-7 text-blue-600 hover:bg-blue-600 hover:text-white transition-all shadow-sm rounded-lg" onClick={() => startEditing(r)}>
                                             <Pencil className="w-3.5 h-3.5" />
                                           </Button>
                                        </div>
                                     </div>
                                   )
                                 })}
                              </div>

                              <div className="flex items-center justify-end gap-2 pt-2">
                                 {group.items.some((r: any) => r.receipt_url) && (
                                   <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600 bg-blue-50 rounded-lg" onClick={() => window.open(group.items.find((r: any) => r.receipt_url)?.receipt_url)}>
                                     <FileText className="w-4 h-4" />
                                   </Button>
                                 )}
                                 <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600 bg-blue-50 rounded-lg" onClick={() => {setRescheduleData({ type: 'quad', group }); setRescheduleDate(parseISO(group.reservation_date));}}><CalendarClock className="w-4 h-4" /></Button>
                                 <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500 bg-red-50 rounded-lg" onClick={() => requestDelete(group.items[0], 'quad')}><Trash2 className="w-4 h-4" /></Button>
                              </div>
                           </div>
                        )}
                     </div>
                   );
                 })
               )}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block">
              {tabGroups.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground/40 font-bold uppercase text-xs tracking-widest">
                  {quadSubTab === 'hoje' ? 'Nenhuma reserva ativa hoje' : quadSubTab === 'futuras' ? 'Sem reservas futuras' : 'Sem histórico'}
                </div>
              ) : (
                <table className="w-full text-left">
                  <thead className="bg-[#0f172a] text-[10px] font-black uppercase text-blue-100/80 tracking-widest border-b-4 border-blue-900">
                    <tr>
                      <th className="px-6 py-4 w-8"></th>
                      <th className="px-6 py-4">Data</th>
                      <th className="px-6 py-4">Cliente</th>
                      <th className="px-6 py-4">Modelos</th>
                      <th className="px-6 py-4 text-center">Total Quadriciclos</th>
                      <th className="px-6 py-4">Valor Total</th>
                      <th className="px-6 py-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-slate-100">
                    {tabGroups.map((group: any) => {
                      const isExpanded = expandedQuadGroupId === group.group_key;
                      const isToday = group.reservation_date === todayStr;
                      const uniqueModels = Array.from(new Set(group.items.map((r: any) => QUAD_MODELS_LABELS[normalizeQuadType(r.quad_type || (r.time_slot === 'DUPLA' ? 'dupla' : 'individual'))] || 'Individual')));

                      return (
                        <React.Fragment key={group.group_key}>
                          <tr
                            className={cn(
                              'border-b-2 border-slate-100 cursor-pointer transition-all duration-300 hover:scale-[1.01] hover:shadow-lg hover:z-10 relative',
                              isToday ? 'bg-blue-50/40 hover:bg-blue-100/60' : 'bg-slate-50 hover:bg-white',
                              isExpanded && 'bg-blue-100/40 border-blue-300'
                            )}
                            onClick={() => setExpandedQuadGroupId(isExpanded ? null : group.group_key)}
                          >
                            <td className="px-4 py-4 text-center">
                              <ChevronDown className={cn('w-4 h-4 text-blue-600 transition-transform', isExpanded && 'rotate-180')} />
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-col gap-1.5 w-fit">
                                <span className={cn('font-black text-sm px-3 py-1 rounded-lg border', isToday ? 'text-blue-900 border-blue-200 bg-white shadow-sm' : 'text-slate-700 border-slate-200 bg-white')}>
                                  {format(parseISO(group.reservation_date), 'dd/MM/yyyy')}
                                </span>
                                {isToday && <span className="text-[9px] bg-blue-600 text-white font-black uppercase px-2 py-0.5 rounded-full w-fit mx-auto shadow-sm">HOJE</span>}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className="font-black text-slate-900 uppercase text-base">{group.customer_name}</span>
                              <div className="text-[10px] text-slate-500 font-bold mt-0.5">{group.items.length} horário(s) reservado(s)</div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap gap-1">
                                {(uniqueModels as string[]).map((m, i) => (
                                  <Badge key={i} variant="outline" className="border-indigo-200 text-indigo-900 font-bold bg-indigo-50/80 px-2 py-0.5 text-[10px]">{m}</Badge>
                                ))}
                              </div>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <Badge className="bg-blue-100 text-blue-950 border-2 border-blue-200 shadow-sm font-black px-3 py-1">{group.total_quantity} quadriciclos</Badge>
                            </td>
                            <td className="px-6 py-4 font-black text-lg text-blue-800">{formatCurrency(group.total_price)}</td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-2" onClick={e => e.stopPropagation()}>
                                {group.items.some((r: any) => r.receipt_url) && (
                                  <Button size="icon" variant="ghost" className="h-9 w-9 text-blue-600 bg-blue-50 hover:bg-blue-600 hover:text-white transition-all shadow-sm rounded-xl" onClick={() => window.open(group.items.find((r: any) => r.receipt_url)?.receipt_url)}>
                                    <FileText className="w-4 h-4" />
                                  </Button>
                                )}
                                <Button
                                  size="icon" variant="ghost"
                                  className="h-8 w-8 text-blue-600 hover:bg-blue-600 hover:text-white transition-all shadow-sm"
                                  title="Reagendar"
                                  onClick={() => {
                                    setRescheduleData({ type: 'quad', group });
                                    setRescheduleDate(parseISO(group.reservation_date));
                                  }}
                                ><CalendarClock className="w-4 h-4" /></Button>
                                <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500 hover:bg-red-600 hover:text-white transition-all shadow-sm" onClick={() => requestDelete(group.items[0], 'quad')}>
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                          {isExpanded && group.items.map((r: any, idx: number) => {
                            const isEditing = editingId === r.id;
                            return (
                              <tr key={r.id} className={cn("bg-blue-50/30 border-b border-blue-100 transition-all", isEditing ? "bg-amber-50/40" : "")}>
                                <td className="px-4 py-2"></td>
                                <td className="px-6 py-2">
                                  {isEditing ? (
                                    <Select value={editData.time_slot} onValueChange={v => setEditData({...editData, time_slot: v})}>
                                       <SelectTrigger className="h-8 text-[11px] font-black w-32 border-blue-200 bg-white shadow-sm"><SelectValue /></SelectTrigger>
                                       <SelectContent>
                                          {QUAD_TIMES.map(t => <SelectItem key={t} value={t} className="text-[11px] font-bold">{t}</SelectItem>)}
                                       </SelectContent>
                                    </Select>
                                  ) : (
                                    <span className={cn(
                                      'text-[10px] font-black uppercase px-2 py-0.5 rounded-md w-fit inline-block border flex items-center gap-1.5 shadow-sm',
                                      (r.time_slot === 'INDIV' || r.time_slot === 'DUPLA') 
                                        ? 'bg-amber-50 text-amber-700 border-amber-200' 
                                        : 'bg-blue-50 text-blue-700 border-blue-100'
                                    )}>
                                      {(r.time_slot === 'INDIV' || r.time_slot === 'DUPLA') ? (
                                        <>
                                          <AlertTriangle className="w-3 h-3" />
                                          {r.time_slot === 'INDIV' ? 'HORÁRIO NÃO DEFINIDO' : 'DUPLA (AGUARDANDO)'}
                                        </>
                                      ) : (
                                        <>
                                          <Clock className="w-3 h-3" />
                                          {r.time_slot}
                                        </>
                                      )}
                                    </span>
                                  )}
                                </td>
                                <td className="px-6 py-2 text-[11px] text-blue-700/60 font-black uppercase tracking-wider">Item #{idx + 1}</td>
                                <td className="px-6 py-2">
                                  {isEditing ? (
                                    <div className="flex flex-col gap-1 w-32">
                                      <Select value={editData.quad_type || 'individual'} onValueChange={v => setEditData({...editData, quad_type: v})}>
                                         <SelectTrigger className="h-7 text-[10px] font-bold bg-white"><SelectValue /></SelectTrigger>
                                         <SelectContent>
                                            {Object.entries(QUAD_MODELS_LABELS).map(([k, v]) => <SelectItem key={k} value={k} className="text-[10px]">{v}</SelectItem>)}
                                         </SelectContent>
                                      </Select>
                                      <div className="flex items-center gap-2 mt-2">
                                        <span className="text-[10px] font-bold text-blue-800">Qtd:</span>
                                        <input type="number" min="1" max="20" className="w-16 h-7 text-[11px] font-black border border-blue-200 rounded px-2" value={editData.quantity || 1} onChange={e => setEditData({...editData, quantity: parseInt(e.target.value) || 1})} />
                                      </div>

                                    </div>
                                  ) : (
                                    <Badge variant="outline" className="text-[9px] border-blue-100 text-blue-700 bg-white/50 font-black tracking-widest px-2">
                                      {QUAD_MODELS_LABELS[r.quad_type || (r.time_slot === 'DUPLA' ? 'dupla' : 'individual')] || 'Individual'}
                                    </Badge>
                                  )}
                                </td>
                                <td className="px-6 py-2 text-center">
                                  {isEditing ? (
                                    <input
                                      type="number" min="1" max="20"
                                      className="w-16 h-8 text-[12px] font-black border-2 border-blue-300 rounded-lg px-2 text-center bg-white shadow-sm"
                                      value={editData.quantity ?? r.quantity ?? 1}
                                      onChange={e => setEditData({...editData, quantity: parseInt(e.target.value) || 1})}
                                    />
                                  ) : (
                                    <span className="text-[11px] font-black text-blue-900 bg-blue-100/50 px-2 rounded-full border border-blue-200">{r.quantity || 1}x</span>
                                  )}
                                </td>
                                <td className="px-6 py-2 text-[11px] font-extrabold text-blue-700">{formatCurrency(r.price || 0)}</td>
                                <td className="px-6 py-2 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    {isEditing ? (
                                      <>
                                        <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 bg-emerald-50 hover:bg-emerald-600 hover:text-white border border-emerald-200" onClick={() => saveEditing('quad')}>
                                          <Check className="w-4 h-4" />
                                        </Button>
                                        <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-400 bg-white hover:bg-slate-100 border border-slate-200" onClick={cancelEditing}>
                                          <X className="w-4 h-4" />
                                        </Button>
                                      </>
                                    ) : (
                                      <>
                                        <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600 hover:bg-blue-600 hover:text-white transition-all shadow-sm border border-blue-100 flex items-center justify-center" onClick={(e: any) => { e.stopPropagation(); startEditing(r); }}>
                                          <Pencil className="w-3.5 h-3.5" />
                                        </Button>
                                        <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500 hover:bg-red-600 hover:text-white transition-all shadow-sm border border-red-100" onClick={(e: any) => { e.stopPropagation(); requestDelete(r, 'quad'); }}>
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        {/* Configuração de Frota e Valores movida para a aba Bloqueios */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 flex-wrap mt-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-amber-100 text-amber-800 rounded-xl flex items-center justify-center shrink-0">
              <Bike className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-black text-slate-800 uppercase tracking-wide">
                Frota atual: {totalQuads} quadriciclo(s) • Máx. 2 pessoas/quad
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                Para alterar a quantidade de quadriciclos, capacidade de pessoas ou valores, acesse a aba <strong>Bloqueios</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderOrderTab = () => (
    <div className="bg-white rounded-3xl border border-border/50 shadow-card overflow-hidden animate-in fade-in duration-500">
        <div className="p-4 md:p-6 border-b border-border/50 bg-amber-50/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
           <div>
              <h3 className="text-base md:text-lg font-bold text-amber-900">Histórico de Vendas e Pedidos</h3>
              <p className="text-[10px] md:text-xs text-muted-foreground">Gestão financeira centralizada</p>
           </div>
           <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[180px] h-10 rounded-xl border-amber-200 bg-white shadow-sm font-bold text-xs uppercase">
                  <SelectValue placeholder="Filtrar Status" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-amber-100 shadow-xl">
                  <SelectItem value="all" className="text-xs font-bold uppercase">Todos os Status</SelectItem>
                  <SelectItem value="paid" className="text-xs font-bold uppercase text-whatsapp">Pagos</SelectItem>
                  <SelectItem value="pending" className="text-xs font-bold uppercase text-amber-600">Pendentes</SelectItem>
                  <SelectItem value="cancelled" className="text-xs font-bold uppercase text-red-500">Cancelados</SelectItem>
                </SelectContent>
              </Select>
              
              {(() => {
                const filtered = orders.filter(order => {
                  if (statusFilter === 'all') return true;
                  const s = (order.status || '').toLowerCase();
                  if (statusFilter === 'paid') return s === 'paid' || s === 'pago';
                  if (statusFilter === 'pending') return s === 'pending' || s === 'pendente' || s === 'awaiting_payment' || s === 'waiting_local' || s === 'waiting_confirmation';
                  if (statusFilter === 'cancelled') return s === 'cancelled' || s === 'cancelado';
                  return s === statusFilter;
                });
                const totalAmount = filtered.reduce((acc, curr) => acc + (curr.total_amount || 0), 0);
                
                return (
                  <div className="flex gap-2 justify-between sm:justify-start">
                    <Badge className="bg-amber-100 text-amber-900 border-0 font-bold h-10 px-4 rounded-xl flex items-center justify-center flex-1 sm:flex-initial text-center text-[10px] md:text-xs">
                      Pedidos: {filtered.length}
                    </Badge>
                    <Badge className="bg-emerald-600 text-white border-0 font-black h-10 px-4 rounded-xl flex items-center justify-center flex-1 sm:flex-initial text-center shadow-lg shadow-emerald-900/20 text-[10px] md:text-xs">
                      Total: {formatCurrency(totalAmount)}
                    </Badge>
                  </div>
                );
              })()}
           </div>
        </div>

        {/* Mobile Cards View */}
        <div className="md:hidden space-y-4 p-4 bg-amber-50/10">
           {orders.filter(order => {
              if (statusFilter === 'all') return true;
              const s = (order.status || '').toLowerCase();
              if (statusFilter === 'paid') return s === 'paid' || s === 'pago';
              if (statusFilter === 'pending') return s === 'pending' || s === 'pendente' || s === 'awaiting_payment' || s === 'waiting_local' || s === 'waiting_confirmation';
              if (statusFilter === 'cancelled') return s === 'cancelled' || s === 'cancelado';
              return s === statusFilter;
           }).length === 0 ? (
              <div className="text-center py-10 text-slate-400 font-bold uppercase text-[10px] tracking-widest">Nenhum pedido encontrado</div>
           ) : (
             (orders || [])
                .filter(order => {
                   if (statusFilter === 'all') return true;
                   const s = (order.status || '').toLowerCase();
                   if (statusFilter === 'paid') return s === 'paid' || s === 'pago';
                   if (statusFilter === 'pending') return s === 'pending' || s === 'pendente' || s === 'awaiting_payment' || s === 'waiting_local' || s === 'waiting_confirmation';
                   if (statusFilter === 'cancelled') return s === 'cancelled' || s === 'cancelado';
                   return s === statusFilter;
                })
                .map(order => (
                  <div key={order.id} className="bg-white rounded-2xl border border-amber-100/60 shadow-sm p-4 space-y-3">
                     <div className="flex justify-between items-start">
                        <div className="flex flex-col">
                           <span className="font-mono text-[9px] text-slate-400">#{order.confirmation_code || order.id.slice(0,8)}</span>
                           <span className="text-[11px] font-bold text-slate-500">{format(parseISO(order.created_at), 'dd/MM/yyyy')}</span>
                        </div>
                        <Badge className={cn(
                          "rounded-md font-bold text-[9px] px-2 py-0.5",
                          (order.status === 'paid' || order.status === 'pago') ? "bg-whatsapp/10 text-whatsapp border-whatsapp/20" : 
                          (order.status === 'cancelled' || order.status === 'cancelado') ? "bg-red-50 text-red-500 border-red-100" :
                          "bg-amber-50 text-amber-600 border-amber-100"
                        )} variant="outline">
                           {order.status === 'paid' || order.status === 'pago' ? 'PAGO' : 
                            order.status === 'cancelled' || order.status === 'cancelado' ? 'CANCELADO' : 'PENDENTE'}
                        </Badge>
                     </div>
                     <div>
                        <span className="text-[9px] font-black text-amber-800/60 uppercase tracking-widest block mb-0.5">Cliente</span>
                        <button 
                          onClick={() => {
                            setActiveTab('reservas');
                            setSearch(order.customer_name || '');
                            setFilterDate('');
                          }}
                          className="font-black text-slate-900 uppercase text-xs hover:text-amber-600 transition-colors text-left"
                        >
                          {order.customer_name || 'Cliente Geral'}
                        </button>
                     </div>
                     <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <div className="flex flex-col">
                           <span className="text-[9px] font-black text-amber-800/60 uppercase tracking-widest">Total</span>
                           <span className="font-black text-emerald-600 text-xs">{formatCurrency(order.total_amount)}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                           {order.status !== 'paid' && order.status !== 'pago' && (
                             <button 
                                disabled={updatingId === order.id}
                                onClick={() => {
                                  setUpdatingId(order.id);
                                  markOrderAsPaid(order.id)
                                    .then(() => {
                                      toast({ title: "✓ Pedido Efetivado!", description: "O status foi atualizado para PAGO e o voucher gerado." });
                                      fetchData();
                                    })
                                    .catch(err => {
                                      console.error(err);
                                      toast({ title: "Erro ao efetivar", description: err.message, variant: "destructive" });
                                    })
                                    .finally(() => setUpdatingId(null));
                                }}
                                className="h-8 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-lg text-[9px] uppercase active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                             >
                               {updatingId === order.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Efetivar'}
                             </button>
                           )}
                           {order.status !== 'paid' && order.status !== 'pago' && (
                              <button 
                                 disabled={updatingId === order.id}
                                 title="Verificar Pagamento no Asaas"
                                 onClick={() => handleSyncPayment(order.id)}
                                 className="h-8 w-8 text-blue-600 border border-blue-200 hover:bg-blue-50 rounded-lg flex items-center justify-center bg-white cursor-pointer active:scale-95 transition-all"
                              >
                                {updatingId === order.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                              </button>
                           )}
                           <button 
                              onClick={() => requestDelete(order, 'order')} 
                              title="Excluir"
                              className="h-8 w-8 text-red-500 hover:bg-red-50 rounded-lg flex items-center justify-center bg-white border border-red-100 cursor-pointer active:scale-95 transition-all"
                           >
                              <Trash2 className="w-3.5 h-3.5" />
                           </button>
                        </div>
                     </div>
                  </div>
                ))
           )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
           <table className="w-full text-left">
              <thead className="bg-muted/50 text-[10px] font-bold uppercase text-muted-foreground tracking-widest border-b border-border/50">
                 <tr>
                    <th className="px-6 py-4">ID / Data</th>
                    <th className="px-6 py-4">Cliente</th>
                    <th className="px-6 py-4">Total</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Ações</th>
                 </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                 {(orders || [])
                    .filter(order => {
                       if (statusFilter === 'all') return true;
                       const s = (order.status || '').toLowerCase();
                       if (statusFilter === 'paid') return s === 'paid' || s === 'pago';
                       if (statusFilter === 'pending') return s === 'pending' || s === 'pendente' || s === 'awaiting_payment' || s === 'waiting_local' || s === 'waiting_confirmation';
                       if (statusFilter === 'cancelled') return s === 'cancelled' || s === 'cancelado';
                       return s === statusFilter;
                    })
                    .map(order => (
                    <tr key={order.id} className="hover:bg-muted/20 transition-colors">
                       <td className="px-6 py-4">
                          <div className="flex flex-col">
                             <span className="font-mono text-[10px] text-muted-foreground">#{order.confirmation_code || order.id.slice(0,8)}</span>
                             <span className="text-sm font-bold">{format(parseISO(order.created_at), 'dd/MM/yyyy')}</span>
                          </div>
                       </td>
                       <td className="px-6 py-4 font-bold text-foreground">
                           <button 
                             onClick={() => {
                               setActiveTab('reservas');
                               setSearch(order.customer_name || '');
                               setFilterDate('');
                             }}
                             className="hover:text-amber-600 transition-colors cursor-pointer text-left font-bold"
                           >
                             {order.customer_name || 'Cliente Geral'}
                           </button>
                        </td>
                       <td className="px-6 py-4 font-bold text-primary">
                          {formatCurrency(order.total_amount)}
                       </td>
                       <td className="px-6 py-4">
                          <Badge className={cn(
                            "rounded-md font-bold text-[9px]",
                            (order.status === 'paid' || order.status === 'pago') ? "bg-whatsapp/10 text-whatsapp border-whatsapp/20" : 
                            (order.status === 'cancelled' || order.status === 'cancelado') ? "bg-red-50 text-red-500 border-red-100" :
                            "bg-amber-50 text-amber-600 border-amber-100"
                          )} variant="outline">
                             {order.status === 'paid' || order.status === 'pago' ? 'PAGO' : 
                              order.status === 'cancelled' || order.status === 'cancelado' ? 'CANCELADO' : 'PENDENTE'}
                          </Badge>
                       </td>
                       <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                             {order.status !== 'paid' && order.status !== 'pago' && (
                               <Button 
                                  size="sm" 
                                  className="h-8 bg-primary rounded-lg text-[10px] font-bold" 
                                  disabled={updatingId === order.id}
                                  onClick={() => {
                                    setUpdatingId(order.id);
                                    markOrderAsPaid(order.id)
                                      .then(() => {
                                        toast({ title: "✓ Pedido Efetivado!", description: "O status foi atualizado para PAGO e o voucher gerado." });
                                        fetchData();
                                      })
                                      .catch(err => {
                                        console.error(err);
                                        toast({ title: "Erro ao efetivar", description: err.message, variant: "destructive" });
                                      })
                                      .finally(() => setUpdatingId(null));
                                  }}
                                >
                                  {updatingId === order.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Efetivar'}
                                </Button>
                             )}
                             {order.status !== 'paid' && order.status !== 'pago' && (
                                <Button 
                                   size="icon" 
                                   variant="outline" 
                                   className="h-8 w-8 text-blue-600 border-blue-200 hover:bg-blue-50" 
                                   disabled={updatingId === order.id}
                                   title="Verificar Pagamento no Asaas"
                                   onClick={() => handleSyncPayment(order.id)}
                                 >
                                   {updatingId === order.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                                </Button>
                             )}
                              <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500" onClick={() => requestDelete(order, 'order')} title="Excluir"><Trash2 className="w-4 h-4" /></Button>
                          </div>
                       </td>
                    </tr>
                 ))}
              </tbody>
           </table>
        </div>
    </div>
  );

  return (
    <div className="relative min-h-screen w-full max-w-full bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-900 via-slate-950 to-black md:bg-fixed overflow-x-clip">
       {/* Ambient Glows */}
       <div className="absolute -top-24 -right-24 w-96 h-96 bg-emerald-500/10 blur-[120px] rounded-full pointer-events-none" />
       <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-500/10 blur-[120px] rounded-full pointer-events-none" />

       <div className="max-w-7xl mx-auto space-y-6 md:space-y-8 relative z-10 p-3 md:p-8">
          {/* HEADER SECTION - FLATTENED & CLEAN */}
          <div className="flex flex-col gap-4 mb-6">
              {/* ROW 1: FLATTENED TITLE & BASIC CONTROLS */}
              <div className="flex flex-col md:flex-row md:items-center justify-between w-full gap-3 md:gap-4">
                  <h1 className="text-lg sm:text-xl md:text-2xl font-black tracking-tighter text-[#FFF033] md:whitespace-nowrap uppercase text-center md:text-left">
                     PAINEL DE RESERVAS BALNEÁRIO LESSA
                  </h1>

                  {/* MOBILE: tudo na mesma linha (Sync + Nova Reserva + Backup/Atualizar/Sair) | DESKTOP: Nova Reserva no centro e controles à direita */}
                  <div className="flex items-center justify-between md:flex-1 w-full gap-1.5 sm:gap-2">
                     <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 backdrop-blur-md shrink-0 md:order-2 md:ml-auto">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span className="text-[8px] font-black text-emerald-400 uppercase tracking-widest hidden sm:inline">Live Sync Ativo</span>
                        <span className="text-[8px] font-black text-emerald-400 uppercase tracking-widest sm:hidden">Sync</span>
                     </div>

                     {/* BOTAO NOVA RESERVA */}
                     <div className="flex items-center justify-center shrink-0 md:order-1 md:mx-auto">
                       <InternalBookingAssistant 
                          onCreated={fetchData} 
                          isHoliday={isHoliday} 
                          isAllowedDay={isAllowedDay} 
                          kioskReservations={kioskReservations}
                          quadReservations={quadReservations}
                          totalQuads={totalQuads}
                       />
                     </div>

                     <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 md:order-3">
                         <Button 
                            onClick={handleExportBackup}
                            variant="outline"
                            className="h-9 px-2.5 sm:px-3 rounded-xl border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-black text-[10px] hover:bg-emerald-500 hover:text-white transition-all shadow-lg shrink-0"
                            title="Exportar Backup"
                          >
                            <Database className="w-3.5 h-3.5 sm:mr-1" /> <span className="hidden sm:inline">BACKUP</span>
                          </Button>
    
                         <Button 
                           variant="outline"
                           className="w-9 h-9 rounded-xl bg-white/10 border border-white/20 p-0 text-[#FFF033] shadow-lg backdrop-blur-md hover:bg-white/20 shrink-0" 
                           onClick={handleFullRefresh} 
                           disabled={loading}
                           title="Atualizar Dados e Sincronizar com Asaas"
                         >
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                         </Button>
                         <Button 
                           className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-500 p-0 border border-rose-500/30 hover:bg-rose-500 hover:text-white transition-all shadow-lg shrink-0" 
                           onClick={handleLogout}
                           title="Sair"
                         >
                            <LogOut className="w-4 h-4" />
                         </Button>
                     </div>
                  </div>
              </div>
          </div>

          {/* BANNER DE CONTINGÊNCIA / ALERTA DE STATUS DO SUPABASE */}
          {dbConnectionError && (
            <div className="bg-amber-950/80 border border-amber-500/50 text-amber-200 px-4 py-3 rounded-2xl mb-6 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xl backdrop-blur-md animate-in fade-in duration-300">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-6 w-6 text-amber-400 shrink-0 animate-pulse" />
                <div>
                  <p className="font-bold text-sm sm:text-base text-amber-300">
                    Supabase temporariamente instável ou reiniciando
                  </p>
                  <p className="text-xs text-amber-200/80">
                    {isUsingCachedData 
                      ? "Exibindo os dados salvos em cache local. Suas reservas NÃO foram perdidas! O sistema está reconectando automaticamente em segundo plano..." 
                      : "O banco de dados está inicializando os serviços. Reconectando automaticamente..."}
                  </p>
                </div>
              </div>
              <Button 
                onClick={() => fetchData()}
                disabled={loading}
                className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs px-4 py-2 rounded-xl shadow-lg shrink-0"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <RefreshCw className="w-4 h-4 mr-1.5 animate-spin" />}
                Reconectar Agora
              </Button>
            </div>
          )}

           <div className="p-2 bg-emerald-950/60 backdrop-blur-xl rounded-2xl md:rounded-3xl w-full border border-white/20 shadow-premium mb-6 overflow-hidden">
              {/* TABS CONTAINER — grade 4 colunas no mobile, organizado 100% dentro do card verde no desktop */}
              <div className="grid grid-cols-4 lg:flex lg:flex-wrap lg:items-center lg:justify-between gap-1 lg:gap-1.5 w-full p-0.5">
                 <button onClick={() => setActiveTab('painel')} className={cn(
                   "py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                   activeTab === 'painel' ? "bg-amber-500 text-amber-950 shadow-md" : "text-white hover:bg-white/10"
                 )}>
                    <LayoutDashboard className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>Visão Geral</span>
                 </button>
                 <button onClick={() => setActiveTab('quiosques')} className={cn(
                   "py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                   activeTab === 'quiosques' ? "bg-amber-500 text-amber-950 shadow-md" : "text-white hover:bg-white/10"
                 )}>
                    <Tent className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>Quiosques</span>
                 </button>
                 <button onClick={() => setActiveTab("chales")} className={cn("py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap", activeTab === "chales" ? "bg-amber-500 text-amber-950 shadow-md" : "text-white hover:bg-white/10")}>
                    <Home className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span className="lg:hidden">Chalés</span>
                    <span className="hidden lg:inline">Chalés</span>
                 </button>
                 <button onClick={() => setActiveTab('quads')} className={cn(
                   "py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                   activeTab === 'quads' ? "bg-amber-500 text-amber-950 shadow-md" : "text-white hover:bg-white/10"
                 )}>
                    <Bike className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>Quadriciclos</span>
                 </button>
                 <button onClick={() => setActiveTab('reservas')} className={cn(
                    "relative py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                    activeTab === 'reservas' ? "bg-amber-500 text-amber-950 shadow-md" : "text-white hover:bg-white/10"
                  )}>
                     <CalendarCheck className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                     <span>Agenda</span>
                     {agendaMovementsCount > 0 && (
                       <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-black shadow-md border-2 border-slate-900 pointer-events-none z-20">
                         {agendaMovementsCount > 99 ? '99+' : agendaMovementsCount}
                       </span>
                     )}
                  </button>
                  <button onClick={() => setActiveTab('vendas')} className={cn(
                   "py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                   activeTab === 'vendas' ? "bg-amber-500 text-amber-950 shadow-md" : "text-white hover:bg-white/10"
                 )}>
                    <ShoppingBag className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>Vendas</span>
                 </button>
                 <button onClick={() => setActiveTab('creditos')} className={cn(
                   "py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                   activeTab === 'creditos' ? "bg-amber-500 text-amber-950 shadow-md" : "text-white hover:bg-white/10"
                 )}>
                    <Wallet className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>Créditos</span>
                 </button>
                 <button onClick={() => setActiveTab('cashback')} className={cn(
                   "py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                   activeTab === 'cashback' ? "bg-emerald-400 text-emerald-950 shadow-md" : "text-white hover:bg-white/10"
                 )}>
                    <Sparkles className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>Cashback</span>
                 </button>
                 <button 
                   onClick={() => setActiveTab('relatorios')} 
                   title="Relatórios Financeiros" 
                   className={cn(
                     "py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                     activeTab === 'relatorios' ? "bg-amber-500 text-amber-950 shadow-md" : "text-white hover:bg-white/10"
                   )}
                 >
                    <FileSpreadsheet className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>Relatórios</span>
                 </button>
                 <button onClick={() => setActiveTab('disponibilidade')} className={cn(
                   "py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                   activeTab === 'disponibilidade' ? "bg-amber-500 text-amber-950 shadow-md" : "text-white hover:bg-white/10"
                 )}>
                    <Settings className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                    <span>Bloqueios</span>
                 </button>
                 <button onClick={() => setActiveTab('clube')} className={cn(
                    "relative py-2 px-1.5 rounded-xl lg:rounded-2xl lg:px-2.5 xl:px-3 text-[10px] lg:text-[11px] xl:text-[12px] font-black flex flex-col lg:flex-row items-center justify-center gap-1 lg:gap-1.5 transition-all whitespace-nowrap",
                    activeTab === 'clube' ? "bg-amber-500 text-amber-950 shadow-md" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30"
                  )}>
                     <CreditCard className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                     <span>Lessa Club</span>
                     {clubMovementsCount > 0 && (
                       <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-black shadow-md border-2 border-slate-900 pointer-events-none z-20">
                         {clubMovementsCount > 99 ? '99+' : clubMovementsCount}
                       </span>
                     )}
                  </button>
               </div>
            </div>
{/* CONTENT AREA WITH GRADIENT BACKGROUND */}
          <div className={cn(
            "min-h-[500px] md:min-h-[600px] bg-white/40 backdrop-blur-md rounded-2xl md:rounded-[2rem] border border-white/60 shadow-premium",
            activeTab === 'clube' ? "p-2 sm:p-4 md:p-8" : "p-4 md:p-8"
          )}>
             {activeTab === 'painel' && renderDashboard()}
                                       {activeTab === 'reservas' && (
                <AdminTabErrorBoundary title="Ocorreu uma instabilidade ao carregar a Agenda">
                <div className="space-y-4">
                  <AgendaHeader 
                    agendaSubTab={agendaSubTab}
                    setAgendaSubTab={setAgendaSubTab as any}
                    search={search}
                    setSearch={setSearch}
                    filterDate={filterDate}
                    setFilterDate={setFilterDate}
                    statusFilter={statusFilter}
                    setStatusFilter={setStatusFilter}
                    isAllowedDay={isAllowedDay}
                  />

                  {agendaMovementsCount > 0 && (
                    <div className="flex flex-col gap-2.5 bg-rose-50 border border-rose-200/80 rounded-2xl px-4 py-3 shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="relative flex h-2.5 w-2.5 shrink-0">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600"></span>
                          </span>
                          <span className="text-xs font-bold text-rose-950">
                            {agendaMovementsCount} {agendaMovementsCount === 1 ? 'nova reserva não visualizada — clique para abrir:' : 'novas reservas não visualizadas — clique para abrir:'}
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            const allIds = [
                              ...(bookings || []).flatMap((b: any) => [b.id, b.confirmation_code]),
                              ...(orders || []).flatMap((o: any) => [o.id, o.confirmation_code]),
                            ].filter(Boolean);
                            markAllReservationsAsSeen(allIds);
                            toast({ title: "Todas as reservas foram marcadas como vistas!" });
                          }}
                          className="text-xs font-black text-rose-700 hover:text-rose-900 underline self-end sm:self-auto transition-colors cursor-pointer"
                        >
                          Zerar notificações (Marcar todas como vistas)
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {unseenAgendaItems.slice(0, 8).map((item) => {
                          const todayStr = format(new Date(), 'yyyy-MM-dd');
                          const cleanDate = item.visitDate ? item.visitDate.split('T')[0] : '';
                          const brDate = /^\d{4}-\d{2}-\d{2}$/.test(cleanDate)
                            ? `${cleanDate.slice(8, 10)}/${cleanDate.slice(5, 7)}/${cleanDate.slice(0, 4)}`
                            : cleanDate || 'Sem data';
                          const tabBucket: 'hoje' | 'futuras' | 'historico' =
                            cleanDate === todayStr ? 'hoje' : cleanDate > todayStr ? 'futuras' : 'historico';
                          const bucketLabel =
                            tabBucket === 'hoje' ? 'HOJE' : tabBucket === 'futuras' ? 'FUTURA' : 'HISTÓRICO';

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setAgendaSubTab(tabBucket);
                                setFilterDate('');
                                setStatusFilter('all');
                                setSearch(item.code || item.name);
                                markReservationAsSeen([item.id, item.code].filter(Boolean));
                              }}
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-100/80 border border-rose-300 text-left shadow-xs transition-all cursor-pointer group"
                              title="Clique para localizar esta reserva na Agenda"
                            >
                              <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
                              <span className="text-xs font-black text-slate-900 uppercase truncate max-w-[180px]">
                                {item.name}
                              </span>
                              <span className="text-[10px] font-bold text-slate-600 whitespace-nowrap">
                                {brDate}
                              </span>
                              <span className={cn(
                                "text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase",
                                tabBucket === 'hoje'
                                  ? "bg-emerald-100 text-emerald-800"
                                  : tabBucket === 'futuras'
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-slate-200 text-slate-700"
                              )}>
                                {bucketLabel}
                              </span>
                              {item.totalAmount > 0 && (
                                <span className="text-[11px] font-black text-emerald-700 whitespace-nowrap">
                                  {formatCurrency(item.totalAmount)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                        {unseenAgendaItems.length > 8 && (
                          <span className="inline-flex items-center px-2.5 py-1 text-[11px] font-bold text-rose-800">
                            +{unseenAgendaItems.length - 8} mais...
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  <BookingTable  
                      onViewBooking={(id, code) => {
                        markReservationAsSeen([id, code].filter(Boolean) as string[]);
                      }}
                      bookings={[...bookings, ...(orders || []).map(o => ({...o, is_order: true}))].filter(b => {
                        if (!b) return false;
                        const bDate = b.visit_date || (typeof b.created_at === 'string' ? b.created_at.split('T')[0] : '');
                        const today = format(new Date(), 'yyyy-MM-dd');
                        const searchLower = String(search || '').toLowerCase().replace(/^#/, '');
                        const bCode = String(b.confirmation_code || '').toLowerCase();
                        const bIdShort = (typeof b.id === 'string' ? b.id.replace(/-/g, '').slice(0, 8) : '').toLowerCase();
                        const matchesSearch = !search || 
                          String(b.name || b.customer_name || '').toLowerCase().includes(searchLower) ||
                          String(b.phone || b.customer_phone || '').includes(searchLower) ||
                          bCode.includes(searchLower) ||
                          bIdShort.includes(searchLower);
                        const matchesStatus = statusFilter === 'all' || 
                          (statusFilter === 'pending' && (!b.status || b.status.toLowerCase() === 'pending' || b.status.toLowerCase() === 'awaiting_payment' || b.status.toLowerCase() === 'waiting_local')) ||
                          (b.status && b.status.toLowerCase() === statusFilter.toLowerCase());
                        let matchesDate = true;
                        if (filterDate) { matchesDate = Boolean(bDate && bDate.startsWith(filterDate)); } 
                        else if (!search) {
                          if (agendaSubTab === 'hoje') matchesDate = bDate === today;
                          else if (agendaSubTab === 'futuras') matchesDate = bDate > today;
                          else if (agendaSubTab === 'historico') matchesDate = bDate < today;
                        }
                        return matchesSearch && matchesStatus && matchesDate;
                      })}
                      onStatusChange={updateBookingStatus}
                      onAddNote={addBookingNote}
                      onReschedule={async (id, date, isOrder) => {
                         setLoading(true);
                         try {
                           const result = await rescheduleReservation({
                             id,
                             isOrder,
                             newDate: date,
                           });
                           if (!result.success) {
                             toast({
                               title: "Não foi possível reagendar",
                               description: result.error || "Erro ao reagendar reserva.",
                               variant: "destructive",
                             });
                             return;
                           }

                           const extraRange =
                             result.updatedCheckOutDate && result.updatedCheckOutDate !== result.updatedCheckInDate
                               ? ` (até ${format(parseISO(result.updatedCheckOutDate), 'dd/MM/yyyy')})`
                               : '';
                           toast({
                             title: `✓ Toda a reserva foi reagendada para ${format(parseISO(date), 'dd/MM/yyyy')}${extraRange}`,
                           });
                           fetchData();
                         } catch (err: any) {
                           console.error('Reschedule error:', err);
                           toast({ title: "Erro ao reagendar", description: err.message, variant: "destructive" });
                         } finally {
                           setLoading(false);
                         }
                      }}
                      onConvertToCredit={(b) => convertToCredit(b, b.is_order ? 'order' : 'reservas')}
                      onDelete={async (id, isOrder) => {
                          const table = isOrder ? 'orders' : 'bookings';
                          const idField = isOrder ? 'order_id' : 'booking_id';
                          if (!confirm("Deseja realmente excluir esta reserva e todos os itens vinculados?")) return;
                          
                          setLoading(true);
                          try {
                            // 1. Delete related items first to avoid foreign key issues
                            await supabase.from('kiosk_reservations').delete().eq(idField, id);
                            await supabase.from('quad_reservations').delete().eq(idField, id);
                            await supabase.from('order_items').delete().eq('order_id', id);
                            
                            // 2. Delete main record
                            const { error } = await supabase.from(table).delete().eq('id', id);
                            if (error) throw error;
                            
                            toast({ title: "✓ Removido com sucesso" });
                            fetchData();
                          } catch (err: any) {
                            console.error('Delete error:', err);
                            toast({ title: "Erro ao remover: " + (err?.message || ''), variant: "destructive" });
                          } finally {
                            setLoading(false);
                          }
                      }}
                      onRemoveItem={handleRemoveItem}
                      updatingId={updatingId}
                      onSyncPayment={handleSyncPayment}

                      onRemoveReceipt={async (bookingId) => {
                        await supabase.from('bookings').update({ receipt_url: null }).eq('id', bookingId);
                        fetchData();
                      }}
                      onFileUpload={async (file, id, isOrder) => {
                        setIsUploading(true);
                        try {
                           const { file: optimizedFile, fileName } = await compressImageToFile(file);
                           const { error: uploadError } = await supabase.storage.from('receipts').upload(fileName, optimizedFile);
                           if (uploadError) throw uploadError;
                           const { data: { publicUrl } } = supabase.storage.from('receipts').getPublicUrl(fileName);
                           const table = isOrder ? 'orders' : 'bookings';
                           const { error } = await supabase.from(table).update({ receipt_url: publicUrl }).eq('id', id);
                           if (error) throw error;
                           toast({ title: "Comprovante otimizado e anexado com sucesso!" });
                           fetchData();
                        } catch (err) { 
                           toast({ title: "Erro ao anexar comprovante", variant: "destructive" });
                        } finally { setIsUploading(false); }
                      }}
                      isUploading={isUploading}
                      onRefresh={fetchData}
                      onGeneratePayment={handleGeneratePayment}
                      onUpdateCustomer={async (id, data, isOrder) => {
                        const table = isOrder ? 'orders' : 'bookings';
                        const updateData = isOrder ? { customer_name: data.name, customer_phone: data.phone, customer_cpf: data.cpf } : { name: data.name, phone: data.phone, cpf: data.cpf };
                        const { error } = await supabase.from(table).update(updateData).eq('id', id);
                        if (error) { toast({ title: "Erro ao atualizar cliente", variant: "destructive" }); return false; }
                        else { toast({ title: "✓ Cliente atualizado" }); fetchData(); return true; }
                      }}
                      isAllowedDay={isAllowedDay}
                      kioskReservations={kioskReservations}
                      quadReservations={quadReservations}
                      totalQuads={totalQuads}
                  />
               </div>
               </AdminTabErrorBoundary>
             )}
             {activeTab === 'quiosques' && renderKioskTab()}
             {activeTab === 'chales' && (
               <ClubErrorBoundary>
                 <AdminChaleTab 
                   orders={orders} 
                   onRefresh={fetchData}
                   onStatusChange={updateBookingStatus}
                   onAddNote={addBookingNote}
                 />
               </ClubErrorBoundary>
             )}
             {activeTab === 'quads' && renderQuadTab()}
             {activeTab === 'vendas' && renderOrderTab()}
             {activeTab === 'relatorios' && (
                <AdminRelatoriosTab orders={orders} />
             )}
             {activeTab === 'creditos' && (
                <AdminCreditsTab credits={credits} fetchData={fetchData} toast={toast} />
             )}
             {activeTab === 'cashback' && (
                <AdminCashbackTab toast={toast} />
             )}
             {activeTab === 'disponibilidade' && renderDisponibilidadeTab()}
             {activeTab === 'clube' && (
                <ClubErrorBoundary>
                  <AdminClubEcosystem />
                </ClubErrorBoundary>
             )}
          </div>
       </div>

       {/* DELETE DIALOG */}
       <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent className="rounded-3xl border-2 border-slate-300 shadow-2xl">
             <AlertDialogHeader>
                <div className="flex items-center gap-3 mb-4">
                   <div className="w-12 h-12 rounded-2xl bg-red-100 flex items-center justify-center border-2 border-red-200">
                      <AlertTriangle className="w-6 h-6 text-red-600" />
                   </div>
                   <AlertDialogTitle className="text-xl font-black text-slate-900">Confirmar Exclusão</AlertDialogTitle>
                </div>
                <AlertDialogDescription className="text-slate-600 font-bold">
                   Deseja realmente remover esta reserva? Esta ação não pode ser desfeita e liberará o horário/espaço para novos clientes.
                </AlertDialogDescription>
             </AlertDialogHeader>
             <AlertDialogFooter className="gap-2">
                <AlertDialogCancel className="rounded-xl border-2 border-slate-200 bg-slate-100 font-black text-slate-700 hover:bg-slate-900 hover:text-white transition-all">Cancelar</AlertDialogCancel>
                <Button onClick={confirmDelete} className="rounded-xl bg-red-600 hover:bg-red-700 text-white font-black h-10 px-6 shadow-md border-2 border-red-700">Sim, Excluir</Button>
             </AlertDialogFooter>
          </AlertDialogContent>
       </AlertDialog>

       {/* RESCHEDULE DIALOG */}
       <Dialog open={!!rescheduleData} onOpenChange={(open) => !open && setRescheduleData(null)}>
         <DialogContent className="rounded-[2rem] border-4 border-blue-200 shadow-3xl max-w-md bg-white p-0 overflow-hidden">
           <div className="bg-blue-600 p-8 text-white">
             <div className="flex items-center gap-4 mb-2">
               <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-sm border border-white/30">
                 <CalendarClock className="w-6 h-6" />
               </div>
               <div>
                 <h3 className="text-xl font-black tracking-tight">Reagendar Reserva</h3>
                 <p className="text-blue-100 text-xs font-bold uppercase tracking-wider">Selecione a nova data abaixo</p>
               </div>
             </div>
           </div>
           
           <div className="p-8 space-y-6">
             <div className="bg-slate-50 rounded-3xl border-2 border-slate-200 p-4 shadow-inner">
                <Calendar
                  mode="single"
                  selected={rescheduleDate}
                  onSelect={setRescheduleDate}
                  locale={ptBR}
                  className="rounded-2xl"
                  toDate={new Date(2030, 11, 31)}
                  fromDate={new Date(2024, 0, 1)}
                  disabled={(date) => !isAllowedDay(date) || isBefore(date, startOfDay(new Date()))}
                  classNames={{
                    month: "space-y-4",
                    caption: "flex justify-center pt-1 relative items-center mb-2 bg-blue-800 rounded-xl py-3 border-2 border-blue-900 shadow-lg w-full",
                    caption_label: "text-sm font-black text-white uppercase tracking-widest",
                    nav: "flex items-center justify-between absolute inset-x-0 inset-y-0 px-6 pointer-events-none z-30",
                    nav_button: "h-10 w-10 bg-blue-500 text-white border border-blue-400 hover:bg-blue-400 shadow-lg rounded-xl transition-all pointer-events-auto flex items-center justify-center",
                    nav_button_previous: "relative left-0",
                    nav_button_next: "relative right-0",
                    day_selected: "bg-amber-400 text-amber-950 font-black hover:bg-amber-500 shadow-md",
                    day_today: "bg-blue-100 text-blue-900 font-bold"
                  }}
                  components={{
                    DayContent: ({ date }) => {
                      const dateStr = format(date, 'yyyy-MM-dd');
                      const hasKiosk = (kioskReservations || []).some(r => r.reservation_date === dateStr);
                      const hasQuad = (quadReservations || []).some(r => r.reservation_date === dateStr);
                      const kiosksFull = (kioskReservations || []).filter(r => r.reservation_date === dateStr).length >= 5;
                      const quadsFull = (quadReservations || []).filter(r => r.reservation_date === dateStr).reduce((s, r) => s + (Number(r.quantity) || 1), 0) >= (totalQuads * 4);
                      const isFull = kiosksFull && quadsFull;
                      return (
                        <div className={cn("relative flex flex-col items-center p-0.5 rounded w-full h-full justify-center", isFull && "bg-red-50/50")}>
                          <span className={cn("text-[11px]", isFull && "text-red-600 font-black")}>{date.getDate()}</span>
                          <div className="flex gap-0.5 mt-0.5">
                            {hasKiosk && <div className={cn("w-1.5 h-1.5 rounded-full ring-1 ring-white/50", kiosksFull ? "bg-red-600" : "bg-emerald-600")} />}
                            {hasQuad && <div className={cn("w-1.5 h-1.5 rounded-full ring-1 ring-white/50", quadsFull ? "bg-red-600" : "bg-blue-600")} />}
                          </div>
                        </div>
                      );
                    }
                  }}
                />
             </div>
             
             <div className="flex gap-3">
               <Button 
                 variant="outline" 
                 className="flex-1 h-12 rounded-2xl font-black border-2 border-slate-300 text-slate-600 hover:bg-slate-900 hover:text-white hover:border-slate-800 transition-all"
                 onClick={() => setRescheduleData(null)}
               >
                 CANCELAR
               </Button>
               <Button 
                 className="flex-1 h-12 rounded-2xl font-black bg-blue-600 hover:bg-blue-700 text-white shadow-lg border-2 border-blue-700"
                 onClick={handleRescheduleConfirm}
                 disabled={loading}
               >
                 {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'CONFIRMAR'}
               </Button>
             </div>
           </div>
         </DialogContent>
       </Dialog>

        {/* Payment Modal for Admin PIX Generation */}
        {selectedPaymentBooking && (
          <PaymentModal
            open={isPaymentModalOpen}
            onOpenChange={setIsPaymentModalOpen}
            orderId={selectedPaymentBooking.id}
            name={selectedPaymentBooking.name || selectedPaymentBooking.customer_name}
            email={selectedPaymentBooking.email || 'contato@balneariolessa.com.br'}
            phone={selectedPaymentBooking.phone || selectedPaymentBooking.customer_phone}
            cpf={selectedPaymentBooking.cpf || selectedPaymentBooking.customer_cpf}
            totalAmount={selectedPaymentBooking.total_amount}
            initialMethod="PIX"
            onSuccess={() => {
               fetchData();
               setIsPaymentModalOpen(false);
            }}
          />
        )}

        {editingKioskGroup && (
           <EditKioskDialog 
             group={editingKioskGroup} 
             onClose={() => setEditingKioskGroup(null)} 
             onUpdated={() => fetchData()} 
             updateOrderTotal={updateOrderTotal}
           />
        )}
    </div>

  );
}

// Logic for Editing Kiosks
function EditKioskDialog({ group, onClose, onUpdated, updateOrderTotal }: any) {
  const [selectedKiosks, setSelectedKiosks] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [bookedIds, setBookedIds] = useState<number[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    const fetchOccupied = async () => {
      const ids = await getBookedKioskIds(group.reservation_date);
      // Exclude current kiosks from occupied list so they show as selectable
      const currentIds = group.items.map((i: any) => i.kiosk_id).filter((id: any) => !isNaN(id)).map(Number);
      setBookedIds(ids.filter(id => !currentIds.includes(id)));
      setSelectedKiosks(currentIds);
    };
    fetchOccupied();
  }, [group]);

  const handleSave = async () => {
    if (selectedKiosks.length !== group.items.length) {
      toast({ title: 'Atenção', description: `Selecione exatamente ${group.items.length} quiosque(s).`, variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const orderId = group.items[0].order_id;
      const reservationDate = group.reservation_date || group.items[0].reservation_date;
      const customerName = group.customer_name || group.items[0].customer_name;
      const isRealOrder = orderId && !String(orderId).startsWith('order-');

      // STEP 1: Delete ALL existing kiosk_reservations for this order
      // This is the critical fix: ensures no stale entries remain after a kiosk change
      if (isRealOrder) {
        const { error: delErr } = await supabase
          .from('kiosk_reservations')
          .delete()
          .eq('order_id', orderId);
        if (delErr) throw delErr;
      }

      // STEP 2: Find linked order_items to update
      let oiId: string | null = null;
      if (isRealOrder) {
        const { data: oItems } = await supabase.from('order_items').select('*').eq('order_id', orderId);
        const kioskItem = oItems?.find(oi =>
          oi.product_id?.toLowerCase().includes('quiosque') ||
          (oi as any).product_name?.toLowerCase().includes('quiosque')
        );
        if (kioskItem) oiId = kioskItem.id;
      }

      // STEP 3: Insert new kiosk_reservations (one per selected kiosk)
      for (let i = 0; i < selectedKiosks.length; i++) {
        const newKioskId = selectedKiosks[i];
        const newKiosk = KIOSKS.find(k => k.id === newKioskId);
        const kioskType = newKiosk?.type === 'Maior' ? 'maior' : newKiosk?.type === 'Familiar' ? 'familiar' : 'menor';
        const newPrice = newKiosk?.type === 'Maior' ? 150 : newKiosk?.type === 'Familiar' ? 75 : 100;
        const kioskLabel = String(newKioskId).padStart(2, '0');

        if (isRealOrder) {
          const { error: insErr } = await supabase.from('kiosk_reservations').insert({
            order_id: orderId,
            kiosk_id: newKioskId,
            kiosk_type: kioskType,
            price: newPrice,
            reservation_date: reservationDate,
            customer_name: customerName
          });
          if (insErr) throw insErr;

          // Update the first (or only) order_item to reflect the new kiosk
          if (oiId && i === 0) {
            const { error: oiErr } = await supabase.from('order_items').update({
              product_id: `Quiosque ${kioskLabel}`,
              unit_price: newPrice,
              metadata: { selectedIds: selectedKiosks }
            }).eq('id', oiId);
            if (oiErr) throw oiErr;
          }
        }
      }

      if (isRealOrder) {
        await updateOrderTotal(orderId);
      }

      toast({ title: 'Sucesso!', description: 'Quiosques atualizados com sucesso.' });
      onUpdated();
      onClose();
    } catch(e: any) { 
      console.error(e);
      toast({ title: 'Erro', description: e.message || 'Falha ao atualizar.', variant: 'destructive' }); 
    } finally { setLoading(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md bg-white rounded-3xl p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-black text-primary uppercase">Mudar Quiosques</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <p className="text-xs font-bold text-muted-foreground uppercase">Selecione {group.items.length} unidades para a data {format(parseISO(group.reservation_date), 'dd/MM/yyyy')}:</p>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {KIOSKS.map(k => k.id).map(id => {
              const kiosk = KIOSKS.find(k => k.id === id);
              const isBooked = bookedIds.includes(id);
              const isSelected = selectedKiosks.includes(id);
              return (
                <button
                  key={id} disabled={isBooked || loading}
                  onClick={() => {
                    if (isSelected) setSelectedKiosks(prev => prev.filter(v => v !== id));
                    else if (selectedKiosks.length < group.items.length) setSelectedKiosks(prev => [...prev, id]);
                  }}
                  className={cn("p-3 rounded-2xl flex flex-col items-center gap-1 transition-all border-2", 
                    isBooked ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed" :
                    isSelected ? "bg-emerald-600 border-emerald-700 text-white shadow-lg scale-105" :
                    "bg-white border-slate-100 hover:border-emerald-200 text-slate-700"
                  )}
                >
                  <span className="text-[10px] font-black uppercase">{kiosk?.name.replace('QUIOSQUE - ', 'Q-')}</span>
                  {isBooked && <span className="text-[8px] font-bold">OCUPADO</span>}
                </button>
              );
            })}
          </div>
          <div className="pt-4 flex gap-2">
             <Button variant="outline" className="flex-1 rounded-xl font-bold" onClick={onClose}>Cancelar</Button>
             <Button className="flex-1 bg-primary rounded-xl font-black" onClick={handleSave} disabled={loading || selectedKiosks.length !== group.items.length}>
               {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirmar'}
             </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EditQuadDialog({ item, onClose, onUpdated, updateOrderTotal }: any) {
  const [model, setModel] = useState(item.quad_type || 'individual');
  const [time, setTime] = useState(item.time_slot || '09:00');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleSave = async () => {
    setLoading(true);
    try {
      const orderId = item.order_id;
      const qDate = parseToRODate(item.reservation_date);
      const day = qDate.getDay();
      const qD = getQuadDiscount(qDate);
      const discount = (day === 1 || day === 5) ? 0.2 : qD;
      
      const unitPrice = (QUAD_PRICES[model as keyof typeof QUAD_PRICES] || 150) * (1 - discount);
      
      // 1. Prepare to find linked order item
      let oiId = null;
      if (orderId && !String(orderId).startsWith('order-')) {
         const { data: oItems } = await supabase.from('order_items').select('*').eq('order_id', orderId);
         const quadItem = oItems?.find(oi => 
           (oi.product_id?.toLowerCase().includes('quad') || (oi as any).product_name?.toLowerCase().includes('quad')) &&
           (normalizeQuadType((oi as any).product_name || oi.product_id) === normalizeQuadType(item.quad_type))
         );
         if (quadItem) oiId = quadItem.id;
      }

      // Use edge function to bypass RLS for admin modifications
      const { data: funcData, error: funcErr } = await supabase.functions.invoke('create-internal-order', {
         body: {
            action: 'update_quad',
            item_id: item.id,
            quad_type: model,
            time_slot: time,
            price: unitPrice * (item.quantity || 1),
            order_item_id: oiId,
            new_product_id: `Quadriciclo ${QUAD_MODELS_LABELS[model as keyof typeof QUAD_MODELS_LABELS] || 'Individual'}`
         }
      });

      if (funcErr || (funcData && !funcData.success)) {
         throw funcErr || new Error(funcData?.error || 'Erro na edge function');
      }
      
      if (orderId && !String(orderId).startsWith('order-')) {
         await updateOrderTotal(orderId);
      }

      toast({ title: "Sucesso!", description: "Reserva atualizada com sucesso." });
      onUpdated();
      onClose();
    } catch (e: any) {
      toast({ title: "Erro", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm bg-white rounded-3xl p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-black text-primary uppercase">Mudar Modelo do Quad</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
           <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase text-primary/60 ml-1">Modelo</Label>
              <Select value={model} onValueChange={setModel}>
                <SelectTrigger className="rounded-xl border-slate-200 h-12 font-black uppercase text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-2xl shadow-xl">
                  {Object.entries(QUAD_MODELS_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="font-black uppercase text-xs py-3">{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
           </div>
           <div className="pt-4 flex gap-2">
             <Button variant="outline" className="flex-1 rounded-xl font-bold" onClick={onClose}>Cancelar</Button>
             <Button className="flex-1 bg-primary rounded-xl font-black" onClick={handleSave} disabled={loading}>
               {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirmar'}
             </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

