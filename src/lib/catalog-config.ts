import { getGlobalSetting, updateGlobalSetting } from '@/lib/booking-service';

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

export interface ChaleRatesConfig {
  activeUnitsCount: number; // 1..12 (habilita Chalés 01..N e bloqueia N+1..12)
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

export const DEFAULT_REVEILLON_2027_EVENT: CustomProductItem = {
  id: 'evento_reveillon_2027',
  name: 'Jantar de Réveillon 2027',
  category: 'Eventos Especiais',
  price: 150,
  unitLabel: 'por pessoa',
  maxQuantity: 20,
  active: true,
  bookingMode: 'whatsapp',
  eventDateLabel: '31 de Dezembro • Ariquemes/RO',
  priceNote: 'Crianças de até 11 anos não pagam',
  description: 'Culto de gratidão, mesa posta, buffet completo, mesa de frutas, sobremesas, sucos naturais e refrigerantes (sem bebidas alcoólicas).',
  fullDetails: `✨ Que a primeira oração de 2027 seja ao lado de quem você ama! 🙏

No dia 31 de dezembro, venha com a sua família celebrar o Réveillon no Balneário Lessa, em Ariquemes. Vamos nos reunir em um culto de gratidão para agradecer a Deus por 2026 e pedir Sua bênção para o novo ano. Depois, é hora de sentar à mesa, colocar a conversa em dia e dar aquele abraço de feliz Ano-Novo! 💛

🍽️ Para a ceia, teremos mesa posta e um buffet com porco ao molho barbecue ou ao molho de goiabada, coxas e sobrecoxas assadas e carne ao molho madeira. Para acompanhar, arroz com alho-poró, arroz branco, batata gratinada, farofa, salpicão, salada de lentilha e salada tropical.

🍇 Guarde um espacinho para a sobremesa! Além da mesa de frutas, você vai poder escolher entre pudins, torta alemã, cheesecake e bombom de uva na travessa.

🥤 Para brindar em família, teremos sucos naturais e refrigerantes. A celebração será sem bebidas alcoólicas.

🎟️ R$ 150 por pessoa. Crianças de até 11 anos não pagam.

📲 Reserve com a Elaine pelo WhatsApp (69) 99215-7256. Esperamos vocês para a virada! ✨`,
  imageUrl: '/images/reveillon-2027.jpg',
  whatsappPhone: '5569992157256',
  whatsappContactName: 'Elaine',
  whatsappMessage: 'Olá Elaine! Vi no site do Balneário Lessa sobre o Jantar de Réveillon 2027 (31 de dezembro) e gostaria de fazer minha reserva! ✨',
};

export interface CatalogConfig {
  quads: {
    totalUnits: number;
    maxPeoplePerUnit: number;
    blackFridayActive: boolean;
    modalities: QuadModalityConfig[];
  };
  chales: ChaleRatesConfig;
  kiosks: Record<'maior' | 'menor' | 'familiar', KioskTypeConfig>;
  customProducts: CustomProductItem[];
  seededEventIds?: string[];
  updatedAt?: string;
}

export const DEFAULT_CATALOG_CONFIG: CatalogConfig = {
  quads: {
    totalUnits: 3,
    maxPeoplePerUnit: 2,
    blackFridayActive: true,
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
  customProducts: [DEFAULT_REVEILLON_2027_EVENT],
  seededEventIds: [DEFAULT_REVEILLON_2027_EVENT.id],
};

const STORAGE_KEY = 'setting_catalog_config';

export function mergeCatalogConfig(raw?: Partial<CatalogConfig> | null): CatalogConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_CATALOG_CONFIG;

  const existingProducts: CustomProductItem[] = Array.isArray(raw.customProducts)
    ? raw.customProducts.map((p) => ({
        ...p,
        bookingMode: p.bookingMode || 'online',
      }))
    : [];

  const seededIds = Array.isArray(raw.seededEventIds) ? [...raw.seededEventIds] : [];

  // Garante que o evento padrão de Réveillon 2027 seja semeado automaticamente 1 única vez
  // (se o admin editar, pausar ou excluir e salvar, seededEventIds preserva a escolha dele)
  const hasReveillon = existingProducts.some((p) => p.id === DEFAULT_REVEILLON_2027_EVENT.id);
  if (!hasReveillon && !seededIds.includes(DEFAULT_REVEILLON_2027_EVENT.id)) {
    existingProducts.unshift(DEFAULT_REVEILLON_2027_EVENT);
    seededIds.push(DEFAULT_REVEILLON_2027_EVENT.id);
  }

  return {
    quads: {
      totalUnits: Math.max(1, Number(raw.quads?.totalUnits ?? DEFAULT_CATALOG_CONFIG.quads.totalUnits)),
      maxPeoplePerUnit: Math.max(1, Number(raw.quads?.maxPeoplePerUnit ?? DEFAULT_CATALOG_CONFIG.quads.maxPeoplePerUnit)),
      blackFridayActive: raw.quads?.blackFridayActive ?? DEFAULT_CATALOG_CONFIG.quads.blackFridayActive,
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
    customProducts: existingProducts,
    seededEventIds: Array.from(new Set(seededIds)),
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

  const disabledChaleIds: number[] = [];
  for (let id = normalized.chales.activeUnitsCount + 1; id <= 12; id += 1) {
    disabledChaleIds.push(id);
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
