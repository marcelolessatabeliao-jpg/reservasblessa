import { supabase } from '@/integrations/supabase/client';
import { getGlobalSetting, updateGlobalSetting, getChaleBlockedDatesMap } from '@/lib/booking-service';
import { RuntimeHarmoniaRateConfig, setRuntimeHarmoniaOwnerRates } from '@/lib/booking-types';

export const HARMONIA_CHALE_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export const toBookingChaleUnitId = (harmoniaChaleId: number): number =>
  harmoniaChaleId >= 1 && harmoniaChaleId <= 12 ? harmoniaChaleId + 6 : harmoniaChaleId;

export const toHarmoniaChaleId = (bookingUnitId: number): number =>
  bookingUnitId >= 7 && bookingUnitId <= 18 ? bookingUnitId - 6 : bookingUnitId;

export const formatHarmoniaUnitNumber = (harmoniaChaleId: number): string =>
  String(toBookingChaleUnitId(harmoniaChaleId)).padStart(2, '0');
export const HARMONIA_ADMIN_FEE_PCT = 25; // 25% taxa administrativa do Balneário Lessa
const OWNERS_SETTING_KEY = 'harmonia_chales_owners_v1';
const LOCAL_CACHE_KEY = 'lessa_harmonia_owners_v1';

export interface FounderUnitPricing {
  isLaunchTier: boolean;
  cashPrice: number;
  downPaymentTotal: number;
  postDeliveryInstallment: number;
  financedTotal: number;
}

export function getFounderUnitPricing(chaleId: number): FounderUnitPricing {
  if (chaleId >= 1 && chaleId <= 5) {
    return {
      isLaunchTier: true,
      cashPrice: 82320,
      downPaymentTotal: 41160,
      postDeliveryInstallment: 3892,
      financedTotal: 87864,
    };
  }
  return {
    isLaunchTier: false,
    cashPrice: 98000,
    downPaymentTotal: 49000,
    postDeliveryInstallment: 4633,
    financedTotal: 104596,
  };
}

export interface HarmoniaPackageRateEntry {
  casal: number;
  individual: number;
}

export interface HarmoniaDailyRates {
  thursday: number;
  friday: number;
  saturday: number;
  sunday: number;
  kidUnder2PerNight?: number;
  kidUnder11PerNight?: number;
  kid12PlusPerNight?: number;
  packages?: Record<string, HarmoniaPackageRateEntry>;
}

export interface HarmoniaPayoutRecord {
  id: string;
  orderId: string;
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
  grossAmount: number;
  adminFeePct: number;
  adminFeeAmount: number;
  netOwnerAmount: number;
  status: 'PENDING' | 'PAID';
  paidAt?: string;
  receiptNote?: string;
}

export interface HarmoniaOwnerRecord {
  chaleId: number; // 7..12
  status: 'AVAILABLE_FOR_SALE' | 'OWNED';
  customName: string;
  ownerName: string;
  ownerCpf: string;
  ownerEmail: string;
  ownerPhone: string;
  pixKey: string;
  addressCep?: string;
  addressStreet?: string;
  addressNumber?: string;
  addressComplement?: string;
  addressNeighborhood?: string;
  addressCity?: string;
  addressState?: string;
  photoUrl?: string;
  accessLogin: string; // CPF (dígitos ou formatado) ou e-mail
  accessPassword: string;
  allowThirdPartyRentals: boolean;
  rates: HarmoniaDailyRates;
  adminFeePct: number;
  purchasePlan?: 'A_VISTA' | 'ENTRADA_PROGRAMADA';
  purchaseValue?: number;
  customEntryPlan?: {
    initialAmount: number;
    remainingInstallments: number[];
    postDeliveryCount: number;
    postDeliveryInstallmentValue: number;
    paymentMethod?: 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD';
    asaasPaymentId?: string;
    paymentStatus?: 'PENDING' | 'PAID';
  };
  purchasedAt?: string;
  payouts: HarmoniaPayoutRecord[];
  updatedAt: string;
}

export interface HarmoniaBookingEntry {
  orderId: string;
  confirmationCode: string;
  chaleId: number;
  guestName: string;
  guestCpf?: string;
  guestPhone: string;
  guestEmail: string;
  packageTitle?: string;
  occupancyType?: string;
  guestNames?: string[];
  childrenAges?: string[];
  checkInDate: string;
  checkInTime?: string;
  checkOutDate: string;
  checkOutTime?: string;
  includeSundayDayUse?: boolean;
  termsAcceptedAt?: string;
  adultsCount: number;
  childrenCount: number;
  grossAmount: number;
  adminFeeAmount: number;
  netOwnerAmount: number;
  orderStatus: string;
  isPaid: boolean;
  payoutStatus: 'PENDING' | 'PAID';
  payoutPaidAt?: string;
  payoutNote?: string;
}

export const DEFAULT_HARMONIA_PACKAGE_RATES: Record<string, HarmoniaPackageRateEntry> = {
  'diaria-qui-sex': { casal: 340, individual: 240 },
  'diaria-sex-sab': { casal: 440, individual: 340 },
  'diaria-sab-dom': { casal: 470, individual: 370 },
  'diaria-dom-seg': { casal: 320, individual: 220 },
  'combo-2n-qui-sab': { casal: 702, individual: 522 },
  'combo-2n-sex-dom': { casal: 819, individual: 639 },
  'combo-2n-sab-seg': { casal: 711, individual: 531 },
  'combo-3n-qui-dom': { casal: 1125, individual: 855 },
  'combo-3n-sex-seg': { casal: 1107, individual: 837 },
  'combo-4n-qui-seg': { casal: 1413, individual: 1053 },
};

export const DEFAULT_HARMONIA_RATES: HarmoniaDailyRates = {
  thursday: 340,
  friday: 440,
  saturday: 470,
  sunday: 320,
  kidUnder2PerNight: 0,
  kidUnder11PerNight: 50,
  kid12PlusPerNight: 100,
  packages: { ...DEFAULT_HARMONIA_PACKAGE_RATES },
};

export const buildDefaultHarmoniaOwners = (): HarmoniaOwnerRecord[] =>
  HARMONIA_CHALE_IDS.map((id) => ({
    chaleId: id,
    status: 'AVAILABLE_FOR_SALE',
    customName: `Chalé Harmonia ${formatHarmoniaUnitNumber(id)}`,
    ownerName: '',
    ownerCpf: '',
    ownerEmail: '',
    ownerPhone: '',
    pixKey: '',
    accessLogin: '',
    accessPassword: '',
    allowThirdPartyRentals: false,
    rates: { ...DEFAULT_HARMONIA_RATES },
    adminFeePct: HARMONIA_ADMIN_FEE_PCT,
    payouts: [],
    updatedAt: new Date(0).toISOString(),
  }));

const cleanDigits = (val?: string | null): string => (val || '').replace(/\D/g, '');

export const normalizeHarmoniaOwners = (raw: any): HarmoniaOwnerRecord[] => {
  const defaults = buildDefaultHarmoniaOwners();
  if (!Array.isArray(raw)) return defaults;

  const byId = new Map<number, HarmoniaOwnerRecord>();
  defaults.forEach((d) => byId.set(d.chaleId, d));

  raw.forEach((item: any) => {
    const id = Number(item?.chaleId);
    if (!HARMONIA_CHALE_IDS.includes(id as any)) return;
    const base = byId.get(id)!;
    const legacyDefaultName = `Chalé Harmonia ${String(id).padStart(2, '0')}`;
    const normalizedCustomName =
      item?.status !== 'OWNED' && item?.customName === legacyDefaultName
        ? base.customName
        : item?.customName || base.customName;
    byId.set(id, {
      ...base,
      ...item,
      chaleId: id,
      customName: normalizedCustomName,
      rates: {
        ...base.rates,
        ...(item?.rates || {}),
        packages: {
          ...DEFAULT_HARMONIA_PACKAGE_RATES,
          ...(item?.rates?.packages || {}),
        },
      },
      adminFeePct: HARMONIA_ADMIN_FEE_PCT,
      payouts: Array.isArray(item?.payouts) ? item.payouts : [],
    });
  });

  return HARMONIA_CHALE_IDS.map((id) => byId.get(id)!);
};

const syncRuntimeRatesFromOwners = (owners: HarmoniaOwnerRecord[]) => {
  const map: Record<number, RuntimeHarmoniaRateConfig> = {};
  owners.forEach((o) => {
    if (o.status === 'OWNED' && o.allowThirdPartyRentals && o.rates) {
      map[toBookingChaleUnitId(o.chaleId)] = {
        thursday: o.rates.thursday,
        friday: o.rates.friday,
        saturday: o.rates.saturday,
        sunday: o.rates.sunday,
        kidUnder2PerNight: o.rates.kidUnder2PerNight ?? 0,
        kidUnder11PerNight: o.rates.kidUnder11PerNight ?? 50,
        kid12PlusPerNight: o.rates.kid12PlusPerNight ?? 100,
        packages: o.rates.packages,
      };
    }
  });
  setRuntimeHarmoniaOwnerRates(map);
};

export async function fetchHarmoniaOwners(): Promise<HarmoniaOwnerRecord[]> {
  try {
    const remote = await getGlobalSetting(OWNERS_SETTING_KEY, null);
    if (Array.isArray(remote)) {
      const normalized = normalizeHarmoniaOwners(remote);
      syncRuntimeRatesFromOwners(normalized);
      try {
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(normalized));
      } catch {}
      return normalized;
    }
  } catch (err) {
    console.warn('[HarmoniaOwners] Erro ao buscar proprietários na nuvem:', err);
  }

  try {
    const local = localStorage.getItem(LOCAL_CACHE_KEY);
    if (local) {
      const parsed = normalizeHarmoniaOwners(JSON.parse(local));
      syncRuntimeRatesFromOwners(parsed);
      return parsed;
    }
  } catch {}

  const defaults = buildDefaultHarmoniaOwners();
  syncRuntimeRatesFromOwners(defaults);
  return defaults;
}

export async function saveHarmoniaOwners(owners: HarmoniaOwnerRecord[]): Promise<HarmoniaOwnerRecord[]> {
  const normalized = normalizeHarmoniaOwners(owners);
  syncRuntimeRatesFromOwners(normalized);
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(normalized));
  } catch {}
  await updateGlobalSetting(OWNERS_SETTING_KEY, normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('harmonia_owners_updated', { detail: normalized }));
  }
  return normalized;
}

export async function purchaseHarmoniaChale(params: {
  chaleId: number;
  customName: string;
  ownerName: string;
  ownerCpf: string;
  ownerEmail: string;
  ownerPhone: string;
  pixKey: string;
  addressCep?: string;
  addressStreet?: string;
  addressNumber?: string;
  addressComplement?: string;
  addressNeighborhood?: string;
  addressCity?: string;
  addressState?: string;
  accessPassword: string;
  purchasePlan: 'A_VISTA' | 'ENTRADA_PROGRAMADA';
  purchaseValue: number;
  customEntryPlan?: HarmoniaOwnerRecord['customEntryPlan'];
}): Promise<HarmoniaOwnerRecord> {
  const list = await fetchHarmoniaOwners();
  const target = list.find((o) => o.chaleId === params.chaleId);
  if (!target) {
    throw new Error('Unidade Harmonia não encontrada.');
  }
  if (target.status === 'OWNED') {
    throw new Error(`O Chalé ${formatHarmoniaUnitNumber(params.chaleId)} já possui proprietário.`);
  }

  const nowIso = new Date().toISOString();
  const updatedRecord: HarmoniaOwnerRecord = {
    ...target,
    status: 'OWNED',
    customName: params.customName.trim() || `Chalé Harmonia ${formatHarmoniaUnitNumber(params.chaleId)}`,
    ownerName: params.ownerName.trim(),
    ownerCpf: params.ownerCpf.trim(),
    ownerEmail: params.ownerEmail.trim(),
    ownerPhone: params.ownerPhone.trim(),
    pixKey: params.pixKey.trim(),
    addressCep: params.addressCep?.trim() || '',
    addressStreet: params.addressStreet?.trim() || '',
    addressNumber: params.addressNumber?.trim() || '',
    addressComplement: params.addressComplement?.trim() || '',
    addressNeighborhood: params.addressNeighborhood?.trim() || '',
    addressCity: params.addressCity?.trim() || '',
    addressState: params.addressState?.trim() || '',
    accessLogin: cleanDigits(params.ownerCpf) || params.ownerEmail.trim().toLowerCase(),
    accessPassword: params.accessPassword.trim(),
    allowThirdPartyRentals: false, // proprietário habilita no portal quando quiser abrir para terceiros
    purchasePlan: params.purchasePlan,
    purchaseValue: params.purchaseValue,
    customEntryPlan: params.customEntryPlan,
    purchasedAt: nowIso,
    updatedAt: nowIso,
  };

  const nextList = list.map((o) => (o.chaleId === params.chaleId ? updatedRecord : o));
  await saveHarmoniaOwners(nextList);
  return updatedRecord;
}

export async function authenticateHarmoniaOwner(
  login: string,
  password: string
): Promise<HarmoniaOwnerRecord | null> {
  const qRaw = (login || '').trim().toLowerCase();
  const qDigits = cleanDigits(login);
  const pwd = (password || '').trim();
  if (!qRaw || !pwd) return null;

  const list = await fetchHarmoniaOwners();
  const match = list.find((o) => {
    if (o.status !== 'OWNED') return false;
    const cpfDigits = cleanDigits(o.ownerCpf);
    const loginDigits = cleanDigits(o.accessLogin);
    const emailMatch = o.ownerEmail.trim().toLowerCase() === qRaw || o.accessLogin.trim().toLowerCase() === qRaw;
    const cpfMatch = Boolean(qDigits && (cpfDigits === qDigits || loginDigits === qDigits));
    const cardCode007 = String(toBookingChaleUnitId(o.chaleId)).padStart(3, '0');
    const legacyCardCode = `harmonia-chale-${String(o.chaleId).padStart(2, '0')}`;
    const cardMatch =
      qRaw === String(o.chaleId) ||
      qRaw === `chale${o.chaleId}` ||
      qRaw === cardCode007 ||
      qRaw === legacyCardCode;
    return (emailMatch || cpfMatch || cardMatch) && o.accessPassword === pwd;
  });

  return match || null;
}

export async function updateHarmoniaOwnerSettings(
  chaleId: number,
  patch: Partial<Pick<HarmoniaOwnerRecord, 'customName' | 'allowThirdPartyRentals' | 'rates' | 'pixKey' | 'photoUrl' | 'ownerPhone' | 'ownerEmail' | 'accessPassword'>>
): Promise<HarmoniaOwnerRecord> {
  const list = await fetchHarmoniaOwners();
  const current = list.find((o) => o.chaleId === chaleId);
  if (!current) throw new Error('Chalé não encontrado.');

  const updated: HarmoniaOwnerRecord = {
    ...current,
    ...patch,
    rates: patch.rates ? { ...current.rates, ...patch.rates } : current.rates,
    updatedAt: new Date().toISOString(),
  };

  await saveHarmoniaOwners(list.map((o) => (o.chaleId === chaleId ? updated : o)));
  return updated;
}

export async function markHarmoniaPayoutPaid(
  chaleId: number,
  booking: HarmoniaBookingEntry,
  receiptNote?: string
): Promise<HarmoniaOwnerRecord> {
  const list = await fetchHarmoniaOwners();
  const current = list.find((o) => o.chaleId === chaleId);
  if (!current) throw new Error('Chalé não encontrado.');

  const nowIso = new Date().toISOString();
  const existingIdx = current.payouts.findIndex((p) => p.orderId === booking.orderId);
  const nextPayout: HarmoniaPayoutRecord = {
    id: existingIdx >= 0 ? current.payouts[existingIdx].id : `pay_${Date.now()}`,
    orderId: booking.orderId,
    guestName: booking.guestName,
    checkInDate: booking.checkInDate,
    checkOutDate: booking.checkOutDate,
    grossAmount: booking.grossAmount,
    adminFeePct: HARMONIA_ADMIN_FEE_PCT,
    adminFeeAmount: booking.adminFeeAmount,
    netOwnerAmount: booking.netOwnerAmount,
    status: 'PAID',
    paidAt: nowIso,
    receiptNote: receiptNote?.trim() || 'Repasse PIX efetuado pelo Balneário Lessa',
  };

  const nextPayouts =
    existingIdx >= 0
      ? current.payouts.map((p, idx) => (idx === existingIdx ? nextPayout : p))
      : [...current.payouts, nextPayout];

  const updated: HarmoniaOwnerRecord = {
    ...current,
    payouts: nextPayouts,
    updatedAt: nowIso,
  };
  await saveHarmoniaOwners(list.map((o) => (o.chaleId === chaleId ? updated : o)));
  return updated;
}

export async function fetchHarmoniaBookings(
  chaleId?: number,
  ownerRecords?: HarmoniaOwnerRecord[]
): Promise<HarmoniaBookingEntry[]> {
  const owners = ownerRecords || (await fetchHarmoniaOwners());
  const ownersById = new Map<number, HarmoniaOwnerRecord>();
  owners.forEach((o) => ownersById.set(o.chaleId, o));

  const { data, error } = await (supabase.from('orders') as any)
    .select('id, confirmation_code, customer_name, customer_cpf, customer_phone, customer_email, status, total_amount, visit_date, order_items(id, product_id, quantity, unit_price, metadata)')
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(data)) return [];

  const paidStatuses = new Set(['paid', 'pago', 'confirmed', 'confirmado', 'checked-in', 'completed']);
  const results: HarmoniaBookingEntry[] = [];

  data.forEach((order: any) => {
    const items = Array.isArray(order.order_items) ? order.order_items : [];
    items.forEach((item: any) => {
      const pid = String(item.product_id || '').toLowerCase();
      if (!pid.includes('chale') && !pid.includes('chalé') && !pid.includes('hospedagem')) return;

      let meta: any = item.metadata;
      if (typeof meta === 'string') {
        try {
          meta = JSON.parse(meta);
        } catch {
          meta = {};
        }
      }
      meta = meta || {};

      const unitIds: number[] =
        Array.isArray(meta.chale_ids) && meta.chale_ids.length > 0
          ? meta.chale_ids.map(Number).filter((n: number) => !isNaN(n) && n > 0)
          : meta.chale_id
          ? [Number(meta.chale_id)].filter((n: number) => !isNaN(n) && n > 0)
          : [];

      const matchingUnits = unitIds.filter((id) => {
        if (chaleId) return id === toBookingChaleUnitId(chaleId);
        return id >= 7 && id <= 18;
      });
      if (matchingUnits.length === 0) return;

      const totalUnitsInOrder = Math.max(1, unitIds.length);
      const itemTotal = Number(item.unit_price || 0) * Number(item.quantity || 1);
      const grossPerUnit = Number(((itemTotal > 0 ? itemTotal : Number(order.total_amount || 0)) / totalUnitsInOrder).toFixed(2));
      const adminFeeAmount = Number(((grossPerUnit * HARMONIA_ADMIN_FEE_PCT) / 100).toFixed(2));
      const netOwnerAmount = Number((grossPerUnit - adminFeeAmount).toFixed(2));
      const orderStatusStr = String(order.status || '').toLowerCase();
      const isPaid = paidStatuses.has(orderStatusStr);

      matchingUnits.forEach((uId) => {
        const owner = ownersById.get(toHarmoniaChaleId(uId));
        const payout = owner?.payouts?.find((p) => p.orderId === order.id);
        const rawGuestNames = Array.isArray(meta.guest_names)
          ? meta.guest_names.map(String).filter(Boolean)
          : meta.guest_names && typeof meta.guest_names === 'object'
          ? Object.values(meta.guest_names).flat().map(String).filter(Boolean)
          : [];
        const occupancyMap = meta.chale_occupancies && typeof meta.chale_occupancies === 'object' ? meta.chale_occupancies : {};
        results.push({
          orderId: order.id,
          confirmationCode: order.confirmation_code || order.id.slice(0, 8),
          chaleId: uId,
          guestName: order.customer_name || 'Hóspede',
          guestCpf: order.customer_cpf || '',
          guestPhone: order.customer_phone || '',
          guestEmail: order.customer_email || '',
          packageTitle: meta.package_title || item.product_id || 'Hospedagem Chalé Harmonia',
          occupancyType: occupancyMap[uId] || occupancyMap[String(uId)] || 'casal',
          guestNames: rawGuestNames,
          childrenAges: Array.isArray(meta.children_ages) ? meta.children_ages.map(String).filter(Boolean) : [],
          checkInDate: (meta.check_in_date || order.visit_date || '').split('T')[0],
          checkInTime: meta.check_in_time || meta.check_in || '15:00',
          checkOutDate: (meta.check_out_date || meta.check_in_date || order.visit_date || '').split('T')[0],
          checkOutTime: meta.check_out_time || meta.check_out || '12:00',
          includeSundayDayUse: Boolean(meta.include_sunday_day_use),
          termsAcceptedAt: meta.terms_acceptance?.acceptedAt || undefined,
          adultsCount: Number(meta.adults || meta.adults_count || 2),
          childrenCount: Number(meta.children || meta.children_count || 0),
          grossAmount: grossPerUnit,
          adminFeeAmount,
          netOwnerAmount,
          orderStatus: order.status || 'pending',
          isPaid,
          payoutStatus: payout?.status || 'PENDING',
          payoutPaidAt: payout?.paidAt,
          payoutNote: payout?.receiptNote,
        });
      });
    });
  });

  return results;
}

export async function setHarmoniaBlockedDates(chaleId: number, dates: string[]): Promise<boolean> {
  const currentMap = await getChaleBlockedDatesMap();
  const cleanDates = Array.from(new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))).sort();
  const bookingUnitId = toBookingChaleUnitId(chaleId);
  const nextMap = { ...currentMap, [bookingUnitId]: cleanDates };
  return updateGlobalSetting('chale_blocked_dates', nextMap);
}

export async function adminUpsertHarmoniaOwner(
  chaleId: number,
  data: Partial<HarmoniaOwnerRecord>
): Promise<HarmoniaOwnerRecord> {
  const list = await fetchHarmoniaOwners();
  const current = list.find((o) => o.chaleId === chaleId);
  if (!current) throw new Error('Chalé não encontrado.');
  const nowIso = new Date().toISOString();
  const updated: HarmoniaOwnerRecord = {
    ...current,
    ...data,
    chaleId,
    accessLogin: (data.accessLogin || cleanDigits(data.ownerCpf) || data.ownerEmail || current.accessLogin).trim(),
    updatedAt: nowIso,
  };
  await saveHarmoniaOwners(list.map((o) => (o.chaleId === chaleId ? updated : o)));
  return updated;
}

export const DEMO_HARMONIA_OWNER: HarmoniaOwnerRecord = {
  chaleId: 7,
  status: 'OWNED',
  customName: 'Chalé Harmonia Araucária (Demo)',
  ownerName: 'João Silva (Demonstração)',
  ownerCpf: '123.456.789-00',
  ownerEmail: 'proprietario.demo@balneariolessa.com.br',
  ownerPhone: '(69) 99999-0000',
  pixKey: '123.456.789-00',
  accessLogin: 'demo',
  accessPassword: 'demo',
  allowThirdPartyRentals: true,
  rates: { thursday: 380, friday: 440, saturday: 490, sunday: 360 },
  adminFeePct: 25,
  purchasePlan: 'A_VISTA',
  purchaseValue: 82320,
  purchasedAt: '2026-12-01T12:00:00.000Z',
  payouts: [],
  updatedAt: new Date().toISOString(),
};

export const DEMO_HARMONIA_BOOKINGS: HarmoniaBookingEntry[] = [
  {
    orderId: 'demo-order-1',
    confirmationCode: 'DEMO-8421',
    chaleId: 7,
    guestName: 'Mariana Oliveira',
    guestPhone: '(69) 99211-4455',
    guestEmail: 'mariana.oliveira@email.com',
    checkInDate: '2026-12-18',
    checkOutDate: '2026-12-20',
    adultsCount: 2,
    childrenCount: 1,
    grossAmount: 930,
    adminFeeAmount: 232.5,
    netOwnerAmount: 697.5,
    orderStatus: 'paid',
    isPaid: true,
    payoutStatus: 'PAID',
    payoutPaidAt: '2026-12-21T10:00:00.000Z',
  },
  {
    orderId: 'demo-order-2',
    confirmationCode: 'DEMO-9104',
    chaleId: 7,
    guestName: 'Carlos Eduardo Mendes',
    guestPhone: '(69) 98422-7788',
    guestEmail: 'carlos.mendes@email.com',
    checkInDate: '2026-12-26',
    checkOutDate: '2026-12-28',
    adultsCount: 2,
    childrenCount: 0,
    grossAmount: 980,
    adminFeeAmount: 245,
    netOwnerAmount: 735,
    orderStatus: 'paid',
    isPaid: true,
    payoutStatus: 'PENDING',
  },
];
