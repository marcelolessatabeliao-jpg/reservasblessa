import { CHALE_PACKAGES, CHALE_UNITS, isOperatingDay } from '@/lib/booking-types';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  buildChaleTermsAcceptanceRecord,
  CHALE_TERMS_VERSION,
  ChaleTermsAcceptanceRecord
} from '@/components/booking/ChaleTermsModal';

export interface ChaleUnitGuestSplit {
  chaleId: number;
  occupancyType: 'casal' | 'individual';
  adults: number;
  children: number;
  adultNames: string[];
  childNames: { name: string; ageLabel: string; ageGroup: 'under11' | '12plus' }[];
}

export function parseChaleMetadata(rawMeta: any): Record<string, any> {
  if (!rawMeta) return {};
  if (typeof rawMeta === 'string') {
    try {
      const parsed = JSON.parse(rawMeta);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof rawMeta === 'object' ? rawMeta : {};
}

export function extractChaleIdsFromMetadata(rawMeta: any, fallbackText?: string): number[] {
  const meta = parseChaleMetadata(rawMeta);
  if (Array.isArray(meta.chale_ids) && meta.chale_ids.length > 0) {
    const clean = Array.from(
      new Set(
        meta.chale_ids
          .map((id: any) => Number(id))
          .filter((n: number) => Number.isFinite(n) && n > 0)
      )
    );
    if (clean.length > 0) return clean;
  }
  if (meta.chale_id !== undefined && meta.chale_id !== null && meta.chale_id !== '') {
    const single = Number(meta.chale_id);
    if (Number.isFinite(single) && single > 0) return [single];
  }
  if (fallbackText) {
    const match = fallbackText.match(/chal[ée]\s*0?(\d+)/i);
    if (match) {
      const fromText = Number(match[1]);
      if (Number.isFinite(fromText) && fromText > 0) return [fromText];
    }
  }
  return [];
}

export function formatChaleModelLabel(chaleIds: number[]): string {
  const clean = Array.from(new Set((chaleIds || []).map(Number).filter((n) => Number.isFinite(n) && n > 0)));
  if (clean.length === 0) return 'Alvenaria Tradicional';
  const types = new Set(
    clean.map((id) => CHALE_UNITS.find((u) => u.id === id)?.type || (id >= 7 ? 'vidro' : 'alvenaria'))
  );
  if (types.has('alvenaria') && types.has('vidro')) return 'Alvenaria e Vidro Panorâmico';
  if (types.has('vidro')) return 'Vidro Panorâmico';
  return 'Alvenaria Tradicional';
}

export function formatChaleIdsLabel(chaleIds: number[], compact = false): string {
  const clean = Array.from(new Set((chaleIds || []).map(Number).filter((n) => Number.isFinite(n) && n > 0)));
  if (clean.length === 0) return 'Chalé 01';
  const formatted = clean.map((id) => `${String(id).padStart(2, '0')}${id >= 7 ? ' Harmonia' : ''}`);
  if (formatted.length === 1) return `Chalé ${formatted[0]}`;
  if (compact) return `Chalés ${formatted.join(', ')}`;
  if (formatted.length === 2) return `Chalés ${formatted[0]} e ${formatted[1]}`;
  return `Chalés ${formatted.slice(0, -1).join(', ')} e ${formatted[formatted.length - 1]}`;
}

export function splitChaleUnitsFromMetadata(rawMeta: any, fallbackGuestName?: string): ChaleUnitGuestSplit[] {
  const meta = parseChaleMetadata(rawMeta);
  const extractedIds = extractChaleIdsFromMetadata(meta);
  const chaleIds = extractedIds.length > 0 ? extractedIds : [1];

  const occupancies: Record<string, 'casal' | 'individual'> =
    meta.chale_occupancies && typeof meta.chale_occupancies === 'object' ? meta.chale_occupancies : {};
  const kidsMap: Record<string, ('under11' | '12plus')[]> =
    meta.chale_kids && typeof meta.chale_kids === 'object' ? meta.chale_kids : {};
  const childrenAges: ('under11' | '12plus')[] = Array.isArray(meta.children_ages) ? meta.children_ages : [];

  const rawNames: string[] = Array.isArray(meta.guest_names)
    ? meta.guest_names.map((n: any) => String(n || '').trim())
    : meta.guest_names && typeof meta.guest_names === 'object'
      ? Object.values(meta.guest_names).map((n: any) => String(n || '').trim())
      : [];

  // Determina a modalidade (casal vs individual) de cada unidade
  const unitModes: ('casal' | 'individual')[] = chaleIds.map((cId) => {
    const explicit = occupancies[cId] ?? occupancies[String(cId)];
    if (explicit === 'individual' || explicit === 'casal') return explicit;
    if (chaleIds.length === 1) {
      if (meta.occupancy_type === 'individual' || Number(meta.adults) === 1) return 'individual';
      return 'casal';
    }
    return 'casal';
  });

  const computedTotalAdults = unitModes.reduce((acc, m) => acc + (m === 'individual' ? 1 : 2), 0);
  const totalAdultsOffset =
    chaleIds.length > 1
      ? computedTotalAdults
      : Number(meta.adults || computedTotalAdults || 2);

  let adultCursor = 0;
  let kidCursor = 0;

  const splits: ChaleUnitGuestSplit[] = chaleIds.map((cId, unitIdx) => {
    const mode = unitModes[unitIdx];
    const unitAdultsCount = mode === 'individual' ? 1 : 2;
    const adultNames: string[] = [];

    const name1 = rawNames[adultCursor];
    if (name1) {
      adultNames.push(name1);
    } else if (unitIdx === 0 && fallbackGuestName) {
      adultNames.push(fallbackGuestName.trim());
    }
    adultCursor++;

    if (mode !== 'individual') {
      const name2 = rawNames[adultCursor];
      if (name2) {
        adultNames.push(name2);
      }
      adultCursor++;
    }

    const mappedUnitKids = kidsMap[cId] ?? kidsMap[String(cId)];
    let unitKidsAges: ('under11' | '12plus')[] = [];
    if (Array.isArray(mappedUnitKids) && mappedUnitKids.length > 0) {
      unitKidsAges = mappedUnitKids;
    } else if (chaleIds.length === 1) {
      if (childrenAges.length > 0) {
        unitKidsAges = childrenAges;
      } else {
        const declaredKids = Number(meta.children || 0);
        const trailingNames = rawNames.slice(totalAdultsOffset).filter(Boolean).length;
        const count = Math.max(declaredKids, trailingNames);
        unitKidsAges = Array.from({ length: count }, () => 'under11');
      }
    }

    const childNames: { name: string; ageLabel: string; ageGroup: 'under11' | '12plus' }[] = [];
    unitKidsAges.forEach((ageCode, kIdx) => {
      const kidName = rawNames[totalAdultsOffset + kidCursor] || `Criança ${kIdx + 1}`;
      const ageGroup: 'under11' | '12plus' = ageCode === '12plus' ? '12plus' : 'under11';
      childNames.push({
        name: kidName,
        ageLabel: ageGroup === '12plus' ? '12+ anos • Filho(a) Hóspede' : 'Até 11 anos • Filho(a) Hóspede',
        ageGroup
      });
      kidCursor++;
    });

    return {
      chaleId: cId,
      occupancyType: mode,
      adults: unitAdultsCount,
      children: childNames.length,
      adultNames,
      childNames
    };
  });

  // Fallback de segurança caso existam crianças declaradas sem chale_kids em reserva multi-unidade
  const totalDeclaredKids = Math.max(Number(meta.children || 0), childrenAges.length);
  const assignedKids = splits.reduce((acc, s) => acc + s.childNames.length, 0);
  if (totalDeclaredKids > assignedKids && splits.length > 0) {
    for (let idx = assignedKids; idx < totalDeclaredKids; idx++) {
      const ageCode: 'under11' | '12plus' = childrenAges[idx] === '12plus' ? '12plus' : 'under11';
      const kidName = rawNames[totalAdultsOffset + idx] || `Criança ${idx + 1}`;
      splits[0].childNames.push({
        name: kidName,
        ageLabel: ageCode === '12plus' ? '12+ anos • Filho(a) Hóspede' : 'Até 11 anos • Filho(a) Hóspede',
        ageGroup: ageCode
      });
      splits[0].children = splits[0].childNames.length;
    }
  }

  return splits;
}

export interface ParsedChaleDetails {
  isHospedagem: boolean;
  chaleIds: number[];
  chaleLabel: string;
  packageTitle: string;
  packageType: string;
  checkInDateStr: string;
  checkInTime: string;
  checkOutDateStr: string;
  checkOutTime: string;
  occupancyLabel: string;
  adultsCount: number;
  childrenCount: number;
  adultsList: { label: string; name: string; chaleId: number }[];
  childrenList: { label: string; name: string; ageLabel: string; chaleId: number }[];
  chalePrice: number;
  chaleGrossPrice: number;
  termsAcceptance: ChaleTermsAcceptanceRecord;
  otherItems: {
    name: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    timeSlot?: string;
    details?: string;
  }[];
}

export const DEMO_HOSPEDAGEM_ORDER = {
  id: 'cha89310-0000-4000-8000-000000008931',
  confirmation_code: 'CHA-8931',
  customer_name: 'Carlos Oliveira',
  customer_phone: '(69) 99341-2290',
  customer_cpf: '123.456.789-00',
  visit_date: '2026-11-06',
  total_amount: 1174.50,
  payment_method: 'PIX',
  status: 'paid',
  notes: 'Reserva online - 10% de desconto aplicado. Hospedagem Chalé 01 + Quiosque 02 + Quadriciclo Dupla.',
  created_at: '2026-11-06T10:00:00.000Z',
  is_demo: true,
  order_items: [
    {
      id: 'demo-item-chale-1',
      product_id: 'Chalé 01: Combo Sex a Dom (2 Noites)',
      product_name: 'Chalé 01 — Combo Sex a Dom (2 Noites • 10% OFF)',
      quantity: 1,
      unit_price: 909.00,
      total_price: 909.00,
      metadata: {
        package_type: 'combo-2n-sex-dom',
        package_title: 'Combo 2 Noites — Sexta a Domingo (10% OFF)',
        chale_id: 1,
        chale_ids: [1],
        chalets_count: 1,
        chale_occupancies: { 1: 'casal' },
        chale_kids: { 1: ['under11'] },
        adults: 2,
        children: 1,
        children_ages: ['under11'],
        guest_names: [
          'Carlos Oliveira',
          'Fernanda Oliveira',
          'Lucas Oliveira (8 anos)'
        ],
        check_in_date: '2026-11-06',
        check_in_time: '15:00',
        check_out_date: '2026-11-08',
        check_out_time: '12:00 (Day Use no parque até 17:00)',
        include_sunday_day_use: true,
        chale_gross_price: 1010.00,
        chale_net_price: 909.00
      }
    },
    {
      id: 'demo-item-kiosk-2',
      product_id: 'Quiosque 02',
      product_name: 'Quiosque 02 (Médio • Churrasqueira, Pia e Grelha)',
      quantity: 1,
      unit_price: 90.00,
      total_price: 90.00,
      metadata: {
        selectedIds: [2]
      }
    },
    {
      id: 'demo-item-quad-1',
      product_id: 'Quad De Dupla',
      product_name: 'Passeio de Quadriciclo — De Dupla (2 Pessoas)',
      quantity: 1,
      unit_price: 175.50,
      total_price: 175.50,
      metadata: {
        time_slot: '10:00',
        time: '10:00'
      }
    }
  ],
  quad_reservations: [
    {
      quad_type: 'dupla',
      time_slot: '10:00',
      quantity: 1
    }
  ]
};

export function formatDateSafe(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    const clean = dateStr.split('T')[0];
    const parsed = parseISO(clean);
    if (!isNaN(parsed.getTime())) {
      return format(parsed, "dd/MM/yyyy (EEEE)", { locale: ptBR });
    }
  } catch {
    // ignore
  }
  return dateStr;
}

export function formatShortDateSafe(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    const clean = dateStr.split('T')[0];
    const parsed = parseISO(clean);
    if (!isNaN(parsed.getTime())) {
      return format(parsed, "dd/MM/yyyy", { locale: ptBR });
    }
  } catch {
    // ignore
  }
  return dateStr;
}

export function formatCpfDisplay(cpf?: string | null): string {
  if (!cpf) return 'Não informado';
  const digits = String(cpf).replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  }
  return String(cpf);
}

export function formatPhoneDisplay(phone?: string | null): string {
  if (!phone) return 'Não informado';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }
  return String(phone);
}

export function getLocalChaleOrdersForSearch(): any[] {
  const results: any[] = [DEMO_HOSPEDAGEM_ORDER];
  try {
    const raw = localStorage.getItem('lessa_admin_chale_reservations_v2');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((res: any) => {
          if (!res || res.confirmationCode === 'CHA-8931') return;
          results.push({
            id: res.orderId || res.id || `local-${res.chaleId}`,
            confirmation_code: res.confirmationCode || `CHA-0${res.chaleId}`,
            customer_name: res.guestName || 'Hóspede Lessa',
            customer_phone: res.phone || '(69) 99341-2290',
            customer_cpf: res.cpf && !['123.456.789-00', '12345678900', '000.000.000-00', '00000000000'].includes(String(res.cpf).trim()) ? res.cpf : '',
            visit_date: res.checkInDate || '2026-11-06',
            total_amount: Number(res.totalPrice || 0),
            payment_method: res.paymentMethod || 'PIX',
            status: res.status || 'paid',
            notes: res.notes || 'Reserva de Hospedagem em Chalé',
            order_items: [
              {
                id: `local-item-${res.id}`,
                product_id: `Chalé ${String(res.chaleId || 1).padStart(2, '0')}: ${res.packageTitle || 'Hospedagem'}`,
                product_name: `Chalé ${String(res.chaleId || 1).padStart(2, '0')} — ${res.packageTitle || 'Hospedagem'}`,
                quantity: 1,
                unit_price: Number(res.totalPrice || 0),
                total_price: Number(res.totalPrice || 0),
                metadata: {
                  package_type: res.packageType || 'combo-2n-sex-dom',
                  package_title: res.packageTitle || 'Combo Final de Semana',
                  chale_id: Number(res.chaleId || 1),
                  chale_ids: [Number(res.chaleId || 1)],
                  chalets_count: 1,
                  chale_occupancies: { [Number(res.chaleId || 1)]: res.occupancyType || 'casal' },
                  adults: Number(res.adults || 2),
                  children: Number(res.children || 0),
                  guest_names: res.guestNames || [res.guestName || 'Titular do Chalé'],
                  check_in_date: res.checkInDate || '2026-11-06',
                  check_in_time: res.checkInTime || '15:00',
                  check_out_date: res.checkOutDate || '2026-11-08',
                  check_out_time: res.checkOutTime || '12:00'
                }
              }
            ]
          });
        });
      }
    }
  } catch {
    // ignore storage errors
  }
  return results;
}

export function extractChaleDetailsFromOrder(order: any): ParsedChaleDetails | null {
  if (!order || !Array.isArray(order.order_items)) return null;

  const chaleItem = order.order_items.find((item: any) => {
    const p = `${item.product_id || ''} ${item.product_name || ''}`.toLowerCase();
    return p.includes('chalé') || p.includes('chale') || p.includes('hospedagem');
  });

  if (!chaleItem) return null;

  const meta = parseChaleMetadata(chaleItem.metadata);

  const extractedIds = extractChaleIdsFromMetadata(meta, `${chaleItem.product_name || ''} ${chaleItem.product_id || ''}`);
  const chaleIds: number[] = extractedIds.length > 0 ? extractedIds : [1];

  const modelLabel = formatChaleModelLabel(chaleIds);
  const chaleLabel = chaleIds.length > 1
    ? `${formatChaleIdsLabel(chaleIds)} (${modelLabel})`
    : `Chalé ${String(chaleIds[0]).padStart(2, '0')} — ${modelLabel}`;

  const pkgType = meta.package_type || 'combo-2n-sex-dom';
  const pkgDef = CHALE_PACKAGES[pkgType as keyof typeof CHALE_PACKAGES];
  const packageTitle = meta.package_title || (pkgDef ? pkgDef.title : (chaleItem.product_name || chaleItem.product_id || 'Pacote de Hospedagem'));

  const checkInDateStr = meta.check_in_date || order.visit_date || '';
  const checkInTime = meta.check_in_time || meta.check_in || '15:00';
  const checkOutDateStr = meta.check_out_date || '';
  const checkOutTime = meta.check_out_time || meta.check_out || '12:00 (Parque até 17:00)';

  const occupancies: Record<number, 'casal' | 'individual'> = meta.chale_occupancies || {};
  const kidsMap: Record<number, ('under11' | '12plus')[]> = meta.chale_kids || {};
  const childrenAges: ('under11' | '12plus')[] = Array.isArray(meta.children_ages) ? meta.children_ages : [];
  const rawNames: string[] = Array.isArray(meta.guest_names)
    ? meta.guest_names.map((n: any) => String(n || '').trim())
    : meta.guest_names && typeof meta.guest_names === 'object'
      ? Object.values(meta.guest_names).map((n: any) => String(n || '').trim())
      : [];

  const adultsCount = Number(meta.adults || chaleIds.reduce((acc, id) => acc + (occupancies[id] === 'individual' ? 1 : 2), 0) || 2);
  const childrenCount = Number(meta.children || childrenAges.length || 0);

  // Build structured Adults & Children lists with names
  const adultsList: { label: string; name: string; chaleId: number }[] = [];
  const childrenList: { label: string; name: string; ageLabel: string; chaleId: number }[] = [];

  let adultCursor = 0;
  let kidCursor = 0;

  chaleIds.forEach((cId) => {
    const mode = occupancies[cId] || (adultsCount === 1 && chaleIds.length === 1 ? 'individual' : 'casal');
    const cNum = String(cId).padStart(2, '0');

    // Adult 1
    const name1 = rawNames[adultCursor] || (adultCursor === 0 ? order.customer_name : `Hóspede Adulto ${adultCursor + 1}`);
    adultsList.push({
      label: `Adulto 1 • Titular (Chalé ${cNum})`,
      name: name1,
      chaleId: cId
    });
    adultCursor++;

    // Adult 2 if casal
    if (mode !== 'individual') {
      const name2 = rawNames[adultCursor] || `Acompanhante Adulto (Chalé ${cNum})`;
      adultsList.push({
        label: `Adulto 2 • Acompanhante (Chalé ${cNum})`,
        name: name2,
        chaleId: cId
      });
      adultCursor++;
    }

    // Children for this chalet
    const unitKids = kidsMap[cId] || (chaleIds.length === 1 ? childrenAges : []);
    if (Array.isArray(unitKids) && unitKids.length > 0) {
      unitKids.forEach((ageCode, kIdx) => {
        const kidName = rawNames[adultsCount + kidCursor] || `Criança ${kidCursor + 1}`;
        const ageLabel = ageCode === '12plus' ? '12+ anos' : 'Até 11 anos';
        childrenList.push({
          label: `Criança ${kIdx + 1} • Filho(a) (Chalé ${cNum})`,
          name: kidName,
          ageLabel,
          chaleId: cId
        });
        kidCursor++;
      });
    }
  });

  // Fallback if childrenCount > childrenList.length
  while (childrenList.length < childrenCount) {
    const idx = childrenList.length;
    const ageCode = childrenAges[idx] || 'under11';
    const kidName = rawNames[adultsCount + idx] || `Criança ${idx + 1}`;
    childrenList.push({
      label: `Criança ${idx + 1} • Filho(a) (Chalé ${String(chaleIds[0]).padStart(2, '0')})`,
      name: kidName,
      ageLabel: ageCode === '12plus' ? '12+ anos' : 'Até 11 anos',
      chaleId: chaleIds[0]
    });
  }

  const occupancyParts = chaleIds.map(id => {
    const m = occupancies[id] || (adultsCount === 1 && chaleIds.length === 1 ? 'individual' : 'casal');
    return chaleIds.length > 1
      ? `Chalé ${String(id).padStart(2, '0')}: ${m === 'individual' ? 'Individual (1 Adulto)' : 'Casal (2 Adultos)'}`
      : (m === 'individual' ? 'Individual (1 Adulto)' : 'Casal (2 Adultos)');
  });
  const occupancyLabel = `${occupancyParts.join(' · ')}${childrenCount > 0 ? ` + ${childrenCount} Criança(s)` : ''}`;

  const chalePrice = Number(meta.chale_net_price || chaleItem.unit_price || chaleItem.total_price || 0);
  const chaleGrossPrice = Number(meta.chale_gross_price || chalePrice);

  // Extract other items in the same reservation
  const otherItems = order.order_items
    .filter((i: any) => i !== chaleItem)
    .map((item: any) => {
      let iMeta = item.metadata;
      if (typeof iMeta === 'string') {
        try { iMeta = JSON.parse(iMeta); } catch { iMeta = {}; }
      }
      iMeta = iMeta || {};
      const qty = Number(item.quantity || 1);
      const uPrice = Number(item.unit_price || 0);
      const timeSlot = iMeta.time_slot || iMeta.time || order.quad_reservations?.[0]?.time_slot;
      return {
        name: item.product_name || item.product_id || 'Item Adicional',
        quantity: qty,
        unitPrice: uPrice,
        totalPrice: uPrice * qty,
        timeSlot
      };
    });

  // Extract or reconstruct Terms Acceptance Record
  let termsAcceptance: ChaleTermsAcceptanceRecord | null = meta.terms_acceptance || null;
  if (!termsAcceptance && typeof window !== 'undefined') {
    try {
      const codeKey = order.confirmation_code ? `lessa_terms_acceptance_${order.confirmation_code}` : null;
      const idKey = order.id ? `lessa_terms_acceptance_${order.id}` : null;
      const rawStored = (codeKey && localStorage.getItem(codeKey)) || (idKey && localStorage.getItem(idKey));
      if (rawStored) {
        termsAcceptance = JSON.parse(rawStored);
      }
    } catch {
      // ignore
    }
  }

  if (!termsAcceptance) {
    const fallbackDate = order.created_at ? new Date(order.created_at) : new Date('2026-11-06T10:00:00.000Z');
    termsAcceptance = buildChaleTermsAcceptanceRecord({
      guestName: order.customer_name || 'Hóspede Titular',
      guestCpf: order.customer_cpf || '',
      guestPhone: order.customer_phone || '',
      reservationCode: order.confirmation_code || String(order.id || '').slice(0, 8).toUpperCase(),
      orderId: String(order.id || ''),
      acceptedAt: isNaN(fallbackDate.getTime()) ? new Date() : fallbackDate,
    });
  } else {
    termsAcceptance = {
      ...termsAcceptance,
      termsVersion: termsAcceptance.termsVersion || CHALE_TERMS_VERSION,
      reservationCode: termsAcceptance.reservationCode || order.confirmation_code || String(order.id || '').slice(0, 8).toUpperCase(),
      orderId: termsAcceptance.orderId || String(order.id || ''),
    };
  }

  return {
    isHospedagem: true,
    chaleIds,
    chaleLabel,
    packageTitle,
    packageType: pkgType,
    checkInDateStr,
    checkInTime,
    checkOutDateStr,
    checkOutTime,
    occupancyLabel,
    adultsCount,
    childrenCount,
    adultsList,
    childrenList,
    chalePrice,
    chaleGrossPrice,
    termsAcceptance,
    otherItems
  };
}

export interface ChaleInclusionsInfo {
  cafeText: string;
  dayUseText: string;
  quintaNotice: string | null;
  isQuintaIn: boolean;
  essentialRules: {
    icon: string;
    title: string;
    text: string;
  }[];
}

export function getChaleInclusions(checkInDateStr?: string, checkOutDateStr?: string): ChaleInclusionsInfo {
  const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  let cafeDays: string[] = [];
  let dayUseDays: string[] = [];
  let isQuintaIn = false;
  let isCheckInOperating = true;
  let isMondayOutClosed = false;

  if (checkInDateStr) {
    const cleanIn = checkInDateStr.split('T')[0];
    const cleanOut = checkOutDateStr ? checkOutDateStr.split('T')[0] : cleanIn;

    const inDate = new Date(cleanIn + 'T12:00:00');
    const outDate = new Date(cleanOut + 'T12:00:00');

    isQuintaIn = inDate.getDay() === 4;
    isCheckInOperating = isOperatingDay(inDate);
    isMondayOutClosed = outDate.getDay() === 1 && !isOperatingDay(outDate);

    const cur = new Date(inDate);
    while (cur <= outDate) {
      const dow = cur.getDay(); // 0..6
      const operating = isOperatingDay(cur);
      // Café da manhã incluso nas manhãs após pernoite em dias de funcionamento do balneário
      if (cur > inDate && operating) {
        cafeDays.push(dayNames[dow]);
      }
      // Day Use incluso em todos os dias de funcionamento do balneário (obedecendo o Painel Admin)
      if (operating) {
        dayUseDays.push(dayNames[dow]);
      }
      cur.setDate(cur.getDate() + 1);
    }
  }

  // Remove duplicatas mantendo a ordem
  cafeDays = Array.from(new Set(cafeDays));
  dayUseDays = Array.from(new Set(dayUseDays));

  const cafeText = cafeDays.length > 0
    ? `Incluso: ${cafeDays.join(', ')} (das 7h às 10h)`
    : 'Servido nos dias de funcionamento (7h às 10h)';

  const dayUseText = dayUseDays.length > 0
    ? `Incluso: ${dayUseDays.join(', ')} (9h às 17h)`
    : 'Disponível nos dias de abertura do parque (9h às 17h)';

  let quintaNotice: string | null = null;
  if (isCheckInOperating) {
    quintaNotice = isMondayOutClosed
      ? 'Day Use liberado desde as 9h nos dias de funcionamento (9h às 17h) e check-in no chalé às 15h. Na segunda-feira o parque é fechado (sem café e sem Day Use — apenas check-out até as 12h).'
      : 'Day Use liberado desde as 9h em todos os dias da estadia (9h às 17h). Check-in no chalé a partir das 15h.';
  } else if (isQuintaIn) {
    quintaNotice = isMondayOutClosed
      ? 'Na quinta-feira a entrada só é permitida no horário do check-in (15h), sem Day Use. Na segunda-feira o parque é fechado (sem café e sem Day Use — apenas check-out até as 12h).'
      : 'Na quinta-feira a entrada no Balneário só é permitida no horário do check-in (15h). Não há serviço de Day Use na quinta (parque inativo).';
  } else if (isMondayOutClosed) {
    quintaNotice = 'Na segunda-feira o parque permanece fechado (sem café da manhã e sem Day Use — apenas check-out até as 12h).';
  }

  const essentialRules = [
    {
      icon: '🚫',
      title: 'Bebidas Alcoólicas',
      text: 'Totalmente proibida a entrada e o consumo no local.'
    },
    {
      icon: '🍽️',
      title: 'Alimentação',
      text: 'Restaurante/lanchonete aberto com vendas até as 17h (sem alimentação após as 17h).'
    },
    {
      icon: '🛖',
      title: 'Churrasco & Alimentos',
      text: 'Permitido trazer alimentos prontos. Quiosques liberados para churrasco exclusivamente entre 17h e 8h da manhã. O uso no Day Use (9h às 17h) é cobrado à parte.'
    }
  ];

  if (quintaNotice) {
    essentialRules.push({
      icon: 'ℹ️',
      title: 'Check-in & Day Use',
      text: quintaNotice
    });
  }

  return {
    cafeText,
    dayUseText,
    quintaNotice,
    isQuintaIn,
    essentialRules
  };
}
