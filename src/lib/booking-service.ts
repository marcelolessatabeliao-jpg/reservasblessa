import { supabase } from '@/integrations/supabase/client';
import { BookingState, isSolidariaBlockedForDate } from '@/lib/booking-types';
import { getEntryPricesForDate } from '@/lib/pricing-schedule';
import { addDays, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

export interface OrderItemInput {
  product_id: string;
  quantity: number;
  unit_price: number;
  is_redeemed?: boolean;
}

export interface SaveBookingResult {
  id: string;
  confirmationCode: string;
  orderId: string | null;
}

export async function saveBooking(
  booking: BookingState, 
  totalAmount: number, 
  userId?: string | null,
  orderItemsInput?: OrderItemInput[],
  initialStatus: string = 'awaiting_payment',
  existingOrderId: string | null = null
): Promise<SaveBookingResult | null> {
  const { entry } = booking;
  
  if (!entry.name || !entry.visitDate) {
    console.error('Validation failed: name or visitDate missing');
    return null;
  }

  // 1. Prepare Customer Data
  const visitDateStr = format(new Date(entry.visitDate), 'yyyy-MM-dd');
  const customerName = entry.name.trim().slice(0, 200);
  const customerPhone = entry.phone?.trim()?.slice(0, 20) || null;
  
  let finalOrderId = existingOrderId;
  let confirmationCode: string | null = null;

  // 2. Integration: Save to orders and order_items tables (MASTER DATA)
  try {
    const orderPayload: any = {
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_cpf: entry.cpf || null,
      visit_date: visitDateStr,
      total_amount: totalAmount,
      status: initialStatus,
      notes: totalAmount > 0 ? 'Reserva online - 10% de desconto aplicado' : null,
      updated_at: new Date().toISOString()
    };

    if (userId) orderPayload.user_id = userId;

    if (finalOrderId) {
      // UPDATE existing order
      console.log('🔄 Atualizando pedido existente:', finalOrderId);
      const { data: orderData, error: orderError } = await (supabase as any)
        .from('orders')
        .update(orderPayload)
        .eq('id', finalOrderId)
        .select('id, confirmation_code') 
        .single();

      if (orderError) throw orderError;
      confirmationCode = orderData.confirmation_code;

      // Limpar itens antigos em paralelo para máxima velocidade
      await Promise.allSettled([
        (supabase as any).from('order_items').delete().eq('order_id', finalOrderId),
        (supabase as any).from('quad_reservations').delete().eq('order_id', finalOrderId),
        (supabase as any).from('kiosk_reservations').delete().eq('order_id', finalOrderId)
      ]);

    } else {
      // INSERT new order
      console.log('* Criando novo pedido');
      const { data: orderData, error: orderError } = await (supabase as any)
        .from('orders')
        .insert(orderPayload)
        .select('id, confirmation_code') 
        .single();

      if (orderError) throw orderError;
      finalOrderId = orderData.id;
      confirmationCode = orderData.confirmation_code;
    }

    if (finalOrderId) {
      let orderItems: any[] = [];
      
      if (orderItemsInput && orderItemsInput.length > 0) {
        orderItems = orderItemsInput.map(item => ({
          ...item,
          order_id: finalOrderId
        }));
      } else {
        // Fallback mapping if input is missing
        const scheduledPrices = getEntryPricesForDate(booking.entry.visitDate);
        const solidariaBlocked = isSolidariaBlockedForDate(booking.entry.visitDate);
        
        // 1. Adults
        booking.entry.adults.forEach((a) => {
          const price = (a.isTeacher || a.isStudent || a.isServer || (a as any).isBloodDonor || (!solidariaBlocked && a.takeDonation)) ? scheduledPrices.half : scheduledPrices.full;
          const label = a.isPCD ? 'Lessa Inclusão' : 
                       a.age >= 60 ? 'Lessa Vitalício' : 
                       a.isTeacher ? 'Lessa Professor Pass' :
                       (a as any).isBloodDonor ? 'Lessa Doador Pass' :
                       a.isStudent ? 'Lessa Estudante Pass' :
                       a.isServer ? 'Lessa Servidor Pass' :
                       a.isMember ? 'Associado Lessa Club' :
                       a.isCounterPayment ? 'Entrada no Balcão' :
                       a.isBirthday ? 'Lessa Aniversariante Pass' : 'Adulto';
          orderItems.push({ 
            order_id: finalOrderId, 
            product_id: label,
            quantity: a.quantity || 1, 
            unit_price: (a.age >= 60 || a.isPCD || a.isBirthday || a.isMember || a.isCounterPayment) ? 0 : price
          });
        });

        // 2. Children
        booking.entry.children.forEach((c) => {
          orderItems.push({ 
            order_id: finalOrderId, 
            product_id: c.isPCD ? 'Lessa Kids PCD' : 'Lessa Kids',
            quantity: c.quantity || 1, 
            unit_price: 0
          });
        });

        // 3. Kiosks
        booking.kiosks.filter(k => k.quantity > 0).forEach(k => {
          const label = k.type === 'maior' ? 'Grande' : k.type === 'menor' ? 'Médio' : 'Familiar';
          const priceMap: Record<string, number> = { maior: 150, menor: 100, familiar: 75 };
          orderItems.push({ 
            order_id: finalOrderId, 
            product_id: `Quiosque ${label}`,
            quantity: k.quantity, 
            unit_price: priceMap[k.type] ?? 75
          });
        });

        // 4. Quads
        booking.quads.filter(q => q.quantity > 0).forEach(q => {
          const baseMap: Record<string, number> = { individual: 150, dupla: 250, 'adulto-crianca': 200 };
          const labelMap: Record<string, string> = { individual: 'Individual', dupla: 'Dupla', 'adulto-crianca': 'Adulto + Criança' };
          orderItems.push({ 
            order_id: finalOrderId, 
            product_id: `Quadriciclo ${labelMap[q.type]}`,
            quantity: q.quantity, 
            unit_price: baseMap[q.type] || 0,
            metadata: { time_slot: q.time, time: q.time } 
          });
        });

        // 5. Additional Services
        if (booking.additionals && Array.isArray(booking.additionals)) {
          booking.additionals.filter(a => a.quantity > 0).forEach(a => {
            const labelMap: Record<string, string> = { 'soap-football': 'Futebol de Sabão', 'sport-fishing': 'Pesca Esportiva', 'pesca': 'Pesca Esportiva', 'futebol-sabao': 'Futebol de Sabão' };
            const priceMap: Record<string, number> = { 'soap-football': 10, 'sport-fishing': 20, 'pesca': 20, 'futebol-sabao': 10 };
            orderItems.push({
              order_id: finalOrderId,
              product_id: labelMap[a.type] || a.type,
              quantity: a.quantity,
              unit_price: priceMap[a.type] || 0
            });
          });
        }

        // 6. Hospedagem (Chalé)
        if (booking.chale && booking.chale.packageType) {
          const { CHALE_PACKAGES, calculateChaleTotal } = await import('@/lib/booking-types');
          const pkg = CHALE_PACKAGES[booking.chale.packageType];
          if (pkg) {
            const activeChaleIds = (booking.chale.chaleIds && booking.chale.chaleIds.length > 0)
              ? booking.chale.chaleIds
              : (booking.chale.chaleId ? [booking.chale.chaleId] : []);
            const chaletsCount = Math.max(1, activeChaleIds.length);
            const adults = chaletsCount > 1
              ? Math.max(1, booking.chale.adultsCount || activeChaleIds.reduce((acc, id) => acc + (booking.chale?.chaleOccupancies?.[id] === 'individual' ? 1 : 2), 0))
              : Math.min(2, Math.max(1, booking.chale.adultsCount || 2));
            const kids = booking.chale.childrenCount || 0;
            const chaleTotalPrice = calculateChaleTotal(
              booking.chale.packageType,
              adults,
              kids,
              booking.chale.checkInDate,
              booking.chale.checkOutDate,
              booking.chale.chaleOccupancies,
              activeChaleIds,
              booking.chale.childrenAges
            );
            const visitDateStr = (booking.chale.checkInDate || booking.entry.visitDate)
              ? format(new Date(booking.chale.checkInDate || booking.entry.visitDate!), 'yyyy-MM-dd')
              : null;
            const checkOutDateStr = booking.chale.checkOutDate
              ? format(new Date(booking.chale.checkOutDate), 'yyyy-MM-dd')
              : null;

            orderItems.push({
              order_id: finalOrderId,
              product_id: chaletsCount > 1 ? `Chalés (${chaletsCount} unidades): ${pkg.title}` : `Chalé: ${pkg.title}`,
              quantity: 1,
              unit_price: chaleTotalPrice,
              metadata: {
                package_type: pkg.id,
                package_title: pkg.title,
                chale_id: activeChaleIds[0] || booking.chale.chaleId || null,
                chale_ids: activeChaleIds,
                chalets_count: chaletsCount,
                chale_occupancies: booking.chale.chaleOccupancies || {},
                chale_kids: booking.chale.chaleKids || {},
                adults: adults,
                children: kids,
                children_ages: booking.chale.childrenAges || [],
                check_in: '15:00',
                check_out: '12:00',
                check_in_time: '15:00',
                check_out_time: '12:00',
                check_in_date: visitDateStr,
                check_out_date: checkOutDateStr,
                breakfast: 'Incluso das 07h às 10h',
                guest_names: booking.chale.guestNames || []
              }
            });
          }
        }

        // 7. Camping
        if (booking.camping && booking.camping.peopleCount > 0) {
          orderItems.push({
            order_id: finalOrderId,
            product_id: 'Área de Camping',
            quantity: booking.camping.peopleCount,
            unit_price: 100
          });
        }
      }

      if (orderItems.length > 0) {
        await (supabase as any).from('order_items').insert(orderItems);
      }
    }
  } catch (err: any) {
    console.error('Master sync process failed:', err);
    const msg = String(err?.message || '');
    if (msg.includes('statement timeout') || msg.includes('timeout') || msg.includes('57014')) {
      throw new Error('Instabilidade temporária de conexão com o banco de dados. Por favor, tente novamente em alguns segundos.');
    }
    throw new Error(`Erro Crítico no Sistema: ${err.message || 'Falha ao sincronizar dados'}`); 
  }

  // 3 e 4. Salvar quadriciclos e quiosques em paralelo para velocidade máxima
  try {
    const parallelReservations: Promise<any>[] = [];
    const activeQuads = booking.quads.filter(q => q.quantity > 0 && q.time);
    if (activeQuads.length > 0 && finalOrderId) {
      const quadReservations = activeQuads.map(q => {
        const validDate = q.date || entry.visitDate;
        return {
          order_id: finalOrderId,
          quad_type: q.type,
          reservation_date: format(new Date(validDate!), 'yyyy-MM-dd'),
          time_slot: q.time!,
          quantity: q.quantity,
        };
      });

      parallelReservations.push(
        (supabase.from('quad_reservations') as any).insert(quadReservations)
      );
    }

    const activeKiosks = booking.kiosks.filter(k => k.quantity > 0);
    if (activeKiosks.length > 0 && finalOrderId) {
      const kioskReservations: any[] = [];
      activeKiosks.forEach(k => {
        const validDate = k.date || entry.visitDate;
        if (k.selectedIds && k.selectedIds.length > 0) {
          k.selectedIds.forEach(kioskId => {
            kioskReservations.push({
              order_id: finalOrderId,
              kiosk_id: kioskId,
              kiosk_type: k.type,
              reservation_date: format(new Date(validDate!), 'yyyy-MM-dd'),
              quantity: 1
            });
          });
        } else {
          kioskReservations.push({
            order_id: finalOrderId,
            kiosk_type: k.type,
            reservation_date: format(new Date(validDate!), 'yyyy-MM-dd'),
            quantity: k.quantity
          });
        }
      });

      parallelReservations.push(
        (supabase.from('kiosk_reservations') as any).insert(kioskReservations)
      );
    }

    if (parallelReservations.length > 0) {
      await Promise.allSettled(parallelReservations);
    }
  } catch (err) {
    console.warn('Failed to save ancillary reservations:', err);
  }

  return { 
    id: finalOrderId || '', 
    confirmationCode: confirmationCode || 'PENDENTE',
    orderId: finalOrderId 
  };
}

export async function getAllQuadAvailabilities(date: string): Promise<Record<string, number>> {
  try {
    const fetchPromise = (supabase
      .from('quad_reservations') as any)
      .select('time_slot, quantity, orders!inner(status)')
      .eq('reservation_date', date);

    const timeoutPromise = new Promise<{ data: null; error: Error }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: new Error('Timeout') }), 1800)
    );

    const { data, error }: any = await Promise.race([fetchPromise, timeoutPromise]);

    const result: Record<string, number> = {};
    if (error || !data) return result;

    const confirmedStatuses = ['paid', 'pago', 'confirmed', 'confirmado', 'checked-in', 'completed'];

    data.forEach((r: any) => {
      const status = (r.orders?.status || '').toLowerCase();
      if (confirmedStatuses.includes(status)) {
        result[r.time_slot] = (result[r.time_slot] || 0) + (Number(r.quantity) || 0);
      }
    });

    return result;
  } catch {
    return {};
  }
}

export async function getQuadAvailability(date: string, timeSlot: string): Promise<number> {
  try {
    const fetchPromise = (supabase
      .from('quad_reservations') as any)
      .select('quantity, orders!inner(status)')
      .eq('reservation_date', date)
      .eq('time_slot', timeSlot);

    const timeoutPromise = new Promise<{ data: null; error: Error }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: new Error('Timeout') }), 1800)
    );

    const { data, error }: any = await Promise.race([fetchPromise, timeoutPromise]);

    if (error || !data) return 0;

    const confirmedStatuses = ['paid', 'pago', 'confirmed', 'confirmado', 'checked-in', 'completed'];

    return data
      .filter((r: any) => {
        const status = (r.orders?.status || '').toLowerCase();
        return confirmedStatuses.includes(status);
      })
      .reduce((sum: number, r: any) => sum + (Number(r.quantity) || 0), 0);
  } catch {
    return 0;
  }
}

export async function getBookedKioskIds(date: string): Promise<number[]> {
  try {
    const fetchPromise = (supabase
      .from('kiosk_reservations') as any)
      .select('id, kiosk_id, kiosk_type, orders!inner(status)')
      .eq('reservation_date', date)
      .order('id', { ascending: true });

    const timeoutPromise = new Promise<{ data: null; error: Error }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: new Error('Timeout') }), 1800)
    );

    const { data, error }: any = await Promise.race([fetchPromise, timeoutPromise]);

    if (error || !data) return [];

  // Apenas reservas pagas e confirmadas bloqueiam o quiosque
  // Reservas pendentes NÃO bloqueiam - apenas pagos e confirmados
  const blockedStatuses = [
    'paid', 'pago', 
    'confirmed', 'confirmado', 
    'checked-in', 'completed'
  ];

  const blockedReservations = data.filter((r: any) => {
    const status = (r.orders?.status || '').toLowerCase();
    return blockedStatuses.includes(status);
  });

  const bookedIds: number[] = [];

  // 1. First, add all specific IDs
  blockedReservations.forEach((r: any) => {
    const id = Number(r.kiosk_id);
    if (!isNaN(id) && id > 0) {
      bookedIds.push(id);
    }
  });

  // 2. Handle generic 'MAIOR' or 'MENOR' bookings
  // MAIOR is always ID 1 (unless 6, 7, 8 are used, but they are also 'maior')
  // MENOR starts from ID 2
  const genericMaiores = blockedReservations.filter((r: any) => r.kiosk_id === 'MAIOR' || (r.kiosk_id === null && r.kiosk_type === 'maior'));
  const genericMenores = blockedReservations.filter((r: any) => r.kiosk_id === 'MENOR' || (r.kiosk_id === null && r.kiosk_type === 'menor'));

  // Assign Maiores to ID 1
  for (const _ of genericMaiores) {
    if (!bookedIds.includes(1)) {
      bookedIds.push(1);
    }
  }

  // Assign Menores to IDs 2, 3, 4, 5
  for (const _ of genericMenores) {
    for (const menorId of [2, 3, 4, 5]) {
      if (!bookedIds.includes(menorId)) {
        bookedIds.push(menorId);
        break;
      }
    }
  }

  // Handle generic 'FAMILIAR' bookings -> IDs 6-12
  const genericFamiliares = blockedReservations.filter((r: any) => r.kiosk_id === 'FAMILIAR' || (r.kiosk_id === null && r.kiosk_type === 'familiar'));
  for (const _ of genericFamiliares) {
    for (const familiarId of [6, 7, 8, 9, 10, 11, 12]) {
      if (!bookedIds.includes(familiarId)) {
        bookedIds.push(familiarId);
        break;
      }
    }
  }

  // Retorna IDs únicos para evitar duplicidade visual
  return Array.from(new Set(bookedIds));
} catch {
  return [];
}
}

export function isChaleBlockedForRange(
  blockedDates: string[] | undefined,
  checkIn: string,
  checkOut?: string | null
): boolean {
  if (!Array.isArray(blockedDates) || blockedDates.length === 0 || !checkIn) return false;
  if (!checkOut || checkOut <= checkIn) {
    return blockedDates.includes(checkIn);
  }
  return blockedDates.some((d) => d >= checkIn && d < checkOut);
}

// Datas oficialmente bloqueadas para hospedagem em chalés (Natal 24-25/12)
export const CHALE_OFFICIAL_BLOCKED_DATES = ['2026-12-24', '2026-12-25'];

// Carrega os dias fechados do balneário (catalog_config.blockedDates -> blocked_dates) e sincroniza com booking-types
export async function getParkClosedDates(): Promise<string[]> {
  const { setRuntimeParkClosedDates } = await import('./booking-types');
  try {
    const catalogCfg = await getGlobalSetting<any>('catalog_config', null);
    if (catalogCfg && Array.isArray(catalogCfg.blockedDates)) {
      const cleanCatalog = Array.from(
        new Set(catalogCfg.blockedDates.map(String).filter((d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
      ).sort();
      setRuntimeParkClosedDates(cleanCatalog);
      return cleanCatalog;
    }

    const raw = await getGlobalSetting('blocked_dates', null);
    if (Array.isArray(raw)) {
      const clean = Array.from(
        new Set(raw.map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
      ).sort();
      setRuntimeParkClosedDates(clean);
      return clean;
    }
  } catch (err) {
    console.warn('Erro ao carregar dias fechados do balneário:', err);
  }
  setRuntimeParkClosedDates([]);
  return [];
}

export async function saveParkClosedDates(dates: string[]): Promise<boolean> {
  const { setRuntimeParkClosedDates } = await import('./booking-types');
  const clean = Array.from(
    new Set(dates.map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
  ).sort();
  setRuntimeParkClosedDates(clean);
  const ok = await updateGlobalSetting('blocked_dates', clean);
  await updateGlobalSetting('blocked_dates_v2_init', true);
  return ok;
}

export async function getChaleBlockedDatesMap(): Promise<Record<number, string[]>> {
  const parkClosed = await getParkClosedDates();
  const baseBlocked = Array.from(new Set([...CHALE_OFFICIAL_BLOCKED_DATES, ...parkClosed])).sort();
  const normalized: Record<number, string[]> = {};
  // Aplica bloqueios oficiais apenas como padrão inicial para chalés sem configuração própria salva
  for (let id = 1; id <= 18; id += 1) {
    normalized[id] = [...baseBlocked];
  }
  try {
    const raw = await getGlobalSetting('chale_blocked_dates', {});
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      Object.entries(raw).forEach(([k, val]) => {
        const id = Number(k);
        if (!isNaN(id) && id > 0 && Array.isArray(val)) {
          // Respeita exatamente as datas salvas para o chalé (incluindo lista vazia [] se o proprietário/admin desbloqueou tudo)
          normalized[id] = Array.from(
            new Set(val.map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
          ).sort();
        }
      });
    }
    return normalized;
  } catch (err) {
    console.warn('Erro ao carregar datas bloqueadas por chalé:', err);
    return normalized;
  }
}

export async function getBookedChaleIds(
  date?: string | null,
  outDate?: string | null,
  excludeOrderId?: string | null
): Promise<number[]> {
  // Chalés indisponíveis por padrão (Chalés 07-18 Coleção Fundadores / Harmonia indisponíveis até serem liberados no Painel Admin; Chalé 06 tem ocupação indeterminada)
  const defaultUnavailable = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
  
  try {
    const [customDisabled, indeterminateOccupied, blockedDatesMap, harmoniaOwnersRaw] = await Promise.all([
      getGlobalSetting('disabled_chale_ids', defaultUnavailable),
      getGlobalSetting('indeterminate_occupied_chale_ids', [6]),
      getChaleBlockedDatesMap(),
      getGlobalSetting('harmonia_chales_owners_v1', [] as any[])
    ]);
    const openHarmoniaBookingIds = new Set<number>(
      Array.isArray(harmoniaOwnersRaw)
        ? harmoniaOwnersRaw
            .filter((o: any) => o?.status === 'OWNED' && Boolean(o?.allowThirdPartyRentals))
            .map((o: any) => {
              const cid = Number(o.chaleId);
              return cid >= 1 && cid <= 12 ? cid + 6 : cid;
            })
            .filter((n: number) => !isNaN(n))
        : []
    );
    const bookedIds: number[] = [
      ...(Array.isArray(customDisabled)
        ? customDisabled.map(Number).filter(n => !isNaN(n) && !openHarmoniaBookingIds.has(n))
        : defaultUnavailable.filter(n => !openHarmoniaBookingIds.has(n))),
      ...(Array.isArray(indeterminateOccupied)
        ? indeterminateOccupied.map(Number).filter(n => !isNaN(n))
        : [6]),
    ];

    if (!date) return Array.from(new Set(bookedIds));

    // Incluir chalés bloqueados especificamente para esta data ou período
    Object.entries(blockedDatesMap).forEach(([idStr, dates]) => {
      if (isChaleBlockedForRange(dates, date, outDate)) {
        const numId = Number(idStr);
        if (!isNaN(numId) && numId > 0) bookedIds.push(numId);
      }
    });

    const blockedStatuses = ['paid', 'pago', 'confirmed', 'confirmado', 'checked-in', 'completed'];

    // Buscar pedidos pagos ou confirmados para checar reservas de chalé na data especificada
    const { data, error } = await (supabase
      .from('orders') as any)
      .select('id, status, visit_date, order_items(id, product_id, metadata)')
      .in('status', blockedStatuses);

    if (!error && Array.isArray(data)) {
      data.forEach((order: any) => {
        if (excludeOrderId && order.id === excludeOrderId) return;
        const orderDate = order.visit_date ? order.visit_date.split('T')[0] : null;
        (order.order_items || []).forEach((item: any) => {
          const prod = (item.product_id || '').toLowerCase();
          if (prod.includes('chalé') || prod.includes('chale') || prod.includes('hospedagem')) {
            let meta: any = item.metadata;
            if (typeof meta === 'string') {
              try { meta = JSON.parse(meta); } catch { meta = {}; }
            }
            meta = meta || {};

            const unitIds: number[] = Array.isArray(meta.chale_ids) && meta.chale_ids.length > 0
              ? meta.chale_ids.map(Number).filter((n: number) => !isNaN(n) && n > 0)
              : (meta.chale_id ? [Number(meta.chale_id)].filter((n: number) => !isNaN(n) && n > 0) : []);

            const checkIn = (meta.check_in_date || orderDate || '').split('T')[0];
            const checkOut = (meta.check_out_date || checkIn || '').split('T')[0];

            let isMatching = false;
            // Regra Hoteleira: O hóspede sai ao meio-dia e o próximo entra às 15h.
            // Portanto, a data de check-out NÃO colide com uma nova entrada no mesmo dia.
            if (checkIn && checkOut) {
              if (outDate) {
                // Intervalo [date, outDate) contra [checkIn, checkOut)
                if (checkIn === checkOut) {
                  isMatching = (checkIn >= date && checkIn < outDate);
                } else {
                  isMatching = (checkIn < outDate && checkOut > date);
                }
              } else {
                // Verificação de uma única noite `date`
                if (checkIn === checkOut) {
                  isMatching = (date === checkIn);
                } else {
                  isMatching = (date >= checkIn && date < checkOut);
                }
              }
            } else if (orderDate) {
              isMatching = (date === orderDate);
            }

            if (isMatching && unitIds.length > 0) {
              unitIds.forEach((numId) => bookedIds.push(numId));
            }
          }
        });
      });
    }

    return Array.from(new Set(bookedIds));
  } catch (err) {
    console.warn('Erro ao verificar chalés reservados:', err);
    return defaultUnavailable;
  }
}

export async function getKioskAvailability(date: string, type: string): Promise<number> {
  const { data, error } = await (supabase
    .from('kiosk_reservations') as any)
    .select('quantity, orders!inner(status)')
    .eq('reservation_date', date)
    .eq('kiosk_type', type);

  if (error || !data) return 0;

  const confirmedStatuses = ['paid', 'pago', 'confirmed', 'confirmado', 'checked-in', 'completed'];

  return data
    .filter((r: any) => {
      const status = (r.orders?.status || '').toLowerCase();
      return confirmedStatuses.includes(status);
    })
    .reduce((sum: number, r: any) => sum + (Number(r.quantity) || 0), 0);
}

export async function getBookingCount(): Promise<number> {
  const { count, error } = await supabase
    .from('bookings')
    .select('*', { count: 'exact', head: true });

  if (error) return 0;
  return count || 0;
}

export async function getGlobalSetting(key: string, defaultValue: any = null): Promise<any> {
  try {
    const local = typeof window !== 'undefined' ? localStorage.getItem(`setting_${key}`) : null;
    
    const fetchPromise = (supabase.from('site_settings') as any)
      .select('value')
      .eq('key', key)
      .maybeSingle();

    const timeoutPromise = new Promise<{ data: null; error: Error }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: new Error('Timeout') }), 5000)
    );

    const { data, error }: any = await Promise.race([fetchPromise, timeoutPromise]);
    
    if (error || !data) {
      if (local !== null) {
        try { return JSON.parse(local); } catch { return local; }
      }
      return defaultValue;
    }
    const val = typeof data.value === 'string' ? JSON.parse(data.value) : data.value;
    if (typeof window !== 'undefined') {
      try { localStorage.setItem(`setting_${key}`, JSON.stringify(val)); } catch {}
    }
    return val;
  } catch (error) {
    console.error(`Error fetching setting ${key}:`, error);
    const local = typeof window !== 'undefined' ? localStorage.getItem(`setting_${key}`) : null;
    if (local !== null) {
      try { return JSON.parse(local); } catch { return local; }
    }
    return defaultValue;
  }
}

export async function updateGlobalSetting(key: string, value: any): Promise<boolean> {
  try {
    if (typeof window !== 'undefined') {
      try { localStorage.setItem(`setting_${key}`, JSON.stringify(value)); } catch {}
      window.dispatchEvent(new CustomEvent('global_setting_updated', { detail: { key, value } }));
    }
    const { error } = await (supabase.from('site_settings') as any)
      .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    
    if (error) {
      console.error(`[BookingService] Erro ao sincronizar site_settings.${key} na nuvem:`, error);
      return false;
    }
    return true;
  } catch (error) {
    console.error(`Error updating setting ${key}:`, error);
    return false;
  }
}

export interface RescheduleReservationParams {
  id: string;
  isOrder: boolean;
  newDate: string; // 'yyyy-MM-dd'
  newCheckOutDate?: string | null; // 'yyyy-MM-dd' opcional para estadias multi-dia (ex: chalés)
  skipConflictCheck?: boolean;
}

export interface RescheduleReservationResult {
  success: boolean;
  error?: string;
  updatedCheckInDate: string;
  updatedCheckOutDate?: string | null;
}

/**
 * Regra unificada de reagendamento de reservas (entradas, quiosques, quadriciclos, chalés, camping e novos serviços).
 * Atualiza o registro principal (orders/bookings), as reservas vinculadas (kiosk_reservations, quad_reservations)
 * e os metadados de data em order_items (check_in_date, check_out_date, visit_date, reservation_date).
 */
export async function rescheduleReservation(
  params: RescheduleReservationParams
): Promise<RescheduleReservationResult> {
  const cleanInDate = String(params.newDate || '').split('T')[0];
  if (!cleanInDate) {
    return { success: false, error: 'Informe a nova data da reserva.', updatedCheckInDate: '' };
  }

  const explicitOutDate = params.newCheckOutDate ? String(params.newCheckOutDate).split('T')[0] : null;
  if (explicitOutDate && explicitOutDate < cleanInDate) {
    return {
      success: false,
      error: 'A data de saída não pode ser anterior à data de entrada.',
      updatedCheckInDate: cleanInDate,
      updatedCheckOutDate: explicitOutDate
    };
  }

  try {
    if (!params.isOrder) {
      const { error: bookingErr } = await (supabase.from('bookings') as any)
        .update({ visit_date: cleanInDate })
        .eq('id', params.id);
      if (bookingErr) throw bookingErr;

      await Promise.all([
        (supabase.from('kiosk_reservations') as any)
          .update({ reservation_date: cleanInDate })
          .eq('booking_id', params.id),
        (supabase.from('quad_reservations') as any)
          .update({ reservation_date: cleanInDate })
          .eq('booking_id', params.id),
      ]);

      return { success: true, updatedCheckInDate: cleanInDate, updatedCheckOutDate: explicitOutDate };
    }

    // 1. Buscar pedido e todos os order_items vinculados
    const [{ data: orderRow, error: orderFetchErr }, { data: orderItems, error: itemsFetchErr }] = await Promise.all([
      (supabase.from('orders') as any).select('id, booking_id, visit_date').eq('id', params.id).maybeSingle(),
      (supabase.from('order_items') as any).select('id, product_id, metadata').eq('order_id', params.id),
    ]);

    if (orderFetchErr) throw orderFetchErr;
    if (itemsFetchErr) throw itemsFetchErr;

    const itemsList = Array.isArray(orderItems) ? orderItems : [];
    let resolvedCheckOutDate: string | null = explicitOutDate;

    const itemUpdates: Array<{ id: string; metadata: Record<string, any> }> = [];
    const chaleChecks: Array<{ unitIds: number[]; checkIn: string; checkOut: string }> = [];

    for (const item of itemsList) {
      const prod = String(item.product_id || '').toLowerCase();
      let meta: Record<string, any> = {};
      if (typeof item.metadata === 'string') {
        try {
          meta = JSON.parse(item.metadata) || {};
        } catch {
          meta = {};
        }
      } else if (item.metadata && typeof item.metadata === 'object') {
        meta = { ...item.metadata };
      }

      const isChaleItem =
        prod.includes('chalé') ||
        prod.includes('chale') ||
        prod.includes('hospedagem') ||
        Boolean(meta.check_in_date) ||
        Boolean(meta.check_out_date);

      if (isChaleItem) {
        const oldInStr = String(meta.check_in_date || orderRow?.visit_date || '').split('T')[0];
        const oldOutStr = String(meta.check_out_date || oldInStr).split('T')[0];

        let nextOutStr = explicitOutDate;
        if (!nextOutStr) {
          let nights = 0;
          if (oldInStr && oldOutStr) {
            const parsedOldIn = parseISO(oldInStr);
            const parsedOldOut = parseISO(oldOutStr);
            if (isValid(parsedOldIn) && isValid(parsedOldOut)) {
              nights = Math.max(0, differenceInCalendarDays(parsedOldOut, parsedOldIn));
            }
          }
          const parsedNewIn = parseISO(cleanInDate);
          nextOutStr = isValid(parsedNewIn) ? format(addDays(parsedNewIn, nights), 'yyyy-MM-dd') : cleanInDate;
        }

        resolvedCheckOutDate = nextOutStr;

        const unitIds: number[] =
          Array.isArray(meta.chale_ids) && meta.chale_ids.length > 0
            ? meta.chale_ids.map(Number).filter((n: number) => !isNaN(n) && n > 0)
            : meta.chale_id
              ? [Number(meta.chale_id)].filter((n: number) => !isNaN(n) && n > 0)
              : [];

        if (unitIds.length > 0) {
          chaleChecks.push({ unitIds, checkIn: cleanInDate, checkOut: nextOutStr });
        }

        itemUpdates.push({
          id: item.id,
          metadata: {
            ...meta,
            check_in_date: cleanInDate,
            check_out_date: nextOutStr,
          },
        });
      } else if (meta.visit_date || meta.reservation_date) {
        itemUpdates.push({
          id: item.id,
          metadata: {
            ...meta,
            ...(meta.visit_date ? { visit_date: cleanInDate } : {}),
            ...(meta.reservation_date ? { reservation_date: cleanInDate } : {}),
          },
        });
      }
    }

    // 2. Validar conflito de disponibilidade de chalés (excluindo o próprio pedido)
    if (!params.skipConflictCheck && chaleChecks.length > 0) {
      for (const check of chaleChecks) {
        const bookedIds = await getBookedChaleIds(check.checkIn, check.checkOut, params.id);
        const conflicts = check.unitIds.filter((uid) => bookedIds.includes(uid));
        if (conflicts.length > 0) {
          const labels = conflicts.map((uid) => `Chalé ${String(uid).padStart(2, '0')}`).join(', ');
          return {
            success: false,
            error: `${labels} já está ocupado ou bloqueado para o período selecionado. Escolha outra data.`,
            updatedCheckInDate: cleanInDate,
            updatedCheckOutDate: resolvedCheckOutDate,
          };
        }
      }
    }

    // 3. Atualizar pedido principal (orders)
    const { error: orderUpdateErr } = await (supabase.from('orders') as any)
      .update({
        visit_date: cleanInDate,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.id);
    if (orderUpdateErr) throw orderUpdateErr;

    // 4. Atualizar todos os order_items com metadados de data
    for (const upd of itemUpdates) {
      const { error: itemUpdErr } = await (supabase.from('order_items') as any)
        .update({ metadata: upd.metadata })
        .eq('id', upd.id);
      if (itemUpdErr) throw itemUpdErr;
    }

    // 5. Atualizar reservas vinculadas (bookings, kiosk_reservations, quad_reservations)
    const sideUpdates: Promise<any>[] = [
      (supabase.from('kiosk_reservations') as any)
        .update({ reservation_date: cleanInDate })
        .eq('order_id', params.id),
      (supabase.from('quad_reservations') as any)
        .update({ reservation_date: cleanInDate })
        .eq('order_id', params.id),
    ];
    if (orderRow?.booking_id) {
      sideUpdates.push(
        (supabase.from('bookings') as any)
          .update({ visit_date: cleanInDate })
          .eq('id', orderRow.booking_id)
      );
    }
    await Promise.all(sideUpdates);

    return {
      success: true,
      updatedCheckInDate: cleanInDate,
      updatedCheckOutDate: resolvedCheckOutDate,
    };
  } catch (err: any) {
    console.error('[BookingService] Erro ao reagendar reserva:', err);
    return {
      success: false,
      error: err?.message || 'Erro ao reagendar reserva no banco de dados.',
      updatedCheckInDate: cleanInDate,
      updatedCheckOutDate: explicitOutDate,
    };
  }
}

/**
 * Antes de reativar ou marcar como paga uma reserva de chalé no Painel Admin,
 * verifica se o chalé original ainda está livre. Se já estiver ocupado por outro hóspede,
 * realoca automaticamente para um chalé disponível equivalente ou bloqueia se não houver vaga.
 */
export async function resolveChaleConflictBeforeActivate(orderId: string): Promise<{
  ok: boolean;
  reallocated: boolean;
  details?: string;
  error?: string;
}> {
  if (!orderId) return { ok: true, reallocated: false };
  try {
    const { data: orderRow, error: orderErr } = await (supabase as any)
      .from('orders')
      .select('id, visit_date, notes, order_items(id, product_id, product_name, metadata)')
      .eq('id', orderId)
      .maybeSingle();

    if (orderErr || !orderRow || !Array.isArray(orderRow.order_items)) {
      return { ok: true, reallocated: false };
    }

    const chaleItems = orderRow.order_items.filter((item: any) => {
      const txt = `${item.product_name || ''} ${item.product_id || ''}`.toLowerCase();
      const meta = typeof item.metadata === 'string' ? (() => { try { return JSON.parse(item.metadata); } catch { return {}; } })() : (item.metadata || {});
      return txt.includes('chal') || Boolean(meta.chale_id) || (Array.isArray(meta.chale_ids) && meta.chale_ids.length > 0);
    });

    if (chaleItems.length === 0) return { ok: true, reallocated: false };

    const ALVENARIA = [1, 2, 3, 4, 5, 6];
    const HARMONIA = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
    const logs: string[] = [];
    let anyReallocated = false;

    for (const item of chaleItems) {
      const meta = typeof item.metadata === 'string' ? (() => { try { return JSON.parse(item.metadata); } catch { return {}; } })() : (item.metadata || {});
      const unitIds: number[] = Array.isArray(meta.chale_ids) && meta.chale_ids.length > 0
        ? meta.chale_ids.map(Number).filter((n: number) => !isNaN(n) && n > 0)
        : (meta.chale_id ? [Number(meta.chale_id)] : []);

      const checkIn = String(meta.check_in_date || orderRow.visit_date || '').split('T')[0];
      const checkOut = String(meta.check_out_date || checkIn).split('T')[0];
      if (!checkIn || unitIds.length === 0) continue;

      const bookedIds = await getBookedChaleIds(checkIn, checkOut, orderId);
      const nextUnitIds: number[] = [];
      const movedFrom: Array<{ from: number; to: number }> = [];
      let itemChanged = false;

      for (const uid of unitIds) {
        if (!bookedIds.includes(uid) && !nextUnitIds.includes(uid)) {
          nextUnitIds.push(uid);
          continue;
        }
        const pool = uid <= 6 ? ALVENARIA : HARMONIA;
        const orderedCandidates = [
          ...pool.filter((c) => c > uid),
          ...pool.filter((c) => c < uid),
        ];
        const nextFree = orderedCandidates.find(
          (c) => !bookedIds.includes(c) && !nextUnitIds.includes(c)
        );
        if (!nextFree) {
          return {
            ok: false,
            reallocated: false,
            error: `O Chalé ${String(uid).padStart(2, '0')} já está ocupado neste período e não há outro chalé livre equivalente para realocar.`,
          };
        }
        nextUnitIds.push(nextFree);
        bookedIds.push(nextFree);
        movedFrom.push({ from: uid, to: nextFree });
        itemChanged = true;
        anyReallocated = true;
        logs.push(`Chalé ${String(uid).padStart(2, '0')} → Chalé ${String(nextFree).padStart(2, '0')}`);
      }

      if (itemChanged) {
        const nextChaleKids = { ...(meta.chale_kids || {}) };
        const nextChaleOcc = { ...(meta.chale_occupancies || {}) };
        for (const m of movedFrom) {
          const fromK = String(m.from);
          const toK = String(m.to);
          if (fromK in nextChaleKids) {
            nextChaleKids[toK] = nextChaleKids[fromK];
            delete nextChaleKids[fromK];
          }
          if (fromK in nextChaleOcc) {
            nextChaleOcc[toK] = nextChaleOcc[fromK];
            delete nextChaleOcc[fromK];
          }
        }

        const updatedMeta: Record<string, any> = {
          ...meta,
          chale_id: nextUnitIds[0],
          chale_ids: nextUnitIds,
          chale_kids: nextChaleKids,
          chale_occupancies: nextChaleOcc,
          reallocated_from: movedFrom,
          reallocated_at: new Date().toISOString(),
        };

        const replaceChaleLabel = (raw: string) => {
          let res = raw;
          for (const m of movedFrom) {
            res = res.replace(new RegExp(`Chal[eé]\\s*0?${m.from}\\b`, 'gi'), `Chalé ${String(m.to).padStart(2, '0')}`);
          }
          return res;
        };

        const { error: updErr } = await (supabase.from('order_items') as any)
          .update({
            metadata: updatedMeta,
            product_id: item.product_id ? replaceChaleLabel(String(item.product_id)) : item.product_id,
            product_name: item.product_name ? replaceChaleLabel(String(item.product_name)) : item.product_name,
          })
          .eq('id', item.id);
        if (updErr) throw updErr;
      }
    }

    if (anyReallocated && logs.length > 0) {
      const noteLine = `[AUTO-REALOCAÇÃO ${new Date().toISOString().slice(0, 16).replace('T', ' ')}]: ${logs.join('; ')}`;
      const nextNotes = orderRow.notes ? `${orderRow.notes}\n${noteLine}` : noteLine;
      await (supabase.from('orders') as any)
        .update({ notes: nextNotes, updated_at: new Date().toISOString() })
        .eq('id', orderId);
    }

    return { ok: true, reallocated: anyReallocated, details: logs.join('; ') };
  } catch (err: any) {
    console.error('[BookingService] Erro ao validar conflito de chalé:', err);
    return {
      ok: false,
      reallocated: false,
      error: err?.message || 'Erro ao verificar disponibilidade de chalé antes de reativar.',
    };
  }
}
