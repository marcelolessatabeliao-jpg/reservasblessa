import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { formatCurrency } from '@/lib/booking-types';
import { CheckCircle2, Circle, Trash2, Eye, X, FileText, ExternalLink, Check, RotateCcw, Phone, CreditCard, RefreshCw, Loader2, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { AddItemsToBookingDialog } from './AddItemsToBookingDialog';
import { Plus } from 'lucide-react';
import { formatProductDisplayName } from '@/utils/product-utils';
import {
  extractChaleIdsFromMetadata,
  formatChaleIdsLabel,
  formatChaleModelLabel,
  parseChaleMetadata,
  splitChaleUnitsFromMetadata
} from '@/lib/chale-voucher-utils';

interface BookingDetailProps {
  booking: {
    id: string;
    adults: number;
    children?: any;
    kiosks?: any;
    quads?: any;
    additionals?: any;
    has_donation?: boolean | null;
    is_associado?: boolean | null;
    total_amount: number;
    created_at: string;
    order_items?: any[];
    receipt_url?: string | null;
    name?: string;
    customer_phone?: string;
    customer_cpf?: string;
    visit_date?: string;
  };
  onRemoveItem?: (orderId: string, itemId: string, productId: string) => void;
  onRemoveReceipt?: (bookingId: string) => void;
  onRefresh?: () => void;
}

export function BookingDetail({ booking, onRemoveItem, onRemoveReceipt, onRefresh }: BookingDetailProps) {
  const { toast } = useToast();
  const phone = (booking.customer_phone || (booking as any).phone || '').toString();
  const cpf = (booking.customer_cpf || (booking as any).cpf || '').toString();
  
  const childrenCount = Array.isArray(booking.children) ? booking.children.length : (typeof booking.children === 'number' ? booking.children : 0);
  const kiosks = Array.isArray(booking.kiosks) ? booking.kiosks : [];
  const quads = Array.isArray(booking.quads) ? booking.quads : [];
  const additionals = Array.isArray(booking.additionals) ? booking.additionals : (booking.additionals ? Object.entries(booking.additionals).map(([k, v]: any) => ({ id: k, ...v })) : []);
  const [localItems, setLocalItems] = useState<any[]>([]);
  const [showResumo, setShowResumo] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [isAddItemsOpen, setIsAddItemsOpen] = useState(false);

  // Estados e controle de cobranças ativas no Asaas para este cliente
  const [asaasCharges, setAsaasCharges] = useState<any[]>([]);
  const [loadingAsaasCharges, setLoadingAsaasCharges] = useState(false);
  const [hasLoadedAsaasCharges, setHasLoadedAsaasCharges] = useState(false);
  const [deletingAsaasId, setDeletingAsaasId] = useState<string | null>(null);
  const [syncingAsaasId, setSyncingAsaasId] = useState<string | null>(null);

  const fetchAsaasCharges = async () => {
    const cleanCpf = (cpf || '').replace(/\D/g, '');
    if (!cleanCpf && !booking.id) return;
    setLoadingAsaasCharges(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-payment', {
        body: {
          action: 'list-customer-charges',
          cpf: cleanCpf || undefined,
          orderId: booking.id,
        },
      });
      if (!error && data?.payments) {
        const activePayments = data.payments.filter((p: any) => !p.deleted);
        setAsaasCharges(activePayments);

        // Se houver alguma cobrança paga/confirmada no Asaas e a reserva ainda não estiver marcada como paga:
        const paidCharge = activePayments.find((p: any) => p.status === 'RECEIVED' || p.status === 'CONFIRMED');
        const isCurrentUnpaid = !booking.status || ['pending', 'awaiting_payment', 'aguardando pgto', 'waiting_local', 'waiting_confirmation'].includes(booking.status.toLowerCase());
        
        if (paidCharge && isCurrentUnpaid) {
          console.log('[BookingDetail] Cobrança Paga encontrada no Asaas:', paidCharge.id);
          try {
            await supabase.functions.invoke('check-payment', {
              body: { orderId: booking.id, paymentId: paidCharge.id }
            });

            await supabase
              .from('orders')
              .update({
                status: 'paid',
                payment_id: paidCharge.id,
                updated_at: new Date().toISOString()
              })
              .eq('id', booking.id);

            await supabase.from('payments').upsert({
              order_id: booking.id,
              external_id: paidCharge.id,
              metodo: paidCharge.billingType || 'PIX',
              status: 'paid',
              payment_url: paidCharge.invoiceUrl || undefined
            }, { onConflict: 'external_id' });

            toast({
              title: 'Pagamento Confirmado no Asaas!',
              description: `Cobrança ${paidCharge.id} (${paidCharge.billingType || 'PIX'}) confirmada. O status da reserva foi alterado para PAGO.`,
            });
            if (onRefresh) onRefresh();
          } catch (autoErr) {
            console.warn('[BookingDetail] Erro no auto-sync de pagamento:', autoErr);
          }
        }
      }
      setHasLoadedAsaasCharges(true);
    } catch (err) {
      console.warn('[BookingDetail] Erro ao carregar cobranças Asaas:', err);
    } finally {
      setLoadingAsaasCharges(false);
    }
  };

  const handleConfirmAsaasPayment = async (pay: any) => {
    setSyncingAsaasId(pay.id);
    try {
      await supabase.functions.invoke('check-payment', {
        body: { orderId: booking.id, paymentId: pay.id }
      });

      await supabase
        .from('orders')
        .update({
          status: 'paid',
          payment_id: pay.id,
          updated_at: new Date().toISOString()
        })
        .eq('id', booking.id);

      await supabase.from('payments').upsert({
        order_id: booking.id,
        external_id: pay.id,
        metodo: pay.billingType || 'PIX',
        status: 'paid',
        payment_url: pay.invoiceUrl || undefined
      }, { onConflict: 'external_id' });

      toast({
        title: 'Reserva Marcada como PAGA!',
        description: `Status atualizado com base no pagamento Asaas ${pay.id}.`,
      });
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast({
        title: 'Erro ao sincronizar',
        description: err?.message || 'Falha ao confirmar pagamento.',
        variant: 'destructive',
      });
    } finally {
      setSyncingAsaasId(null);
    }
  };

  // Auto-consulta no Asaas ao expandir uma reserva não paga
  useEffect(() => {
    const isUnpaid = !booking.status || ['pending', 'awaiting_payment', 'aguardando pgto', 'waiting_local', 'waiting_confirmation'].includes(booking.status.toLowerCase());
    if (isUnpaid && (cpf || booking.id)) {
      fetchAsaasCharges();
    }
  }, [booking.id, booking.status]);

  const handleDeleteAsaasCharge = async (paymentId: string) => {
    if (!confirm('Deseja realmente cancelar e excluir esta cobrança diretamente no Asaas? Esta ação não pode ser desfeita.')) {
      return;
    }
    setDeletingAsaasId(paymentId);
    try {
      const { data, error } = await supabase.functions.invoke('create-payment', {
        body: {
          action: 'delete',
          paymentId,
        },
      });
      if (error || !data?.success) {
        throw new Error(data?.error || error?.message || 'Falha ao cancelar cobrança no Asaas.');
      }

      await supabase
        .from('payments')
        .update({ status: 'cancelled' })
        .eq('external_id', paymentId);

      setAsaasCharges((prev) => prev.filter((p) => p.id !== paymentId));
      toast({
        title: 'Cobrança cancelada no Asaas!',
        description: `A cobrança ${paymentId} foi removida da conta do cliente no Asaas.`,
      });
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast({
        title: 'Erro ao cancelar cobrança',
        description: err.message || 'Erro ao comunicar com Asaas.',
        variant: 'destructive',
      });
    } finally {
      setDeletingAsaasId(null);
    }
  };

  // Fetch items from DB fresh every time the booking changes, so state persists across navigations
  useEffect(() => {
    if (booking.order_items && booking.order_items.length > 0) {
      setLocalItems(booking.order_items);
    } else if (booking.id) {
      // Fetch fresh from DB
      setLoadingItems(true);
      supabase
        .from('order_items')
        .select('*, products(name)')
        .eq('order_id', booking.id)
        .then(({ data, error }) => {
          if (!error && data) {
            const formatted = data.map((item: any) => ({
              ...item,
              product_name: item.products?.name || item.product_name
            }));
            setLocalItems(formatted);
          }
          setLoadingItems(false);
        });
    }
  }, [booking.id, booking.order_items]);

  const handleToggleItemStatus = async (itemId: string, currentStatus: boolean | null, productName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newStatus = !currentStatus;

    // 1. Immediate Optimistic Update
    setLocalItems(prev => prev.map(item =>
      item.id === itemId ? { ...item, is_redeemed: newStatus } : item
    ));

    try {
      const { error } = await supabase
        .from('order_items')
        .update({
          is_redeemed: newStatus,
          redeemed_at: newStatus ? new Date().toISOString() : null
        })
        .eq('id', itemId);

      if (error) throw error;

      toast({
        title: newStatus ? '✅ Item Utilizado' : '↩️ Item Estornado',
        description: `${productName} foi marcado como ${newStatus ? 'utilizado' : 'não utilizado'}.`,
      });

      // 2. Refresh parent to sync global state if needed
      if (onRefresh) {
        await onRefresh();
      }
    } catch (err: any) {
      // 3. Rollback on error
      setLocalItems(prev => prev.map(item =>
        item.id === itemId ? { ...item, is_redeemed: currentStatus } : item
      ));

      console.error('Error updating item status:', err);
      toast({ 
        title: 'Erro ao atualizar item', 
        description: err.message || "Tente novamente",
        variant: 'destructive' 
      });
    }
  };

  const handleRemoveReceipt = async () => {
    if (!confirm('Deseja remover o comprovante? O status de pagamento continuará, mas sem documento anexado.')) return;
    try {
      const { error } = await supabase
        .from('bookings')
        .update({ receipt_url: null })
        .eq('id', booking.id);
      if (error) throw error;
      onRemoveReceipt?.(booking.id);
      toast({ title: '🗑️ Comprovante removido' });
    } catch {
      toast({ title: 'Erro ao remover comprovante', variant: 'destructive' });
    }
  };

  const displayId = booking.id.split('-')[0].toUpperCase();
  let defaultAdults = booking.adults || 0;
  let defaultChildren = childrenCount;
  
  if (localItems && localItems.length > 0) {
     defaultAdults = 0;
     defaultChildren = 0;
     const adultKeywords = ['adulto', 'solidario', 'professor', 'estudante', 'servidor', 'entrada'];
     const gratuityKeywords = ['criança', 'kids', 'idoso', 'pcd', 'aniversariante'];
     
     localItems.forEach((item: any) => {
        const pId = (item.product_id || '').toLowerCase();
        const pName = (item.product_name || '').toLowerCase();
        const qty = Number(item.quantity) || 1;
        
        const isChale = pId.includes('chalé') || pId.includes('chale') || pId.includes('hospedagem') || pName.includes('chalé') || pName.includes('chale') || pName.includes('hospedagem');

        if (isChale) {
          let meta = item.metadata;
          if (typeof meta === 'string') { try { meta = JSON.parse(meta); } catch(e) { meta = {}; } }
          meta = meta || {};
          const chAdults = Number(meta.adults || (meta.occupancy_type === 'individual' ? 1 : 2));
          const chChildren = Number(meta.children || 0);
          defaultAdults += chAdults;
          defaultChildren += chChildren;
        } else if (adultKeywords.some(k => pName.includes(k) || pId.includes(k))) {
          defaultAdults += qty;
        } else if (gratuityKeywords.some(k => pName.includes(k) || pId.includes(k))) {
          defaultChildren += qty;
        }
     });
  }
  
  const totalPeople = defaultAdults + defaultChildren;

  const getGuestBreakdown = () => {
    const breakdown: { label: string; quantity: number }[] = [];
    const counts: Record<string, number> = {};

    if (localItems && localItems.length > 0) {
      localItems.forEach((item: any) => {
        const pId = (item.product_id || '').toLowerCase();
        const pName = (item.product_name || '').toLowerCase();
        const qty = Number(item.quantity) || 1;
        const price = Number(item.unit_price) || 0;

        const isChale = pId.includes('chalé') || pId.includes('chale') || pId.includes('hospedagem') || pName.includes('chalé') || pName.includes('chale') || pName.includes('hospedagem');
        if (isChale) {
          const meta = parseChaleMetadata(item.metadata);
          const unitSplits = splitChaleUnitsFromMetadata(meta, booking.name || (booking as any).customer_name);
          unitSplits.forEach((unit) => {
            const occ = unit.occupancyType === 'individual' ? 'Individual' : 'Casal';
            const pad = String(unit.chaleId).padStart(2, '0');
            counts[`Chalé ${pad} (${occ}) • Adultos`] = (counts[`Chalé ${pad} (${occ}) • Adultos`] || 0) + unit.adults;
            if (unit.children > 0) {
              counts[`Chalé ${pad} • Crianças`] = (counts[`Chalé ${pad} • Crianças`] || 0) + unit.children;
            }
          });
        } else if (pName.includes('professor') || pId.includes('professor')) {
          counts['Meia-Entrada (Professor)'] = (counts['Meia-Entrada (Professor)'] || 0) + qty;
        } else if (pName.includes('estudante') || pId.includes('estudante')) {
          counts['Meia-Entrada (Estudante)'] = (counts['Meia-Entrada (Estudante)'] || 0) + qty;
        } else if (pName.includes('servidor') || pId.includes('servidor')) {
          counts['Meia-Entrada (Servidor Público)'] = (counts['Meia-Entrada (Servidor Público)'] || 0) + qty;
        } else if (pName.includes('doador') || pId.includes('doador')) {
          counts['Meia-Entrada (Doador)'] = (counts['Meia-Entrada (Doador)'] || 0) + qty;
        } else if (pName.includes('aniversariante') || pId.includes('aniversariante')) {
          counts['Aniversariante (Cortesia)'] = (counts['Aniversariante (Cortesia)'] || 0) + qty;
        } else if (pName.includes('pcd') || pId.includes('pcd') || pName.includes('tea') || pId.includes('tea')) {
          counts['PCD / TEA (Cortesia)'] = (counts['PCD / TEA (Cortesia)'] || 0) + qty;
        } else if (pName.includes('idoso') || pId.includes('idoso') || pName.includes('senior') || pId.includes('senior')) {
          counts['Idoso 60+ (Cortesia)'] = (counts['Idoso 60+ (Cortesia)'] || 0) + qty;
        } else if (pName.includes('criança') || pId.includes('criança') || pName.includes('crianca') || pId.includes('crianca') || pName.includes('kids') || pId.includes('kids')) {
          counts['Criança (Cortesia)'] = (counts['Criança (Cortesia)'] || 0) + qty;
        } else if (pName.includes('solidario') || pId.includes('solidario') || pName.includes('solidário') || pId.includes('solidário') || (pName.includes('adulto') && price === 25)) {
          counts['Adulto Solidário'] = (counts['Adulto Solidário'] || 0) + qty;
        } else if (pName.includes('balcão') || pId.includes('balcão') || pName.includes('balcao') || pId.includes('balcao')) {
          counts['Entrada no Balcão'] = (counts['Entrada no Balcão'] || 0) + qty;
        } else if (pName.includes('assinante') || pId.includes('assinante') || (pName.includes('adulto') && price === 0)) {
          counts['Assinante Lessa Club'] = (counts['Assinante Lessa Club'] || 0) + qty;
        } else if (pName.includes('adulto') || pId.includes('adulto') || pName.includes('entrada') || pId.includes('entrada')) {
          counts['Adulto'] = (counts['Adulto'] || 0) + qty;
        }
      });
    } else {
      const adults = typeof booking.adults === 'number' ? booking.adults : 0;
      if (adults > 0) {
        if (booking.is_associado) {
          counts['Assinante Lessa Club'] = adults;
        } else if (booking.has_donation) {
          counts['Adulto Solidário'] = adults;
        } else {
          counts['Adulto'] = adults;
        }
      }

      const children = Array.isArray(booking.children) ? booking.children : [];
      if (children.length > 0) {
        children.forEach((c: any) => {
          let label = 'Criança (Cortesia)';
          if (c.isPCD) label = 'PCD / TEA (Cortesia)';
          else if (c.isBirthday) label = 'Aniversariante (Cortesia)';
          else if (c.age >= 60) label = 'Idoso 60+ (Cortesia)';
          else if (c.isTeacher) label = 'Meia-Entrada (Professor)';
          else if (c.isStudent) label = 'Meia-Entrada (Estudante)';
          else if (c.isServer) label = 'Meia-Entrada (Servidor Público)';
          else if (c.isBloodDonor) label = 'Meia-Entrada (Doador)';
          
          counts[label] = (counts[label] || 0) + (c.quantity || 1);
        });
      } else if (typeof booking.children === 'number' && booking.children > 0) {
        counts['Criança (Cortesia)'] = booking.children;
      }
    }

    Object.entries(counts).forEach(([label, quantity]) => {
      if (quantity > 0) {
        breakdown.push({ label, quantity });
      }
    });

    return breakdown;
  };

  const guestBreakdown = getGuestBreakdown();

  // Build financial summary
  const kioskTotal = kiosks.reduce((s: number, k: any) => s + (k.price || 75), 0);
  const quadTotal = quads.reduce((s: number, q: any) => s + (q.price || 0), 0);
  const additionalsTotal = additionals.reduce((s: number, a: any) => s + (a.price || 0), 0);
  const itemsTotal = localItems.reduce((s: number, i: any) => s + ((i.unit_price || 0) * (i.quantity || 1)), 0);
  const discount = kioskTotal + quadTotal + additionalsTotal + itemsTotal - booking.total_amount;

  return (
    <div className="space-y-4">
      {/* Ver Resumo Completo Modal */}
      {showResumo && (
        <div className="fixed inset-0 z-[200] flex items-start justify-center pt-8 md:pt-16 pb-8 px-4 bg-black/60 backdrop-blur-sm overflow-y-auto" onClick={() => setShowResumo(false)}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl my-auto md:my-0 md:mt-4 overflow-hidden animate-in zoom-in-95 duration-300 relative" onClick={e => e.stopPropagation()}>
            <div className="bg-emerald-900 text-white p-6 flex items-center justify-between sticky top-0 z-10">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Resumo Completo</p>
                <h3 className="text-lg font-black leading-tight">#{displayId} — {booking.name || 'Reserva'}</h3>
                {(cpf || phone) && (
                   <div className="flex gap-3 mt-1.5 opacity-80 text-[10px] font-black uppercase tracking-wider">
                     {cpf && <span>CPF: {cpf}</span>}
                     {phone && <span className="flex items-center gap-1"><Phone className="w-2.5 h-2.5" /> {phone}</span>}
                   </div>
                )}
              </div>
              <button onClick={() => setShowResumo(false)} className="p-2 rounded-xl hover:bg-white/10 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* People */}
              <div className="grid grid-cols-3 gap-2 md:gap-3">
                <div className="bg-emerald-50 rounded-2xl p-2 md:p-4 text-center">
                  <p className="text-lg md:text-2xl font-black text-emerald-900">{defaultAdults}</p>
                  <p className="text-[7px] md:text-[9px] font-black uppercase text-emerald-600 tracking-wider mt-1 leading-tight">Adultos/ Pagantes</p>
                </div>
                <div className="bg-blue-50 rounded-2xl p-2 md:p-4 text-center">
                  <p className="text-lg md:text-2xl font-black text-blue-900">{defaultChildren}</p>
                  <p className="text-[7px] md:text-[9px] font-black uppercase text-blue-600 tracking-wider mt-1 leading-tight">Gratuidades</p>
                </div>
                <div className="bg-slate-50 rounded-2xl p-2 md:p-4 text-center border-2 border-slate-200">
                  <p className="text-lg md:text-2xl font-black text-slate-900">{totalPeople}</p>
                  <p className="text-[7px] md:text-[9px] font-black uppercase text-slate-600 tracking-wider mt-1 leading-tight">Total Pessoas</p>
                </div>
              </div>

              {/* CARD DE HOSPEDAGEM EM CHALÉ COM DETALHES COMPLETOS E VOUCHER */}
              {(() => {
                const chaleItem = localItems.find((i: any) => {
                  const n = ((i.product_name || '') + ' ' + (i.product_id || '')).toLowerCase();
                  return n.includes('chalé') || n.includes('chale') || n.includes('hospedagem');
                });
                if (!chaleItem) return null;
                const meta = parseChaleMetadata(chaleItem.metadata);
                const unitSplits = splitChaleUnitsFromMetadata(meta, booking.name || (booking as any).customer_name);
                const chaleIds = unitSplits.map((u) => u.chaleId);
                const isMultiUnit = chaleIds.length > 1;
                const modelLabel = formatChaleModelLabel(chaleIds);
                const chaleHeading = isMultiUnit
                  ? `${formatChaleIdsLabel(chaleIds)} (${chaleIds.length} unidades) — ${modelLabel}`
                  : `Chalé ${String(chaleIds[0] || 1).padStart(2, '0')} — ${modelLabel}`;
                const pkgTitle = meta.package_title || chaleItem.product_name || 'Hospedagem em Chalé';
                const cIn = meta.check_in_date || booking.visit_date;
                const cInTime = meta.check_in_time || '15:00';
                const cOut = meta.check_out_date || cIn;
                const cOutTime = meta.check_out_time || '12:00';
                const totalGuestsListed = unitSplits.reduce(
                  (acc, u) => acc + Math.max(u.adults, u.adultNames.length) + u.childNames.length,
                  0
                );
                const voucherCode = (booking as any).confirmation_code;

                return (
                  <div className="bg-gradient-to-r from-[#022c16] via-[#043d1f] to-[#01170c] text-white rounded-2xl p-4 border-2 border-amber-400 shadow-md space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">🏡</span>
                        <div>
                          <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 block">
                            Hospedagem em Chalé
                          </span>
                          <h4 className="text-base font-black text-white">
                            {chaleHeading}
                          </h4>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className="bg-amber-400 text-slate-950 font-black text-xs uppercase px-3 py-1 border-none shadow-xs">
                          {isMultiUnit
                            ? `${pkgTitle} (${chaleIds.length} chalés)`
                            : `${pkgTitle} (${unitSplits[0]?.occupancyType === 'individual' ? '1 Adulto' : 'Casal'})`}
                        </Badge>
                        {voucherCode && (
                          <Button
                            size="sm"
                            onClick={() => window.open(`/voucher/${voucherCode}`, '_blank')}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase h-8 px-3 rounded-xl border border-emerald-400 flex items-center gap-1.5 shadow-sm"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Ver Voucher Oficial ({voucherCode})
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="bg-white/10 rounded-xl p-2.5 border border-white/10">
                        <span className="text-[10px] font-black uppercase text-emerald-300 block">Check-in (Entrada)</span>
                        <span className="font-bold text-white text-sm">{cIn}</span>
                        <span className="text-[11px] text-emerald-200 block">a partir das {cInTime}</span>
                      </div>
                      <div className="bg-white/10 rounded-xl p-2.5 border border-white/10">
                        <span className="text-[10px] font-black uppercase text-amber-300 block">Check-out (Saída)</span>
                        <span className="font-bold text-white text-sm">{cOut}</span>
                        <span className="text-[11px] text-amber-200 block">até as {cOutTime}</span>
                      </div>
                    </div>

                    {/* Relação Nominal de Hóspedes (dividida corretamente por chalé) */}
                    <div className="bg-white/5 rounded-xl p-3 border border-white/10 space-y-2">
                      <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider block">
                        👥 Relação Nominal de Hóspedes ({totalGuestsListed}):
                      </span>
                      <div className="space-y-2 text-xs">
                        {unitSplits.map((unit, uIdx) => (
                          <div key={unit.chaleId} className="space-y-1">
                            {isMultiUnit && (
                              <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300 bg-black/25 px-2.5 py-1 rounded-md border border-white/10 flex items-center justify-between">
                                <span>🏡 {formatChaleIdsLabel([unit.chaleId])} — {unit.occupancyType === 'individual' ? 'Individual (1 Adulto)' : 'Casal (2 Adultos)'}</span>
                                <span>{unit.adults} ad.{unit.children > 0 ? ` + ${unit.children} cri.` : ''}</span>
                              </div>
                            )}
                            {unit.adultNames.map((aName, aIdx) => (
                              <div key={`a-${unit.chaleId}-${aIdx}`} className="flex items-center justify-between bg-white/10 px-2.5 py-1 rounded-lg">
                                <span className="font-bold text-white">👤 {aName}</span>
                                <span className="text-[10px] font-black uppercase bg-emerald-400/20 text-emerald-200 px-2 py-0.5 rounded">
                                  {uIdx === 0 && aIdx === 0 ? 'Titular Responsável' : (aIdx === 0 ? 'Adulto 1 (Chalé)' : 'Acompanhante Adulto')}
                                </span>
                              </div>
                            ))}
                            {unit.childNames.map((kid, kIdx) => (
                              <div key={`k-${unit.chaleId}-${kIdx}`} className="flex items-center justify-between bg-white/10 px-2.5 py-1 rounded-lg">
                                <span className="font-bold text-amber-100">👶 {kid.name}</span>
                                <span className="text-[10px] font-black uppercase bg-amber-400/20 text-amber-200 px-2 py-0.5 rounded">
                                  {kid.ageGroup === '12plus' ? 'Criança (12+ anos)' : 'Criança (Até 11 anos)'}
                                </span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Guest Detailed Breakdown */}
              {guestBreakdown.length > 0 && (
                <div className="bg-emerald-50/50 rounded-2xl p-4 border border-emerald-100/80">
                  <p className="text-[9px] font-black uppercase text-emerald-800 tracking-widest mb-2 flex items-center gap-1.5">
                    👤 Detalhamento dos Visitantes
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {guestBreakdown.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-emerald-100/50 text-xs font-bold text-slate-700 shadow-sm">
                        <span>{item.label}</span>
                        <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md text-[10px] font-black">
                          {item.quantity}x
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* Financial breakdown */}
              <div className="bg-slate-50 rounded-2xl p-4 space-y-2">
                <p className="text-[9px] font-black uppercase text-slate-500 tracking-widest mb-3">Detalhamento Financeiro</p>
                {kioskTotal > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="font-bold text-slate-700">🏕️ Quiosques ({kiosks.length}x)</span>
                    <span className="font-black text-emerald-700">{formatCurrency(kioskTotal)}</span>
                  </div>
                )}
                {quads.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 mt-2 space-y-1.5">
                    <p className="text-[8px] font-black uppercase text-blue-400 tracking-widest mb-1">Reserva de Quadriciclos</p>
                    {quads.map((q: any, idx: number) => (
                      <div key={idx} className="flex justify-between text-[11px]">
                        <span className="font-bold text-slate-700">🚴 Quad {q.time_slot} ({q.quad_type || q.type})</span>
                        <span className="font-black text-blue-700">{formatCurrency(q.price || 0)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {additionalsTotal > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="font-bold text-slate-700">➕ Adicionais</span>
                    <span className="font-black text-amber-700">{formatCurrency(additionalsTotal)}</span>
                  </div>
                )}
                {localItems.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 mt-2 space-y-1.5">
                    <p className="text-[8px] font-black uppercase text-slate-400 tracking-widest mb-1">Itens Adicionais e Consumo</p>
                    {localItems.map((item: any, idx: number) => {
                      const sum = item.unit_price * item.quantity;
                      const dispName = formatProductDisplayName(item.product_id, item.unit_price, item.product_name);
                      
                      return (
                        <div key={idx} className="flex justify-between text-[11px]">
                           <span className="text-slate-600 truncate max-w-[180px]">{item.quantity}x {dispName}</span>
                          <span className="font-bold text-slate-800">{sum === 0 ? 'Gratuito' : formatCurrency(sum)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
                {/* Cálculos de Desconto e Balcão */}
                {(() => {
                  const isPaid = ['paid', 'pago', 'confirmed', 'checked-in'].includes((booking.status || (booking as any).status || '').toLowerCase());
                  const counterItems = localItems.filter((i: any) => 
                    (i.product_id || i.product_name || '').toLowerCase().includes('balcão') || 
                    (i.product_id || i.product_name || '').toLowerCase().includes('balcao')
                  );
                  const counterQty = counterItems.reduce((acc: number, i: any) => acc + (i.quantity || 1), 0);
                  const counterTotal = counterQty * 50;
                  
                  const onlineGross = kioskTotal + quadTotal + additionalsTotal + itemsTotal;
                  let onlineDiscount = 0;
                  if (onlineGross > booking.total_amount && booking.total_amount > 0) {
                    onlineDiscount = Math.round((onlineGross - booking.total_amount) * 100) / 100;
                  } else if (booking.total_amount > 0) {
                    onlineDiscount = Math.round(((onlineGross || (booking.total_amount / 0.90)) * 0.10) * 100) / 100;
                  }
                  const totalBalcao = (!isPaid ? (onlineGross || (booking.total_amount / 0.90)) : 0) + counterTotal;

                  return (
                    <div className="space-y-2 pt-2 border-t border-slate-200">
                      {counterQty > 0 && (
                        <div className="flex justify-between text-xs bg-amber-50 p-2 rounded-xl border border-amber-200 font-bold text-amber-950">
                          <span>💵 Entradas no Balcão ({counterQty}x — valor normal na bilheteria)</span>
                          <span className="font-black">{formatCurrency(counterTotal)}</span>
                        </div>
                      )}
                      {onlineDiscount > 0 && (
                        <div className="flex justify-between text-xs text-emerald-700 font-bold">
                          <span>🏷️ Desconto Online (10% OFF no site):</span>
                          <span>-{formatCurrency(onlineDiscount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center p-3 rounded-2xl bg-amber-500/10 border-2 border-amber-400 mt-2">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black uppercase text-amber-900 tracking-wider">A Cobrar se Pagar no Balcão</span>
                          <span className="text-[9px] font-bold text-amber-800">Sem desconto online na bilheteria</span>
                        </div>
                        <span className="text-lg font-black text-amber-950">{formatCurrency(totalBalcao)}</span>
                      </div>
                      <div className="flex justify-between items-center p-3 rounded-2xl bg-emerald-600 text-white mt-1">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-100">
                            {isPaid ? "Total Pago Online" : "Total Online Antecipado"}
                          </span>
                          <span className="text-[9px] font-bold text-emerald-200">Com 10% OFF aplicado</span>
                        </div>
                        <span className="text-xl font-black">{formatCurrency(booking.total_amount)}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
              {/* Status info */}
              <div className="flex flex-wrap gap-2">
                {(() => {
                  const paidPay = booking.payments?.find((p: any) => p.status === 'paid' || p.status === 'confirmed');
                  if (paidPay) {
                    const isCard = paidPay.metodo === 'CREDIT_CARD' || paidPay.metodo === 'cartao';
                    return (
                      <Badge className={isCard ? "bg-purple-100 text-purple-900 border-2 border-purple-300 font-black text-[10px]" : "bg-emerald-100 text-emerald-900 border-2 border-emerald-300 font-black text-[10px]"}>
                        {isCard ? '💳 Pago via Cartão de Crédito (Parcelado)' : '📱 Pago via PIX'}
                      </Badge>
                    );
                  }
                  return null;
                })()}
                {booking.is_associado && <Badge className="bg-amber-100 text-amber-800 border-amber-200">Sócio Clube</Badge>}
                {booking.has_donation && <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Solidário</Badge>}
                {booking.receipt_url && (
                  <a href={booking.receipt_url} target="_blank" rel="noopener noreferrer">
                    <Badge className="bg-blue-100 text-blue-800 border-blue-200 cursor-pointer hover:bg-blue-200 flex items-center gap-1">
                      <FileText className="w-3 h-3" /> Comprovante Anexado
                    </Badge>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROW 1: Info + Entradas + Badges */}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200/60 shadow-sm">
          <span className="text-[9px] font-black uppercase text-emerald-800 tracking-wider">ID</span>
          <span className="font-black text-emerald-950 text-xs">#{displayId}</span>
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200/60 shadow-sm">
          <span className="text-[9px] font-black uppercase text-emerald-800 tracking-wider">Data</span>
          <span className="font-bold text-emerald-950 text-xs">
            {booking.created_at ? format(new Date(booking.created_at), 'dd/MM/yy HH:mm', { locale: ptBR }) : '-'}
          </span>
        </div>
        
        {phone && (
          <div className="flex items-center gap-2 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200/60 shadow-sm">
            <Phone className="w-3 h-3 text-indigo-600" />
            <span className="font-black text-indigo-950 text-xs">{phone}</span>
            <Button 
               variant="ghost" 
               size="sm" 
               className="h-6 w-6 p-0 hover:bg-emerald-100" 
               onClick={() => window.open(`https://wa.me/55${phone.replace(/\D/g, '')}`, '_blank')}
            >
               <ExternalLink className="w-2.5 h-2.5 text-emerald-600" />
            </Button>
          </div>
        )}

        {cpf && (
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm">
            <FileText className="w-3 h-3 text-slate-600" />
            <span className="font-black text-slate-950 text-xs">{cpf}</span>
          </div>
        )}

        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="font-black text-emerald-950 text-sm">{defaultAdults}</span>
          <span className="text-[9px] font-black uppercase text-slate-500">Adultos</span>
        </div>
        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="font-black text-emerald-950 text-sm">{defaultChildren}</span>
          <span className="text-[9px] font-black uppercase text-slate-500">Gratuidades</span>
        </div>
        {booking.is_associado && <Badge className="bg-amber-100 text-amber-800 border-2 border-amber-200 text-[9px] font-black uppercase px-2 h-6 rounded-full shadow-sm">SÓCIO CLUBE</Badge>}
        {booking.has_donation && <Badge className="bg-emerald-100 text-emerald-800 border-2 border-emerald-200 text-[9px] font-black uppercase px-2 h-6 rounded-full shadow-sm">SOLIDÁRIO</Badge>}


        <div className="flex-1 min-w-[120px] lg:ml-auto flex items-center justify-end gap-2">
          <button
            onClick={() => setShowResumo(true)}
            className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[9px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl border border-slate-200 transition-all shadow-sm shrink-0"
          >
            <Eye className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Ver Resumo Completo</span><span className="inline sm:hidden">Resumo</span>
          </button>
          {(() => {
            const isPaid = ['paid', 'pago', 'confirmed', 'checked-in'].includes((booking.status || (booking as any).status || '').toLowerCase());
            const counterItems = localItems.filter((i: any) => 
              (i.product_id || i.product_name || '').toLowerCase().includes('balcão') || 
              (i.product_id || i.product_name || '').toLowerCase().includes('balcao')
            );
            const counterQty = counterItems.reduce((acc: number, i: any) => acc + (i.quantity || 1), 0);
            const counterTotal = counterQty * 50;
            const grossSum = kioskTotal + quadTotal + additionalsTotal + itemsTotal;
            const totalBalcao = (!isPaid ? (grossSum || (booking.total_amount / 0.90)) : 0) + counterTotal;

            return (
              <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
                {!isPaid && (
                  <div className="flex items-center gap-1.5 bg-amber-500 text-amber-950 px-3 py-1.5 rounded-xl border border-amber-600 shadow-sm font-black text-xs">
                    <span className="text-[8px] uppercase tracking-wider opacity-80">Balcão:</span>
                    <span>{formatCurrency(totalBalcao)}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 bg-[#006020] text-white px-3 md:px-4 py-1.5 rounded-xl shadow-md border border-[#004d1a]">
                  <span className="text-[8px] md:text-[9px] font-black uppercase tracking-wider text-emerald-100">
                    {isPaid ? "Pago" : "Online"}
                  </span>
                  <span className="font-black text-sm md:text-base whitespace-nowrap">{formatCurrency(booking.total_amount)}</span>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* ROW 1.5: Detalhamento de Visitantes */}
      {guestBreakdown.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 bg-emerald-50/20 p-2.5 rounded-xl border border-emerald-100/50">
          <span className="text-[9px] font-black uppercase text-emerald-800 tracking-wider mr-1">Visitantes:</span>
          {guestBreakdown.map((item, i) => (
            <Badge key={i} variant="outline" className="bg-white border-emerald-200/80 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-lg shadow-sm">
              {item.quantity}x {item.label}
            </Badge>
          ))}
        </div>
      )}

      {/* ROW 2: Estruturas */}
      {(kiosks.length > 0 || quads.length > 0 || additionals.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {kiosks.map((k: any, i: number) => (
            <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-xl border border-emerald-200 text-xs shadow-sm">
              <span className="font-bold text-emerald-950">Quiosque {k.kiosk_id || k.id || '?'}</span>
              <Badge variant="outline" className="text-[8px] border-emerald-300 text-emerald-700 font-bold h-4 px-1.5 bg-emerald-50">DIA</Badge>
            </div>
          ))}
          {quads.map((q: any, i: number) => (
            <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-xl border border-blue-200 text-xs shadow-sm">
              <span className="font-bold text-blue-950">Quad {q.time_slot}</span>
              <Badge variant="outline" className="text-[8px] border-blue-300 text-blue-700 font-bold h-4 px-1.5 bg-blue-50">{q.quantity}x</Badge>
            </div>
          ))}
          {additionals.map((a: any, i: number) => (
            <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-xl border border-amber-200 text-xs shadow-sm">
              <span className="font-bold text-amber-950">{a.name || a.id}</span>
            </div>
          ))}
        </div>
      )}

      {/* ROW 3: Produtos */}
      <div className="space-y-3 bg-slate-50 border border-slate-200 p-4 rounded-2xl mt-4">
        <div className="flex items-center justify-between mb-2">
          <h4 className="font-black text-emerald-800 uppercase text-[10px] tracking-widest flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.8)]" /> Produtos Diários e Entradas
          </h4>
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl font-black text-[9px] uppercase h-8 px-3 transition-all border-2 border-emerald-200 text-emerald-900 bg-white hover:bg-emerald-600 hover:text-white hover:border-emerald-600 shadow-sm"
            onClick={() => setIsAddItemsOpen(true)}
          >
            <Plus className="w-3 h-3 mr-1" /> Adicionar
          </Button>
        </div>
        
        {localItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {localItems.map((item, i) => {
              const itemLower = ((item.product_name || '') + ' ' + (item.product_id || '')).toLowerCase();
              const isChaleItem = itemLower.includes('chalé') || itemLower.includes('chale') || itemLower.includes('hospedagem');

              const itemMeta: any = parseChaleMetadata(item.metadata);
              const itemChaleIds = extractChaleIdsFromMetadata(
                itemMeta,
                `${item.product_name || ''} ${item.product_id || ''}`
              );
              const fallbackChaleId = (booking as any)?.chale_id || (booking as any)?.metadata?.chale_id;
              const resolvedChaleIds = itemChaleIds.length > 0
                ? itemChaleIds
                : (fallbackChaleId ? [Number(fallbackChaleId)] : []);

              let displayName = formatProductDisplayName(item.product_id, item.unit_price, item.product_name);
              if (isChaleItem && resolvedChaleIds.length > 0) {
                const padChale = formatChaleIdsLabel(resolvedChaleIds);
                if (resolvedChaleIds.length > 1) {
                  if (/^chal[ée]s?(?![a-zà-ú])/i.test(displayName)) {
                    displayName = displayName.replace(
                      /^chal[ée]s?\s*(\(\d+\s*unidades?\))?\s*([:—-])?/i,
                      (_m, _units, sep) => `${padChale} (${resolvedChaleIds.length} unidades)${sep || ':'}`
                    );
                  } else if (!displayName.toLowerCase().includes(padChale.toLowerCase())) {
                    displayName = `${padChale} (${resolvedChaleIds.length} unidades) — ${displayName}`;
                  }
                } else if (!displayName.toLowerCase().includes(padChale.toLowerCase())) {
                  if (/^chal[ée](?![a-zà-ú])/i.test(displayName)) {
                    displayName = displayName.replace(/^chal[ée](\s+\d+)?(?![a-zà-ú])/i, padChale);
                  } else {
                    displayName = `${padChale} — ${displayName}`;
                  }
                }
              }

              const navigateToChales = (e: React.MouseEvent) => {
                e.stopPropagation();
                const q = booking.name || booking.id || cpf || '';
                const targetDate = itemMeta?.check_in_date || booking.visit_date || '';
                const payload = {
                  search: q,
                  date: targetDate,
                  bookingId: booking.id,
                  chaleId: resolvedChaleIds[0] || undefined,
                  openVoucher: true,
                };
                try {
                  sessionStorage.setItem('admin_pending_chale_focus', JSON.stringify(payload));
                } catch {}
                window.dispatchEvent(new CustomEvent('admin:navigate-tab', { detail: { tab: 'chales' } }));
                window.dispatchEvent(new CustomEvent('admin:filter-chales', { detail: payload }));
              };

              return (
                <div
                  key={i}
                  onClick={isChaleItem ? navigateToChales : undefined}
                  className={cn(
                    'flex items-center justify-between border-4 p-4 rounded-[1.5rem] transition-all text-xs shadow-md',
                    isChaleItem && 'cursor-pointer hover:ring-2 hover:ring-amber-400 hover:border-amber-500',
                    item.is_redeemed
                      ? 'bg-emerald-100 border-emerald-400 opacity-95'
                      : 'bg-white border-slate-300 hover:border-emerald-500 hover:shadow-xl'
                  )}
                >
                  <div className="flex flex-col min-w-0 flex-1 mr-3 overflow-hidden">
                    <span className={cn('font-black text-[11px] md:text-[13px] whitespace-normal transition-colors uppercase leading-tight md:leading-normal', item.is_redeemed ? 'text-emerald-900 line-through' : 'text-slate-950')}>
                      {item.quantity}x {displayName}
                      {((item.product_name || item.product_id || '').toLowerCase().includes('quad')) && (
                        <span className="ml-1 text-blue-600 font-black lowercase text-[10px] bg-blue-50 px-1.5 py-0.5 rounded-md border border-blue-100">
                          {(() => {
                             const searchStr = `${item.product_name} ${item.product_id} ${JSON.stringify(item.metadata || {})}`.toUpperCase();
                             const match = searchStr.match(/(\d{1,2}[:H]\d{2})/);
                             const qMatch = quads.find((q: any) => (q.quad_type || q.type || '').toUpperCase() === (item.product_id || '').toUpperCase() || (item.product_name || '').toUpperCase().includes((q.quad_type || q.type || '').toUpperCase()));
                             const timeStr = match ? match[1].replace('H', ':') : (qMatch?.time_slot || '');
                             const rawDate = itemMeta?.usage_date || itemMeta?.date || qMatch?.reservation_date;
                             const dateBr = rawDate && /^\d{4}-\d{2}-\d{2}/.test(String(rawDate))
                               ? `${String(rawDate).slice(8, 10)}/${String(rawDate).slice(5, 7)}`
                               : '';
                             if (dateBr && timeStr) return `${dateBr} • ${timeStr}`;
                             return dateBr || timeStr;
                          })()}
                        </span>
                      )}
                    </span>

                    {isChaleItem && (
                      <button
                        type="button"
                        onClick={navigateToChales}
                        className="mt-1.5 inline-flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg px-2 py-0.5 transition-all shadow-xs w-fit"
                        title="Ir para a aba Hospedagem & Chalés e ver detalhes desta reserva"
                      >
                        <Home className="w-3 h-3 text-amber-700" />
                        <span>Ver no Mapa de Hospedagem ➔</span>
                      </button>
                    )}

                    <span className={cn('text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 mt-1.5', item.is_redeemed ? 'text-emerald-800' : 'text-slate-400')}>
                      {item.is_redeemed ? (<><CheckCircle2 className="w-4 h-4 text-emerald-600 shadow-sm" /> UTILIZADO</>) : (<><Circle className="w-4 h-4 text-slate-300" /> AGUARDANDO</>)}
                    </span>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant={item.is_redeemed ? 'default' : 'outline'}
                      className={cn(
                        'rounded-xl font-black text-[10px] uppercase h-10 w-10 p-0 shrink-0 transition-all border-2 flex items-center justify-center',
                        item.is_redeemed
                          ? 'bg-emerald-800 hover:bg-emerald-950 text-white border-emerald-900 shadow-lg'
                          : 'border-emerald-200 text-emerald-900 bg-emerald-50 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 hover:shadow-xl'
                      )}
                      onClick={(e) => handleToggleItemStatus(item.id, item.is_redeemed, item.product_id || item.product_name, e)}
                      title={item.is_redeemed ? 'Estornar' : 'Marcar Uso'}
                    >
                      {item.is_redeemed ? <RotateCcw className="w-4 h-4" /> : <Check className="w-5 h-5 shadow-sm" />}
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-xl font-black text-red-500 h-10 w-10 p-0 shrink-0 border-2 border-red-100 hover:bg-red-600 hover:text-white hover:border-red-600 transition-all"
                      onClick={(e) => { e.stopPropagation(); onRemoveItem && onRemoveItem(booking.id, item.id, item.product_id || item.product_name); }}
                      title="Remover Item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-6 text-slate-400 text-xs font-bold uppercase tracking-widest border-2 border-dashed border-slate-200 rounded-xl">
            Nenhum produto adicional
          </div>
        )}
      </div>
      {/* ROW 4: Cobranças Asaas do Cliente na Agenda */}
      <div className="space-y-3 bg-emerald-950/5 border-2 border-emerald-800/20 p-4 rounded-2xl mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-800" />
            <h4 className="font-black text-emerald-900 uppercase text-[11px] tracking-wider">
              Cobranças Asaas no CPF / Pedido {cpf ? `(${cpf})` : ''}
            </h4>
            {asaasCharges.length > 0 && (
              <Badge className="bg-emerald-800 text-white font-black text-[10px] px-2">
                {asaasCharges.length} no Asaas
              </Badge>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={loadingAsaasCharges}
            onClick={fetchAsaasCharges}
            className="h-7 text-[10px] font-black uppercase tracking-wider bg-white border-emerald-300 text-emerald-900 hover:bg-emerald-50"
          >
            {loadingAsaasCharges ? (
              <>
                <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Verificando...
              </>
            ) : (
              <>
                <RefreshCw className="w-3 h-3 mr-1" /> {hasLoadedAsaasCharges ? 'Atualizar Asaas' : 'Buscar Cobranças no Asaas'}
              </>
            )}
          </Button>
        </div>

        {hasLoadedAsaasCharges ? (
          asaasCharges.length > 0 ? (
            <div className="space-y-2 mt-2">
              <p className="text-[11px] text-slate-600">
                Abaixo estão as cobranças ativas no Asaas no nome/CPF deste cliente. Se ele pagou no balcão ou desistiu, cancele a cobrança aqui para desocupar o CPF:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {asaasCharges.map((pay) => {
                  const isPending = pay.status === 'PENDING';
                  const isPaid = pay.status === 'RECEIVED' || pay.status === 'CONFIRMED';
                  return (
                    <div
                      key={pay.id}
                      className={cn(
                        "p-3 rounded-xl border flex flex-col justify-between gap-2 text-xs bg-white shadow-sm",
                        isPending ? "border-amber-300 bg-amber-50/50" : isPaid ? "border-emerald-300" : "border-slate-200"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-800 text-[11px]">{pay.id}</span>
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[9px] font-bold px-1.5 py-0 h-4 uppercase",
                                isPaid
                                  ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                  : isPending
                                  ? "bg-amber-100 text-amber-900 border-amber-300 animate-pulse"
                                  : "bg-slate-100 text-slate-700"
                              )}
                            >
                              {isPaid ? "PAGO / CONFIRMADO" : isPending ? "PENDENTE (NÃO PAGO)" : pay.status}
                            </Badge>
                            <Badge variant="secondary" className="text-[9px] font-bold px-1.5 py-0 h-4">
                              {pay.billingType || "PIX"}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-slate-600 font-medium mt-1 line-clamp-2">
                            {pay.description || 'Cobrança Balneário Lessa'}
                          </p>
                          <div className="text-[10px] text-slate-500 mt-1">
                            Vencimento: <strong>{pay.dueDate ? pay.dueDate.split('-').reverse().join('/') : '-'}</strong> • Valor: <strong className="text-emerald-900 text-xs">{formatCurrency(pay.value)}</strong>
                          </div>
                        </div>

                        {pay.invoiceUrl && (
                          <a
                            href={pay.invoiceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1 rounded text-slate-500 hover:text-emerald-700 hover:bg-slate-100 shrink-0"
                            title="Abrir fatura / PIX no Asaas"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      {isPending && (
                        <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[10px] text-amber-800 font-semibold">
                            Pagou no balcão? Cancele no Asaas:
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            disabled={deletingAsaasId === pay.id}
                            onClick={() => handleDeleteAsaasCharge(pay.id)}
                            className="h-6 px-2 text-[10px] bg-red-600 hover:bg-red-700 text-white font-bold rounded shadow-sm flex items-center gap-1"
                          >
                            {deletingAsaasId === pay.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                            Cancelar no Asaas
                          </Button>
                        </div>
                      )}

                      {isPaid && (booking.status !== 'paid' && booking.status !== 'pago') && (
                        <div className="pt-2 border-t border-emerald-200 flex items-center justify-between gap-2 flex-wrap bg-emerald-50/60 p-2 rounded-lg">
                          <span className="text-[10px] text-emerald-900 font-black flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Pagamento Confirmado no Asaas!
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            disabled={syncingAsaasId === pay.id}
                            onClick={() => handleConfirmAsaasPayment(pay)}
                            className="h-6 px-2.5 text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded shadow-sm flex items-center gap-1 active:scale-95 transition-all"
                          >
                            {syncingAsaasId === pay.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                            Confirmar Reserva Como Paga
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 italic">
              Nenhuma cobrança ativa encontrada no Asaas para este CPF/pedido.
            </p>
          )
        ) : (
          <p className="text-[11px] text-slate-500">
            Clique no botão acima para verificar se este cliente possui cobranças PIX ou boletos abertos no Asaas.
          </p>
        )}
      </div>

      {loadingItems && (
        <div className="text-center py-4 text-emerald-600 text-xs font-bold animate-pulse">Carregando itens...</div>
      )}

      {isAddItemsOpen && (
        <AddItemsToBookingDialog 
          booking={booking}
          isOpen={isAddItemsOpen}
          setIsOpen={setIsAddItemsOpen}
          onAdded={() => {
            // Trigger a refresh when items are added
            if (onRefresh) onRefresh();
            // Force reload local items directly
            setLoadingItems(true);
            supabase
              .from('order_items')
              .select('*, products(name)')
              .eq('order_id', booking.id)
              .then(({ data, error }) => {
                if (!error && data) setLocalItems(data);
                setLoadingItems(false);
              });
          }}
        />
      )}
    </div>
  );
}
