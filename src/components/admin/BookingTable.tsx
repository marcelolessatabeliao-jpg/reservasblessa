import React, { useState, useEffect, useRef } from "react";

import { createPortal } from "react-dom";
import { format, parseISO, isToday, isBefore, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ChevronDown,
  CheckCircle,
  XCircle,
  Clock,
  QrCode,
  UserCheck,
  Trash2,
  Plus,
  Pencil,
  Check,
  X,
  Users,
  Calendar,
  Upload,
  FileCheck,
  Loader2,
  CalendarClock,
  StickyNote,
  CalendarRange,
  Search,
  Filter,
  MapPin,
  Phone,
  CreditCard,
  ChevronRight,
  Calendar as CalendarIcon,
  RotateCcw,
  Wallet,
  RefreshCw, Share2, Tent, Bike, Home, Bed
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { formatCurrency } from "@/lib/booking-types";
import { extractChaleIdsFromMetadata, formatChaleIdsLabel, parseChaleMetadata } from "@/lib/chale-voucher-utils";
import { BookingDetail } from "./BookingDetail";
import { VoucherShareDialog } from "./VoucherShareDialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatProductDisplayName } from "@/utils/product-utils";

const parseSafeDate = (val: any): Date => {
  if (!val) return new Date();
  try {
    const d = typeof val === "string" ? parseISO(val) : val;
    if (d instanceof Date && !isNaN(d.getTime())) return d;
    return new Date();
  } catch {
    return new Date();
  }
};

const formatSafeDate = (val: any, formatStr: string, options?: any): string => {
  const d = parseSafeDate(val);
  try {
    return format(d, formatStr, options);
  } catch {
    return "--/--/----";
  }
};

interface Booking {
  id: string;
  name: string;
  phone: string | null;
  confirmation_code: string | null;
  visit_date: string;
  adults: number;
  children: any;
  kiosks?: any;
  quads?: any;
  additionals?: any;
  has_donation?: boolean | null;
  is_associado?: boolean | null;
  total_amount: number;
  status: string;
  notes: string | null;
  checked_in_at: string | null;
  created_at: string;
  is_order?: boolean;
  receipt_url?: string | null;
  customer_phone?: string | null;
  customer_cpf?: string | null;
  order_items?: any[];
  last_voucher_sent_at?: string | null;
  voucher_accessed_at?: string | null;
  voucher_access_count?: number | null;
}

interface BookingTableProps {
  bookings: Booking[];
  onStatusChange: (
    bookingId: string,
    status: string,
    isOrder?: boolean,
  ) => void;
  onAddNote: (bookingId: string, notes: string, isOrder?: boolean) => void;
  onReschedule: (bookingId: string, newDate: string, isOrder?: boolean) => void;
  onDelete: (bookingId: string, isOrder?: boolean) => void;
  onRemoveItem: (orderId: string, itemId: string, productId: string) => void;
  updatingId: string | null;
  onFileUpload?: (file: File, id: string, isOrder: boolean) => Promise<void>;
  isUploading?: boolean;
  onRemoveReceipt?: (bookingId: string) => void;
  onRefresh?: () => void;
  onGeneratePayment?: (id: string, isOrder: boolean) => void;
  onSyncPayment?: (orderId: string) => void;
  onConvertToCredit?: (booking: any) => void;
  onUpdateCustomer?: (bookingId: string, data: { name?: string, phone?: string, cpf?: string }, isOrder?: boolean) => Promise<boolean>;
  isAllowedDay?: (date: Date) => boolean;
  kioskReservations?: any[];
  quadReservations?: any[];
  totalQuads?: number;
  onViewBooking?: (id: string, confirmationCode?: string) => void;
}

const STATUS_CONFIG: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "outline" | "destructive";
    icon: React.ElementType;
    color: string;
    bgColor: string;
    borderColor: string;
  }
> = {
  pending: {
    label: "PENDENTE",
    variant: "outline",
    icon: Clock,
    color: "text-amber-600",
    bgColor: "bg-amber-50",
    borderColor: "border-amber-200",
  },
  waiting_local: {
    label: "WHATSAPP",
    variant: "outline",
    icon: Clock,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
    borderColor: "border-blue-200",
  },
  paid: {
    label: "PAGO OK",
    variant: "secondary",
    icon: CheckCircle,
    color: "text-emerald-700",
    bgColor: "bg-emerald-50",
    borderColor: "border-emerald-200",
  },
  "checked-in": {
    label: "CHECK-IN ✓",
    variant: "default",
    icon: UserCheck,
    color: "text-white",
    bgColor: "bg-emerald-600",
    borderColor: "border-emerald-700",
  },
  cancelled: {
    label: "CANCELADA",
    variant: "destructive",
    icon: XCircle,
    color: "text-red-600",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
  },
  awaiting_payment: {
    label: "AGUARDANDO PGTO",
    variant: "outline",
    icon: Clock,
    color: "text-amber-600",
    bgColor: "bg-amber-50",
    borderColor: "border-amber-200",
  },
};

const getStatusConfig = (booking: any) => {
  const baseConfig = STATUS_CONFIG[booking.status] || STATUS_CONFIG.pending;

  if (booking.status === "paid" || booking.status === "confirmed") {
    const payment = booking.payments?.find((p: any) => p.status === 'paid' || p.status === 'confirmed') || booking.payments?.[0];
    if (payment) {
      if (payment.metodo === "PIX")
        return { ...baseConfig, label: "PAGO VIA PIX" };
      if (
        payment.metodo === "CREDIT_CARD" ||
        payment.metodo === "DEBIT_CARD" ||
        payment.metodo === "cartao"
      )
        return { ...baseConfig, label: "PAGO VIA CARTÃO" };
    }
  }
  return baseConfig;
};

export function BookingTable({
  bookings,
  onStatusChange,
  onAddNote,
  onReschedule,
  onDelete,
  onRemoveItem,
  updatingId,
  onFileUpload,
  isUploading,
  onRemoveReceipt,
  onRefresh,
  onGeneratePayment,
  onSyncPayment,
  onConvertToCredit,
  onUpdateCustomer,
  isAllowedDay,
  kioskReservations = [],
  quadReservations = [],
  totalQuads = 3,
  onViewBooking,
}: BookingTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareData, setShareData] = useState<any>(null);
  const [customerEditData, setCustomerEditData] = useState({ name: '', phone: '', cpf: '' });

  const seenExpandedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (expandedId && onViewBooking && !seenExpandedRef.current.has(expandedId)) {
      seenExpandedRef.current.add(expandedId);
      const found = bookings.find((b) => b.id === expandedId);
      onViewBooking(expandedId, found?.confirmation_code || undefined);
    }
  }, [expandedId, onViewBooking]);

  if (bookings.length === 0) {
    return (
      <div className="text-center py-20 bg-emerald-50/30 rounded-3xl border-2 border-dashed border-emerald-100/50 text-emerald-950/70 font-black animate-in fade-in zoom-in-95 duration-500 uppercase tracking-widest text-[10px]">
        Nenhuma reserva encontrada.
      </div>
    );
  }

  const toggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === bookings.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(bookings.map((b) => b.id)));
  };

  const handleBulkAction = async (action: "confirm" | "cancel" | "delete") => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (
      action === "delete" &&
      !confirm(
        `Atenção: Você irá apagar permanentemente ${ids.length} reservas. Continuar?`,
      )
    )
      return;

    for (const id of ids) {
      const b = bookings.find((x) => x.id === id);
      if (!b) continue;
      if (action === "confirm") onStatusChange(b.id, "paid", b.is_order);
      else if (action === "cancel")
        onStatusChange(b.id, "cancelled", b.is_order);
      else if (action === "delete") {
        onDelete(b.id, b.is_order);
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    setSelectedIds(new Set());
  };

  return (
    <div className="space-y-6 relative pb-20">
      {selectedIds.size > 0 &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed bottom-4 sm:bottom-12 left-1/2 -translate-x-1/2 z-[100] bg-emerald-950 text-white px-4 py-3 sm:px-8 sm:py-4 rounded-2xl sm:rounded-[2rem] shadow-2xl border border-white/10 flex flex-col sm:flex-row items-center gap-3 sm:gap-6 w-[92%] sm:w-auto animate-in slide-in-from-bottom-12 duration-500 backdrop-blur-2xl">
            <div className="flex sm:flex-col items-center sm:items-start gap-2 sm:gap-0">
              <span className="text-[8px] font-black uppercase tracking-widest text-emerald-500 mb-0.5">
                Selecionados:
              </span>
              <span className="text-sm sm:text-xl font-black tabular-nums">
                {selectedIds.size}
              </span>
            </div>
            <div className="hidden sm:block h-10 w-px bg-white/10" />
            <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
              <Button
                onClick={() => handleBulkAction("confirm")}
                className="bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold text-[9px] sm:text-[10px] h-8 sm:h-10 px-3 sm:px-6 rounded-lg sm:rounded-xl uppercase tracking-wider"
              >
                Confirmar
              </Button>
              <Button
                onClick={() => handleBulkAction("cancel")}
                className="bg-amber-500 hover:bg-amber-400 text-white font-bold text-[9px] sm:text-[10px] h-8 sm:h-10 px-3 sm:px-6 rounded-lg sm:rounded-xl uppercase tracking-wider"
              >
                Cancelar
              </Button>
              <Button
                onClick={() => handleBulkAction("delete")}
                variant="ghost"
                className="text-red-400 hover:text-red-100 font-bold text-[9px] sm:text-[10px] h-8 sm:h-10 px-2 sm:px-4 rounded-lg sm:rounded-xl uppercase"
              >
                Excluir
              </Button>
            </div>
            <div className="h-px w-full sm:hidden bg-white/10" />
            <div className="hidden sm:block h-10 w-px bg-white/10" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
              className="text-white/40 hover:text-white font-bold uppercase text-[9px] px-4 h-8 sm:h-10 rounded-lg sm:rounded-xl w-full sm:w-auto"
            >
              Limpar seleção
            </Button>
          </div>,
          document.body,
        )}

      <div className="bg-transparent">
        {/* MOBILE CARDS VIEW */}
        <div className="md:hidden space-y-4 p-4 bg-slate-50/30">
          {bookings.map((booking) => {
            const config = getStatusConfig(booking);
            const StatusIcon = config.icon;
            const expanded = expandedId === booking.id;
            const bookingDate = parseSafeDate(
              booking.visit_date || booking.created_at,
            );
            
            const itemChale = booking.order_items?.find((i: any) => {
              const n = ((i.product_name || '') + ' ' + (i.product_id || '')).toLowerCase();
              return n.includes('chalé') || n.includes('chale') || n.includes('hospedagem');
            });
            const chaleMeta: any = parseChaleMetadata(itemChale?.metadata);
            const chaleIds = itemChale
              ? extractChaleIdsFromMetadata(chaleMeta, `${itemChale.product_name || ''} ${itemChale.product_id || ''}`)
              : [];
            const chaleBadgeLabel = itemChale ? formatChaleIdsLabel(chaleIds.length > 0 ? chaleIds : [1], true) : null;
            const chaleAdults = itemChale ? Number(chaleMeta.adults || (chaleMeta.occupancy_type === 'individual' ? 1 : 2)) : 0;
            const chaleKids = itemChale ? Number(chaleMeta.children || 0) : 0;

            const childrenCount = Array.isArray(booking.children)
              ? booking.children.length
              : typeof booking.children === "number"
                ? booking.children
                : (chaleKids || 0);
            const adultsCount = (booking.adults || 0) || (chaleAdults || 0);
            const totalPeople = adultsCount + childrenCount;

            return (
              <div
                key={booking.id}
                className={cn(
                  "p-4 space-y-4 mb-4 rounded-2xl border-2 border-emerald-100 shadow-sm",
                  expanded ? "bg-emerald-50/30" : "bg-white",
                )}
              >
                <div
                  className="flex items-center justify-between"
                  onClick={() => {
                    const next = expanded ? null : booking.id;
                    setExpandedId(next);
                    if (next && onViewBooking) onViewBooking(booking.id, booking.confirmation_code);
                  }}
                >
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1.5 mb-1">
                      <Calendar className="w-3 h-3 text-emerald-700 bg-emerald-100/50 px-2 py-0.5 rounded-md" />
                      <span className="text-[10px] font-black text-emerald-950 uppercase">
                        {format(bookingDate, "dd/MM/yyyy", { locale: ptBR })}
                      </span>
                    </div>
                    {editingCustomerId === booking.id ? (
                      <div className="flex flex-col gap-2 mt-2 w-full" onClick={e => e.stopPropagation()}>
                        <input
                          type="text"
                          value={customerEditData.name}
                          onChange={e => setCustomerEditData(prev => ({ ...prev, name: e.target.value }))}
                          className="w-full text-xs font-black uppercase rounded border border-emerald-200 px-2 py-1"
                          placeholder="Nome"
                        />
                        <div className="flex gap-2 w-full">
                          <input
                            type="text"
                            value={customerEditData.cpf}
                            onChange={e => {
                              let val = e.target.value.replace(/\D/g, '');
                              if (val.length > 11) val = val.slice(0, 11);
                              if (val.length > 9) val = val.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
                              else if (val.length > 6) val = val.replace(/(\d{3})(\d{3})(\d{3})/, "$1.$2.$3");
                              else if (val.length > 3) val = val.replace(/(\d{3})(\d{3})/, "$1.$2");
                              setCustomerEditData(prev => ({ ...prev, cpf: val }));
                            }}
                            className="w-1/2 text-[10px] font-black uppercase rounded border border-slate-200 px-2 py-1"
                            placeholder="CPF"
                          />
                          <input
                            type="text"
                            value={customerEditData.phone}
                            onChange={e => {
                              let val = e.target.value.replace(/\D/g, '');
                              if (val.length > 11) val = val.slice(0, 11);
                              if (val.length > 10) val = val.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
                              else if (val.length > 6) val = val.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
                              else if (val.length > 2) val = val.replace(/(\d{2})(\d{0,5})/, "($1) $2");
                              setCustomerEditData(prev => ({ ...prev, phone: val }));
                            }}
                            className="w-1/2 text-[10px] font-black uppercase rounded border border-blue-200 px-2 py-1"
                            placeholder="WhatsApp"
                          />
                        </div>
                        <div className="flex gap-2">
                           <button onClick={async (e) => {
                               e.stopPropagation();
                               if (onUpdateCustomer) {
                                  const success = await onUpdateCustomer(booking.id, customerEditData, booking.is_order);
                                  if (success) setEditingCustomerId(null);
                               }
                             }} className="flex-1 bg-emerald-500 text-white rounded text-xs font-bold py-1">Salvar</button>
                           <button onClick={(e) => { e.stopPropagation(); setEditingCustomerId(null); }} className="flex-1 bg-slate-200 text-slate-700 rounded text-xs font-bold py-1">Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-black text-emerald-950 uppercase tracking-tight leading-tight">
                            {booking.name ||
                              (booking as any).customer_name ||
                              "CLIENTE GERAL"}
                          </span>
                          {onUpdateCustomer && (
                             <button 
                               onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingCustomerId(booking.id);
                                  setCustomerEditData({ 
                                    name: booking.name || (booking as any).customer_name || '', 
                                    phone: booking.customer_phone || (booking as any).phone || '', 
                                    cpf: booking.customer_cpf || (booking as any).cpf || '' 
                                  });
                               }}
                               className="p-1 hover:bg-emerald-50 text-emerald-600 rounded"
                             >
                               <Pencil className="w-3 h-3" />
                             </button>
                          )}
                        </div>
                        {(booking.customer_cpf || booking.customer_phone) && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {booking.customer_cpf && (
                              <span className="text-[7px] font-bold px-1 bg-slate-100 rounded text-slate-500 uppercase tracking-tighter shrink-0">
                                {booking.customer_cpf}
                              </span>
                            )}
                            {booking.customer_phone && (
                              <span className="text-[7px] font-bold px-1 bg-blue-50 rounded text-blue-500 uppercase tracking-tighter shrink-0">
                                {booking.customer_phone}
                              </span>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <div
                      className={cn(
                        "flex items-center gap-1 px-2 py-0.5 rounded-md border text-[7px] font-black uppercase",
                        config.bgColor,
                        config.color,
                        config.borderColor,
                      )}
                    >
                      <StatusIcon className="w-2.5 h-2.5" />
                      {config.label}
                    </div>
                    <ChevronDown
                      className={cn(
                        "w-5 h-5 text-emerald-200 transition-transform",
                        expanded && "rotate-180 text-emerald-600",
                      )}
                    />
                  </div>
                </div>

                {!expanded && (
                  <div className="flex items-center justify-between bg-emerald-50/50 p-2 rounded-xl border border-emerald-100/50">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-emerald-700" />
                        <span className="text-xs font-black text-emerald-950">
                          {totalPeople} Pessoas
                        </span>
                      </div>
                      {chaleBadgeLabel && (
                        <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-950 px-2 py-0.5 rounded-md border border-amber-300 flex items-center gap-1">
                          <Home className="w-3 h-3 text-amber-700" /> {chaleBadgeLabel}
                        </span>
                      )}
                    </div>
                    {(() => {
                      const isPaid = ['paid', 'pago', 'confirmed', 'checked-in'].includes((booking.status || '').toLowerCase());
                      const counterItems = (booking.order_items || []).filter((i: any) => 
                        (i.product_id || i.product_name || '').toLowerCase().includes('balcão') || 
                        (i.product_id || i.product_name || '').toLowerCase().includes('balcao')
                      );
                      const counterQty = counterItems.reduce((acc: number, i: any) => acc + (i.quantity || 1), 0);
                      const counterTotal = counterQty * 50;
                      const paidItemsGross = (booking.order_items || []).filter((i: any) => (i.unit_price || 0) > 0).reduce((acc: number, i: any) => acc + ((i.unit_price || 0) * (i.quantity || 1)), 0);
                      const gross = paidItemsGross || (booking.total_amount ? booking.total_amount / 0.90 : 0);
                      const balcaoTotal = (!isPaid ? gross : 0) + counterTotal;

                      return (
                        <div className="flex flex-col items-end">
                          {!isPaid && (
                            <span className="text-[9px] font-black text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 uppercase">
                              Balcão: {formatCurrency(balcaoTotal)}
                            </span>
                          )}
                          <span className="text-sm font-black text-emerald-700">
                            {formatCurrency(booking.total_amount)}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {expanded && (
                  <div className="pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="bg-white rounded-2xl p-4 shadow-inner border border-emerald-100/50 space-y-4">
                      <BookingDetail
                        booking={booking}
                        onRemoveReceipt={onRemoveReceipt}
                        onRefresh={onRefresh}
                      />

                      <div className="space-y-3">
                        <p className="text-[9px] font-black uppercase tracking-widest text-emerald-700/60 pl-1">
                          Pagamento / Comprovante
                        </p>
                        {onFileUpload && (
                          <div className="flex flex-col gap-2">
                            <input
                              type="file"
                              id={`m-up-${booking.id}`}
                              className="hidden"
                              onChange={(e) =>
                                e.target.files &&
                                onFileUpload(
                                  e.target.files[0],
                                  booking.id,
                                  !!booking.is_order,
                                )
                              }
                            />
                            {booking.receipt_url ? (
                              <div className="flex gap-2">
                                <Button
                                  variant="outline"
                                  className="flex-1 h-10 rounded-xl bg-emerald-50 border-emerald-200 text-emerald-700 font-black text-[9px] uppercase"
                                  onClick={() =>
                                    window.open(booking.receipt_url!)
                                  }
                                >
                                  <FileCheck className="w-3.5 h-3.5 mr-2" /> Ver
                                  Comprovante
                                </Button>
                                <Button
                                  variant="outline"
                                  className="w-10 h-10 rounded-xl bg-red-50 border-red-200 text-red-500 flex items-center justify-center"
                                  onClick={() => onRemoveReceipt?.(booking.id)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            ) : (
                              <label
                                htmlFor={`m-up-${booking.id}`}
                                className="flex items-center justify-center gap-2 w-full h-10 rounded-xl bg-white border-2 border-dashed border-emerald-200 text-emerald-800 font-black text-[9px] uppercase cursor-pointer hover:bg-emerald-50 transition-all"
                              >
                                {isUploading ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Upload className="w-3.5 h-3.5" />
                                )}
                                Anexar Comprovante
                              </label>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="space-y-3">
                        <p className="text-[9px] font-black uppercase tracking-widest text-emerald-700/60 pl-1">
                          Ações e Controle
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <Button
                                          onClick={() => {
                                            const phone = String(booking.phone || "").replace(/\D/g, "");
                                            const code = booking.id ? String(booking.id).replace(/-/g, '').slice(0, 8).toUpperCase() : "";
                                            const itemsList = booking.order_items?.map((item: any) => {
                                              const unitPrice = item.unit_price ?? (item.total_price / (item.quantity || 1));
                                              const displayName = formatProductDisplayName(item.product_id, unitPrice, item.product_name);
                                              let displayForMsg = displayName;
                                              if (displayName.toLowerCase().includes('criança') || displayName.toLowerCase().includes('crianca')) {
                                                displayForMsg = 'Crianca (ate 11 anos - Gratis)';
                                              }
                                              return `* ${item.quantity}x ${displayForMsg}`;
                                            }).join('\n') || "";
                                            const dateStr = formatSafeDate(booking.visit_date || booking.created_at, "dd/MM/yyyy", { locale: ptBR });
                                            
                                            setShareData({ booking, phone, dateStr, itemsList, code });
                                            setShareDialogOpen(true);
                                          }}
                            className={cn(
                              "relative border-2 font-black uppercase text-[9px] h-12 rounded-xl flex flex-col items-center justify-center gap-1 transition-all duration-300",
                              booking.voucher_accessed_at
                                ? "bg-sky-50 border-sky-600 text-sky-700 hover:bg-sky-600 hover:text-white"
                                : booking.last_voucher_sent_at
                                  ? "bg-emerald-50 border-emerald-600 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                                  : "bg-indigo-50 border-indigo-600 text-indigo-700 hover:bg-indigo-600 hover:text-white"
                            )}
                          >
                            <FileCheck className="w-3.5 h-3.5" />
                            {booking.voucher_accessed_at ? "ACESSADO" : booking.last_voucher_sent_at ? "REENVIAR" : "Voucher"}
                            {booking.voucher_accessed_at ? (
                              <div
                                className="absolute -top-2 -right-1 bg-sky-600 text-white text-[6px] px-1.5 py-0.5 rounded-full border border-white shadow-sm"
                                title={`Cliente acessou em ${formatSafeDate(booking.voucher_accessed_at, "dd/MM HH:mm", { locale: ptBR })} (${booking.voucher_access_count || 1}x)`}
                              >
                                VISTO {booking.voucher_access_count && booking.voucher_access_count > 1 ? `${booking.voucher_access_count}x` : ''}
                              </div>
                            ) : booking.last_voucher_sent_at ? (
                              <div className="absolute -top-2 -right-1 bg-emerald-600 text-white text-[6px] px-1.5 py-0.5 rounded-full border border-white shadow-sm">
                                ENVIADO
                              </div>
                            ) : null}
                          </Button>
                          {![
                            "pago",
                            "paid",
                            "checked-in",
                            "cancelled",
                            "cancelado",
                          ].includes(booking.status?.toLowerCase() || "") &&
                            onGeneratePayment && (
                              <Button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onGeneratePayment(
                                    booking.id,
                                    !!booking.is_order,
                                  );
                                }}
                                className="bg-amber-500 hover:bg-amber-600 border border-amber-600 text-white h-12 rounded-xl text-[9px] font-black uppercase shadow-sm flex flex-col items-center justify-center gap-0.5 transition-all hover:scale-105 active:scale-95"
                              >
                                <QrCode className="w-4 h-4" />
                                PIX
                              </Button>
                            )}
                          {onSyncPayment &&
                            [
                              "pending",
                              "awaiting_payment",
                              "aguardando pgto",
                              "waiting_local",
                              "waiting_confirmation",
                            ].includes(booking.status?.toLowerCase() || "") && (
                              <Button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSyncPayment(booking.id);
                                }}
                                className="bg-blue-600 hover:bg-blue-700 text-white h-12 rounded-xl text-[9px] font-black uppercase shadow-sm flex flex-col items-center justify-center gap-0.5 transition-all hover:scale-105 active:scale-95"
                              >
                                <RefreshCw className="w-4 h-4" />
                                Sincronizar
                              </Button>
                            )}
                          <Button
                            onClick={(e) => {
                              e.stopPropagation();
                              onStatusChange(
                                booking.id,
                                "paid",
                                booking.is_order,
                              );
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white h-12 rounded-xl text-[9px] font-black uppercase shadow-sm flex flex-col items-center justify-center"
                          >
                            Efetivar
                          </Button>
                          <Button
                            onClick={(e) => {
                              e.stopPropagation();
                              onStatusChange(
                                booking.id,
                                "checked-in",
                                booking.is_order,
                              );
                            }}
                            className="bg-emerald-700 hover:bg-emerald-800 text-white h-12 rounded-xl text-[9px] font-black uppercase shadow-sm flex flex-col items-center justify-center"
                          >
                            Check-in
                          </Button>
                          {onConvertToCredit && (
                            <Button
                              onClick={(e) => {
                                e.stopPropagation();
                                onConvertToCredit(booking);
                              }}
                              className="bg-purple-600 hover:bg-purple-700 text-white h-12 rounded-xl text-[9px] font-black uppercase shadow-sm flex flex-col items-center justify-center gap-0.5"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              Reserva em Aberto
                            </Button>
                          )}
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                className={cn(
                                  "h-12 rounded-xl text-[9px] font-black uppercase border-2 shadow-sm flex flex-col items-center justify-center w-full",
                                  rescheduleId === booking.id
                                    ? "bg-blue-600 text-white border-blue-700"
                                    : "bg-white border-blue-200 text-blue-700",
                                )}
                              >
                                <CalendarRange className="w-3.5 h-3.5 mb-0.5" />
                                Reagendar
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent
                              className="w-[280px] p-0 rounded-3xl border-2 border-blue-100 shadow-2xl overflow-hidden"
                              align="center"
                            >
                              <div className="bg-blue-50 p-4 border-b border-blue-100">
                                <p className="text-[10px] font-black text-blue-700 uppercase tracking-widest">
                                  Nova Data da Visita
                                </p>
                              </div>
                              <CalendarUI
                                mode="single"
                                locale={ptBR}
                                selected={
                                  rescheduleDate
                                    ? parseISO(rescheduleDate)
                                    : undefined
                                }
                                onSelect={(date) =>
                                  setRescheduleDate(
                                    date ? format(date, "yyyy-MM-dd") : "",
                                  )
                                }
                                initialFocus
                                className="p-3"
                                disabled={(date) => {
                                  const isChaleBooking = Array.isArray(booking.order_items) && booking.order_items.some((it: any) => {
                                    const p = String(it?.product_id || it?.product_name || '').toLowerCase();
                                    return p.includes('chalé') || p.includes('chale') || p.includes('hospedagem');
                                  });
                                  if (isChaleBooking) {
                                    return isBefore(date, startOfDay(new Date()));
                                  }
                                  return isAllowedDay
                                    ? !isAllowedDay(date) ||
                                      isBefore(date, startOfDay(new Date()))
                                    : isBefore(date, startOfDay(new Date()));
                                }}
                                components={{
                                  DayContent: ({ date }) => {
                                    const dateStr = format(date, "yyyy-MM-dd");
                                    const hasKiosk = (
                                      kioskReservations || []
                                    ).some((r) => r.reservation_date === dateStr);
                                    const hasQuad = (
                                      quadReservations || []
                                    ).some((r) => r.reservation_date === dateStr);
                                    const kiosksFull =
                                      (kioskReservations || []).filter(
                                        (r) => r.reservation_date === dateStr,
                                      ).length >= 5;
                                    const quadsFull =
                                      (quadReservations || [])
                                        .filter(
                                          (r) => r.reservation_date === dateStr,
                                        )
                                        .reduce(
                                          (s, r) =>
                                            s + (Number(r.quantity) || 1),
                                          0,
                                        ) >=
                                      totalQuads * 4;
                                    const isFull = kiosksFull && quadsFull;
                                    return (
                                      <div
                                        className={cn(
                                          "relative flex flex-col items-center p-0.5 rounded w-full h-full justify-center",
                                          isFull && "bg-red-50/50",
                                        )}
                                      >
                                        <span
                                          className={cn(
                                            "text-[11px]",
                                            isFull && "text-red-600 font-black",
                                          )}
                                        >
                                          {date.getDate()}
                                        </span>
                                        <div className="flex gap-0.5 mt-0.5">
                                          {hasKiosk && (
                                            <div
                                              className={cn(
                                                "w-1.5 h-1.5 rounded-full ring-1 ring-white/50",
                                                kiosksFull
                                                  ? "bg-red-600"
                                                  : "bg-emerald-600",
                                              )}
                                            />
                                          )}
                                          {hasQuad && (
                                            <div
                                              className={cn(
                                                "w-1.5 h-1.5 rounded-full ring-1 ring-white/50",
                                                quadsFull
                                                  ? "bg-red-600"
                                                  : "bg-blue-600",
                                              )}
                                            />
                                          )}
                                        </div>
                                      </div>
                                    );
                                  },
                                }}
                              />
                              <div className="p-4 bg-white flex gap-2">
                                <Button
                                  onClick={() => {
                                    if (rescheduleDate) {
                                      onReschedule(
                                        booking.id,
                                        rescheduleDate,
                                        booking.is_order,
                                      );
                                      setRescheduleId(null);
                                    }
                                  }}
                                  disabled={
                                    !rescheduleDate || updatingId === booking.id
                                  }
                                  className="flex-1 bg-blue-600 text-white font-black text-[10px] h-10 rounded-xl"
                                >
                                  CONFIRMAR
                                </Button>
                              </div>
                            </PopoverContent>
                          </Popover>
                          <Button
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (
                                confirm(
                                  "Deseja realmente excluir esta reserva permanentemente?",
                                )
                              ) {
                                onDelete(booking.id, booking.is_order);
                              }
                            }}
                            className="bg-red-50 hover:bg-red-100 border-2 border-red-200 text-red-600 h-12 rounded-xl text-[9px] font-black uppercase shadow-sm flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Excluir
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto pb-10">
          <table className="w-full text-left border-separate border-spacing-y-3">
            <thead className="bg-[#0b2b24]">
              <tr className="text-[10px] font-extrabold uppercase text-white tracking-widest">
                <th className="p-5 w-14 text-center rounded-l-2xl">
                  <input
                    type="checkbox"
                    checked={
                      selectedIds.size === bookings.length &&
                      bookings.length > 0
                    }
                    onChange={toggleSelectAll}
                    className="w-5 h-5 border-emerald-800 bg-emerald-900 shadow-sm cursor-pointer accent-emerald-500 rounded-md"
                  />
                </th>
                <th className="p-5">Agenda / Operação</th>
                <th className="p-5">Identificação Cliente</th>
                <th className="p-5 text-center">Configuração</th>
                <th className="p-5 text-right">Financeiro TOTAL</th>
                <th className="p-5 text-center opacity-0 w-20 rounded-r-2xl">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="bg-transparent">
              {bookings.map((booking) => {
                const expanded = expandedId === booking.id;
                const isSelected = selectedIds.has(booking.id);
                const config = getStatusConfig(booking);
                const StatusIcon = config.icon;

                const bookingDate = parseSafeDate(
                  booking.visit_date || booking.created_at,
                );

                const itemChale = booking.order_items?.find((i: any) => {
                  const n = ((i.product_name || '') + ' ' + (i.product_id || '')).toLowerCase();
                  return n.includes('chalé') || n.includes('chale') || n.includes('hospedagem');
                });
                const chaleMeta: any = parseChaleMetadata(itemChale?.metadata);
                const chaleIds = itemChale
                  ? extractChaleIdsFromMetadata(chaleMeta, `${itemChale.product_name || ''} ${itemChale.product_id || ''}`)
                  : [];
                const chaleBadgeLabel = itemChale ? formatChaleIdsLabel(chaleIds.length > 0 ? chaleIds : [1], true) : null;
                const chaleAdults = itemChale ? Number(chaleMeta.adults || (chaleMeta.occupancy_type === 'individual' ? 1 : 2)) : 0;
                const chaleKids = itemChale ? Number(chaleMeta.children || 0) : 0;

                const childrenCount = Array.isArray(booking.children)
                  ? booking.children.length
                  : typeof booking.children === "number"
                    ? booking.children
                    : (chaleKids || 0);
                const adultsCount = (booking.adults || 0) || (chaleAdults || 0);
                const totalPeople = adultsCount + childrenCount;

                return (
                  <React.Fragment key={booking.id}>
                    <tr
                      onClick={() => {
                        const next = expanded ? null : booking.id;
                        setExpandedId(next);
                        if (next && onViewBooking) onViewBooking(booking.id, booking.confirmation_code);
                      }}
                      className={cn(
                        "group transition-all cursor-pointer duration-300 overflow-hidden",
                        isSelected
                          ? "bg-emerald-50/80"
                          : "bg-white hover:bg-slate-50",
                        expanded && "bg-slate-50 shadow-inner",
                      )}
                    >
                      <td className="p-5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={(e) => toggleSelect(booking.id, e)}
                          onChange={() => {}}
                          className="w-5 h-5 rounded-lg border-emerald-200 bg-white cursor-pointer accent-emerald-600"
                        />
                      </td>
                      <td className="p-5">
                        <div className="space-y-1 min-w-[130px]">
                          <div className="flex items-center gap-2">
                            <Calendar
                              className={cn(
                                "w-3.5 h-3.5",
                                isToday(bookingDate)
                                  ? "text-emerald-600"
                                  : "text-emerald-700/60",
                              )}
                            />
                            <span
                              className={cn(
                                "text-[15px] font-black uppercase tracking-tight",
                                isToday(bookingDate)
                                  ? "text-emerald-600"
                                  : "text-emerald-950",
                              )}
                            >
                              {format(bookingDate, "dd/MM/yyyy", {
                                locale: ptBR,
                              })}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-emerald-800 uppercase tracking-widest pl-6">
                              {format(bookingDate, "EEEE", { locale: ptBR })}
                            </span>
                          </div>
                          <div className="pl-5 pt-1">
                            <div
                              className={cn(
                                "flex items-center gap-1.5 font-extrabold uppercase text-[8px] tracking-wider w-fit px-2 py-0.5 rounded-md border shadow-sm",
                                config.bgColor,
                                config.color,
                                config.borderColor,
                              )}
                            >
                              <StatusIcon className="w-2.5 h-2.5" />
                              <span>{config.label}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-5">
                        <div className="flex flex-col gap-0.5">
                          {editingCustomerId === booking.id ? (
                             <div className="flex items-center gap-2 mb-1" onClick={e => e.stopPropagation()}>
                                <input
                                  type="text"
                                  value={customerEditData.name}
                                  onChange={e => setCustomerEditData(prev => ({ ...prev, name: e.target.value }))}
                                  className="w-full h-8 text-[11px] font-black uppercase rounded-lg border-2 border-emerald-200 px-2 focus:border-emerald-500 focus:outline-none"
                                  placeholder="Nome"
                                />
                             </div>
                          ) : (
                             <div className="flex items-center gap-2 group/edit">
                                <span className="font-extrabold text-lg text-emerald-950 uppercase tracking-tight leading-tight group-hover:text-emerald-600 transition-colors">
                                  {booking.name ||
                                    (booking as any).customer_name ||
                                    "CLIENTE GERAL"}
                                </span>
                                {onUpdateCustomer && (
                                   <button 
                                     onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingCustomerId(booking.id);
                                        setCustomerEditData({ 
                                          name: booking.name || (booking as any).customer_name || '', 
                                          phone: booking.customer_phone || (booking as any).phone || '', 
                                          cpf: booking.customer_cpf || (booking as any).cpf || '' 
                                        });
                                     }}
                                     className="opacity-0 group-hover/edit:opacity-100 p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-all"
                                   >
                                     <Pencil className="w-3.5 h-3.5" />
                                   </button>
                                )}
                             </div>
                          )}
                          
                          {(booking.customer_cpf || booking.customer_phone || editingCustomerId === booking.id) && (
                            <div className="flex flex-wrap gap-2 mt-1">
                              {editingCustomerId === booking.id ? (
                                <div className="flex items-center gap-2 w-full" onClick={e => e.stopPropagation()}>
                                  <input
                                    type="text"
                                    value={customerEditData.cpf}
                                    onChange={e => {
                                      let val = e.target.value.replace(/\D/g, '');
                                      if (val.length > 11) val = val.slice(0, 11);
                                      if (val.length > 9) val = val.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
                                      else if (val.length > 6) val = val.replace(/(\d{3})(\d{3})(\d{3})/, "$1.$2.$3");
                                      else if (val.length > 3) val = val.replace(/(\d{3})(\d{3})/, "$1.$2");
                                      setCustomerEditData(prev => ({ ...prev, cpf: val }));
                                    }}
                                    className="w-24 h-7 text-[9px] font-black uppercase rounded-lg border-2 border-slate-200 px-2"
                                    placeholder="CPF"
                                  />
                                  <input
                                    type="text"
                                    value={customerEditData.phone}
                                    onChange={e => {
                                      let val = e.target.value.replace(/\D/g, '');
                                      if (val.length > 11) val = val.slice(0, 11);
                                      if (val.length > 10) val = val.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
                                      else if (val.length > 6) val = val.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
                                      else if (val.length > 2) val = val.replace(/(\d{2})(\d{0,5})/, "($1) $2");
                                      setCustomerEditData(prev => ({ ...prev, phone: val }));
                                    }}
                                    className="w-28 h-7 text-[9px] font-black uppercase rounded-lg border-2 border-blue-200 px-2"
                                    placeholder="WhatsApp"
                                  />
                                  <div className="flex ml-auto gap-1">
                                    <button
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        if (onUpdateCustomer) {
                                           const success = await onUpdateCustomer(booking.id, customerEditData, booking.is_order);
                                           if (success) setEditingCustomerId(null);
                                        }
                                      }}
                                      className="h-7 w-7 bg-emerald-500 text-white rounded-lg flex items-center justify-center hover:bg-emerald-600"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingCustomerId(null);
                                      }}
                                      className="h-7 w-7 bg-slate-200 text-slate-600 rounded-lg flex items-center justify-center hover:bg-slate-300"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  {booking.customer_cpf && (
                                    <span className="text-[9px] font-black px-1.5 py-0.5 bg-slate-50 border border-slate-200 text-slate-500 rounded shadow-xs uppercase tracking-tighter">
                                      CPF: {booking.customer_cpf}
                                    </span>
                                  )}
                                  {booking.customer_phone && (
                                    <span className="text-[9px] font-black px-1.5 py-0.5 bg-blue-50 border border-blue-100 text-blue-500 rounded shadow-xs uppercase tracking-tighter flex items-center gap-1">
                                      <Phone className="w-2.5 h-2.5" />{" "}
                                      {booking.customer_phone}
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                             {chaleBadgeLabel && (
                               <span className="bg-amber-100 text-amber-950 border border-amber-300 text-[9px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                                 <Home className="w-3 h-3 text-amber-700" /> {chaleBadgeLabel}
                               </span>
                             )}
                             {booking.is_associado && (
                               <Badge className="bg-amber-100 text-amber-700 border-none text-[8px] font-black uppercase px-2 h-4 rounded-full">
                                 Sócio
                               </Badge>
                             )}
                           </div>
                        </div>
                      </td>
                      <td className="p-5 text-center">
                        <div className="flex items-center justify-center gap-3">
                          <div className="inline-flex flex-col items-center justify-center bg-emerald-50 border-2 border-emerald-300 w-20 h-20 rounded-2xl shadow-sm group-hover:border-emerald-500 group-hover:scale-105 transition-all">
                            <Users className="w-5 h-5 text-emerald-700 mb-1" />
                            <span className="text-3xl font-black text-emerald-950 leading-none">
                              {totalPeople}
                            </span>
                            <span className="text-[8px] font-black text-emerald-700 uppercase tracking-widest mt-1">
                              Pessoas
                            </span>
                          </div>
                          
                          <div className="flex flex-col gap-1.5 justify-center max-w-[40px]">
                            {chaleBadgeLabel && (
                              <div className="bg-amber-100 text-amber-900 p-1.5 rounded-md border border-amber-300 flex items-center justify-center" title={`Hospedagem em ${chaleBadgeLabel}`}>
                                <Home className="w-3 h-3 text-amber-700" />
                              </div>
                            )}
                            {booking.order_items?.some(i => {
                               const n = ((i.product_name || '') + ' ' + (i.product_id || '')).toLowerCase();
                               return n.includes('quiosque') || n.includes('camping');
                            }) && (
                              <div className="bg-emerald-100 text-emerald-700 p-1.5 rounded-md border border-emerald-200" title="Possui Quiosque/Camping">
                                <Tent className="w-3 h-3" />
                              </div>
                            )}
                            {booking.order_items?.some(i => {
                               const n = ((i.product_name || '') + ' ' + (i.product_id || '')).toLowerCase();
                               return n.includes('quad') || n.includes('passeio');
                            }) && (
                              <div className="bg-blue-100 text-blue-700 p-1.5 rounded-md border border-blue-200" title="Possui Quadriciclo">
                                <Bike className="w-3 h-3" />
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-5 text-right">
                        {(() => {
                          const isPaid = ['paid', 'pago', 'confirmed', 'checked-in'].includes((booking.status || '').toLowerCase());
                          const counterItems = (booking.order_items || []).filter((i: any) => 
                            (i.product_id || i.product_name || '').toLowerCase().includes('balcão') || 
                            (i.product_id || i.product_name || '').toLowerCase().includes('balcao')
                          );
                          const counterQty = counterItems.reduce((acc: number, i: any) => acc + (i.quantity || 1), 0);
                          const counterTotal = counterQty * 50;
                          const paidItemsGross = (booking.order_items || []).filter((i: any) => (i.unit_price || 0) > 0).reduce((acc: number, i: any) => acc + ((i.unit_price || 0) * (i.quantity || 1)), 0);
                          const gross = paidItemsGross || (booking.total_amount ? booking.total_amount / 0.90 : 0);
                          const balcaoTotal = (!isPaid ? gross : 0) + counterTotal;

                          return (
                            <div className="flex flex-col items-end gap-0.5">
                              {!isPaid && balcaoTotal > 0 && (
                                <span className="text-[10px] font-black text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md uppercase tracking-tight">
                                  Balcão: {formatCurrency(balcaoTotal)}
                                </span>
                              )}
                              <span className="text-xl font-extrabold text-emerald-700 tracking-tighter">
                                {formatCurrency(booking.total_amount)}
                              </span>
                              <span className="text-[8px] font-black uppercase tracking-widest text-emerald-600">
                                {isPaid ? "Pago (10% OFF)" : "Online (10% OFF)"}
                              </span>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="p-5 text-center">
                        <Button
                          size="icon"
                          variant="ghost"
                          className={cn(
                            "h-12 w-12 rounded-2xl transition-all duration-300 border-2",
                            expanded
                              ? "bg-emerald-900 text-white border-emerald-950 rotate-180 shadow-lg"
                              : "text-emerald-700 border-emerald-100 hover:bg-emerald-600 hover:text-white hover:border-emerald-600",
                          )}
                        >
                          <ChevronDown className="w-6 h-6" />
                        </Button>
                      </td>
                    </tr>

                    {expanded && (
                      <tr className="border-x-4 border-slate-200">
                        <td
                          colSpan={6}
                          className="p-0 bg-slate-50/50 border-y-4 border-slate-200 shadow-2xl rounded-b-3xl"
                        >
                          <div className="p-6 space-y-6 animate-in slide-in-from-top-4 duration-500">
                            <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-200">
                              <BookingDetail
                                booking={booking}
                                onRemoveReceipt={onRemoveReceipt}
                                onRefresh={onRefresh}
                              />
                            </div>

                            <div className="flex flex-col gap-6 w-full">
                              {/* Ações Rápidas - Ocupa 100% da largura em uma linha */}
                              <div className="w-full space-y-6">
                                <div className="bg-white p-6 md:p-8 rounded-[2rem] shadow-xl border border-slate-200 flex flex-col justify-between space-y-8 relative overflow-hidden group">
                                  <div className="relative z-10 space-y-6">
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-emerald-50 pb-4">
                                      <div className="flex items-center gap-3">
                                        <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-100 text-emerald-600">
                                          <CalendarClock className="w-5 h-5" />
                                        </div>
                                        <div>
                                          <h4 className="text-[8px] font-black uppercase text-emerald-700/60 tracking-widest text-[#064e3b]">
                                            Ações Rápidas
                                          </h4>
                                          <p className="text-base font-extrabold text-emerald-950">
                                            Controle de Reserva
                                          </p>
                                        </div>
                                      </div>

                                      {onFileUpload && (
                                        <div className="flex items-center gap-2">
                                          <input
                                            type="file"
                                            id={`upload-${booking.id}`}
                                            className="hidden"
                                            onChange={(e) => {
                                              if (e.target.files)
                                                onFileUpload(
                                                  e.target.files[0],
                                                  booking.id,
                                                  !!booking.is_order,
                                                );
                                            }}
                                          />
                                          {booking.receipt_url ? (
                                            <>
                                              <a
                                                href={booking.receipt_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-2 px-4 py-3 bg-emerald-600 border-2 border-emerald-700 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-sm hover:bg-emerald-700 transition-all"
                                              >
                                                <FileCheck className="w-4 h-4" />{" "}
                                                VER
                                              </a>
                                              <label
                                                htmlFor={`upload-${booking.id}`}
                                                className="flex items-center gap-2 px-4 py-3 bg-white border-2 border-dashed border-emerald-200 text-emerald-800 rounded-2xl cursor-pointer font-black text-[10px] uppercase tracking-widest hover:bg-emerald-50 transition-all"
                                              >
                                                {isUploading ? (
                                                  <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                  <Upload className="w-4 h-4" />
                                                )}
                                                SUBSTITUIR
                                              </label>
                                            </>
                                          ) : (
                                            <label
                                              htmlFor={`upload-${booking.id}`}
                                              className={cn(
                                                "flex items-center gap-3 px-6 py-3 rounded-2xl cursor-pointer transition-all duration-300 font-black text-[10px] uppercase tracking-widest shadow-sm hover:shadow-md hover:scale-[1.02] active:scale-[0.98]",
                                                "bg-white border-2 border-dashed border-emerald-200 text-emerald-800 hover:bg-emerald-50 hover:border-emerald-400",
                                              )}
                                            >
                                              {isUploading ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                              ) : (
                                                <Upload className="w-4 h-4" />
                                              )}
                                              ANEXAR COMPROVANTE
                                            </label>
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-3 pt-2">
                                      {onGeneratePayment &&
                                        ![
                                          "paid",
                                          "pago",
                                          "checked-in",
                                          "cancelled",
                                          "cancelado",
                                        ].includes(
                                          booking.status?.toLowerCase() || "",
                                        ) && (
                                          <Button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onGeneratePayment(
                                                booking.id,
                                                !!booking.is_order,
                                              );
                                            }}
                                            className="bg-amber-100 text-amber-900 border-b-4 border-amber-300 hover:border-b-0 hover:translate-y-[2px] hover:bg-amber-500 hover:text-white shadow-md transition-all duration-300 font-black uppercase text-[9px] md:text-[10px] h-14 md:h-16 rounded-2xl flex flex-col items-center justify-center gap-1 w-full p-0"
                                          >
                                            <QrCode className="w-4 h-4 md:w-5 md:h-5" />
                                            <span>PIX</span>
                                          </Button>
                                        )}
                                      {onSyncPayment &&
                                        [
                                          "pending",
                                          "awaiting_payment",
                                          "aguardando pgto",
                                          "waiting_local",
                                          "waiting_confirmation",
                                          "waiting_local_payment",
                                          "waiting_local_confirmation",
                                        ].includes(
                                          booking.status?.toLowerCase() || "",
                                        ) && (
                                          <Button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onSyncPayment(booking.id);
                                            }}
                                            className="bg-blue-100 text-blue-900 border-b-4 border-blue-300 hover:border-b-0 hover:translate-y-[2px] hover:bg-blue-600 hover:text-white shadow-md transition-all duration-300 font-black uppercase text-[9px] md:text-[10px] h-14 md:h-16 rounded-2xl flex flex-col items-center justify-center gap-1 w-full p-0"
                                            disabled={updatingId === booking.id}
                                          >
                                            <RotateCcw
                                              className={cn(
                                                "w-4 h-4 md:w-5 md:h-5",
                                                updatingId === booking.id &&
                                                  "animate-spin",
                                              )}
                                            />
                                            <span>SINC ASAAS</span>
                                          </Button>
                                        )}
                                      <Button
                                        onClick={() =>
                                          onStatusChange(
                                            booking.id,
                                            "paid",
                                            booking.is_order,
                                          )
                                        }
                                        disabled={
                                          booking.status === "paid" ||
                                          updatingId === booking.id
                                        }
                                        className="bg-emerald-600 text-white border-b-4 border-emerald-900 hover:border-b-0 hover:translate-y-[2px] hover:bg-emerald-700 disabled:opacity-40 shadow-md transition-all duration-300 font-black uppercase text-[9px] md:text-[10px] h-14 md:h-16 rounded-2xl flex flex-col items-center justify-center gap-1 w-full p-0"
                                      >
                                        <CheckCircle className="w-4 h-4 md:w-5 md:h-5" />
                                        <span>PAGO OK</span>
                                      </Button>
                                      <Button
                                        onClick={() =>
                                          onStatusChange(
                                            booking.id,
                                            "checked-in",
                                            booking.is_order,
                                          )
                                        }
                                        className={cn(
                                          "transition-all duration-300 font-black uppercase text-[9px] md:text-[10px] h-14 md:h-16 rounded-2xl flex flex-col items-center justify-center gap-1 w-full p-0 border-b-4 hover:border-b-0 hover:translate-y-[2px] shadow-md",
                                          booking.status === "checked-in"
                                            ? "bg-emerald-900 text-white border-emerald-950 shadow-inner"
                                            : "bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-800 hover:text-white",
                                        )}
                                      >
                                        <UserCheck className="w-4 h-4 md:w-5 md:h-5" />
                                        <span>CHECK-IN</span>
                                      </Button>
                                      <Popover>
                                        <PopoverTrigger asChild>
                                          <Button
                                            className={cn(
                                              "transition-all duration-300 font-black uppercase text-[9px] md:text-[10px] h-14 md:h-16 rounded-2xl flex flex-col items-center justify-center gap-1 w-full p-0 shadow-md border-b-4 hover:border-b-0 hover:translate-y-[2px]",
                                              rescheduleId === booking.id
                                                ? "bg-blue-600 text-white border-blue-800 shadow-inner"
                                                : "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-600 hover:text-white hover:border-blue-800",
                                            )}
                                          >
                                            <CalendarRange className="w-4 h-4 md:w-5 md:h-5" />
                                            <span>REAGENDAR</span>
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent
                                          className="w-auto p-0 rounded-3xl border-2 border-blue-100 shadow-2xl overflow-hidden"
                                          align="end"
                                        >
                                          <div className="bg-blue-50 p-4 border-b border-blue-100">
                                            <p className="text-[10px] font-black text-blue-700 uppercase tracking-widest">
                                              Nova Data da Visita
                                            </p>
                                          </div>
                                          <CalendarUI
                                            mode="single"
                                            locale={ptBR}
                                            selected={
                                              rescheduleDate
                                                ? parseISO(rescheduleDate)
                                                : undefined
                                            }
                                            onSelect={(date) =>
                                              setRescheduleDate(
                                                date
                                                  ? format(date, "yyyy-MM-dd")
                                                  : "",
                                              )
                                            }
                                            initialFocus
                                            className="p-3"
                                            disabled={(date) => {
                                              const isChaleBooking = Array.isArray(booking.order_items) && booking.order_items.some((it: any) => {
                                                const p = String(it?.product_id || it?.product_name || '').toLowerCase();
                                                return p.includes('chalé') || p.includes('chale') || p.includes('hospedagem');
                                              });
                                              if (isChaleBooking) {
                                                return isBefore(date, startOfDay(new Date()));
                                              }
                                              return isAllowedDay ? (!isAllowedDay(date) || isBefore(date, startOfDay(new Date()))) : isBefore(date, startOfDay(new Date()));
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
                                          <div className="p-4 bg-white flex gap-2">
                                            <Button
                                              onClick={() => {
                                                if (rescheduleDate) {
                                                  onReschedule(
                                                    booking.id,
                                                    rescheduleDate,
                                                    booking.is_order,
                                                  );
                                                  setRescheduleId(null);
                                                }
                                              }}
                                              disabled={
                                                !rescheduleDate ||
                                                updatingId === booking.id
                                              }
                                              className="flex-1 bg-blue-600 text-white font-black text-[10px] h-10 rounded-xl"
                                            >
                                              CONFIRMAR
                                            </Button>
                                          </div>
                                        </PopoverContent>
                                      </Popover>
                                      <Button
                                        onClick={() =>
                                          onStatusChange(
                                            booking.id,
                                            "cancelled",
                                            booking.is_order,
                                          )
                                        }
                                        className="bg-red-100 text-red-900 border-b-4 border-red-300 hover:border-b-0 hover:translate-y-[2px] hover:bg-red-600 hover:text-white shadow-md transition-all duration-300 font-black uppercase text-[9px] md:text-[10px] h-14 md:h-16 rounded-2xl flex flex-col items-center justify-center gap-1 w-full p-0"
                                      >
                                        <XCircle className="w-4 h-4 md:w-5 md:h-5" />
                                        <span>CANCELAR</span>
                                      </Button>
                                      {onConvertToCredit && (
                                        <Button
                                          onClick={() =>
                                            onConvertToCredit(booking)
                                          }
                                          className="bg-purple-100 text-purple-900 border-b-4 border-purple-300 hover:border-b-0 hover:translate-y-[2px] hover:bg-purple-600 hover:text-white shadow-md transition-all duration-300 font-black uppercase text-[9px] md:text-[10px] h-14 md:h-16 rounded-2xl flex flex-col items-center justify-center gap-1 w-full p-0"
                                        >
                                          <Wallet className="w-4 h-4 md:w-5 md:h-5" />
                                          <span>CRÉDITO</span>
                                        </Button>
                                      )}
                                        <Button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const phone = String((booking as any).customer_phone || (booking as any).phone || "").replace(/\D/g, "");
                                            const code = (booking as any).id ? String((booking as any).id).replace(/-/g, '').slice(0, 8).toUpperCase() : "";
                                            const itemsList = booking.order_items?.map((item: any) => {
                                               const unitPrice = item.unit_price ?? (item.total_price / (item.quantity || 1));
                                               const displayName = formatProductDisplayName(item.product_id, unitPrice, item.product_name);
                                               let displayForMsg = displayName;
                                               if (displayName.toLowerCase().includes('criança') || displayName.toLowerCase().includes('crianca')) {
                                                 displayForMsg = 'Crianca (ate 11 anos - Gratis)';
                                               }
                                               return `* ${item.quantity}x ${displayForMsg}`;
                                             }).join('\n') || "";
                                            const dateStr = formatSafeDate(booking.visit_date || booking.created_at, "dd/MM/yyyy", { locale: ptBR });
                                            
                                            setShareData({ booking, phone, dateStr, itemsList, code });
                                            setShareDialogOpen(true);
                                          }}
                                          className={cn(
                                            "relative shadow-md transition-all duration-300 font-black uppercase text-[9px] md:text-[10px] h-14 md:h-16 rounded-2xl flex flex-col items-center justify-center gap-1 w-full p-0 border-b-4 hover:border-b-0 hover:translate-y-[2px]",
                                            booking.voucher_accessed_at
                                              ? "bg-sky-50 text-sky-900 border-sky-400 hover:bg-sky-600 hover:text-white"
                                              : booking.last_voucher_sent_at
                                                ? "bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-600 hover:text-white"
                                                : "bg-indigo-100 text-indigo-900 border-indigo-300 hover:bg-indigo-600 hover:text-white"
                                          )}
                                        >
                                          <FileCheck className="w-4 h-4 md:w-5 md:h-5" />
                                          <span>{booking.voucher_accessed_at ? "ACESSADO" : booking.last_voucher_sent_at ? "REENVIAR" : "VOUCHER"}</span>
                                          {booking.voucher_accessed_at ? (
                                            <div
                                              className="absolute -top-1 -right-1 bg-sky-600 text-white text-[7px] px-2 py-0.5 rounded-full border border-white shadow-sm font-black"
                                              title={`Cliente acessou em ${formatSafeDate(booking.voucher_accessed_at, "dd/MM HH:mm", { locale: ptBR })} (${booking.voucher_access_count || 1}x)`}
                                            >
                                              VISTO {booking.voucher_access_count && booking.voucher_access_count > 1 ? `${booking.voucher_access_count}x` : ''}
                                            </div>
                                          ) : booking.last_voucher_sent_at ? (
                                            <div className="absolute -top-1 -right-1 bg-emerald-600 text-white text-[7px] px-2 py-0.5 rounded-full border border-white shadow-sm font-black">
                                              ENVIADO
                                            </div>
                                          ) : null}
                                        </Button>

                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Notas Internas - Ocupa 100% da largura logo abaixo */}
                              <div className="w-full bg-[#0b2b24] text-white p-6 md:p-8 rounded-[2rem] shadow-xl border border-emerald-900 flex flex-col space-y-4 relative overflow-hidden group">
                                <div className="absolute inset-0 bg-emerald-800/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                <div className="relative z-10">
                                  <div className="flex items-center gap-2 mb-4">
                                    <StickyNote className="w-5 h-5 text-emerald-500" />
                                    <p className="text-[10px] md:text-xs font-black uppercase tracking-widest text-[#a7f3d0]">
                                      Notas Internas Gerais
                                    </p>
                                  </div>

                                  {editingNoteId === booking.id ? (
                                    <div className="space-y-4">
                                      <Textarea
                                        value={noteText}
                                        onChange={(e) =>
                                          setNoteText(e.target.value)
                                        }
                                        className="rounded-2xl border-white/20 min-h-[80px] text-xs p-4 bg-black/20 text-white placeholder:text-white/30 focus:border-emerald-500 focus:ring-emerald-500/20"
                                        placeholder="Digite aqui anotações, detalhes de reagendamentos ou avisos importantes..."
                                      />
                                      <div className="flex gap-3">
                                        <Button
                                          onClick={() => {
                                            onAddNote(
                                              booking.id,
                                              noteText,
                                              booking.is_order,
                                            );
                                            setEditingNoteId(null);
                                          }}
                                          className="px-8 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-black text-[10px] h-10 rounded-xl uppercase tracking-wider"
                                        >
                                          SALVAR NOTA
                                        </Button>
                                        <Button
                                          onClick={() => setEditingNoteId(null)}
                                          variant="ghost"
                                          className="text-[10px] text-white/50 hover:text-white/80 hover:bg-white/10 h-10 rounded-xl font-bold uppercase tracking-wider"
                                        >
                                          CANCELAR
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div
                                      onClick={() => {
                                        setEditingNoteId(booking.id);
                                        setNoteText(booking.notes || "");
                                      }}
                                      className="cursor-pointer min-h-[60px] p-4 rounded-2xl border-2 border-dashed border-white/10 flex items-center justify-center transition-all hover:bg-white/5 hover:border-emerald-500/50"
                                    >
                                      {booking.notes ? (
                                        <p className="text-sm font-medium text-emerald-50 italic leading-relaxed w-full">
                                          "{booking.notes}"
                                        </p>
                                      ) : (
                                        <div className="flex items-center gap-2 text-white/30">
                                          <Plus className="w-4 h-4" />
                                          <span className="text-[10px] font-black uppercase tracking-wider">
                                            Adicionar anotação
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {shareData && (
        <VoucherShareDialog
          open={shareDialogOpen}
          onOpenChange={(open) => {
            setShareDialogOpen(open);
            if (!open) {
              setShareData(null);
            }
          }}
          booking={shareData.booking}
          phone={shareData.phone}
          dateStr={shareData.dateStr}
          itemsList={shareData.itemsList}
          code={shareData.code}
          onRefresh={onRefresh}
        />
      )}
    </div>
  );
}