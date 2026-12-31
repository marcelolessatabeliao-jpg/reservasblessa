import { parseToRODate } from '@/utils/date-utils';
import {
  BR_RO_HOLIDAYS,
  getEntryPricesForDate,
  isDateIn2027OrLater,
  isSolidariaAllowedOnDate,
  toDateStr,
} from '@/lib/pricing-schedule';
import { format } from 'date-fns';

export interface AdultInfo {
  quantity?: number;
  age: number;
  takeDonation?: boolean;
  isTeacher?: boolean;
  isServer?: boolean;
  isStudent?: boolean;
  isBloodDonor?: boolean;
  isPCD?: boolean;
  isTEA?: boolean;
  isBirthday?: boolean;
  isMember?: boolean;
  isCounterPayment?: boolean;
}

export interface ChildInfo {
  quantity?: number;
  age: number;
  takeDonation?: boolean;
  isTeacher?: boolean;
  isServer?: boolean;
  isStudent?: boolean;
  isBloodDonor?: boolean;
  isPCD?: boolean;
  isTEA?: boolean;
  isBirthday?: boolean;
  isMember?: boolean;
  isCounterPayment?: boolean;
}

export interface EntryBooking {
  name: string;
  lastName?: string;
  phone: string;
  cpf?: string;
  email?: string;
  visitDate: Date | null;
  adults: AdultInfo[];
  children: ChildInfo[];
  dayOfWeek: 'sexta' | 'sabado' | 'domingo' | 'segunda';
}

export type KioskType = 'menor' | 'maior' | 'familiar';
export type QuadType = 'individual' | 'dupla' | 'adulto-crianca';
export type QuadTime = 
  | '08:00' 
  | '09:00' 
  | '10:00' 
  | '11:00' 
  | '12:00' 
  | '13:00' 
  | '14:00' 
  | '15:00' 
  | '16:00';

export type AdditionalService = 'pesca' | 'futebol-sabao' | (string & {});

export type ChalePackageType = 
  | '1-diaria' 
  | '2-diarias' 
  | 'combo-3d-2n' 
  | 'combo-2n-qui-sab'
  | 'combo-2n-sex-dom'
  | 'combo-2n-sab-seg'
  | 'combo-3n-qui-dom'
  | 'combo-3n-sex-seg'
  | 'combo-4n-qui-seg'
  | 'diaria-seg-ter'
  | 'diaria-ter-qua'
  | 'diaria-qua-qui'
  | 'diaria-qui-sex'
  | 'diaria-sex-sab'
  | 'diaria-sab-dom'
  | 'diaria-dom-seg'
  | 'domingo-relax-single' 
  | 'domingo-relax-casal' 
  | 'fds-lessa' 
  | 'experiencia-lessa';

export type ChildAgeGroup = 'under2' | 'under11' | '12plus';

export interface ChaleBooking {
  packageType: ChalePackageType | null;
  chaleId?: number | null;
  chaleIds?: number[]; // Lista de chalés selecionados para reserva em conjunto
  chaleOccupancies?: Record<number, 'casal' | 'individual'>; // Ocupação individual ou casal por chalé
  adultsCount: number;
  childrenCount: number;
  childrenAges?: ChildAgeGroup[];
  chaleKids?: Record<number, ChildAgeGroup[]>;
  guestNames?: string[]; // Nome de cada hóspede para o check-in
  checkInDate: Date | null;
  checkOutDate: Date | null;
  stayOption?: 'sex-sab' | 'sab-dom' | 'sex-dom' | null;
  includeSundayDayUse?: boolean; // Se inclui permanência no parque no domingo até 17h
  termsAccepted?: boolean; // Aceite eletrônico dos Termos de Hospedagem
  termsAcceptedAt?: string | null; // Data e horário ISO do aceite
  termsVersion?: string; // Versão dos termos aceitos (ex: v1.0-2026-11)
  notes?: string;
}

export type CampingMode = 'barraca' | 'motorhome';
export type CampingNights = number;

export interface CampingBooking {
  mode?: CampingMode; // 'barraca' (Barraca Própria) ou 'motorhome' (Motorhome Park)
  nights?: CampingNights; // 1 = 1 pernoite / 2 dias | 2+ = 2 ou mais pernoites (10% OFF)
  peopleCount: number; // total de campistas
  adultsCount?: number; // pagantes a partir de 12 anos
  childrenCount?: number; // crianças 0 a 11 anos (grátis)
  seniorsCount?: number; // idosos 60+ (grátis)
  adultNames?: string[]; // nomes dos pagantes (12+ anos)
  childNames?: string[]; // nomes das crianças até 11 anos
  seniorNames?: string[]; // nomes dos idosos 60+
  date: Date | null;
  checkOutDate?: Date | null;
  notes?: string;
}

export interface KioskItem {
  type: KioskType;
  quantity: number;
  date: Date | null;
  selectedIds?: number[];
}

export interface QuadItem {
  type: QuadType;
  quantity: number;
  date: Date | null;
  time: QuadTime | null;
}

export interface AdditionalItem {
  type: AdditionalService;
  quantity: number;
}

export interface BookingState {
  entry: EntryBooking;
  kiosks: KioskItem[];
  quads: QuadItem[];
  additionals: AdditionalItem[];
  chale: ChaleBooking;
  camping: CampingBooking;
}

// Tabela comercial oficial — Balneário Lessa: Camping & Motorhome Park (Day Use chegada + saída inclusos)
export const CAMPING_PRICE_PER_PERSON = 115; // Camping Barraca Própria: Individual (1 pernoite / 2 dias)
export const CAMPING_COUPLE_PRICE = 190; // Camping Barraca Própria: Casal (1 pernoite / 2 dias)
export const CAMPING_EXTRA_ADULT_PRICE = 95; // Camping Barraca Própria: Adulto adicional (3º+ a partir de 12 anos)

export const MOTORHOME_INDIVIDUAL_PRICE = 150; // Motorhome Park: Individual (1 pernoite / 2 dias)
export const MOTORHOME_COUPLE_PRICE = 240; // Motorhome Park: Casal (1 pernoite / 2 dias, já com R$ 10 OFF casal)
export const MOTORHOME_EXTRA_ADULT_PRICE = 100; // Motorhome Park: Adulto adicional (R$ 50 pernoite + R$ 25 chegada + R$ 25 saída)

export function getCampingRatesConfig() {
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('setting_catalog_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.camping) {
          return {
            tentIndividual: Number(parsed.camping.tentIndividual ?? CAMPING_PRICE_PER_PERSON),
            tentCouple: Number(parsed.camping.tentCouple ?? CAMPING_COUPLE_PRICE),
            tentExtra: Number(parsed.camping.tentExtra ?? CAMPING_EXTRA_ADULT_PRICE),
            motorhomeIndividual: Number(parsed.camping.motorhomeIndividual ?? MOTORHOME_INDIVIDUAL_PRICE),
            motorhomeCouple: Number(parsed.camping.motorhomeCouple ?? MOTORHOME_COUPLE_PRICE),
            motorhomeExtra: Number(parsed.camping.motorhomeExtra ?? MOTORHOME_EXTRA_ADULT_PRICE),
            twoNightDiscountPct: Number(parsed.camping.twoNightDiscountPct ?? 10),
          };
        }
      }
    }
  } catch {}
  return {
    tentIndividual: CAMPING_PRICE_PER_PERSON,
    tentCouple: CAMPING_COUPLE_PRICE,
    tentExtra: CAMPING_EXTRA_ADULT_PRICE,
    motorhomeIndividual: MOTORHOME_INDIVIDUAL_PRICE,
    motorhomeCouple: MOTORHOME_COUPLE_PRICE,
    motorhomeExtra: MOTORHOME_EXTRA_ADULT_PRICE,
    twoNightDiscountPct: 10,
  };
}

export function calculateCampingOneNightPrice(camping?: CampingBooking | null): number {
  if (!camping) return 0;
  const payingAdults =
    camping.adultsCount !== undefined ? camping.adultsCount : (camping.peopleCount || 0);
  if (payingAdults <= 0) return 0;

  const rates = getCampingRatesConfig();

  if (camping.mode === 'motorhome') {
    if (payingAdults === 1) return rates.motorhomeIndividual;
    if (payingAdults === 2) return rates.motorhomeCouple;
    return rates.motorhomeCouple + (payingAdults - 2) * rates.motorhomeExtra;
  }

  if (payingAdults === 1) return rates.tentIndividual;
  if (payingAdults === 2) return rates.tentCouple;
  return rates.tentCouple + (payingAdults - 2) * rates.tentExtra;
}

export function calculateCampingGrossTotal(camping?: CampingBooking | null): number {
  const oneNight = calculateCampingOneNightPrice(camping);
  if (oneNight <= 0) return 0;
  const nights = Math.max(1, Math.min(10, Math.round(Number(camping?.nights) || 1)));
  return oneNight * nights;
}

export function calculateCampingTotal(camping?: CampingBooking | null): number {
  const gross = calculateCampingGrossTotal(camping);
  if (gross <= 0) return 0;
  const rates = getCampingRatesConfig();
  const discountFactor = 1 - Math.max(0, Math.min(50, rates.twoNightDiscountPct)) / 100;
  const nights = Math.max(1, Math.min(10, Math.round(Number(camping?.nights) || 1)));
  if (nights >= 2) {
    return Math.round(gross * discountFactor * 100) / 100;
  }
  return gross;
}

export interface ChalePackageInfo {
  id: ChalePackageType;
  title: string;
  period: string;
  nights: number;
  days: number;
  typeLabel: string;
  priceIndividual: number;
  priceCasal: number;
  basePrice: number;
  description: string;
  isPopular?: boolean;
  badge?: string;
  commercialHighlight?: string;
}

export const CHALE_PACKAGES: Record<ChalePackageType, ChalePackageInfo> = {
  'combo-2n-sex-dom': {
    id: 'combo-2n-sex-dom',
    title: 'Combo 2 noites — Sexta a Domingo',
    period: 'Sexta a Domingo (3 Dias + 2 Noites)',
    nights: 2,
    days: 3,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 639,
    priceCasal: 819,
    basePrice: 819,
    isPopular: true,
    badge: '🔥 10% OFF • SEX A DOM',
    commercialHighlight: 'Check-in sexta às 15h • Check-out domingo às 12h (Day Use no parque liberado até as 17h!)',
    description: 'Check-in sexta às 15h • Check-out domingo às 12h. Day use de sexta a domingo até as 17h e café da manhã incluso nas manhãs de sábado e domingo.'
  },
  'combo-2n-qui-sab': {
    id: 'combo-2n-qui-sab',
    title: 'Combo 2 noites — Quinta a Sábado',
    period: 'Quinta a Sábado (3 Dias + 2 Noites)',
    nights: 2,
    days: 3,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 522,
    priceCasal: 702,
    basePrice: 702,
    badge: '🌿 10% OFF • QUI A SÁB',
    commercialHighlight: 'Check-in quinta às 15h • Check-out sábado às 12h',
    description: 'Check-in quinta às 15h • Check-out sábado às 12h. Café da manhã incluso na sexta e sábado.'
  },
  'combo-2n-sab-seg': {
    id: 'combo-2n-sab-seg',
    title: 'Combo 2 noites — Sábado a Segunda',
    period: 'Sábado a Segunda (3 Dias + 2 Noites)',
    nights: 2,
    days: 3,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 531,
    priceCasal: 711,
    basePrice: 711,
    badge: '☀️ 10% OFF • SÁB A SEG',
    commercialHighlight: 'Check-in sábado às 15h • Check-out segunda às 12h (Domingo Day Use até 17h)',
    description: 'Check-in sábado às 15h • Check-out segunda às 12h. Day Use domingo até 17h. Segunda sem café e balneário fechado.'
  },
  'combo-3n-qui-dom': {
    id: 'combo-3n-qui-dom',
    title: 'Combo 3 noites — Quinta a Domingo',
    period: 'Quinta a Domingo (4 Dias + 3 Noites)',
    nights: 3,
    days: 4,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 855,
    priceCasal: 1125,
    basePrice: 1125,
    badge: '⭐ 10% OFF • QUI A DOM',
    commercialHighlight: 'Check-in quinta às 15h • Check-out domingo às 12h (Day Use no parque liberado até as 17h!)',
    description: 'Check-in quinta às 15h • Check-out domingo às 12h. Day use de sexta a domingo até as 17h e café da manhã incluso nas manhãs de sexta, sábado e domingo.'
  },
  'combo-3n-sex-seg': {
    id: 'combo-3n-sex-seg',
    title: 'Combo 3 noites — Sexta a Segunda',
    period: 'Sexta a Segunda (4 Dias + 3 Noites)',
    nights: 3,
    days: 4,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 837,
    priceCasal: 1107,
    basePrice: 1107,
    badge: '🌟 10% OFF • SEX A SEG',
    commercialHighlight: 'Check-in sexta às 15h • Check-out segunda às 12h (Day Use incluso em todos os dias da estadia)',
    description: 'Check-in sexta às 15h • Check-out segunda às 12h. Day Use incluso em todos os dias da estadia (9h às 17h) e café da manhã nas manhãs da estadia.'
  },
  'combo-4n-qui-seg': {
    id: 'combo-4n-qui-seg',
    title: 'Combo 4 noites — Quinta a Segunda (Maior Estadia)',
    period: 'Quinta a Segunda (5 Dias + 4 Noites)',
    nights: 4,
    days: 5,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 1053,
    priceCasal: 1413,
    basePrice: 1413,
    badge: '👑 MAIOR ESTADIA • 10% OFF',
    commercialHighlight: '5 dias no calendário e 4 pernoites! Check-in quinta às 15h • Check-out segunda às 12h (Economia de até R$ 137)',
    description: 'Check-in quinta às 15h • Check-out segunda às 12h. Day Use incluso em todos os dias da estadia (9h às 17h) e café da manhã nas manhãs da estadia.'
  },
  'diaria-seg-ter': {
    id: 'diaria-seg-ter',
    title: 'Diária Segunda a Terça',
    period: 'Segunda a Terça (1 Noite)',
    nights: 1,
    days: 1,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 240,
    priceCasal: 340,
    basePrice: 340,
    description: 'Check-in segunda às 15h • Check-out terça às 12h.'
  },
  'diaria-ter-qua': {
    id: 'diaria-ter-qua',
    title: 'Diária Terça a Quarta',
    period: 'Terça a Quarta (1 Noite)',
    nights: 1,
    days: 1,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 240,
    priceCasal: 340,
    basePrice: 340,
    description: 'Check-in terça às 15h • Check-out quarta às 12h.'
  },
  'diaria-qua-qui': {
    id: 'diaria-qua-qui',
    title: 'Diária Quarta a Quinta',
    period: 'Quarta a Quinta (1 Noite)',
    nights: 1,
    days: 1,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 240,
    priceCasal: 340,
    basePrice: 340,
    description: 'Check-in quarta às 15h • Check-out quinta às 12h.'
  },
  'diaria-qui-sex': {
    id: 'diaria-qui-sex',
    title: 'Diária Quinta a Sexta',
    period: 'Quinta a Sexta (1 Noite)',
    nights: 1,
    days: 1,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 240,
    priceCasal: 340,
    basePrice: 340,
    description: 'Check-in quinta às 15h • Check-out sexta às 12h com café da manhã incluso na manhã de sexta.'
  },
  'diaria-sex-sab': {
    id: 'diaria-sex-sab',
    title: 'Diária Sexta a Sábado',
    period: 'Sexta a Sábado (1 Noite)',
    nights: 1,
    days: 1,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 340,
    priceCasal: 440,
    basePrice: 440,
    description: 'Check-in sexta às 15h • Check-out sábado às 12h com café da manhã incluso na manhã de sábado.'
  },
  'diaria-sab-dom': {
    id: 'diaria-sab-dom',
    title: 'Diária Sábado a Domingo',
    period: 'Sábado a Domingo (1 Noite)',
    nights: 1,
    days: 1,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 370,
    priceCasal: 470,
    basePrice: 470,
    description: 'Check-in sábado às 15h • Check-out domingo às 12h com café da manhã incluso e Day Use no parque liberado no domingo até as 17h!'
  },
  'diaria-dom-seg': {
    id: 'diaria-dom-seg',
    title: 'Diária Domingo a Segunda',
    period: 'Domingo a Segunda (1 Noite)',
    nights: 1,
    days: 1,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 220,
    priceCasal: 320,
    basePrice: 320,
    description: 'Check-in domingo às 15h • Check-out segunda às 12h. Day Use incluso em todos os dias da estadia (9h às 17h) e café da manhã incluso.'
  },
  // Aliases de retrocompatibilidade
  'combo-3d-2n': {
    id: 'combo-3d-2n',
    title: 'Combo 2 noites — Sexta a Domingo',
    period: 'Sexta a Domingo (3 Dias + 2 Noites)',
    nights: 2,
    days: 3,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 639,
    priceCasal: 819,
    basePrice: 819,
    isPopular: true,
    badge: '🔥 10% OFF • SEX A DOM',
    commercialHighlight: 'Check-in sexta às 15h • Check-out domingo às 12h (Day Use no parque liberado até as 17h!)',
    description: 'Check-in sexta às 15h • Check-out domingo às 12h. Day use de sexta a domingo até as 17h e café da manhã incluso.'
  },
  '1-diaria': {
    id: '1-diaria',
    title: '1 Diária',
    period: '1 Diária (Entrada 15h / Saída 12h)',
    nights: 1,
    days: 1,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 340,
    priceCasal: 390,
    basePrice: 390,
    description: 'Diária avulsa em meio à natureza com café incluso e Day Use conforme pacote.'
  },
  '2-diarias': {
    id: '2-diarias',
    title: '2 Diárias Consecutivas',
    period: '2 Diárias (Entrada 15h / Saída 12h)',
    nights: 2,
    days: 2,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 639,
    priceCasal: 729,
    basePrice: 729,
    description: '2 diárias consecutivas com 10% de desconto.'
  },
  'domingo-relax-single': {
    id: 'domingo-relax-single',
    title: '1 Diária (Individual)',
    period: '1 Diária',
    nights: 1,
    days: 1,
    typeLabel: 'Individual',
    priceIndividual: 220,
    priceCasal: 270,
    basePrice: 220,
    description: '1 diária individual.'
  },
  'domingo-relax-casal': {
    id: 'domingo-relax-casal',
    title: '1 Diária (Casal)',
    period: '1 Diária',
    nights: 1,
    days: 1,
    typeLabel: 'Casal',
    priceIndividual: 220,
    priceCasal: 270,
    basePrice: 270,
    description: '1 diária casal.'
  },
  'fds-lessa': {
    id: 'fds-lessa',
    title: 'Combo 2 noites — Sexta a Domingo',
    period: 'Sexta a Domingo (3 Dias + 2 Noites)',
    nights: 2,
    days: 3,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 639,
    priceCasal: 729,
    basePrice: 729,
    description: 'Combo Sexta a Domingo com 10% OFF.'
  },
  'experiencia-lessa': {
    id: 'experiencia-lessa',
    title: '2 Diárias',
    period: '2 Diárias Consecutivas',
    nights: 2,
    days: 2,
    typeLabel: 'Individual ou Casal',
    priceIndividual: 639,
    priceCasal: 729,
    basePrice: 729,
    description: '2 diárias consecutivas.'
  }
};

export const CHALE_RULES = [
  'Horários da hospedagem: Check-in a partir das 15h e Check-out pontual até às 12h.',
  'Café da manhã servido das 7h às 10h nas manhãs de sexta, sábado e domingo.',
  'Segunda-feira: não haverá café da manhã nem funcionamento do parque balneário.',
  'Aos domingos, Day Use 100% incluso liberado no parque até as 17h para todos os hóspedes.',
  'Combos de 2 ou mais noites têm 10% de desconto automático sobre a soma das diárias.',
  'Capacidade máxima: 2 adultos por chalé (+ crianças).',
  'Crianças até 11 anos: adicional de R$ 50/diária (R$ 45/diária em combos). 12+ anos: R$ 100/diária (R$ 90/diária em combos).',
  'Nos pacotes com saída na segunda-feira, o check-out deverá ser organizado previamente, já que o balneário estará fechado.',
  'Permitido apenas animais de pequeno porte.',
  'Proibido fogueiras e churrasqueiras nos chalés.',
  'Proibido som automotivo/alto e fumar dentro dos chalés.'
];

export type ChaleModelType = 'alvenaria' | 'vidro';

export interface ChaleUnit {
  id: number;
  name: string;
  type: ChaleModelType;
  modelLabel: string;
  capacity: string;
  maxAdults: number;
  doubleBeds: number;
  singleBeds: number;
  isInitiallyUnavailable?: boolean;
  unavailableReason?: string;
  tag?: string;
}

export const CHALE_UNITS: ChaleUnit[] = [
  // 6 Chalés de Alvenaria (5 disponíveis, Chalé 06 ocupado com permanência indeterminada)
  { id: 1, name: 'Chalé 01 - Alvenaria Tradicional', type: 'alvenaria', modelLabel: 'Alvenaria', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: false },
  { id: 2, name: 'Chalé 02 - Alvenaria Tradicional', type: 'alvenaria', modelLabel: 'Alvenaria', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: false },
  { id: 3, name: 'Chalé 03 - Alvenaria Tradicional', type: 'alvenaria', modelLabel: 'Alvenaria', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: false },
  { id: 4, name: 'Chalé 04 - Alvenaria Tradicional', type: 'alvenaria', modelLabel: 'Alvenaria', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: false },
  { id: 5, name: 'Chalé 05 - Alvenaria Tradicional', type: 'alvenaria', modelLabel: 'Alvenaria', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: false },
  { id: 6, name: 'Chalé 06 - Alvenaria Tradicional', type: 'alvenaria', modelLabel: 'Alvenaria', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Ocupado', tag: 'Ocupado' },

  // Chalés 07 ao 18: Coleção Fundadores — 12 Chalés Harmonia
  { id: 7,  name: 'Chalé 07 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 8,  name: 'Chalé 08 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 9,  name: 'Chalé 09 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 10, name: 'Chalé 10 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 11, name: 'Chalé 11 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 12, name: 'Chalé 12 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 13, name: 'Chalé 13 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 14, name: 'Chalé 14 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 15, name: 'Chalé 15 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 16, name: 'Chalé 16 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 17, name: 'Chalé 17 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
  { id: 18, name: 'Chalé 18 - Harmonia (Coleção Fundadores)', type: 'vidro', modelLabel: 'Chalé Harmonia • Fundadores', capacity: 'Até 2 adultos', maxAdults: 2, doubleBeds: 1, singleBeds: 0, isInitiallyUnavailable: true, unavailableReason: 'Indisponível', tag: 'Indisponível' },
];


export interface DynamicOccupancySnapshot {
  bookedCount: number;
  totalCount: number;
  availableCount: number;
  occupancyPct: number;
  increasePct: number;
  tierLabel: string | null;
}

const runtimeChaleOccupancyMap: Record<string, { bookedCount: number; totalCount: number }> = {};
const runtimeKioskOccupancyMap: Record<string, { bookedCount: number; totalCount: number }> = {};

function toYmdKey(date?: Date | string | null): string {
  if (!date) return '';
  if (typeof date === 'string') {
    const clean = date.trim().split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  }
  const d = parseToRODate(date);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDynamicPricingConfigFromStorage(): {
  enabled: boolean;
  applyToChales: boolean;
  applyToKiosks: boolean;
  showScarcityBadge: boolean;
  tiers: { minOccupancyPct: number; increasePct: number; label: string }[];
} {
  const fallback = {
    enabled: true,
    applyToChales: true,
    applyToKiosks: false,
    showScarcityBadge: true,
    tiers: [
      { minOccupancyPct: 50, increasePct: 10, label: 'Alta Procura (50%+)' },
      { minOccupancyPct: 75, increasePct: 20, label: 'Últimas Unidades (75%+)' },
    ],
  };
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('setting_catalog_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.dynamicPricing && typeof parsed.dynamicPricing === 'object') {
          const dp = parsed.dynamicPricing;
          return {
            enabled: dp.enabled ?? fallback.enabled,
            applyToChales: dp.applyToChales ?? fallback.applyToChales,
            applyToKiosks: dp.applyToKiosks ?? fallback.applyToKiosks,
            showScarcityBadge: dp.showScarcityBadge ?? fallback.showScarcityBadge,
            tiers: Array.isArray(dp.tiers) && dp.tiers.length > 0 ? dp.tiers : fallback.tiers,
          };
        }
      }
    }
  } catch {}
  return fallback;
}

export function computeDynamicOccupancyInfo(
  target: 'chale' | 'kiosk',
  bookedCount: number,
  totalCount: number
): DynamicOccupancySnapshot {
  const safeTotal = Math.max(0, Math.round(Number(totalCount) || 0));
  const safeBooked = Math.max(0, Math.min(safeTotal, Math.round(Number(bookedCount) || 0)));
  const availableCount = Math.max(0, safeTotal - safeBooked);
  const occupancyPct = safeTotal > 0 ? Math.round((safeBooked / safeTotal) * 100) : 0;

  const cfg = getDynamicPricingConfigFromStorage();
  const applies = cfg.enabled && (target === 'chale' ? cfg.applyToChales : cfg.applyToKiosks);
  if (!applies || safeTotal <= 0) {
    return { bookedCount: safeBooked, totalCount: safeTotal, availableCount, occupancyPct, increasePct: 0, tierLabel: null };
  }

  const sortedTiers = [...cfg.tiers].sort((a, b) => a.minOccupancyPct - b.minOccupancyPct);
  let activeTier: { minOccupancyPct: number; increasePct: number; label: string } | null = null;
  for (const tier of sortedTiers) {
    if (occupancyPct >= tier.minOccupancyPct && tier.increasePct > 0) {
      activeTier = tier;
    }
  }

  return {
    bookedCount: safeBooked,
    totalCount: safeTotal,
    availableCount,
    occupancyPct,
    increasePct: activeTier ? activeTier.increasePct : 0,
    tierLabel: activeTier ? activeTier.label : null,
  };
}

export function setRuntimeChaleOccupancy(
  checkIn: Date | string | null | undefined,
  checkOut: Date | string | null | undefined,
  bookedCount: number,
  totalCount: number
) {
  const key = `${toYmdKey(checkIn)}_${toYmdKey(checkOut)}`;
  if (!key || key === '_') return;
  const prev = runtimeChaleOccupancyMap[key];
  if (prev && prev.bookedCount === bookedCount && prev.totalCount === totalCount) return;
  runtimeChaleOccupancyMap[key] = { bookedCount, totalCount };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dynamic_occupancy_updated'));
  }
}

export function getChaleDynamicPricingForStay(
  checkIn: Date | string | null | undefined,
  checkOut: Date | string | null | undefined
): DynamicOccupancySnapshot {
  const key = `${toYmdKey(checkIn)}_${toYmdKey(checkOut)}`;
  const entry = runtimeChaleOccupancyMap[key];
  if (!entry) {
    return { bookedCount: 0, totalCount: 0, availableCount: 0, occupancyPct: 0, increasePct: 0, tierLabel: null };
  }
  return computeDynamicOccupancyInfo('chale', entry.bookedCount, entry.totalCount);
}

export function setRuntimeKioskOccupancy(
  visitDate: Date | string | null | undefined,
  bookedCount: number,
  totalCount: number
) {
  const key = toYmdKey(visitDate);
  if (!key) return;
  const prev = runtimeKioskOccupancyMap[key];
  if (prev && prev.bookedCount === bookedCount && prev.totalCount === totalCount) return;
  runtimeKioskOccupancyMap[key] = { bookedCount, totalCount };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dynamic_occupancy_updated'));
  }
}

export function getKioskDynamicPrice(
  basePrice: number,
  visitDate?: Date | string | null
): { finalPrice: number; basePrice: number; info: DynamicOccupancySnapshot } {
  const key = toYmdKey(visitDate);
  const entry = key ? runtimeKioskOccupancyMap[key] : undefined;
  const info = entry
    ? computeDynamicOccupancyInfo('kiosk', entry.bookedCount, entry.totalCount)
    : { bookedCount: 0, totalCount: 0, availableCount: 0, occupancyPct: 0, increasePct: 0, tierLabel: null };
  const finalPrice = info.increasePct > 0
    ? Math.round(basePrice * (1 + info.increasePct / 100))
    : basePrice;
  return { finalPrice, basePrice, info };
}

export const CHALE_NIGHT_RATES: Record<number, { label: string; individual: number; casal: number }> = {
  1: { label: 'Segunda para Terça', individual: 240, casal: 340 },
  2: { label: 'Terça para Quarta', individual: 240, casal: 340 },
  3: { label: 'Quarta para Quinta', individual: 240, casal: 340 },
  4: { label: 'Quinta para Sexta', individual: 240, casal: 340 },
  5: { label: 'Sexta para Sábado', individual: 340, casal: 440 },
  6: { label: 'Sábado para Domingo', individual: 370, casal: 470 },
  0: { label: 'Domingo para Segunda', individual: 220, casal: 320 },
};

export function calculateStayPricing(checkIn: Date | string | null, checkOut: Date | string | null) {
  if (!checkIn || !checkOut) {
    return {
      nightsCount: 0,
      totalIndividualGross: 0,
      totalCasalGross: 0,
      discountPct: 0,
      totalIndividual: 0,
      totalCasal: 0,
      hasSunday: false,
      hasMondayOut: false,
      hasThursdayIn: false,
      checkInHour: '15h',
      checkOutHour: '12h',
      dynamicIncreasePct: 0,
      dynamicOccupancyPct: 0,
      dynamicAvailableCount: 0,
      dynamicTierLabel: null as string | null
    };
  }

  const inDate = parseToRODate(checkIn);
  const outDate = parseToRODate(checkOut);

  let current = new Date(inDate);
  current.setHours(0, 0, 0, 0);
  const end = new Date(outDate);
  end.setHours(0, 0, 0, 0);

  let nightsCount = 0;
  let totalIndividualGross = 0;
  let totalCasalGross = 0;
  let hasSunday = false;
  const hasMondayOut = end.getDay() === 1;
  const hasThursdayIn = inDate.getDay() === 4;

  // Permite sobreescrever valores das diárias via Catálogo do Painel Admin (site_settings.catalog_config)
  let dynamicRates: Record<number, { individual: number; casal: number }> = CHALE_NIGHT_RATES;
  let dynamicComboDiscount = 0.10;
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('setting_catalog_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.chales) {
          const c = parsed.chales;
          const thursdayInd = Number(c.thursdayIndividual ?? 240);
          const thursdayCas = Number(c.thursdayCasal ?? 340);
          dynamicRates = {
            ...CHALE_NIGHT_RATES,
            1: { individual: Number(c.mondayIndividual ?? thursdayInd), casal: Number(c.mondayCasal ?? thursdayCas) },
            2: { individual: Number(c.tuesdayIndividual ?? thursdayInd), casal: Number(c.tuesdayCasal ?? thursdayCas) },
            3: { individual: Number(c.wednesdayIndividual ?? thursdayInd), casal: Number(c.wednesdayCasal ?? thursdayCas) },
            4: { individual: thursdayInd, casal: thursdayCas },
            5: { individual: Number(c.fridayIndividual ?? 340), casal: Number(c.fridayCasal ?? 440) },
            6: { individual: Number(c.saturdayIndividual ?? 370), casal: Number(c.saturdayCasal ?? 470) },
            0: { individual: Number(c.sundayIndividual ?? 220), casal: Number(c.sundayCasal ?? 320) },
          };
          if (typeof c.comboDiscountPct === 'number' && c.comboDiscountPct >= 0 && c.comboDiscountPct <= 50) {
            dynamicComboDiscount = c.comboDiscountPct / 100;
          }
        }
      }
    }
  } catch {}

  // Nos dias que forem feriados, a diária usa sempre o valor mais caro (ex: R$ 370 Individual / R$ 470 Casal)
  const allNightRates = Object.values(dynamicRates);
  const holidayRate = {
    individual: Math.max(370, ...allNightRates.map((r) => r.individual)),
    casal: Math.max(470, ...allNightRates.map((r) => r.casal)),
  };

  // Tarifa Dinâmica por Ocupação (estilo hotéis/companhias aéreas)
  const dynamicInfo = getChaleDynamicPricingForStay(inDate, outDate);
  const dynamicFactor = 1 + (dynamicInfo.increasePct / 100);

  while (current < end && nightsCount < 10) {
    const day = current.getDay();
    const isHolidayNight = isHolidayDate(current);
    if (day === 0 || day === 6 || isHolidayNight) {
      hasSunday = true;
    }
    const baseRate = isHolidayNight ? holidayRate : (dynamicRates[day] || { individual: 340, casal: 390 });
    totalIndividualGross += dynamicInfo.increasePct > 0 ? Math.round(baseRate.individual * dynamicFactor) : baseRate.individual;
    totalCasalGross += dynamicInfo.increasePct > 0 ? Math.round(baseRate.casal * dynamicFactor) : baseRate.casal;
    nightsCount++;
    current.setDate(current.getDate() + 1);
  }

  // 10% de desconto (ou percentual configurado) sobre a soma das diárias se for combo (>= 2 noites)
  const discountPct = nightsCount >= 2 ? dynamicComboDiscount : 0;
  const totalIndividual = Math.round(totalIndividualGross * (1 - discountPct));
  const totalCasal = Math.round(totalCasalGross * (1 - discountPct));

  // Todo check-in de hospedagem é a partir das 15h
  const checkInHour = '15h';
  const checkOutHour = '12h';

  return {
    nightsCount,
    totalIndividualGross,
    totalCasalGross,
    discountPct,
    totalIndividual,
    totalCasal,
    hasSunday,
    hasMondayOut,
    hasThursdayIn,
    checkInHour,
    checkOutHour,
    dynamicIncreasePct: dynamicInfo.increasePct,
    dynamicOccupancyPct: dynamicInfo.occupancyPct,
    dynamicAvailableCount: dynamicInfo.availableCount,
    dynamicTierLabel: dynamicInfo.tierLabel
  };
}

export interface RuntimeHarmoniaRateConfig {
  thursday: number;
  friday: number;
  saturday: number;
  sunday: number;
  kidUnder2PerNight?: number;
  kidUnder11PerNight?: number;
  kid12PlusPerNight?: number;
  packages?: Record<string, { casal: number; individual: number }>;
}

let runtimeHarmoniaOwnerRates: Record<number, RuntimeHarmoniaRateConfig> = {};

export function setRuntimeHarmoniaOwnerRates(next: Record<number, RuntimeHarmoniaRateConfig>) {
  runtimeHarmoniaOwnerRates = { ...next };
}

export function getChaleKidNightRates(chaleId: number): { under2: number; under11: number; plus12: number; isCustom: boolean } {
  let defaultUnder11 = 50;
  let defaultPlus12 = 100;
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('setting_catalog_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.chales) {
          if (typeof parsed.chales.kidUnder11PerNight === 'number' && parsed.chales.kidUnder11PerNight >= 0) {
            defaultUnder11 = parsed.chales.kidUnder11PerNight;
          }
          if (typeof parsed.chales.kid12PlusPerNight === 'number' && parsed.chales.kid12PlusPerNight >= 0) {
            defaultPlus12 = parsed.chales.kid12PlusPerNight;
          }
        }
      }
    }
  } catch {}

  const cfg = runtimeHarmoniaOwnerRates[chaleId];
  if (!cfg) return { under2: 0, under11: defaultUnder11, plus12: defaultPlus12, isCustom: false };
  const under2 = typeof cfg.kidUnder2PerNight === 'number' && cfg.kidUnder2PerNight >= 0 ? cfg.kidUnder2PerNight : 0;
  const under11 = typeof cfg.kidUnder11PerNight === 'number' && cfg.kidUnder11PerNight >= 0 ? cfg.kidUnder11PerNight : defaultUnder11;
  const plus12 = typeof cfg.kid12PlusPerNight === 'number' && cfg.kid12PlusPerNight >= 0 ? cfg.kid12PlusPerNight : defaultPlus12;
  return {
    under2,
    under11,
    plus12,
    isCustom: cfg.kidUnder2PerNight !== undefined || cfg.kidUnder11PerNight !== undefined || cfg.kid12PlusPerNight !== undefined,
  };
}

export function getHarmoniaUnitPriceOverride(
  chaleId: number,
  packageType: ChalePackageType,
  occ: 'casal' | 'individual',
  nightsCount: number,
  checkInDate?: Date | string | null,
  checkOutDate?: Date | string | null
): number | null {
  const cfg = runtimeHarmoniaOwnerRates[chaleId];
  if (!cfg) return null;
  const pkgOverride = cfg.packages?.[packageType]?.[occ];
  if (typeof pkgOverride === 'number' && pkgOverride > 0) {
    return pkgOverride;
  }
  if (checkInDate && checkOutDate && nightsCount > 0) {
    const start = typeof checkInDate === 'string' ? new Date(checkInDate.includes('T') ? checkInDate : `${checkInDate}T12:00:00`) : new Date(checkInDate);
    start.setHours(12, 0, 0, 0);
    let sum = 0;
    const diff = occ === 'individual' ? 100 : 0;
    for (let i = 0; i < nightsCount; i++) {
      const cur = new Date(start);
      cur.setDate(start.getDate() + i);
      const day = cur.getDay();
      const maxHarmoniaRate = Math.max(cfg.thursday || 0, cfg.friday || 0, cfg.saturday || 0, cfg.sunday || 0);
      const baseDayRate = isHolidayDate(cur)
        ? (maxHarmoniaRate || cfg.saturday || 470)
        : day === 4 ? cfg.thursday :
          day === 5 ? cfg.friday :
          day === 6 ? cfg.saturday :
          cfg.sunday;
      sum += Math.max(0, (baseDayRate || 340) - diff);
    }
    return nightsCount >= 2 ? Math.round(sum * 0.9) : sum;
  }
  return null;
}

export function calculateChaleTotal(
  packageType: ChalePackageType | null,
  adultsCount: number,
  childrenCount: number = 0,
  getPrice?: (key: string, fb: number) => number,
  includeSundayDayUse?: boolean,
  chaletsCount: number = 1,
  checkInDate?: Date | string | null,
  checkOutDate?: Date | string | null,
  chaleOccupancies?: Record<number, 'casal' | 'individual'>,
  chaleIds?: number[],
  childrenAges?: ChildAgeGroup[],
  chaleKids?: Record<number, ChildAgeGroup[]>
): number {
  if (!packageType) return 0;
  const ids = (chaleIds && chaleIds.length > 0) ? chaleIds : Array.from({ length: Math.max(1, chaletsCount || 1) }, (_, i) => i + 1);
  const count = ids.length;

  let basePrice = 0;
  let nights = 1;

  if (checkInDate && checkOutDate) {
    const pricing = calculateStayPricing(checkInDate, checkOutDate);
    if (pricing.nightsCount > 0) {
      nights = pricing.nightsCount;
      if (chaleOccupancies && Object.keys(chaleOccupancies).length > 0) {
        basePrice = ids.reduce((acc, id) => {
          const occ = chaleOccupancies[id] || (adultsCount === 1 && count === 1 ? 'individual' : 'casal');
          const override = getHarmoniaUnitPriceOverride(id, packageType, occ, nights, checkInDate, checkOutDate);
          return acc + (override !== null ? override : (occ === 'individual' ? pricing.totalIndividual : pricing.totalCasal));
        }, 0);
      } else {
        const isIndividual = adultsCount === 1 && count === 1;
        const occ = isIndividual ? 'individual' : 'casal';
        basePrice = ids.reduce((acc, id) => {
          const override = getHarmoniaUnitPriceOverride(id, packageType, occ, nights, checkInDate, checkOutDate);
          return acc + (override !== null ? override : (isIndividual ? pricing.totalIndividual : pricing.totalCasal));
        }, 0);
      }
    }
  }

  if (basePrice === 0) {
    const pkg = CHALE_PACKAGES[packageType];
    if (pkg) {
      nights = pkg.nights || 1;
      if (chaleOccupancies && Object.keys(chaleOccupancies).length > 0) {
        basePrice = ids.reduce((acc, id) => {
          const occ = chaleOccupancies[id] || (adultsCount === 1 && count === 1 ? 'individual' : 'casal');
          const override = getHarmoniaUnitPriceOverride(id, packageType, occ, nights);
          return acc + (override !== null ? override : (occ === 'individual' ? pkg.priceIndividual : pkg.priceCasal));
        }, 0);
      } else {
        const isIndividual = adultsCount === 1 && count === 1;
        const occ = isIndividual ? 'individual' : 'casal';
        basePrice = ids.reduce((acc, id) => {
          const override = getHarmoniaUnitPriceOverride(id, packageType, occ, nights);
          return acc + (override !== null ? override : (isIndividual ? pkg.priceIndividual : pkg.priceCasal));
        }, 0);
      }
    }
  }

  // Crianças: Adicional conforme a tabela oficial do Balneário Lessa
  // O valor do adicional é somado de acordo com a quantidade de diárias (noites) selecionadas:
  // Até 11 anos: R$ 50/noite (em combos >= 2 noites recebe 10% OFF: 2 noites = R$ 90, 3 noites = R$ 135, 4 noites = R$ 180)
  // Acima de 12 anos: R$ 100/noite (em combos >= 2 noites recebe 10% OFF: 2 noites = R$ 180, 3 noites = R$ 270, 4 noites = R$ 360)
  let kidsCost = 0;
  const totalKids = childrenCount || 0;
  let configuredComboDiscount = 0.10;
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('setting_catalog_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.chales?.comboDiscountPct === 'number' && parsed.chales.comboDiscountPct >= 0 && parsed.chales.comboDiscountPct <= 50) {
          configuredComboDiscount = parsed.chales.comboDiscountPct / 100;
        }
      }
    }
  } catch {}
  const discountPct = nights >= 2 ? configuredComboDiscount : 0;

  if (chaleKids && ids.some((id) => Array.isArray(chaleKids[id]))) {
    ids.forEach((id) => {
      const kidsForUnit = chaleKids[id] || [];
      const rates = getChaleKidNightRates(id);
      kidsForUnit.forEach((age) => {
        const ratePerNight = age === '12plus' ? rates.plus12 : age === 'under2' ? rates.under2 : rates.under11;
        const kidGross = ratePerNight * nights;
        kidsCost += rates.isCustom ? kidGross : Math.round(kidGross * (1 - discountPct));
      });
    });
  } else if (totalKids > 0) {
    const defaultRates = getChaleKidNightRates(ids[0] || 1);
    if (childrenAges && childrenAges.length > 0) {
      for (let i = 0; i < totalKids; i++) {
        const age = childrenAges[i] || 'under11';
        const ratePerNight = age === '12plus' ? defaultRates.plus12 : age === 'under2' ? defaultRates.under2 : defaultRates.under11;
        const kidGross = ratePerNight * nights;
        kidsCost += defaultRates.isCustom ? kidGross : Math.round(kidGross * (1 - discountPct));
      }
    } else {
      const kidGross = defaultRates.under11 * nights * totalKids;
      kidsCost += defaultRates.isCustom ? kidGross : Math.round(kidGross * (1 - discountPct));
    }
  }

  return basePrice + kidsCost;
}

export function calculateChaleGrossTotal(
  packageType: ChalePackageType | null,
  adultsCount: number,
  childrenCount: number = 0,
  chaletsCount: number = 1,
  checkInDate?: Date | string | null,
  checkOutDate?: Date | string | null,
  chaleOccupancies?: Record<number, 'casal' | 'individual'>,
  chaleIds?: number[],
  childrenAges?: ChildAgeGroup[],
  chaleKids?: Record<number, ChildAgeGroup[]>
): number {
  if (!packageType) return 0;
  const ids = (chaleIds && chaleIds.length > 0) ? chaleIds : Array.from({ length: Math.max(1, chaletsCount || 1) }, (_, i) => i + 1);
  const count = ids.length;

  let baseGross = 0;
  let nights = 1;

  if (checkInDate && checkOutDate) {
    const pricing = calculateStayPricing(checkInDate, checkOutDate);
    if (pricing.nightsCount > 0) {
      nights = pricing.nightsCount;
      if (chaleOccupancies && Object.keys(chaleOccupancies).length > 0) {
        baseGross = ids.reduce((acc, id) => {
          const occ = chaleOccupancies[id] || (adultsCount === 1 && count === 1 ? 'individual' : 'casal');
          const override = getHarmoniaUnitPriceOverride(id, packageType, occ, nights, checkInDate, checkOutDate);
          return acc + (override !== null ? override : (occ === 'individual' ? pricing.totalIndividualGross : pricing.totalCasalGross));
        }, 0);
      } else {
        const isIndividual = adultsCount === 1 && count === 1;
        const occ = isIndividual ? 'individual' : 'casal';
        baseGross = ids.reduce((acc, id) => {
          const override = getHarmoniaUnitPriceOverride(id, packageType, occ, nights, checkInDate, checkOutDate);
          return acc + (override !== null ? override : (isIndividual ? pricing.totalIndividualGross : pricing.totalCasalGross));
        }, 0);
      }
    }
  }

  if (baseGross === 0) {
    const pkg = CHALE_PACKAGES[packageType];
    if (pkg) {
      nights = pkg.nights || 1;
      const indGross = Math.round(pkg.priceIndividual / 0.9);
      const casalGross = Math.round(pkg.priceCasal / 0.9);
      if (chaleOccupancies && Object.keys(chaleOccupancies).length > 0) {
        baseGross = ids.reduce((acc, id) => {
          const occ = chaleOccupancies[id] || (adultsCount === 1 && count === 1 ? 'individual' : 'casal');
          const override = getHarmoniaUnitPriceOverride(id, packageType, occ, nights);
          return acc + (override !== null ? override : (occ === 'individual' ? indGross : casalGross));
        }, 0);
      } else {
        const isIndividual = adultsCount === 1 && count === 1;
        const occ = isIndividual ? 'individual' : 'casal';
        baseGross = ids.reduce((acc, id) => {
          const override = getHarmoniaUnitPriceOverride(id, packageType, occ, nights);
          return acc + (override !== null ? override : (isIndividual ? indGross : casalGross));
        }, 0);
      }
    }
  }

  let kidsGross = 0;
  const totalKids = childrenCount || 0;
  if (chaleKids && ids.some((id) => Array.isArray(chaleKids[id]))) {
    ids.forEach((id) => {
      const kidsForUnit = chaleKids[id] || [];
      const rates = getChaleKidNightRates(id);
      kidsForUnit.forEach((age) => {
        kidsGross += (age === '12plus' ? rates.plus12 : age === 'under2' ? rates.under2 : rates.under11) * nights;
      });
    });
  } else if (totalKids > 0) {
    const defaultRates = getChaleKidNightRates(ids[0] || 1);
    if (childrenAges && childrenAges.length > 0) {
      for (let i = 0; i < totalKids; i++) {
        const age = childrenAges[i] || 'under11';
        kidsGross += (age === '12plus' ? defaultRates.plus12 : age === 'under2' ? defaultRates.under2 : defaultRates.under11) * nights;
      }
    } else {
      kidsGross = defaultRates.under11 * nights * totalKids;
    }
  }

  return baseGross + kidsGross;
}

export const ENTRY_PRICE = 60;
export const ENTRY_HALF_PRICE = 30;

export const KIOSK_INFO: Record<KioskType, { price: number; capacity: string; available: number; label: string }> = {
  maior:    { price: 150, capacity: 'Até 25 pessoas',  available: 1, label: 'Quiosque Grande'   },
  menor:    { price: 100, capacity: 'Até 15 pessoas',  available: 4, label: 'Quiosque Médio'    },
  familiar: { price: 75,  capacity: 'Até 5 pessoas',   available: 6, label: 'Quiosque Familiar' },
};

// Promoção temporária Black Friday de Quadriciclo (fallback padrão: false; controlado pelo Painel Admin em catalog_config)
export const QUAD_BLACK_FRIDAY_ACTIVE = false;

export const QUAD_REGULAR_PRICES: Record<QuadType, number> = {
  individual: 130,
  dupla: 195,
  'adulto-crianca': 195,
};

export const QUAD_BLACK_FRIDAY_PRICES: Record<QuadType, number> = {
  individual: 95,
  dupla: 145,
  'adulto-crianca': 145,
};

export const QUAD_PRICES: Record<QuadType, number> = QUAD_BLACK_FRIDAY_ACTIVE
  ? QUAD_BLACK_FRIDAY_PRICES
  : QUAD_REGULAR_PRICES;

export const QUAD_LABELS: Record<QuadType, string> = {
  individual: 'Passeio Individual (40 min)',
  dupla: 'Passeio de Dupla (40 min)',
  'adulto-crianca': 'Passeio de Dupla (40 min)',
};

export const QUAD_TIMES: QuadTime[] = [
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
];

export const ADDITIONAL_INFO: Record<AdditionalService, { label: string; price: number; description: string }> = {
  'pesca': { 
    label: 'Pesca Esportiva', 
    price: 20, 
    description: 'Tenha acesso ao lago para pesca e se divirta-se pegando peixes de até 12kg!' 
  },
  'futebol-sabao': { 
    label: 'Futebol de Sabão', 
    price: 10, 
    description: 'Diversão garantida para grupos por 30 minutos!' 
  },
};

/**
 * Regra oficial de tarifa promocional nos Quadriciclos:
 * - Segunda a Sexta (dias 1..5), EXCETO feriados -> valores promocionais (se a promoção estiver ativa)
 * - Sábado (6), Domingo (0) e Feriados -> valores normais sem promoção
 */
export function isQuadPromoDate(
  date: Date | string | null | undefined,
  isPromoEnabled: boolean = QUAD_BLACK_FRIDAY_ACTIVE
): boolean {
  if (!isPromoEnabled) return false;
  if (!date) return false;
  if (isHolidayDate(date)) return false;
  const d = parseToRODate(date);
  const day = d.getDay(); // 0=Dom, 1=Seg..5=Sex, 6=Sab
  return day >= 1 && day <= 5;
}

export function getQuadDiscount(date: Date | string | null, isBlackFridayActive: boolean = QUAD_BLACK_FRIDAY_ACTIVE): number {
  // Segunda a Sexta (exceto feriados) usa o valor promocional fechado;
  // Sábados, Domingos e Feriados usam o valor normal sem promoção (0% de desconto).
  return 0;
}

export const HOLIDAY_STRINGS_2026 = [
  '2026-01-01', // Confraternização Universal
  '2026-02-16', // Carnaval
  '2026-02-17', // Carnaval
  '2026-04-03', // Sexta-feira Santa
  '2026-04-05', // Páscoa
  '2026-04-21', // Tiradentes
  '2026-05-01', // Dia do Trabalhador
  '2026-05-14', // Ascensão do Senhor
  '2026-05-24', // Nsa Sra Auxiliadora
  '2026-06-04', // Corpus Christi
  '2026-07-09', // Revolução Constitucionalista
  '2026-09-07', // Independência do Brasil
  '2026-10-12', // Nossa Senhora Aparecida
  '2026-11-02', // Finados
  '2026-11-15', // Proclamação da República
  '2026-11-20', // Dia da Consciência Negra (Sexta-feira)
  '2026-12-25', // Natal
  '2026-12-31', // Véspera de Ano Novo / Réveillon (Funcionamento especial)
  '2027-01-01', // Confraternização Universal
];

export function isHolidayDate(date: Date | string | null | undefined): boolean {
  if (!date) return false;
  if (typeof date === 'string') {
    const str = date.split('T')[0];
    if (HOLIDAY_STRINGS_2026.includes(str)) return true;
  }
  if (date instanceof Date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    if (HOLIDAY_STRINGS_2026.includes(`${y}-${m}-${d}`)) return true;
  }
  const d = parseToRODate(date);
  const year = d.getFullYear();
  const month = d.getMonth();
  const dateNum = d.getDate();

  if (year === 2026) {
    const holidays = [
      { m: 0, d: 1 },  // Jan 1
      { m: 1, d: 16 }, // Feb 16 (Carnaval)
      { m: 1, d: 17 }, // Feb 17 (Carnaval)
      { m: 3, d: 3 },  // Apr 3 (Sexta Santa)
      { m: 3, d: 5 },  // Apr 5 (Páscoa)
      { m: 3, d: 21 }, // Apr 21 (Tiradentes)
      { m: 4, d: 1 },  // May 1 (Trabalhador)
      { m: 4, d: 14 }, // May 14 (Ascensão)
      { m: 4, d: 24 }, // May 24 (Nsa Sra Auxiliadora)
      { m: 5, d: 4 },  // Jun 4 (Corpus Christi)
      { m: 6, d: 9 },  // Jul 9 (Revolução Constitucionalista)
      { m: 8, d: 7 },  // Sep 7 (Independência)
      { m: 9, d: 12 }, // Oct 12 (Nsa Sra Aparecida)
      { m: 10, d: 2 }, // Nov 2 (Finados)
      { m: 10, d: 15 },// Nov 15 (Proclamação República)
      { m: 10, d: 20 },// Nov 20 (Consciência Negra)
      { m: 11, d: 25 },// Dec 25 (Natal)
      { m: 11, d: 31 },// Dec 31 (Réveillon)
    ];
    return holidays.some(h => h.m === month && h.d === dateNum);
  }
  if (year === 2027) {
    const ds = toDateStr(d);
    return ds ? BR_RO_HOLIDAYS.includes(ds) : false;
  }
  return false;
}

export function isSundayOrHoliday(date: Date | string | null | undefined): boolean {
  if (!date) return false;
  const ds = toDateStr(date);
  if (ds && BR_RO_HOLIDAYS.includes(ds)) return true;
  if (date instanceof Date && date.getDay() === 0) return true;
  const d = parseToRODate(date);
  return d.getDay() === 0 || isHolidayDate(d);
}

/**
 * Retorna true se a Entrada Solidária (1kg de donativo) está BLOQUEADA na data informada:
 * - Até 31/12/2026: bloqueada em domingos e feriados.
 * - A partir de 01/01/2027: aceita SOMENTE às sextas-feiras que NÃO sejam feriado.
 */
export function isSolidariaBlockedForDate(date: Date | string | null | undefined): boolean {
  if (!date) return false;
  return !isSolidariaAllowedOnDate(date);
}

// Datas padrão em que o Balneário Lessa estará fechado (vazio por padrão; controlado pelo Painel Admin)
export const PARK_CLOSED_DATES: string[] = [];

// Cache em memória sincronizado com o Painel Admin (global_settings -> blocked_dates)
let runtimeParkClosedDates: string[] = [...PARK_CLOSED_DATES];

export function setRuntimeParkClosedDates(dates: string[]) {
  if (!Array.isArray(dates)) return;
  runtimeParkClosedDates = Array.from(
    new Set(dates.map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
  ).sort();
}

export function getRuntimeParkClosedDates(): string[] {
  return runtimeParkClosedDates;
}

function formatDateYMD(date: Date | string): string {
  if (typeof date === 'string') {
    const clean = date.split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  }
  const d = parseToRODate(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isParkClosedDate(date: Date | string | null | undefined): boolean {
  if (!date) return false;
  const ds = formatDateYMD(date);
  const rules = getOperatingRulesConfig();
  if (rules.openedDates.includes(ds)) return false;
  if (rules.blockedDates.includes(ds)) return true;
  return runtimeParkClosedDates.includes(ds);
}

export function isOperatingDay(date: Date | string): boolean {
  if (isParkClosedDate(date)) return false;

  const ds = formatDateYMD(date);
  const rules = getOperatingRulesConfig();
  if (rules.openedDates.includes(ds)) return true;

  const d = parseToRODate(date);
  const day = d.getDay();

  if (rules.allowedWeekdays.includes(day)) return true;

  // Feriados 2026 / 2027
  return rules.allowHolidays && isHolidayDate(d);
}

export function getPersonPrice(
  person: AdultInfo | ChildInfo, 
  defaultGratuity: boolean, 
  isSolidariaBlocked: boolean,
  getPrice: (type: string, fallback: number) => number,
  visitDate?: Date | string | null
): number {
  // Gratuidades: PCD/TEA, Aniversariante, Idoso (60+), Criança (0 a 11), Assinante Lessa Club, Pagamento no Balcão
  if (defaultGratuity || person.isPCD || person.isTEA || person.isBirthday || person.isMember || person.isCounterPayment) {
    return 0;
  }

  const scheduled = getEntryPricesForDate(visitDate);
  const is2027 = isDateIn2027OrLater(visitDate);
  
  // Meia-entrada / Solidária (obedece valores do Painel Admin em catalog_config.entries)
  const hasLegalHalf = person.isTeacher || person.isServer || person.isStudent || (person as any).isBloodDonor;
  if (hasLegalHalf) {
    return is2027 ? scheduled.half : getPrice('entry_half', scheduled.half);
  }
  const isSolidarioValid = !isSolidariaBlocked && (person as any).takeDonation;
  if (isSolidarioValid) {
    return is2027 ? scheduled.solidaria : getPrice('entry_half', scheduled.solidaria);
  }

  // Adulto Normal: R$ 50,00 em 2026 | R$ 60,00 a partir de 01/01/2027
  return is2027 ? scheduled.full : getPrice('entry_full', scheduled.full);
}

export function calculateEntryTotal(entry: EntryBooking, getPrice: (type: string, fb: number) => number): number {
  let total = 0;
  const solidariaBlocked = isDateIn2027OrLater(entry.visitDate)
    ? isSolidariaBlockedForDate(entry.visitDate)
    : (entry.dayOfWeek === 'domingo' || isSundayOrHoliday(entry.visitDate));

  for (const adult of entry.adults) {
    total += getPersonPrice(adult, adult.age >= 60, solidariaBlocked, getPrice, entry.visitDate) * (adult.quantity || 1);
  }

  for (const child of entry.children) {
    total += getPersonPrice(child, child.age <= 11, solidariaBlocked, getPrice, entry.visitDate) * (child.quantity || 1);
  }

  return total;
}

export function formatCurrency(value?: number | null): string {
  const num = typeof value === 'number' && !isNaN(value) ? value : Number(value) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export const WHATSAPP_NUMBER = '556992626140';

// Flag temporária padrão: libera reservas de segunda a domingo (controlada pelo Painel Admin em catalog_config.openAllDaysTemporary)
export const TEMPORARY_OPEN_ALL_DAYS = true;

export function getOperatingRulesConfig(): {
  allowedWeekdays: number[];
  allowHolidays: boolean;
  blockedDates: string[];
  openedDates: string[];
} {
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('setting_catalog_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        const openAll = typeof parsed?.openAllDaysTemporary === 'boolean'
          ? parsed.openAllDaysTemporary
          : TEMPORARY_OPEN_ALL_DAYS;
        const allowedWeekdays = Array.isArray(parsed?.allowedWeekdays)
          ? parsed.allowedWeekdays.map(Number).filter((d: number) => d >= 0 && d <= 6)
          : (openAll ? [0, 1, 2, 3, 4, 5, 6] : [0, 5, 6]);
        return {
          allowedWeekdays,
          allowHolidays: typeof parsed?.allowHolidays === 'boolean' ? parsed.allowHolidays : true,
          blockedDates: Array.isArray(parsed?.blockedDates) ? parsed.blockedDates : [],
          openedDates: Array.isArray(parsed?.openedDates) ? parsed.openedDates : [],
        };
      }
    }
  } catch {}
  return {
    allowedWeekdays: TEMPORARY_OPEN_ALL_DAYS ? [0, 1, 2, 3, 4, 5, 6] : [0, 5, 6],
    allowHolidays: true,
    blockedDates: [],
    openedDates: [],
  };
}

export function isTemporaryOpenAllDays(): boolean {
  const rules = getOperatingRulesConfig();
  return rules.allowedWeekdays.length === 7;
}

export function getOperatingDaysLabel(): string {
  const rules = getOperatingRulesConfig();
  if (rules.allowedWeekdays.length === 7) {
    return 'Todos os dias (Segunda a Domingo)';
  }
  const sorted = [...rules.allowedWeekdays].sort();
  if (sorted.length === 3 && sorted[0] === 0 && sorted[1] === 5 && sorted[2] === 6) {
    return rules.allowHolidays ? 'Sextas, Sábados, Domingos e Feriados' : 'Sextas, Sábados e Domingos';
  }
  const names: Record<number, string> = {
    1: 'Seg',
    2: 'Ter',
    3: 'Qua',
    4: 'Qui',
    5: 'Sex',
    6: 'Sáb',
    0: 'Dom',
  };
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => rules.allowedWeekdays.includes(d));
  const base = order.map((d) => names[d]).join(', ');
  if (!base) return rules.allowHolidays ? 'Somente Feriados' : 'Consulte datas disponíveis';
  return rules.allowHolidays ? `${base} e Feriados` : base;
}

export const OPERATING_HOURS = 'Aberto das 9h às 17h';
export const OPERATING_DAYS = TEMPORARY_OPEN_ALL_DAYS
  ? 'Todos os dias (Segunda a Domingo)'
  : 'Sextas, Sábados, Domingos e Feriados';

// Hospedagem e Camping liberados a partir do dia 19 de Novembro de 2026 (bloqueados até 18/11/2026)
export const MIN_HOSPEDAGEM_CAMPING_DATE = '2026-11-19';

// Chalés liberados para locação a partir de quinta-feira 19 de Novembro de 2026
export const MIN_CHALE_DATE = '2026-11-19';

export function isDateAvailableForHospedagem(date: Date | string | null | undefined): boolean {
  if (!date) return false;
  if (isParkClosedDate(date)) return false;
  const d = parseToRODate(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const dateStr = `${year}-${month}-${day}`;
  return dateStr >= MIN_HOSPEDAGEM_CAMPING_DATE;
}

export function isChaleChristmasBlockedDate(date: Date | string | null | undefined): boolean {
  if (!date) return false;
  if (typeof date === 'string') {
    const clean = date.split('T')[0];
    if (/^\d{4}-12-(24|25)$/.test(clean)) return true;
  }
  const d = parseToRODate(date);
  return d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25);
}

export function isDateAvailableForChale(date: Date | string | null | undefined): boolean {
  if (!date) return false;
  if (isChaleChristmasBlockedDate(date) || isParkClosedDate(date)) return false;
  const d = parseToRODate(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const dateStr = `${year}-${month}-${day}`;
  return dateStr >= MIN_CHALE_DATE;
}

export function isChaleCheckInDay(date: Date | string): boolean {
  const d = parseToRODate(date);
  if (!isDateAvailableForChale(d)) return false;
  const ds = formatDateYMD(d);
  const rules = getOperatingRulesConfig();
  if (rules.openedDates.includes(ds)) return true;
  // Feriados sempre liberados para hospedagem (ex: feriado na quinta -> quinta para sexta), exceto bloqueio explícito
  if (isHolidayDate(d) && !isParkClosedDate(d)) return true;
  if (rules.allowedWeekdays.length === 7) return true;
  const day = d.getDay();
  // Permite check-in nos dias da semana liberados (e quinta-feira no modo padrão de fim de semana)
  const isStandardWeekend = rules.allowedWeekdays.includes(5) && rules.allowedWeekdays.includes(6) && rules.allowedWeekdays.includes(0);
  if (isStandardWeekend && day === 4) return true;
  return rules.allowedWeekdays.includes(day) || (rules.allowHolidays && isHolidayDate(d));
}

export function isChaleCheckOutDay(date: Date | string): boolean {
  const d = parseToRODate(date);
  if (!isDateAvailableForChale(d)) return false;
  const ds = formatDateYMD(d);
  const rules = getOperatingRulesConfig();
  if (rules.openedDates.includes(ds)) return true;
  // Libera check-out no próprio feriado ou no dia seguinte a um feriado (ex: quinta feriado -> saída na sexta; terça feriado -> saída na quarta)
  const prevDay = new Date(d);
  prevDay.setDate(prevDay.getDate() - 1);
  if ((isHolidayDate(d) && !isParkClosedDate(d)) || (isHolidayDate(prevDay) && !isParkClosedDate(prevDay))) {
    return true;
  }
  if (rules.allowedWeekdays.length === 7) return true;
  const day = d.getDay();
  // Permite check-out nos dias da semana liberados (e segunda-feira quando domingo está liberado)
  if (rules.allowedWeekdays.includes(0) && day === 1) return true;
  return rules.allowedWeekdays.includes(day) || (rules.allowHolidays && isHolidayDate(d));
}
