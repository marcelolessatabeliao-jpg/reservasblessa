import { getGlobalSetting, updateGlobalSetting, saveParkClosedDates } from '@/lib/booking-service';

export interface QuadModalityConfig {
  id: 'individual' | 'dupla';
  label: string;
  regularPrice: number;
  promoPrice: number;
  durationLabel: string;
  active: boolean;
}

export interface KioskTypeConfig {
  id: 'maior' | 'menor' | 'familiar';
  label: string;
  price: number;
  available: number;
  capacity: string;
  description: string;
}

export interface EntryRatesConfig {
  full: number;
  half: number;
  solidaria: number;
  onlineDiscountPct: number;
}

export interface ClubPlanRatesConfig {
  adultMonthly: number;
  halfMonthly: number;
  studentMonthly?: number;
  professorMonthly?: number;
  servidorMonthly?: number;
  parceiroMonthly?: number;
  annualDiscountPct: number;
}

export interface CampingRatesConfig {
  tentIndividual: number;
  tentCouple: number;
  tentExtra: number;
  motorhomeIndividual: number;
  motorhomeCouple: number;
  motorhomeExtra: number;
  twoNightDiscountPct: number;
}

export interface AdditionalsRatesConfig {
  pesca: number;
}

export interface DynamicPricingTier {
  /** Percentual mínimo de ocupação para ativar esta faixa (1..99) */
  minOccupancyPct: number;
  /** Acréscimo percentual aplicado sobre a tarifa base (0..150) */
  increasePct: number;
  /** Rótulo exibido no painel e simulador */
  label: string;
}

export interface DynamicPricingConfig {
  enabled: boolean;
  applyToChales: boolean;
  applyToKiosks: boolean;
  showScarcityBadge: boolean;
  tiers: DynamicPricingTier[];
}

export interface ChaleRatesConfig {
  activeUnitsCount: number; // 1..18 (habilita Chalés 01..N e bloqueia N+1..18)
  enabledChaleIds?: number[]; // Lista explícita de chalés liberados (01..18) para seleção individual
  mondayIndividual?: number;
  mondayCasal?: number;
  tuesdayIndividual?: number;
  tuesdayCasal?: number;
  wednesdayIndividual?: number;
  wednesdayCasal?: number;
  thursdayIndividual: number;
  thursdayCasal: number;
  fridayIndividual: number;
  fridayCasal: number;
  saturdayIndividual: number;
  saturdayCasal: number;
  sundayIndividual: number;
  sundayCasal: number;
  kidUnder11PerNight: number;
  kid12PlusPerNight: number;
  comboDiscountPct: number; // padrão 10
}

export type CustomProductBookingMode = 'online' | 'whatsapp';

export interface CustomProductItem {
  id: string;
  name: string;
  category: 'Eventos Especiais' | 'Diversões / Extras' | 'Aluguel / Equipamentos' | 'Experiências' | 'Outros';
  price: number;
  description: string;
  unitLabel: string;
  maxQuantity: number;
  active: boolean;
  /** 'online' = cliente seleciona quantidade e reserva pelo site | 'whatsapp' = exibe divulgação e encaminha para WhatsApp */
  bookingMode?: CustomProductBookingMode;
  eventDateLabel?: string;
  priceNote?: string;
  fullDetails?: string;
  imageUrl?: string;
  whatsappPhone?: string;
  whatsappContactName?: string;
  whatsappMessage?: string;
}

const REMOVED_EVENT_IDS = new Set(['evento_reveillon_2027']);

export interface CatalogConfig {
  quads: {
    totalUnits: number;
    maxPeoplePerUnit: number;
    blackFridayActive: boolean;
    promoName?: string;
    modalities: QuadModalityConfig[];
  };
  chales: ChaleRatesConfig;
  kiosks: Record<'maior' | 'menor' | 'familiar', KioskTypeConfig>;
  entries?: EntryRatesConfig;
  clubPlans?: ClubPlanRatesConfig;
  camping?: CampingRatesConfig;
  additionals?: AdditionalsRatesConfig;
  dynamicPricing?: DynamicPricingConfig;
  customProducts: CustomProductItem[];
  seededEventIds?: string[];
  openAllDaysTemporary?: boolean;
  allowedWeekdays?: number[]; // 0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sáb
  allowHolidays?: boolean;
  solidariaWeekdays?: number[]; // Dias da semana em que Entrada Solidária é aceita
  solidariaAllowHolidays?: boolean;
  blockedDates?: string[]; // Datas bloqueadas manualmente ('yyyy-MM-dd')
  openedDates?: string[];  // Datas liberadas manualmente ('yyyy-MM-dd')
  updatedAt?: string;
}

export const DEFAULT_CATALOG_CONFIG: CatalogConfig = {
  quads: {
    totalUnits: 5,
    maxPeoplePerUnit: 2,
    blackFridayActive: false,
    promoName: 'Black Friday',
    modalities: [
      {
        id: 'individual',
        label: 'Passeio Individual (40 min)',
        regularPrice: 130,
        promoPrice: 95,
        durationLabel: '40 min',
        active: true,
      },
      {
        id: 'dupla',
        label: 'Passeio de Dupla (40 min)',
        regularPrice: 195,
        promoPrice: 145,
        durationLabel: '40 min',
        active: true,
      },
    ],
  },
  chales: {
    activeUnitsCount: 5,
    mondayIndividual: 240,
    mondayCasal: 340,
    tuesdayIndividual: 240,
    tuesdayCasal: 340,
    wednesdayIndividual: 240,
    wednesdayCasal: 340,
    thursdayIndividual: 240,
    thursdayCasal: 340,
    fridayIndividual: 340,
    fridayCasal: 440,
    saturdayIndividual: 370,
    saturdayCasal: 470,
    sundayIndividual: 220,
    sundayCasal: 320,
    kidUnder11PerNight: 50,
    kid12PlusPerNight: 100,
    comboDiscountPct: 10,
  },
  kiosks: {
    maior: {
      id: 'maior',
      label: 'Quiosque Grande',
      price: 150,
      available: 1,
      capacity: 'Até 25 pessoas',
      description: 'Espaço amplo com churrasqueira, pia e mesas para grupos maiores.',
    },
    menor: {
      id: 'menor',
      label: 'Quiosque Médio',
      price: 100,
      available: 4,
      capacity: 'Até 15 pessoas',
      description: 'Ideal para famílias e amigos, com churrasqueira e pia privativa.',
    },
    familiar: {
      id: 'familiar',
      label: 'Quiosque Familiar',
      price: 75,
      available: 6,
      capacity: 'Até 5 pessoas',
      description: 'Espaço aconchegante próximo às piscinas para famílias pequenas.',
    },
  },
  entries: {
    full: 60,
    half: 30,
    solidaria: 30,
    onlineDiscountPct: 10,
  },
  clubPlans: {
    adultMonthly: 59.9,
    halfMonthly: 30.0,
    studentMonthly: 30.0,
    professorMonthly: 30.0,
    servidorMonthly: 30.0,
    parceiroMonthly: 25.0,
    annualDiscountPct: 10,
  },
  camping: {
    tentIndividual: 115,
    tentCouple: 190,
    tentExtra: 95,
    motorhomeIndividual: 150,
    motorhomeCouple: 240,
    motorhomeExtra: 100,
    twoNightDiscountPct: 10,
  },
  additionals: {
    pesca: 20,
  },
  dynamicPricing: {
    enabled: true,
    applyToChales: true,
    applyToKiosks: false,
    showScarcityBadge: true,
    tiers: [
      { minOccupancyPct: 50, increasePct: 10, label: 'Alta Procura (50%+)' },
      { minOccupancyPct: 75, increasePct: 20, label: 'Últimas Unidades (75%+)' },
    ],
  },
  customProducts: [],
  seededEventIds: [],
  openAllDaysTemporary: true,
  allowedWeekdays: [0, 1, 2, 3, 4, 5, 6],
  allowHolidays: true,
  solidariaWeekdays: [1, 2, 3, 4, 5],
  solidariaAllowHolidays: false,
  blockedDates: [],
  openedDates: [],
};

const STORAGE_KEY = 'setting_catalog_config';

export function mergeCatalogConfig(raw?: Partial<CatalogConfig> | null): CatalogConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_CATALOG_CONFIG;

  const existingProducts: CustomProductItem[] = Array.isArray(raw.customProducts)
    ? raw.customProducts
        .filter((p) => !REMOVED_EVENT_IDS.has(p.id))
        .map((p) => ({
          ...p,
          bookingMode: p.bookingMode || 'online',
        }))
    : [];

  const seededIds = Array.isArray(raw.seededEventIds) ? [...raw.seededEventIds] : [];

  return {
    quads: {
      totalUnits: Math.max(1, Number(raw.quads?.totalUnits ?? DEFAULT_CATALOG_CONFIG.quads.totalUnits)),
      maxPeoplePerUnit: Math.max(1, Number(raw.quads?.maxPeoplePerUnit ?? DEFAULT_CATALOG_CONFIG.quads.maxPeoplePerUnit)),
      blackFridayActive: raw.quads?.blackFridayActive ?? DEFAULT_CATALOG_CONFIG.quads.blackFridayActive,
      promoName: typeof raw.quads?.promoName === 'string' && raw.quads.promoName.trim() ? raw.quads.promoName.trim() : DEFAULT_CATALOG_CONFIG.quads.promoName,
      modalities:
        Array.isArray(raw.quads?.modalities) && raw.quads.modalities.length > 0
          ? raw.quads.modalities
          : DEFAULT_CATALOG_CONFIG.quads.modalities,
    },
    chales: {
      ...DEFAULT_CATALOG_CONFIG.chales,
      ...(raw.chales || {}),
    },
    kiosks: {
      maior: { ...DEFAULT_CATALOG_CONFIG.kiosks.maior, ...(raw.kiosks?.maior || {}) },
      menor: { ...DEFAULT_CATALOG_CONFIG.kiosks.menor, ...(raw.kiosks?.menor || {}) },
      familiar: { ...DEFAULT_CATALOG_CONFIG.kiosks.familiar, ...(raw.kiosks?.familiar || {}) },
    },
    entries: {
      full: Math.max(0, Number(raw.entries?.full ?? DEFAULT_CATALOG_CONFIG.entries!.full)),
      half: Math.max(0, Number(raw.entries?.half ?? DEFAULT_CATALOG_CONFIG.entries!.half)),
      solidaria: Math.max(0, Number(raw.entries?.solidaria ?? DEFAULT_CATALOG_CONFIG.entries!.solidaria)),
      onlineDiscountPct: Math.max(0, Math.min(50, Number(raw.entries?.onlineDiscountPct ?? DEFAULT_CATALOG_CONFIG.entries!.onlineDiscountPct))),
    },
    clubPlans: {
      adultMonthly: Math.max(0, Number(raw.clubPlans?.adultMonthly ?? DEFAULT_CATALOG_CONFIG.clubPlans!.adultMonthly)),
      halfMonthly: Math.max(0, Number(raw.clubPlans?.halfMonthly ?? DEFAULT_CATALOG_CONFIG.clubPlans!.halfMonthly)),
      studentMonthly: Math.max(0, Number(raw.clubPlans?.studentMonthly ?? raw.clubPlans?.halfMonthly ?? DEFAULT_CATALOG_CONFIG.clubPlans!.studentMonthly)),
      professorMonthly: Math.max(0, Number(raw.clubPlans?.professorMonthly ?? raw.clubPlans?.halfMonthly ?? DEFAULT_CATALOG_CONFIG.clubPlans!.professorMonthly)),
      servidorMonthly: Math.max(0, Number(raw.clubPlans?.servidorMonthly ?? raw.clubPlans?.halfMonthly ?? DEFAULT_CATALOG_CONFIG.clubPlans!.servidorMonthly)),
      parceiroMonthly: Math.max(0, Number(raw.clubPlans?.parceiroMonthly ?? DEFAULT_CATALOG_CONFIG.clubPlans!.parceiroMonthly)),
      annualDiscountPct: Math.max(0, Math.min(50, Number(raw.clubPlans?.annualDiscountPct ?? DEFAULT_CATALOG_CONFIG.clubPlans!.annualDiscountPct))),
    },
    camping: {
      tentIndividual: Math.max(0, Number(raw.camping?.tentIndividual ?? DEFAULT_CATALOG_CONFIG.camping!.tentIndividual)),
      tentCouple: Math.max(0, Number(raw.camping?.tentCouple ?? DEFAULT_CATALOG_CONFIG.camping!.tentCouple)),
      tentExtra: Math.max(0, Number(raw.camping?.tentExtra ?? DEFAULT_CATALOG_CONFIG.camping!.tentExtra)),
      motorhomeIndividual: Math.max(0, Number(raw.camping?.motorhomeIndividual ?? DEFAULT_CATALOG_CONFIG.camping!.motorhomeIndividual)),
      motorhomeCouple: Math.max(0, Number(raw.camping?.motorhomeCouple ?? DEFAULT_CATALOG_CONFIG.camping!.motorhomeCouple)),
      motorhomeExtra: Math.max(0, Number(raw.camping?.motorhomeExtra ?? DEFAULT_CATALOG_CONFIG.camping!.motorhomeExtra)),
      twoNightDiscountPct: Math.max(0, Math.min(50, Number(raw.camping?.twoNightDiscountPct ?? DEFAULT_CATALOG_CONFIG.camping!.twoNightDiscountPct))),
    },
    additionals: {
      pesca: Math.max(0, Number(raw.additionals?.pesca ?? DEFAULT_CATALOG_CONFIG.additionals!.pesca)),
    },
    dynamicPricing: {
      enabled: raw.dynamicPricing?.enabled ?? DEFAULT_CATALOG_CONFIG.dynamicPricing!.enabled,
      applyToChales: raw.dynamicPricing?.applyToChales ?? DEFAULT_CATALOG_CONFIG.dynamicPricing!.applyToChales,
      applyToKiosks: raw.dynamicPricing?.applyToKiosks ?? DEFAULT_CATALOG_CONFIG.dynamicPricing!.applyToKiosks,
      showScarcityBadge: raw.dynamicPricing?.showScarcityBadge ?? DEFAULT_CATALOG_CONFIG.dynamicPricing!.showScarcityBadge,
      tiers:
        Array.isArray(raw.dynamicPricing?.tiers) && raw.dynamicPricing!.tiers.length > 0
          ? raw.dynamicPricing!.tiers
              .map((t) => ({
                minOccupancyPct: Math.max(1, Math.min(99, Math.round(Number(t.minOccupancyPct) || 50))),
                increasePct: Math.max(0, Math.min(150, Math.round(Number(t.increasePct) || 0))),
                label: String(t.label || '').trim() || `Ocupação ${Math.round(Number(t.minOccupancyPct) || 50)}%+`,
              }))
              .sort((a, b) => a.minOccupancyPct - b.minOccupancyPct)
          : DEFAULT_CATALOG_CONFIG.dynamicPricing!.tiers,
    },
    customProducts: existingProducts,
    seededEventIds: Array.from(new Set(seededIds)),
    openAllDaysTemporary: raw.openAllDaysTemporary ?? DEFAULT_CATALOG_CONFIG.openAllDaysTemporary,
    allowedWeekdays: Array.isArray(raw.allowedWeekdays)
      ? Array.from(new Set(raw.allowedWeekdays.map(Number).filter((d) => d >= 0 && d <= 6))).sort()
      : (raw.openAllDaysTemporary === false ? [0, 5, 6] : DEFAULT_CATALOG_CONFIG.allowedWeekdays),
    allowHolidays: raw.allowHolidays ?? DEFAULT_CATALOG_CONFIG.allowHolidays,
    solidariaWeekdays: Array.isArray(raw.solidariaWeekdays)
      ? Array.from(new Set(raw.solidariaWeekdays.map(Number).filter((d) => d >= 0 && d <= 6))).sort()
      : DEFAULT_CATALOG_CONFIG.solidariaWeekdays,
    solidariaAllowHolidays: raw.solidariaAllowHolidays ?? DEFAULT_CATALOG_CONFIG.solidariaAllowHolidays,
    blockedDates: Array.isArray(raw.blockedDates)
      ? Array.from(new Set(raw.blockedDates.map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))).sort()
      : DEFAULT_CATALOG_CONFIG.blockedDates,
    openedDates: Array.isArray(raw.openedDates)
      ? Array.from(new Set(raw.openedDates.map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))).sort()
      : [],
    updatedAt: raw.updatedAt,
  };
}

export function getCachedCatalogConfig(): CatalogConfig {
  if (typeof window === 'undefined') return DEFAULT_CATALOG_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CATALOG_CONFIG;
    return mergeCatalogConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_CATALOG_CONFIG;
  }
}

export async function fetchCatalogConfig(): Promise<CatalogConfig> {
  try {
    const [remote, totalQuadsRemote] = await Promise.all([
      getGlobalSetting('catalog_config', null),
      getGlobalSetting('total_quads', null),
    ]);
    const merged = mergeCatalogConfig(remote);
    if (totalQuadsRemote !== null && !isNaN(Number(totalQuadsRemote)) && Number(totalQuadsRemote) > 0 && !remote?.quads?.totalUnits) {
      merged.quads.totalUnits = Number(totalQuadsRemote);
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {}
    }
    return merged;
  } catch {
    return getCachedCatalogConfig();
  }
}

export async function saveCatalogConfig(next: CatalogConfig): Promise<CatalogConfig> {
  const normalized = mergeCatalogConfig({
    ...next,
    updatedAt: new Date().toISOString(),
  });

  // 1. Salva configuração mestra do catálogo
  await updateGlobalSetting('catalog_config', normalized);

  // 2. Sincroniza chaves legadas para refletir instantaneamente em todos os caminhos (site + painel admin)
  await updateGlobalSetting('total_quads', normalized.quads.totalUnits);
  await saveParkClosedDates(normalized.blockedDates || []);

  const enabledSet = Array.isArray(normalized.chales.enabledChaleIds)
    ? new Set(normalized.chales.enabledChaleIds.map(Number).filter((n) => n >= 1 && n <= 18))
    : null;
  const disabledChaleIds: number[] = [];
  for (let id = 1; id <= 18; id += 1) {
    if (enabledSet ? !enabledSet.has(id) : id > normalized.chales.activeUnitsCount) {
      disabledChaleIds.push(id);
    }
  }
  await updateGlobalSetting('disabled_chale_ids', disabledChaleIds);

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent('catalog_config_updated', { detail: normalized }));
    } catch {}
  }

  return normalized;
}
