import { supabase } from '@/integrations/supabase/client';

export const CASHBACK_CONFIG_SETTING_KEY = 'lessa_cashback_config_v1';

export interface CashbackConfig {
  enabled: boolean;
  /** Percentual único configurável aplicado em mensalidades e reservas (ex: 5 = 5%) */
  percent: number;
  earnOnSubscriptions: boolean;
  earnOnBookings: boolean;
  /** Validade em dias a partir da data do crédito (0 = sem validade) */
  expirationDays: number;
  /** Percentual máximo do valor da compra/mensalidade que pode ser abatido com cashback (1 a 100) */
  maxRedeemPercent: number;
  /** Se true, exige que o associado esteja sem mensalidades vencidas no Lessa Club para resgatar */
  requireUpToDateClub: boolean;
  /** Se true (padrão), apenas CPFs de associados ativos/existentes no Lessa Club geram e resgatam cashback */
  onlyClubMembers: boolean;
  updatedAt?: string;
}

export const DEFAULT_CASHBACK_CONFIG: CashbackConfig = {
  enabled: true,
  percent: 5,
  earnOnSubscriptions: true,
  earnOnBookings: true,
  expirationDays: 90,
  maxRedeemPercent: 100,
  requireUpToDateClub: true,
  onlyClubMembers: true,
};

export type CashbackTxType = 'EARN' | 'REDEEM' | 'ADJUST';
export type CashbackSource =
  | 'MENSALIDADE'
  | 'RESERVA'
  | 'MANUAL_ADMIN'
  | 'RESGATE_RESERVA'
  | 'RESGATE_MENSALIDADE'
  | 'RESGATE_PRESENCIAL';

export interface CashbackTransaction {
  id: string;
  cpf: string;
  subscription_code?: string | null;
  customer_name: string;
  customer_phone?: string | null;
  tx_type: CashbackTxType;
  source: CashbackSource | string;
  amount: number;
  reference_id?: string | null;
  description?: string | null;
  expires_at?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface CashbackSummary {
  cpf: string;
  availableBalance: number;
  totalEarned: number;
  totalRedeemed: number;
  expiredAmount: number;
  transactions: CashbackTransaction[];
}

export const cleanCashbackCpf = (raw?: string | null): string =>
  String(raw || '').replace(/\D/g, '');

const roundMoney = (n: number): number => Math.round(Number(n || 0) * 100) / 100;

let cachedConfig: CashbackConfig | null = null;
let cachedConfigAt = 0;

export const fetchCashbackConfig = async (force = false): Promise<CashbackConfig> => {
  if (!force && cachedConfig && Date.now() - cachedConfigAt < 60_000) {
    return cachedConfig;
  }
  try {
    const { data, error } = await (supabase as any)
      .from('site_settings')
      .select('value, updated_at')
      .eq('key', CASHBACK_CONFIG_SETTING_KEY)
      .maybeSingle();

    if (!error && data?.value && typeof data.value === 'object') {
      const merged: CashbackConfig = {
        ...DEFAULT_CASHBACK_CONFIG,
        ...data.value,
        percent: Math.max(0, Math.min(100, Number(data.value.percent ?? DEFAULT_CASHBACK_CONFIG.percent))),
        expirationDays: Math.max(0, Math.round(Number(data.value.expirationDays ?? DEFAULT_CASHBACK_CONFIG.expirationDays))),
        maxRedeemPercent: Math.max(1, Math.min(100, Number(data.value.maxRedeemPercent ?? DEFAULT_CASHBACK_CONFIG.maxRedeemPercent))),
        onlyClubMembers: data.value.onlyClubMembers !== undefined ? Boolean(data.value.onlyClubMembers) : true,
        updatedAt: data.updated_at || data.value.updatedAt,
      };
      cachedConfig = merged;
      cachedConfigAt = Date.now();
      return merged;
    }
  } catch (err) {
    console.warn('[cashback] Erro ao carregar config:', err);
  }
  return cachedConfig || DEFAULT_CASHBACK_CONFIG;
};

export const saveCashbackConfig = async (config: CashbackConfig): Promise<CashbackConfig> => {
  const sanitized: CashbackConfig = {
    enabled: Boolean(config.enabled),
    percent: Math.max(0, Math.min(100, Number(config.percent) || 0)),
    earnOnSubscriptions: Boolean(config.earnOnSubscriptions),
    earnOnBookings: Boolean(config.earnOnBookings),
    expirationDays: Math.max(0, Math.round(Number(config.expirationDays) || 0)),
    maxRedeemPercent: Math.max(1, Math.min(100, Number(config.maxRedeemPercent) || 100)),
    requireUpToDateClub: Boolean(config.requireUpToDateClub),
    onlyClubMembers: config.onlyClubMembers !== undefined ? Boolean(config.onlyClubMembers) : true,
    updatedAt: new Date().toISOString(),
  };

  const { error } = await (supabase as any)
    .from('site_settings')
    .upsert(
      {
        key: CASHBACK_CONFIG_SETTING_KEY,
        value: sanitized,
        updated_at: sanitized.updatedAt,
      },
      { onConflict: 'key' }
    );

  if (error) {
    throw new Error(error.message || 'Não foi possível salvar as configurações de Cashback.');
  }

  cachedConfig = sanitized;
  cachedConfigAt = Date.now();
  return sanitized;
};

/**
 * Calcula saldo disponível respeitando validade FIFO:
 * créditos mais antigos (que ainda não venceram quando usados) são consumidos primeiro.
 */
export const computeCashbackSummary = (
  cpf: string,
  transactions: CashbackTransaction[]
): CashbackSummary => {
  const nowMs = Date.now();
  const chronological = [...transactions].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  let totalEarned = 0;
  let totalRedeemed = 0;
  let expiredAmount = 0;

  // Lotes de crédito ativos (FIFO)
  const lots: Array<{ remaining: number; expiresMs: number | null }> = [];

  for (const tx of chronological) {
    const amt = roundMoney(Number(tx.amount || 0));
    if (amt <= 0) continue;

    if (tx.tx_type === 'EARN' || tx.tx_type === 'ADJUST') {
      totalEarned = roundMoney(totalEarned + amt);
      const expMs = tx.expires_at ? new Date(tx.expires_at).getTime() : null;
      lots.push({ remaining: amt, expiresMs: Number.isFinite(expMs as number) ? expMs : null });
    } else if (tx.tx_type === 'REDEEM') {
      totalRedeemed = roundMoney(totalRedeemed + amt);
      const txMs = new Date(tx.created_at).getTime();
      let toConsume = amt;
      for (const lot of lots) {
        if (toConsume <= 0) break;
        if (lot.remaining <= 0) continue;
        // Só consome lotes que não estavam expirados no momento do resgate
        if (lot.expiresMs !== null && lot.expiresMs < txMs) continue;
        const used = Math.min(lot.remaining, toConsume);
        lot.remaining = roundMoney(lot.remaining - used);
        toConsume = roundMoney(toConsume - used);
      }
    }
  }

  let availableBalance = 0;
  for (const lot of lots) {
    if (lot.remaining <= 0) continue;
    if (lot.expiresMs !== null && lot.expiresMs < nowMs) {
      expiredAmount = roundMoney(expiredAmount + lot.remaining);
    } else {
      availableBalance = roundMoney(availableBalance + lot.remaining);
    }
  }

  return {
    cpf,
    availableBalance: Math.max(0, roundMoney(availableBalance)),
    totalEarned: roundMoney(totalEarned),
    totalRedeemed: roundMoney(totalRedeemed),
    expiredAmount: roundMoney(expiredAmount),
    transactions: [...transactions].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    ),
  };
};

export const fetchCashbackSummaryByCpf = async (rawCpf?: string | null): Promise<CashbackSummary> => {
  const cpf = cleanCashbackCpf(rawCpf);
  if (cpf.length < 11) {
    return {
      cpf,
      availableBalance: 0,
      totalEarned: 0,
      totalRedeemed: 0,
      expiredAmount: 0,
      transactions: [],
    };
  }

  const { data, error } = await (supabase as any)
    .from('club_cashback_ledger')
    .select('*')
    .eq('cpf', cpf)
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) {
    console.warn('[cashback] Erro ao consultar extrato:', error.message);
    return {
      cpf,
      availableBalance: 0,
      totalEarned: 0,
      totalRedeemed: 0,
      expiredAmount: 0,
      transactions: [],
    };
  }

  return computeCashbackSummary(cpf, (data || []) as CashbackTransaction[]);
};

/**
 * Carrega TODO o histórico de cashback paginado em lotes de 1.000 (para o painel Admin).
 */
export const fetchAllCashbackTransactions = async (): Promise<CashbackTransaction[]> => {
  const all: CashbackTransaction[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await (supabase as any)
      .from('club_cashback_ledger')
      .select('*')
      .order('created_at', { ascending: false })
      .range(offset, offset + 999);

    if (error) {
      console.warn('[cashback] Erro ao listar ledger:', error.message);
      break;
    }
    const batch = (data || []) as CashbackTransaction[];
    if (batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 1000) break;
    offset += 1000;
  }
  return all;
};

/**
 * Calcula o máximo que pode ser resgatado numa compra/mensalidade dado o saldo e a configuração.
 */
export const calculateMaxCashbackRedemption = (
  orderAmount: number,
  availableBalance: number,
  config: CashbackConfig
): number => {
  if (!config.enabled || orderAmount <= 0 || availableBalance <= 0) return 0;
  const maxByPct = roundMoney((orderAmount * Math.min(100, Math.max(1, config.maxRedeemPercent))) / 100);
  // Deixa no mínimo R$ 0,00 (ou se for pagar via Asaas PIX/Cartão, o chamador pode limitar a deixar R$ 5 se precisar)
  return Math.max(0, roundMoney(Math.min(availableBalance, maxByPct, orderAmount)));
};

export interface ClubMemberCheckResult {
  isMember: boolean;
  subscriptionCode?: string | null;
  holderName?: string | null;
  status?: string | null;
  hasOverdue?: boolean;
}

const formatCpfDots = (digits: string): string => {
  const d = digits.replace(/\D/g, '').padStart(11, '0');
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
};

/**
 * Verifica na fonte soberana `public.club_records` se o CPF pertence a um associado existente
 * (titular ou dependente de cadastro não cancelado) do Lessa Club.
 */
export const findClubMemberByCpf = async (rawCpf?: string | null): Promise<ClubMemberCheckResult> => {
  const cpf = cleanCashbackCpf(rawCpf);
  if (cpf.length !== 11) {
    return { isMember: false };
  }
  const formatted = formatCpfDots(cpf);
  const blockedStatuses = new Set(['CANCELLED', 'CANCELED']);

  try {
    // 1. Busca direta rápida por holder_cpf (titular)
    const { data: holderRows, error: holderErr } = await (supabase as any)
      .from('club_records')
      .select('subscription_code, holder_name, holder_cpf, status, payload')
      .or(`holder_cpf.eq.${cpf},holder_cpf.eq.${formatted}`);

    if (!holderErr && Array.isArray(holderRows) && holderRows.length > 0) {
      const validRow =
        holderRows.find((r: any) => String(r.status || '').toUpperCase() === 'ACTIVE') ||
        holderRows.find((r: any) => !blockedStatuses.has(String(r.status || '').toUpperCase()));
      if (validRow) {
        const todayStr = new Date().toISOString().slice(0, 10);
        const invoices = Array.isArray(validRow.payload?.invoices) ? validRow.payload.invoices : [];
        const hasOverdue = invoices.some(
          (inv: any) =>
            String(inv?.status || '').toUpperCase() === 'OVERDUE' ||
            (String(inv?.status || '').toUpperCase() !== 'PAID' &&
              Boolean(inv?.dueDate) &&
              String(inv.dueDate).slice(0, 10) < todayStr)
        );
        return {
          isMember: true,
          subscriptionCode: validRow.subscription_code || null,
          holderName: validRow.holder_name || null,
          status: validRow.status || null,
          hasOverdue,
        };
      }
    }

    // 2. Caso não seja titular, verifica dependentes em cadastros ativos (paginado em lotes de 1.000)
    const todayStr = new Date().toISOString().slice(0, 10);
    let offset = 0;
    while (true) {
      const { data: batch, error: batchErr } = await (supabase as any)
        .from('club_records')
        .select('subscription_code, holder_name, status, payload')
        .in('status', ['ACTIVE', 'PENDING_TRANSFER'])
        .range(offset, offset + 999);

      if (batchErr || !Array.isArray(batch) || batch.length === 0) break;

      for (const row of batch) {
        const members = Array.isArray(row.payload?.members) ? row.payload.members : [];
        const foundDep = members.some((m: any) => cleanCashbackCpf(m?.cpf) === cpf);
        if (foundDep) {
          const invoices = Array.isArray(row.payload?.invoices) ? row.payload.invoices : [];
          const hasOverdue = invoices.some(
            (inv: any) =>
              String(inv?.status || '').toUpperCase() === 'OVERDUE' ||
              (String(inv?.status || '').toUpperCase() !== 'PAID' &&
                Boolean(inv?.dueDate) &&
                String(inv.dueDate).slice(0, 10) < todayStr)
          );
          return {
            isMember: true,
            subscriptionCode: row.subscription_code || null,
            holderName: row.holder_name || null,
            status: row.status || null,
            hasOverdue,
          };
        }
      }

      if (batch.length < 1000) break;
      offset += 1000;
    }
  } catch (err) {
    console.warn('[cashback] Erro ao verificar CPF de associado em club_records:', err);
  }

  return { isMember: false };
};

/**
 * Credita cashback automaticamente ao confirmar pagamento de Mensalidade ou Reserva.
 * É 100% idempotente pelo referenceId (nunca credita duas vezes a mesma fatura/reserva).
 */
export const awardCashbackForPayment = async (params: {
  cpf?: string | null;
  subscriptionCode?: string | null;
  customerName: string;
  customerPhone?: string | null;
  source: 'MENSALIDADE' | 'RESERVA';
  paidAmount: number;
  referenceId: string;
  description: string;
  createdBy?: string;
}): Promise<{ awarded: boolean; amount: number }> => {
  try {
    const cpf = cleanCashbackCpf(params.cpf);
    if (cpf.length < 11 || params.paidAmount <= 0) {
      return { awarded: false, amount: 0 };
    }

    const config = await fetchCashbackConfig();
    if (!config.enabled || config.percent <= 0) {
      return { awarded: false, amount: 0 };
    }
    if (params.source === 'MENSALIDADE' && !config.earnOnSubscriptions) {
      return { awarded: false, amount: 0 };
    }
    if (params.source === 'RESERVA' && !config.earnOnBookings) {
      return { awarded: false, amount: 0 };
    }

    let resolvedSubCode = params.subscriptionCode || null;

    // Regra de exclusividade: se onlyClubMembers estiver ativo (padrão), reservas só geram cashback para CPFs de associados já existentes no Lessa Club
    if (config.onlyClubMembers && params.source === 'RESERVA') {
      const memberCheck = await findClubMemberByCpf(cpf);
      if (!memberCheck.isMember) {
        return { awarded: false, amount: 0 };
      }
      if (!resolvedSubCode && memberCheck.subscriptionCode) {
        resolvedSubCode = memberCheck.subscriptionCode;
      }
    }

    const creditAmount = roundMoney((params.paidAmount * config.percent) / 100);
    if (creditAmount <= 0) {
      return { awarded: false, amount: 0 };
    }

    const expiresAt =
      config.expirationDays > 0
        ? new Date(Date.now() + config.expirationDays * 86_400_000).toISOString()
        : null;

    const { error } = await (supabase as any).from('club_cashback_ledger').insert({
      cpf,
      subscription_code: resolvedSubCode,
      customer_name: (params.customerName || 'Cliente').trim(),
      customer_phone: params.customerPhone || null,
      tx_type: 'EARN',
      source: params.source,
      amount: creditAmount,
      reference_id: params.referenceId,
      description: `${params.description} (${config.percent}% de R$ ${params.paidAmount.toFixed(2).replace('.', ',')})`,
      expires_at: expiresAt,
      created_by: params.createdBy || 'SYSTEM_AUTO',
    });

    if (error) {
      // 23505 = unique violation on reference_id (já creditado antes — idempotente!)
      if (error.code === '23505') {
        return { awarded: false, amount: 0 };
      }
      console.warn('[cashback] Falha ao creditar cashback:', error.message);
      return { awarded: false, amount: 0 };
    }

    return { awarded: true, amount: creditAmount };
  } catch (err) {
    console.warn('[cashback] Exceção ao creditar cashback:', err);
    return { awarded: false, amount: 0 };
  }
};

/**
 * Lança crédito manual de cashback pelo Admin (ex.: consumo no balneário, promoção, indicação).
 */
export const addManualCashbackCredit = async (params: {
  cpf: string;
  subscriptionCode?: string | null;
  customerName: string;
  customerPhone?: string | null;
  amount: number;
  description: string;
  expirationDays?: number;
  createdBy?: string;
}): Promise<CashbackTransaction> => {
  const cpf = cleanCashbackCpf(params.cpf);
  if (cpf.length < 11) throw new Error('Informe um CPF válido (11 dígitos).');
  const amt = roundMoney(params.amount);
  if (amt <= 0) throw new Error('Informe um valor maior que R$ 0,00.');

  const config = await fetchCashbackConfig();
  const expDays =
    params.expirationDays !== undefined ? params.expirationDays : config.expirationDays;
  const expiresAt =
    expDays > 0 ? new Date(Date.now() + expDays * 86_400_000).toISOString() : null;

  const { data, error } = await (supabase as any)
    .from('club_cashback_ledger')
    .insert({
      cpf,
      subscription_code: params.subscriptionCode || null,
      customer_name: params.customerName.trim() || 'Cliente',
      customer_phone: params.customerPhone || null,
      tx_type: 'EARN',
      source: 'MANUAL_ADMIN',
      amount: amt,
      description: params.description.trim() || 'Crédito manual de Cashback (Admin)',
      expires_at: expiresAt,
      created_by: params.createdBy || 'ADMIN',
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Erro ao lançar crédito de cashback.');
  }
  return data as CashbackTransaction;
};

/**
 * Debita (resgata) saldo de cashback para desconto em Reserva, Mensalidade ou uso Presencial.
 */
export const redeemCashbackBalance = async (params: {
  cpf: string;
  subscriptionCode?: string | null;
  customerName: string;
  customerPhone?: string | null;
  amount: number;
  source: 'RESGATE_RESERVA' | 'RESGATE_MENSALIDADE' | 'RESGATE_PRESENCIAL';
  referenceId?: string;
  description: string;
  createdBy?: string;
}): Promise<CashbackTransaction> => {
  const cpf = cleanCashbackCpf(params.cpf);
  if (cpf.length < 11) throw new Error('CPF inválido para resgate de cashback.');
  const amt = roundMoney(params.amount);
  if (amt <= 0) throw new Error('Valor de resgate inválido.');

  const summary = await fetchCashbackSummaryByCpf(cpf);
  if (amt > summary.availableBalance + 0.009) {
    throw new Error(
      `Saldo insuficiente. Disponível: R$ ${summary.availableBalance.toFixed(2).replace('.', ',')}.`
    );
  }

  const { data, error } = await (supabase as any)
    .from('club_cashback_ledger')
    .insert({
      cpf,
      subscription_code: params.subscriptionCode || null,
      customer_name: params.customerName.trim() || 'Cliente',
      customer_phone: params.customerPhone || null,
      tx_type: 'REDEEM',
      source: params.source,
      amount: amt,
      reference_id: params.referenceId || null,
      description: params.description.trim() || 'Resgate de saldo Cashback',
      created_by: params.createdBy || 'SYSTEM',
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Erro ao resgatar saldo de cashback.');
  }
  return data as CashbackTransaction;
};
