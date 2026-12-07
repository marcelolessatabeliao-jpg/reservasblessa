import React, { useState, useEffect, useMemo } from 'react';
import { addDays, format, isToday, parseISO, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  Users, 
  Bike, 
  Tent, 
  CalendarCheck, 
  AlertTriangle,
  HelpCircle,
  CheckCircle2,
  Calendar as CalendarIcon,
  Home,
  ExternalLink,
  Ban,
  Plus,
  X
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { cn } from "@/lib/utils";
import { KIOSKS } from '@/lib/admin-constants';
import { getParkClosedDates, saveParkClosedDates } from '@/lib/booking-service';
import { extractChaleDetailsFromOrder, parseChaleMetadata, extractChaleIdsFromMetadata } from '@/lib/chale-voucher-utils';

interface AdminDashboardTabProps {
  targetDate: Date;
  setTargetDate: (date: Date) => void;
  kioskReservations: any[];
  quadReservations: any[];
  bookings: any[];
  orders: any[];
  isAllowedDay: (date: Date) => boolean;
  isHoliday: (date: Date) => boolean;
  totalQuads?: number;
  onBookingClick?: (id: string) => void;
}

export function AdminDashboardTab({
  targetDate,
  setTargetDate,
  kioskReservations,
  quadReservations,
  bookings,
  orders,
  isAllowedDay,
  isHoliday,
  totalQuads = 3,
  onBookingClick
}: AdminDashboardTabProps) {
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [newClosedDate, setNewClosedDate] = useState<string>('');

  const targetDateStr = format(targetDate, 'yyyy-MM-dd');
  const isClosed = blockedDates.includes(targetDateStr);

  // Extrai todas as reservas ativas de Chalés (pedidos online + reservas locais) mapeadas por data (yyyy-MM-dd)
  const { chalesByDate, upcomingChaleDates } = useMemo(() => {
    type ChaleDayEntry = {
      id: string;
      orderId?: string;
      chaleId: number;
      guestName: string;
      checkInDate: string;
      checkOutDate: string;
      status: string;
      packageTitle?: string;
    };

    const byDate: Record<string, ChaleDayEntry[]> = {};
    const seenKeys = new Set<string>();

    const addEntryToDates = (entry: ChaleDayEntry) => {
      const inStr = (entry.checkInDate || '').split('T')[0];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(inStr)) return;
      const outRaw = (entry.checkOutDate || '').split('T')[0];
      const outStr = /^\d{4}-\d{2}-\d{2}$/.test(outRaw) ? outRaw : inStr;

      try {
        const inD = parseISO(inStr);
        const outD = parseISO(outStr);
        let curr = new Date(inD);
        let safety = 0;
        do {
          const dStr = format(curr, 'yyyy-MM-dd');
          const dedupKey = `${dStr}_${entry.chaleId}_${(entry.orderId || entry.id || entry.guestName).toLowerCase()}`;
          if (!seenKeys.has(dedupKey)) {
            seenKeys.add(dedupKey);
            if (!byDate[dStr]) byDate[dStr] = [];
            byDate[dStr].push(entry);
          }
          curr = addDays(curr, 1);
          safety += 1;
        } while (curr < outD && safety < 31);
      } catch {
        // Ignora data inválida
      }
    };

    const allSourceOrders = [...(orders || []), ...(bookings || [])];
    const processedOrderIds = new Set<string>();

    for (const o of allSourceOrders) {
      if (!o) continue;
      const st = String(o.status || '').toLowerCase();
      if (st === 'cancelled' || st === 'canceled' || st === 'refunded' || st === 'expired') continue;
      const oid = String(o.id || '');
      if (oid && processedOrderIds.has(oid)) continue;

      const parsed = extractChaleDetailsFromOrder(o);
      if (parsed && parsed.checkInDateStr) {
        if (oid) processedOrderIds.add(oid);
        const chaleIds = parsed.chaleIds && parsed.chaleIds.length > 0 ? parsed.chaleIds : [1];
        chaleIds.forEach((cid) => {
          addEntryToDates({
            id: `${oid || o.customer_name || o.name || 'chale'}-${cid}`,
            orderId: oid || undefined,
            chaleId: Number(cid),
            guestName: o.customer_name || o.name || 'Hóspede',
            checkInDate: parsed.checkInDateStr,
            checkOutDate: parsed.checkOutDateStr || parsed.checkInDateStr,
            status: st,
            packageTitle: parsed.packageTitle,
          });
        });
        continue;
      }

      // Fallback para pedidos com item de chalé sem parser completo
      const items = Array.isArray(o.order_items) ? o.order_items : [];
      items.forEach((item: any) => {
        const txt = `${item.product_name || ''} ${item.product_id || ''}`.toLowerCase();
        if (!txt.includes('chal')) return;
        const meta = parseChaleMetadata(item.metadata);
        const cIds = extractChaleIdsFromMetadata(meta, `${item.product_name || ''} ${item.product_id || ''}`);
        const checkIn = meta.check_in_date || o.visit_date || '';
        const checkOut = meta.check_out_date || checkIn;
        if (!checkIn) return;
        if (oid) processedOrderIds.add(oid);
        (cIds.length > 0 ? cIds : [1]).forEach((cid) => {
          addEntryToDates({
            id: `${oid || item.id}-${cid}`,
            orderId: oid || undefined,
            chaleId: Number(cid),
            guestName: o.customer_name || o.name || 'Hóspede',
            checkInDate: String(checkIn).split('T')[0],
            checkOutDate: String(checkOut).split('T')[0],
            status: st,
            packageTitle: item.product_name,
          });
        });
      });
    }

    // Reservas manuais de chalés salvas localmente no painel
    try {
      const savedLocal = localStorage.getItem('lessa_admin_chale_reservations_v2');
      if (savedLocal) {
        const parsedLocal = JSON.parse(savedLocal);
        if (Array.isArray(parsedLocal)) {
          parsedLocal.forEach((r: any) => {
            if (!r || r.status === 'cancelled' || !r.checkInDate) return;
            addEntryToDates({
              id: String(r.id || `local-${r.chaleId}-${r.checkInDate}`),
              orderId: r.orderId,
              chaleId: Number(r.chaleId) || 1,
              guestName: r.guestName || 'Hóspede',
              checkInDate: String(r.checkInDate).split('T')[0],
              checkOutDate: String(r.checkOutDate || r.checkInDate).split('T')[0],
              status: String(r.status || 'pending').toLowerCase(),
              packageTitle: r.packageTitle,
            });
          });
        }
      }
    } catch {}

    // Ordenar chalés dentro de cada dia pelo número do chalé
    Object.keys(byDate).forEach((d) => {
      byDate[d].sort((a, b) => a.chaleId - b.chaleId);
    });

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const upcoming = Object.keys(byDate)
      .filter((d) => d >= todayStr)
      .sort()
      .map((dateStr) => ({
        dateStr,
        entries: byDate[dateStr],
      }));

    return { chalesByDate: byDate, upcomingChaleDates: upcoming };
  }, [orders, bookings]);

  const dayChales = chalesByDate[targetDateStr] || [];

  const handleOpenChaleReservation = (entry: {
    orderId?: string;
    guestName: string;
    checkInDate: string;
    chaleId: number;
  }) => {
    const payload = {
      search: entry.guestName,
      date: entry.checkInDate,
      bookingId: entry.orderId,
      chaleId: entry.chaleId,
      openVoucher: true,
    };
    try {
      sessionStorage.setItem('admin_pending_chale_focus', JSON.stringify(payload));
    } catch {}
    window.dispatchEvent(new CustomEvent('admin:navigate-tab', { detail: { tab: 'chales' } }));
    window.dispatchEvent(new CustomEvent('admin:filter-chales', { detail: payload }));
  };

  useEffect(() => {
    getParkClosedDates().then(val => {
      if (Array.isArray(val)) setBlockedDates(val);
    });
  }, []);

  const toggleIsClosed = async () => {
    setIsUpdatingStatus(true);
    let newBlockedDates = [...blockedDates];
    
    if (isClosed) {
      newBlockedDates = newBlockedDates.filter(d => d !== targetDateStr);
    } else {
      newBlockedDates.push(targetDateStr);
    }
    
    const sorted = Array.from(new Set(newBlockedDates)).sort();
    await saveParkClosedDates(sorted);
    setBlockedDates(sorted);
    setIsUpdatingStatus(false);
  };

  const handleAddClosedDate = async () => {
    if (!newClosedDate || !/^\d{4}-\d{2}-\d{2}$/.test(newClosedDate)) return;
    if (blockedDates.includes(newClosedDate)) {
      setNewClosedDate('');
      return;
    }
    setIsUpdatingStatus(true);
    const next = Array.from(new Set([...blockedDates, newClosedDate])).sort();
    await saveParkClosedDates(next);
    setBlockedDates(next);
    setNewClosedDate('');
    setIsUpdatingStatus(false);
  };

  const handleRemoveClosedDate = async (dateStrToRemove: string) => {
    setIsUpdatingStatus(true);
    const next = blockedDates.filter((d) => d !== dateStrToRemove);
    await saveParkClosedDates(next);
    setBlockedDates(next);
    setIsUpdatingStatus(false);
  };
  
  const matchDate = (d1: any, d2: any) => {
    if (!d1 || !d2) return false;
    const s1 = typeof d1 === 'string' ? d1.split('T')[0] : format(d1, 'yyyy-MM-dd');
    const s2 = typeof d2 === 'string' ? d2.split('T')[0] : format(d2, 'yyyy-MM-dd');
    return s1 === s2;
  };

  const dayKiosks = (kioskReservations || []).filter(r => {
    try {
      const d = typeof r.reservation_date === 'string' ? r.reservation_date.split('T')[0] : format(r.reservation_date, 'yyyy-MM-dd');
      return matchDate(d, targetDate);
    } catch { return false; }
  });
  
  const dayQuads = (quadReservations || []).filter(r => {
    try {
      const d = typeof r.reservation_date === 'string' ? r.reservation_date.split('T')[0] : format(r.reservation_date, 'yyyy-MM-dd');
      return matchDate(d, targetDate);
    } catch { return false; }
  });

  const dayBookings = bookings.filter(b => 
    matchDate(b.visit_date, targetDate) && 
    ['paid', 'pago', 'confirmed', 'checked-in', 'completed'].includes((b.status || '').toLowerCase())
  );

  // Add virtual items from bookings to visual map
  dayBookings.forEach(b => {
    const bItems = b.order_items || [];
    
    bItems.forEach((item: any) => {
      const pNameLower = (item.product_name || '').toLowerCase();
      if (pNameLower.includes('quiosque') || pNameLower.includes('camping')) {
         const kioskIdMatch = pNameLower.match(/quiosque\s*(\d+)/i);
         const kId = kioskIdMatch ? parseInt(kioskIdMatch[1], 10) : (pNameLower.includes('maior') ? 1 : (pNameLower.includes('familiar') ? 'FAMILIAR' : 'MENOR'));

          // Only add virtual item if no REAL reservation exists for this order item
          if (!dayKiosks.some(dk => dk.order_item_id === item.id || (dk.order_id === b.id && (dk.kiosk_id === kId || dk.kiosk_id === 'MENOR' || dk.kiosk_id === 'FAMILIAR')))) {
            dayKiosks.push({
               id: b.id + '-' + item.id,
               kiosk_id: kId,
               customer_name: b.customer_name || b.name || 'Cliente',
               reservation_date: b.visit_date,
               status: b.status,
               order_item_id: item.id,
               order_id: b.id
            });
          }
      }
    });
    
    const quadKeywords = ['quadri', 'passeio', 'quadriciclo'];
    const quadItems = bItems.filter((i: any) => quadKeywords.some(k => (i.product_name || '').toLowerCase().includes(k)));
    
    quadItems.forEach((qi: any) => {
       const qiId = b.id + '-' + qi.id;
       const pName = (qi.product_name || '').toLowerCase();
       let qType = 'individual';
       if (pName.includes('dupla')) qType = 'dupla';
       else if (pName.includes('crian')) qType = 'adulto-crianca';
       
       if (!dayQuads.some(dq => dq.order_item_id === qi.id || dq.id === qiId)) {
          dayQuads.push({
             id: qiId,
             customer_name: b.customer_name || b.name || 'Cliente',
             reservation_date: b.visit_date,
             time_slot: qi.metadata?.time || b.quad_time_slot || '10:30',
             quantity: qi.quantity || 1,
             status: b.status,
             order_item_id: qi.id,
             quad_type: qType
          });
       }
    });
  });

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-8 animate-in fade-in duration-500 max-w-full overflow-hidden">
      <div className="space-y-8 min-w-0">
        <Card className="bg-transparent border-none text-emerald-950 shadow-none p-0">
           <div className="rounded-[1.5rem] border-2 border-amber-300 bg-amber-100/50 overflow-hidden mb-0 shadow-lg backdrop-blur-sm">
              <div className="p-3 md:p-5 border-b border-amber-300 flex flex-col md:flex-row md:items-center gap-4">
                  <div className="flex items-center gap-4 border-r-0 md:border-r border-amber-300/50 pr-4">
                    <div className="w-12 h-12 bg-emerald-800 rounded-xl flex items-center justify-center text-white font-black text-xl shadow-sm border border-emerald-400/30">
                       {targetDate.getDate()}
                    </div>
                     <div>
                        <h3 className="text-2xl md:text-3xl font-black text-emerald-950 tracking-tight leading-tight">Operação Diária</h3>
                        <p className="text-[10px] md:text-xs font-black text-emerald-950/60 uppercase tracking-widest">{format(targetDate, "EEEE, yyyy", { locale: ptBR })}</p>
                     </div>
                  </div>
                  <div className="flex items-center gap-2 md:ml-4">
                    <HelpCircle className="w-4 h-4 text-amber-800 opacity-50" />
                    <h4 className="font-black text-amber-950 text-lg md:text-xl tracking-tight">Resumo de {format(targetDate, "dd 'de' MMMM", { locale: ptBR })}</h4>
                  </div>
                  <div className="flex-1 flex justify-end">
                    <Button 
                      variant={isClosed ? "destructive" : "default"}
                      disabled={isUpdatingStatus}
                      onClick={toggleIsClosed}
                      className="font-black shadow-lg"
                    >
                      {isClosed ? "Balneário Fechado (Reabrir)" : "Fechar Balneário (Bloquear Reservas)"}
                    </Button>
                  </div>
               </div>
               <div className="grid grid-cols-1 xl:grid-cols-2">
                  {/* Left: Quiosques */}
                  <div className="p-4 md:p-6 border-b xl:border-b-0 xl:border-r border-amber-300 bg-emerald-100/40 space-y-4">
                     <h4 className="text-[14px] font-black text-emerald-800 flex items-center gap-3">
                        <Users className="w-5 h-5 text-emerald-700" /> Quiosques ({dayKiosks.length}/12)
                     </h4>
                     
                     <div className="flex flex-col gap-2">
                       {(() => {
                         // Build a lookup map: kiosk slot ID -> reservation
                         const kioskMap: Record<number, any> = {};
                         
                         // First pass: assign kiosks with numeric IDs
                         dayKiosks.forEach(b => {
                           const bid = b.kiosk_id;
                           const numId = Number(bid);
                           if (!isNaN(numId) && numId >= 1 && numId <= 12) {
                             if (!kioskMap[numId]) kioskMap[numId] = b;
                           } else if (bid === 'MAIOR' || bid === '1') {
                             for (const s of [1]) {
                               if (!kioskMap[s]) { kioskMap[s] = b; break; }
                             }
                           }
                         });
                         
                         // Second pass: assign MENOR kiosks to first available slot 2-5
                         const menorKiosks = dayKiosks.filter(b => b.kiosk_id === 'MENOR');
                         menorKiosks.forEach(b => {
                           for (let slot = 2; slot <= 5; slot++) {
                             if (!kioskMap[slot]) {
                               kioskMap[slot] = b;
                               break;
                             }
                           }
                         });
                         
                         // Third pass: assign FAMILIAR kiosks to first available slot 6-12
                         const familiarKiosks = dayKiosks.filter(b => b.kiosk_id === 'FAMILIAR');
                         familiarKiosks.forEach(b => {
                           for (let slot = 6; slot <= 12; slot++) {
                             if (!kioskMap[slot]) {
                               kioskMap[slot] = b;
                               break;
                             }
                           }
                         });
                         
                         return KIOSKS.map(k => {
                           const booking = kioskMap[k.id] || null;
                         
                            return (
                              <div 
                               key={k.id} 
                               onClick={() => {
                                 if (booking && onBookingClick) {
                                   const searchParam = booking.customer_name || booking.name || booking.order_id || booking.id;
                                   onBookingClick(searchParam);
                                 }
                               }}
                               className={cn(
                                "rounded-xl p-3 shadow-sm border transition-all flex items-center justify-between group",
                                booking && onBookingClick ? "cursor-pointer" : "cursor-default",
                                booking 
                                 ? booking.status === 'checked-in' || booking.is_redeemed
                                   ? "bg-emerald-100 border-emerald-300 ring-2 ring-emerald-500/20"
                                   : "bg-white border-emerald-200 hover:bg-emerald-800"
                                 : "bg-white border-emerald-100/50 hover:bg-emerald-50"
                             )}>
                                <div className="flex items-center gap-2">
                                   <span className={cn(
                                     "font-black text-[12px] md:text-[13px] transition-colors",
                                     booking && !(booking.status === 'checked-in' || booking.is_redeemed) ? "group-hover:text-white" : "text-emerald-950"
                                   )}>
                                     {k.name}
                                   </span>
                                   {(booking?.status === 'checked-in' || booking?.is_redeemed) && (
                                     <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[8px] font-black px-1.5 py-0 rounded-md border-none flex items-center gap-1">
                                       <CheckCircle2 className="w-2.5 h-2.5" /> OCUPADO
                                     </Badge>
                                   )}
                                </div>
                                {booking ? (
                                  <span className={cn(
                                    "font-bold italic text-[12px] md:text-[13px] text-right transition-colors truncate max-w-[140px]",
                                    booking.status === 'checked-in' || booking.is_redeemed ? "text-emerald-800" : "text-emerald-700 group-hover:text-emerald-100"
                                  )}>
                                     {booking.customer_name}
                                  </span>
                                ) : (
                                  <span className="text-emerald-800/80 italic font-bold text-[12px] md:text-[13px] group-hover:text-emerald-600 transition-colors">Livre</span>
                                )}
                             </div>
                           );
                         });
                       })()}
                   </div>
                  </div>

                  {/* Right: Quadriciclos */}
                  <div className="p-4 md:p-6 bg-blue-100/30 space-y-4">
                     <h4 className="text-[14px] font-black text-blue-800 flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-3">
                           <Bike className="w-5 h-5 text-blue-700" /> Quadriciclos
                        </span>
                        <span className="text-[10px] font-black text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-lg">
                           {totalQuads}/horário • máx. 2 pessoas/quad
                        </span>
                     </h4>
                  
                     <div className="flex flex-col gap-2.5">
                        {[
                           { start: '08:00', end: '08:40' },
                           { start: '09:00', end: '09:40' },
                           { start: '10:00', end: '10:40' },
                           { start: '11:00', end: '11:40' },
                           { start: '12:00', end: '12:40' },
                           { start: '13:00', end: '13:40' },
                           { start: '14:00', end: '14:40' },
                           { start: '15:00', end: '15:40' },
                           { start: '16:00', end: '16:40' }
                         ].map(slot => {
                          const slotBookings = dayQuads.filter(b => {
                              const bSlot = (b.time_slot || '').split('(')[0].toUpperCase().replace(/H/g, ':').trim();
                              const target = slot.start.toUpperCase();
                              return bSlot === target || (bSlot.length > 2 && target.includes(bSlot)) || (target.length > 2 && bSlot.includes(target));
                          });
                          const count = slotBookings.reduce((s, r) => s + (Number(r.quantity) || 1), 0);
                          
                          return (
                            <div key={slot.start} className="bg-white rounded-[1.25rem] p-3 shadow-sm border border-blue-200/80 space-y-2">
                               <div className="flex items-center justify-between px-1">
                                  <span className="font-black text-blue-900 text-[12px] md:text-[13px]">{slot.start} - {slot.end}</span>
                                  <span className="text-blue-600 font-bold text-[10px] md:text-[11px]">{count}/{totalQuads} ocupados</span>
                               </div>
                               
                               <div className="rounded-xl border border-blue-50 bg-blue-50/20 p-2 min-h-[36px] flex items-center justify-center">
                                  {slotBookings.length > 0 ? (
                                    <div className="flex flex-col gap-2 w-full">
                                       {Object.values(slotBookings.reduce((acc, curr) => {
                                           const name = curr.customer_name || 'Cliente';
                                           const type = curr.quad_type || 'individual';
                                           const typeLabel = type === 'dupla' ? 'Dupla' : (type === 'adulto-crianca' ? 'Kids' : 'Indiv.');
                                           const isRed = curr.is_redeemed || curr.status === 'checked-in';
                                           const key = `${name}_${type}`;
                                           if (!acc[key]) acc[key] = { name, quantity: 0, typeLabel, isRedeemed: isRed, orderId: curr.order_id || curr.id.split('-')[0] };
                                           acc[key].quantity += (Number(curr.quantity) || 1);
                                           acc[key].isRedeemed = acc[key].isRedeemed || isRed;
                                           return acc;
                                        }, {} as any)).map((b: any, bi) => (
                                          <div 
                                            key={bi} 
                                            onClick={() => {
                                              if (onBookingClick && b.name) {
                                                onBookingClick(b.name);
                                              }
                                            }}
                                            className={cn(
                                            "p-2 rounded-lg border flex items-center justify-between shadow-sm group transition-all",
                                            onBookingClick ? "cursor-pointer" : "cursor-default",
                                            b.isRedeemed ? "bg-emerald-100 border-emerald-300 ring-2 ring-emerald-500/20" : "bg-white/80 border-blue-100 hover:bg-blue-600"
                                          )}>
                                             <div className="flex items-center gap-2 flex-1 min-w-0">
                                                <span className={cn("font-extrabold text-[13px] capitalize truncate", b.isRedeemed ? "text-emerald-900" : "text-blue-900 group-hover:text-white")}>
                                                  {b.name}
                                                </span>
                                                {b.isRedeemed ? (
                                                  <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-[8px] font-black px-1.5 py-0 rounded-md border-none flex items-center gap-1 shrink-0 h-4">
                                                    <CheckCircle2 className="w-2.5 h-2.5" /> OCUPADO
                                                  </Badge>
                                                ) : (
                                                  <span className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded text-[9px] font-black group-hover:bg-white/20 group-hover:text-white shrink-0">
                                                    {b.typeLabel}
                                                  </span>
                                                )}
                                             </div>
                                             <span className={cn("font-bold text-[11px] px-2 py-0.5 rounded-full ml-2", b.isRedeemed ? "text-emerald-800 bg-emerald-200" : "text-blue-600 bg-blue-50 group-hover:bg-blue-500 group-hover:text-white")}>({b.quantity})</span>
                                          </div>
                                        ))}
                                    </div>
                                  ) : (
                                    <span className="text-blue-400/50 italic font-black text-[11px]">Nenhuma reserva</span>
                                  )}
                               </div>
                            </div>
                          );
                        })}
                     </div>
                  </div>
               </div>

              <div className="p-3 md:p-5 border-t border-amber-300 bg-amber-100/60 flex items-center justify-center text-center">
                 <p className="text-amber-900 font-black uppercase tracking-[0.1em] text-[11px]">
                    Total de Reservas no Dia: {dayKiosks.length + dayQuads.length}
                 </p>
              </div>
           </div>
        </Card>
      </div>

      <div className="space-y-6">
         <Card className="bg-white border-2 border-emerald-100 shadow-sm rounded-3xl overflow-hidden">
            <div className="p-4 md:p-5 border-b border-emerald-100 bg-emerald-50/30">
               <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-center gap-1.5 py-2 px-2.5 bg-emerald-800 text-white rounded-xl text-[9px] font-black uppercase tracking-wider">
                     <Tent className="w-3.5 h-3.5 shrink-0" /> Quiosques
                  </div>
                  <div className="flex items-center justify-center gap-1.5 py-2 px-2.5 bg-blue-700 text-white rounded-xl text-[9px] font-black uppercase tracking-wider">
                     <Bike className="w-3.5 h-3.5 shrink-0" /> Quads
                  </div>
                  <div className="flex items-center justify-center gap-1.5 py-2 px-2.5 bg-red-500 text-white rounded-xl text-[9px] font-black uppercase tracking-wider">
                     <Users className="w-3.5 h-3.5 shrink-0" /> Entradas
                  </div>
                  <div className="flex items-center justify-center gap-1.5 py-2 px-2.5 bg-amber-500 text-white rounded-xl text-[9px] font-black uppercase tracking-wider">
                     <Home className="w-3.5 h-3.5 shrink-0" /> Chalés (topo)
                  </div>
               </div>
            </div>

            <div className="p-4 bg-white">
              <Calendar
                mode="single"
                selected={targetDate}
                onSelect={(d) => d && setTargetDate(d)}
                className="p-0 pointer-events-auto"
                locale={ptBR}
                toDate={new Date(2030, 11, 31)}
                fromDate={new Date(2024, 0, 1)}
                classNames={{
                  months: "w-full flex flex-col",
                  month: "w-full space-y-4 md:space-y-6",
                  caption: "relative flex items-center justify-between w-full h-12 md:h-14 bg-emerald-800 rounded-2xl border-2 border-emerald-900 shadow-xl mb-4 px-2 md:px-3",
                  caption_label: "text-[9px] sm:text-[10px] md:text-[12px] font-black text-white uppercase tracking-[0.2em] flex-1 text-center",
                  nav: "absolute inset-x-0 inset-y-0 flex items-center justify-between px-2 pointer-events-none z-30",
                  nav_button: "h-6 w-6 sm:h-7 sm:w-7 md:h-9 md:w-9 bg-emerald-500 text-white border border-emerald-400 hover:bg-emerald-400 shadow-lg rounded-[0.5rem] transition-all pointer-events-auto flex items-center justify-center",
                  nav_button_previous: "relative",
                  nav_button_next: "relative",
                  table: "w-full border-collapse table-fixed",
                  head_cell: "text-emerald-900 font-extrabold text-[8px] sm:text-[10px] md:text-[11px] uppercase tracking-[0.1em] md:tracking-[0.2em] w-[14.28%] py-2 md:py-4 text-center",
                  cell: "h-8 sm:h-10 md:h-14 w-[14.28%] text-center p-0 relative focus-within:z-20",
                  day: cn(
                    "h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 p-0 font-black text-[10px] sm:text-xs md:text-sm transition-all rounded-full border-2 border-emerald-50 bg-emerald-50/20 text-emerald-950 hover:border-emerald-300 hover:bg-emerald-100 shadow-sm mx-auto",
                    "flex flex-col items-center justify-center gap-0.5 sm:gap-1"
                  ),
                  day_selected: "!bg-emerald-800 !text-white hover:!bg-emerald-700 !border-emerald-800 shadow-xl shadow-emerald-900/30 !opacity-100 rounded-full",
                  day_today: "bg-yellow-400 text-emerald-950 border-yellow-500 shadow-lg font-black ring-2 ring-yellow-200 ring-offset-2 rounded-full",
                  day_outside: "text-emerald-900/60 font-bold opacity-30 bg-transparent shadow-none border-transparent",
                  day_disabled: "opacity-25 cursor-not-allowed bg-transparent border-transparent shadow-none",
                }}
                components={{
                  DayContent: ({ date }) => {
                    const dateStr = format(date, 'yyyy-MM-dd');
                    const selectedStr = format(targetDate, 'yyyy-MM-dd');
                    const isSelected = dateStr === selectedStr;
                    const hasKiosk = (kioskReservations || []).some(r => {
                      const rDate = typeof r.reservation_date === 'string' ? r.reservation_date.split('T')[0] : '';
                      return rDate === dateStr;
                    });
                    const hasQuad = (quadReservations || []).some(r => {
                      const rDate = typeof r.reservation_date === 'string' ? r.reservation_date.split('T')[0] : '';
                      return rDate === dateStr;
                    });
                    const hasPessoas = (bookings || []).some(b => {
                      const bDate = typeof b.visit_date === 'string' ? b.visit_date.split('T')[0] : format(new Date(b.visit_date), 'yyyy-MM-dd');
                      if (bDate !== dateStr || b.status === 'cancelled' || b.status === 'awaiting_payment') return false;

                      const cCount = Array.isArray(b.children) ? b.children.length : (typeof b.children === 'number' ? b.children : 0);
                      const aCount = typeof b.adults === 'number' ? b.adults : 0;
                      if (aCount > 0 || cCount > 0) return true;

                      const items = b.order_items || [];
                      return items.some((item: any) => {
                        const pName = (item.product_name || item.product_id || '').toLowerCase();
                        return pName.includes('day use') || pName.includes('pessoa') || pName.includes('adulto') || pName.includes('criança') || pName.includes('crianca') || pName.includes('isento');
                      });
                    }) || (orders || []).some(o => {
                      const oDate = typeof o.visit_date === 'string' ? o.visit_date.split('T')[0] : (o.created_at ? o.created_at.split('T')[0] : '');
                      if (oDate !== dateStr || o.status === 'cancelled' || o.status === 'awaiting_payment') return false;

                      const items = o.order_items || [];
                      return items.some((item: any) => {
                        const pName = (item.product_name || item.product_id || '').toLowerCase();
                        return pName.includes('day use') || pName.includes('pessoa') || pName.includes('adulto') || pName.includes('criança') || pName.includes('crianca') || pName.includes('isento');
                      });
                    });
                    const kiosksFull = (kioskReservations || []).filter(r => {
                      const rDate = typeof r.reservation_date === 'string' ? r.reservation_date.split('T')[0] : '';
                      return rDate === dateStr;
                    }).length >= 12;
                    const quadsFull = (quadReservations || []).filter(r => {
                      const rDate = typeof r.reservation_date === 'string' ? r.reservation_date.split('T')[0] : '';
                      return rDate === dateStr;
                    }).reduce((s, r) => s + (Number(r.quantity) || 1), 0) >= (totalQuads * 4);
                    const isDayToday = isToday(date);
                    const isFull = kiosksFull && quadsFull;
                    const isClosedDay = !isAllowedDay(date) || blockedDates.includes(dateStr);
                    const dayChalesForCell = chalesByDate[dateStr] || [];
                    const hasChale = dayChalesForCell.length > 0;

                    return (
                      <div className={cn(
                        "relative flex flex-col items-center rounded-full w-full h-full justify-center transition-all", 
                        isFull && !isSelected && "bg-red-50/50 border border-red-100",
                        hasChale && !isSelected && !isFull && "border border-amber-400/80 bg-amber-50/40",
                        isClosedDay && !isSelected && !hasChale && "opacity-25 grayscale-[0.5]"
                      )}>
                        {/* Marcação de Chalés na parte de cima dos números */}
                        {hasChale && (
                          <div
                            className={cn(
                              "flex items-center justify-center gap-0.5 px-1 rounded-full leading-none mb-0.5 shadow-xs",
                              isSelected
                                ? "bg-amber-400 text-emerald-950"
                                : "bg-amber-500 text-white"
                            )}
                            title={`${dayChalesForCell.length} chalé(s) ocupado(s): ${dayChalesForCell.map(c => `CH ${String(c.chaleId).padStart(2, '0')}`).join(', ')}`}
                          >
                            <Home className="w-2 h-2 sm:w-2.5 sm:h-2.5 shrink-0" />
                            <span className="text-[7px] sm:text-[8px] font-black leading-none">
                              {dayChalesForCell.length}
                            </span>
                          </div>
                        )}
                        <span className={cn(
                          "font-black leading-none",
                          isSelected ? "text-white" : isDayToday ? "text-emerald-950" : "",
                          isFull && !isSelected && "text-red-600",
                          isClosedDay && !isSelected && !hasChale && "text-emerald-900/40"
                        )}>{date.getDate()}</span>
                        <div className="flex gap-0.5 mt-0.5">
                          {hasKiosk && <div className={cn("w-1 h-1 sm:w-1.5 sm:h-1.5 md:w-2 md:h-2 rounded-full shadow-md border border-white/40", kiosksFull ? "bg-red-600" : "bg-emerald-600")} />}
                          {hasQuad && <div className={cn("w-1 h-1 sm:w-1.5 sm:h-1.5 md:w-2 md:h-2 rounded-full shadow-md border border-white/40", quadsFull ? "bg-red-600" : "bg-blue-600")} />}
                          {hasPessoas && <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 md:w-2 md:h-2 rounded-full bg-red-500 shadow-md border border-white/40" />}
                        </div>
                      </div>
                    );
                  }
                }}
                modifiers={{
                  holiday: (day) => isHoliday(day),
                }}
                modifiersStyles={{
                  holiday: { border: '2px dashed #10b981', color: '#059669' }
                }}
              />
            </div>
         </Card>

         {/* CARD DE CONTROLE DE DIAS FECHADOS DO BALNEÁRIO (BLOQUEIA DAY USE, QUIOSQUES, QUADS, CAMPING E CHALÉS) */}
         <Card className="bg-white border-2 border-rose-200 shadow-sm rounded-3xl overflow-hidden">
            <div className="p-4 border-b border-rose-200 bg-rose-50/80 flex items-center justify-between gap-2">
               <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                     <Ban className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                     <h4 className="font-black text-xs text-rose-950 uppercase tracking-wide truncate">
                        Dias Fechados do Balneário
                     </h4>
                     <p className="text-[10px] font-bold text-rose-700/90 leading-tight">
                        Bloqueia Day Use, Quiosques, Quads, Camping e Chalés
                     </p>
                  </div>
               </div>
               <Badge className="bg-rose-600 text-white font-black text-[10px] uppercase shrink-0">
                  {blockedDates.length} {blockedDates.length === 1 ? 'Dia' : 'Dias'}
               </Badge>
            </div>

            <div className="p-4 space-y-3">
               <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={newClosedDate}
                    onChange={(e) => setNewClosedDate(e.target.value)}
                    className="flex-1 h-9 rounded-xl border-2 border-slate-200 px-3 text-xs font-bold text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!newClosedDate || isUpdatingStatus}
                    onClick={handleAddClosedDate}
                    className="h-9 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs uppercase shrink-0"
                  >
                     <Plus className="w-3.5 h-3.5 mr-1" /> Bloquear
                  </Button>
               </div>

               {blockedDates.length === 0 ? (
                 <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-3 text-center text-[11px] font-semibold text-slate-500">
                    Nenhum dia fechado cadastrado. Todas as datas de funcionamento estão liberadas.
                 </div>
               ) : (
                 <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {blockedDates.map((dStr) => {
                      let formattedLabel = dStr;
                      try {
                        formattedLabel = format(parseISO(dStr), "dd/MM/yyyy (EEE)", { locale: ptBR });
                      } catch {}
                      return (
                        <span
                          key={dStr}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-black text-[11px]"
                        >
                          <span>{formattedLabel}</span>
                          <button
                            type="button"
                            disabled={isUpdatingStatus}
                            onClick={() => handleRemoveClosedDate(dStr)}
                            title="Reabrir esta data"
                            className="w-4 h-4 rounded-full bg-rose-200 hover:bg-rose-600 hover:text-white text-rose-800 flex items-center justify-center transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                 </div>
               )}
            </div>
         </Card>

         {/* CARD ABAIXO DO CALENDÁRIO: OCUPAÇÃO DE CHALÉS NO DIA SELECIONADO + PRÓXIMAS DATAS */}
         <Card className="bg-white border-2 border-amber-200 shadow-sm rounded-3xl overflow-hidden">
            <div className="p-4 border-b border-amber-200 bg-amber-50/70 flex items-center justify-between gap-2">
               <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                     <Home className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                     <h4 className="font-black text-xs text-amber-950 uppercase tracking-wide truncate">
                        Chalés em {format(targetDate, 'dd/MM/yyyy')}
                     </h4>
                     <p className="text-[10px] font-bold text-amber-800/80 uppercase">
                        {format(targetDate, 'EEEE', { locale: ptBR })}
                     </p>
                  </div>
               </div>
               <Badge className={cn(
                 "font-black text-[10px] uppercase shrink-0",
                 dayChales.length > 0 ? "bg-amber-600 text-white" : "bg-emerald-100 text-emerald-800 border border-emerald-200"
               )}>
                  {dayChales.length > 0 ? `${dayChales.length} Ocupado${dayChales.length > 1 ? 's' : ''}` : 'Todos Livres'}
               </Badge>
            </div>

            <div className="p-4 space-y-4">
               {/* Reservas de chalé do dia selecionado */}
               {dayChales.length === 0 ? (
                 <div className="rounded-2xl border border-dashed border-amber-200 bg-amber-50/30 p-3.5 text-center text-xs font-semibold text-slate-500">
                    Nenhuma reserva de chalé para {format(targetDate, 'dd/MM/yyyy')}.
                 </div>
               ) : (
                 <div className="space-y-2">
                    {dayChales.map((ch) => {
                      const isPaid = ['paid', 'pago', 'confirmed', 'checked-in', 'completed'].includes(ch.status);
                      const inShort = ch.checkInDate ? format(parseISO(ch.checkInDate), 'dd/MM') : '';
                      const outShort = ch.checkOutDate ? format(parseISO(ch.checkOutDate), 'dd/MM') : '';
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => handleOpenChaleReservation(ch)}
                          className="w-full text-left rounded-2xl border border-amber-200 bg-amber-50/50 hover:bg-amber-100/80 hover:border-amber-400 p-3 transition-all shadow-2xs cursor-pointer group"
                          title="Abrir reserva no Mapa de Chalés e enviar Voucher"
                        >
                          <div className="flex items-center justify-between gap-2">
                             <div className="flex items-center gap-2 min-w-0">
                                <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-white font-black text-[11px] shrink-0">
                                   CH {String(ch.chaleId).padStart(2, '0')}
                                </span>
                                <span className="font-black text-xs text-slate-900 truncate uppercase">
                                   {ch.guestName}
                                </span>
                             </div>
                             <Badge className={cn(
                               "text-[9px] font-black uppercase px-1.5 py-0 shrink-0",
                               isPaid ? "bg-emerald-600 text-white" : "bg-amber-400 text-slate-950"
                             )}>
                                {isPaid ? 'PAGO' : 'PENDENTE'}
                             </Badge>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold text-slate-600">
                             <span>
                                Estadia: {inShort}{outShort && outShort !== inShort ? ` → ${outShort}` : ''}
                             </span>
                             <span className="text-amber-800 group-hover:underline inline-flex items-center gap-0.5 font-black">
                                Ver / Voucher <ExternalLink className="w-2.5 h-2.5" />
                             </span>
                          </div>
                        </button>
                      );
                    })}
                 </div>
               )}

               {/* Próximas datas com ocupação de chalés */}
               <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                     <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <CalendarIcon className="w-3.5 h-3.5 text-amber-600" />
                        Datas com Chalés Ocupados
                     </span>
                     <span className="text-[10px] font-bold text-slate-400">
                        {upcomingChaleDates.length} data(s)
                     </span>
                  </div>

                  {upcomingChaleDates.length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic">
                       Nenhuma data futura com chalés reservados.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                       {upcomingChaleDates.map((item) => {
                         const isCurrent = item.dateStr === targetDateStr;
                         const labelDate = format(parseISO(item.dateStr), 'dd/MM (EEE)', { locale: ptBR });
                         const chList = item.entries.map((e) => `CH ${String(e.chaleId).padStart(2, '0')}`).join(', ');
                         return (
                           <button
                             key={item.dateStr}
                             type="button"
                             onClick={() => setTargetDate(new Date(`${item.dateStr}T12:00:00`))}
                             className={cn(
                               "px-2.5 py-1.5 rounded-xl text-[11px] font-black transition-all border flex items-center gap-1.5 cursor-pointer",
                               isCurrent
                                 ? "bg-amber-600 text-white border-amber-700 shadow-sm"
                                 : "bg-white text-slate-800 border-amber-200 hover:bg-amber-50"
                             )}
                           >
                             <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", isCurrent ? "bg-white" : "bg-amber-500")} />
                             <span>{labelDate}:</span>
                             <span className={cn("text-[10px] font-bold uppercase", isCurrent ? "text-amber-100" : "text-amber-800")}>
                                {chList}
                             </span>
                           </button>
                         );
                       })}
                    </div>
                  )}
               </div>
            </div>
         </Card>
      </div>
    </div>
  );
}
