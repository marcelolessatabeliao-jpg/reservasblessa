import { format } from 'date-fns';
import { getROTodayStr } from '@/utils/date-utils';

/** Data oficial de virada da tabela de preços 2027 para Day Use (ativada em 28/12/2026) */
export const PRICING_2027_START_DATE = '2026-12-28';

/** Data oficial da regra da Entrada Solidária exclusiva às sextas-feiras (ativada em 28/12/2026) */
export const SOLIDARIA_2027_RULE_START_DATE = '2026-12-28';

/** Data oficial de virada da nova tabela dos Planos de Associados Lessa Club (ativada em 28/12/2026) */
export const CLUB_PRICING_2027_START_DATE = '2026-12-28';

/** Feriados Nacionais + Rondônia / Ariquemes 2026 e 2027 */
export const BR_RO_HOLIDAYS: string[] = [
  // 2026
  '2026-01-01', // Confraternização Universal
  '2026-01-04', // Instalação de Rondônia
  '2026-02-17', // Carnaval
  '2026-04-03', // Sexta-feira Santa
  '2026-04-21', // Tiradentes
  '2026-05-01', // Dia do Trabalho
  '2026-06-04', // Corpus Christi
  '2026-09-07', // Independência do Brasil
  '2026-10-12', // Nossa Senhora Aparecida
  '2026-11-02', // Finados
  '2026-11-15', // Proclamação da República
  '2026-11-20', // Consciência Negra
  '2026-11-21', // Aniversário de Ariquemes
  '2026-12-25', // Natal
  // 2027
  '2027-01-01', // Confraternização Universal (Sexta-feira -> feriado!)
  '2027-01-04', // Instalação de Rondônia
  '2027-02-09', // Carnaval
  '2027-03-26', // Sexta-feira Santa (Sexta-feira -> feriado!)
  '2027-04-21', // Tiradentes
  '2027-05-01', // Dia do Trabalho
  '2027-05-27', // Corpus Christi
  '2027-09-07', // Independência do Brasil
  '2027-10-12', // Nossa Senhora Aparecida
  '2027-11-02', // Finados
  '2027-11-15', // Proclamação da República
  '2027-11-20', // Consciência Negra
  '2027-11-21', // Aniversário de Ariquemes
  '2027-12-25', // Natal
];

export function toDateStr(date?: Date | string | null): string | null {
  if (!date) return null;
  if (typeof date === 'string') {
    const clean = date.trim().split('T')[0];
    return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : null;
  }
  if (date instanceof Date && !isNaN(date.getTime())) {
    return format(date, 'yyyy-MM-dd');
  }
  return null;
}

/** Retorna true quando a data atual em Rondônia já é >= 01/01/2027 */
export function is2027PricingActiveNow(): boolean {
  return getROTodayStr() >= PRICING_2027_START_DATE;
}

/** Retorna true quando a nova tabela de planos Lessa Club já está ativa */
export function isClub2027PricingActiveNow(): boolean {
  return getROTodayStr() >= CLUB_PRICING_2027_START_DATE;
}

/** Retorna true quando a data alvo (ex: visitDate) é >= 01/01/2027; se omitida, usa a data atual em RO */
export function isDateIn2027OrLater(date?: Date | string | null): boolean {
  const ds = toDateStr(date);
  if (ds) return ds >= PRICING_2027_START_DATE;
  return is2027PricingActiveNow();
}

export function isHolidayDate(date?: Date | string | null): boolean {
  const ds = toDateStr(date);
  if (!ds) return false;
  return BR_RO_HOLIDAYS.includes(ds);
}

function getDayOfWeekFromDateStr(ds: string): number {
  const [y, m, d] = ds.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).getDay();
}

export function getSolidariaConfig(): { weekdays: number[]; allowHolidays: boolean } {
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('setting_catalog_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.solidariaWeekdays)) {
          return {
            weekdays: parsed.solidariaWeekdays.map(Number).filter((d: number) => d >= 0 && d <= 6),
            allowHolidays: typeof parsed?.solidariaAllowHolidays === 'boolean' ? parsed.solidariaAllowHolidays : false,
          };
        }
      }
    }
  } catch {}
  return { weekdays: [1, 2, 3, 4, 5], allowHolidays: false };
}

/**
 * Regra da Entrada Solidária (1kg de donativo):
 * Controlada pelo Painel Admin (catalog_config.solidariaWeekdays / solidariaAllowHolidays).
 */
export function isSolidariaAllowedOnDate(visitDate?: Date | string | null): boolean {
  const ds = toDateStr(visitDate);
  if (!ds) return true;
  const dow = getDayOfWeekFromDateStr(ds);
  const holiday = BR_RO_HOLIDAYS.includes(ds);

  if (ds >= SOLIDARIA_2027_RULE_START_DATE) {
    const cfg = getSolidariaConfig();
    if (holiday && !cfg.allowHolidays) return false;
    return cfg.weekdays.includes(dow);
  }
  // Regra 2026: bloqueado em domingos e feriados
  return dow !== 0 && !holiday;
}

export function getSolidariaRuleText(visitDate?: Date | string | null): string {
  const ds = toDateStr(visitDate);
  const isRuleActive = ds ? ds >= SOLIDARIA_2027_RULE_START_DATE : getROTodayStr() >= SOLIDARIA_2027_RULE_START_DATE;
  if (isRuleActive) {
    const cfg = getSolidariaConfig();
    const names: Record<number, string> = { 1: 'Seg', 2: 'Ter', 3: 'Qua', 4: 'Qui', 5: 'Sex', 6: 'Sáb', 0: 'Dom' };
    const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => cfg.weekdays.includes(d));
    if (order.length === 0) return 'Entrada Solidária temporariamente indisponível';
    if (order.length === 7) {
      return cfg.allowHolidays ? 'Aceito todos os dias' : 'Aceito todos os dias (exceto feriados)';
    }
    if (order.length === 1 && order[0] === 5) {
      return cfg.allowHolidays ? 'Aceito somente às sextas-feiras e feriados' : 'Aceito somente às sextas-feiras (exceto feriados)';
    }
    const label = order.map((d) => names[d]).join(', ');
    return cfg.allowHolidays ? `Aceito: ${label} e feriados` : `Aceito: ${label} (exceto feriados)`;
  }
  return 'Indisponível em domingos e feriados';
}

export interface EntryPriceTable {
  is2027: boolean;
  full: number;
  half: number;
  solidaria: number;
  onlineFull: number;
  onlineHalf: number;
}

export function getCatalogPricingOverrides() {
  try {
    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem('setting_catalog_config');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          entries: {
            full: Number(parsed?.entries?.full ?? 60),
            half: Number(parsed?.entries?.half ?? 30),
            solidaria: Number(parsed?.entries?.solidaria ?? 30),
            onlineDiscountPct: Number(parsed?.entries?.onlineDiscountPct ?? 10),
          },
          clubPlans: {
            adultMonthly: Number(parsed?.clubPlans?.adultMonthly ?? 59.9),
            halfMonthly: Number(parsed?.clubPlans?.halfMonthly ?? 30.0),
            studentMonthly: Number(parsed?.clubPlans?.studentMonthly ?? parsed?.clubPlans?.halfMonthly ?? 30.0),
            professorMonthly: Number(parsed?.clubPlans?.professorMonthly ?? parsed?.clubPlans?.halfMonthly ?? 30.0),
            servidorMonthly: Number(parsed?.clubPlans?.servidorMonthly ?? parsed?.clubPlans?.halfMonthly ?? 30.0),
            parceiroMonthly: Number(parsed?.clubPlans?.parceiroMonthly ?? 25.0),
            annualDiscountPct: Number(parsed?.clubPlans?.annualDiscountPct ?? 10),
          },
        };
      }
    }
  } catch {}
  return {
    entries: { full: 60, half: 30, solidaria: 30, onlineDiscountPct: 10 },
    clubPlans: {
      adultMonthly: 59.9,
      halfMonthly: 30.0,
      studentMonthly: 30.0,
      professorMonthly: 30.0,
      servidorMonthly: 30.0,
      parceiroMonthly: 25.0,
      annualDiscountPct: 10,
    },
  };
}

/**
 * Tabela de entradas Day Use conforme a data da visita (ou data atual se não informada):
 * Obedece aos valores configurados no Painel Admin (catalog_config.entries).
 */
export function getEntryPricesForDate(visitDate?: Date | string | null): EntryPriceTable {
  const is2027 = isDateIn2027OrLater(visitDate);
  const overrides = getCatalogPricingOverrides().entries;
  const full = is2027 ? overrides.full : 50;
  const half = is2027 ? overrides.half : 25;
  const solidaria = is2027 ? overrides.solidaria : 25;
  const discountFactor = 1 - Math.max(0, Math.min(50, overrides.onlineDiscountPct)) / 100;
  return {
    is2027,
    full,
    half,
    solidaria,
    onlineFull: Math.round(full * discountFactor * 100) / 100,
    onlineHalf: Math.round(half * discountFactor * 100) / 100,
  };
}

export interface ClubPlanPriceTable {
  is2027: boolean;
  adultMonthly: number;
  adultAnnualInstallment: number;
  adultAnnualTotal: number;
  halfMonthly: number;
  halfAnnualInstallment: number;
  halfAnnualTotal: number;
  studentMonthly: number;
  studentAnnualInstallment: number;
  studentAnnualTotal: number;
  professorMonthly: number;
  professorAnnualInstallment: number;
  professorAnnualTotal: number;
  servidorMonthly: number;
  servidorAnnualInstallment: number;
  servidorAnnualTotal: number;
  parceiroMonthly: number;
  parceiroAnnualInstallment: number;
  parceiroAnnualTotal: number;
}

/**
 * Tabela oficial dos Planos Lessa Club:
 * - Até 31/12/2026: Integral R$ 49,90/mês (Anual 12x R$ 44,91 = R$ 538,92) | Meia R$ 25,00/mês (Anual 12x R$ 22,50 = R$ 270,00)
 * - A partir de 01/01/2027: Integral R$ 59,90/mês (Anual 12x R$ 53,91 = R$ 646,92) | Meia R$ 30,00/mês (Anual 12x R$ 27,00 = R$ 324,00)
 */
export function getClubPlanPrices(referenceDate?: Date | string | null): ClubPlanPriceTable {
  const ds = toDateStr(referenceDate);
  const is2027 = ds ? ds >= CLUB_PRICING_2027_START_DATE : isClub2027PricingActiveNow();
  if (is2027) {
    const overrides = getCatalogPricingOverrides().clubPlans;
    const annualFactor = 1 - Math.max(0, Math.min(50, overrides.annualDiscountPct)) / 100;
    const calcPlan = (m: number) => {
      const annualTotal = Number((m * 12 * annualFactor).toFixed(2));
      const annualInstallment = Number((annualTotal / 12).toFixed(2));
      return { monthly: m, annualTotal, annualInstallment };
    };
    const adult = calcPlan(overrides.adultMonthly);
    const half = calcPlan(overrides.halfMonthly);
    const student = calcPlan(overrides.studentMonthly);
    const professor = calcPlan(overrides.professorMonthly);
    const servidor = calcPlan(overrides.servidorMonthly);
    const parceiro = calcPlan(overrides.parceiroMonthly);
    return {
      is2027: true,
      adultMonthly: adult.monthly,
      adultAnnualInstallment: adult.annualInstallment,
      adultAnnualTotal: adult.annualTotal,
      halfMonthly: half.monthly,
      halfAnnualInstallment: half.annualInstallment,
      halfAnnualTotal: half.annualTotal,
      studentMonthly: student.monthly,
      studentAnnualInstallment: student.annualInstallment,
      studentAnnualTotal: student.annualTotal,
      professorMonthly: professor.monthly,
      professorAnnualInstallment: professor.annualInstallment,
      professorAnnualTotal: professor.annualTotal,
      servidorMonthly: servidor.monthly,
      servidorAnnualInstallment: servidor.annualInstallment,
      servidorAnnualTotal: servidor.annualTotal,
      parceiroMonthly: parceiro.monthly,
      parceiroAnnualInstallment: parceiro.annualInstallment,
      parceiroAnnualTotal: parceiro.annualTotal,
    };
  }
  return {
    is2027: false,
    adultMonthly: 49.9,
    adultAnnualInstallment: 44.91,
    adultAnnualTotal: 538.92,
    halfMonthly: 25.0,
    halfAnnualInstallment: 22.5,
    halfAnnualTotal: 270.0,
    studentMonthly: 25.0,
    studentAnnualInstallment: 22.5,
    studentAnnualTotal: 270.0,
    professorMonthly: 25.0,
    professorAnnualInstallment: 22.5,
    professorAnnualTotal: 270.0,
    servidorMonthly: 25.0,
    servidorAnnualInstallment: 22.5,
    servidorAnnualTotal: 270.0,
    parceiroMonthly: 25.0,
    parceiroAnnualInstallment: 22.5,
    parceiroAnnualTotal: 270.0,
  };
}

/**
 * Calcula o valor do Plano Anual com 10% OFF sobre o valor total integral de 12 meses
 * de todos os integrantes selecionados (e a parcela equivalente em 12x sem juros).
 * Ex. 2027 (1 adulto): 59,90 × 12 = 718,80 → 10% OFF = 646,92 (12x de 53,91).
 * Ex. 2027 (1 meia): 30,00 × 12 = 360,00 → 10% OFF = 324,00 (12x de 27,00).
 */
export function calculateAnnualWith10PercentOff(totalMonthlyFull: number): {
  annualFull: number;
  annualTotal: number;
  annualInstallment: number;
} {
  const safeMonthly = Number.isFinite(totalMonthlyFull) && totalMonthlyFull > 0 ? totalMonthlyFull : 0;
  const annualFull = Number((safeMonthly * 12).toFixed(2));
  const annualTotal = Number((annualFull * 0.9).toFixed(2));
  const annualInstallment = Number((annualTotal / 12).toFixed(2));
  return { annualFull, annualTotal, annualInstallment };
}

/**
 * Garante que modalidades carregadas do banco (club_state.modalities) com os valores
 * de 2026 (R$ 49,90 / R$ 25,00) virem automaticamente para a tabela 2027 (R$ 59,90 / R$ 30,00)
 * com 10% OFF no Plano Anual a partir de 01/01/2027.
 */
export function applyScheduledClubModalityPricing<
  T extends {
    code: string;
    monthlyPrice: number;
    annualPrice: number;
    annualInstallment: number;
    isFreeTier?: boolean;
  }
>(mod: T, referenceDate?: Date | string | null): T {
  if (!mod || mod.isFreeTier) return mod;
  const codeUpper = (mod.code || '').toUpperCase().trim();
  const prices = getClubPlanPrices(referenceDate);

  if (prices.is2027) {
    if (codeUpper === 'ADULTO') {
      return {
        ...mod,
        monthlyPrice: prices.adultMonthly,
        annualPrice: prices.adultAnnualTotal,
        annualInstallment: prices.adultAnnualInstallment,
      };
    }
    if (codeUpper === 'ESTUDANTE') {
      return {
        ...mod,
        monthlyPrice: prices.studentMonthly,
        annualPrice: prices.studentAnnualTotal,
        annualInstallment: prices.studentAnnualInstallment,
      };
    }
    if (codeUpper === 'PROFESSOR') {
      return {
        ...mod,
        monthlyPrice: prices.professorMonthly,
        annualPrice: prices.professorAnnualTotal,
        annualInstallment: prices.professorAnnualInstallment,
      };
    }
    if (codeUpper === 'SERVIDOR') {
      return {
        ...mod,
        monthlyPrice: prices.servidorMonthly,
        annualPrice: prices.servidorAnnualTotal,
        annualInstallment: prices.servidorAnnualInstallment,
      };
    }
    if (codeUpper === 'PARCEIRO') {
      return {
        ...mod,
        monthlyPrice: prices.parceiroMonthly,
        annualPrice: prices.parceiroAnnualTotal,
        annualInstallment: prices.parceiroAnnualInstallment,
      };
    }
  }

  // Garante consistência dos 10% OFF no anual para qualquer modalidade paga
  if (mod.monthlyPrice > 0 && (!mod.annualPrice || !mod.annualInstallment)) {
    const calc = calculateAnnualWith10PercentOff(mod.monthlyPrice);
    return {
      ...mod,
      annualPrice: calc.annualTotal,
      annualInstallment: calc.annualInstallment,
    };
  }

  return mod;
}
