import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { resolveChalePaymentConflict } from '../_shared/chale-conflict.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json()
    const { action, orderId, paymentId } = body

    const ASAAS_API_KEY = Deno.env.get('ASAAS_API_KEY');
    if (!ASAAS_API_KEY) throw new Error('A variável ASAAS_API_KEY não foi configurada.');

    const isProd = ASAAS_API_KEY.startsWith('aact_live_');
    const DEFAULT_URL = isProd ? 'https://www.asaas.com/api/v3' : 'https://sandbox.asaas.com/api/v3';
    const ASAAS_URL = Deno.env.get('ASAAS_BASE_URL') || DEFAULT_URL;

    // AÇÃO: Sincronizar todos os pagamentos confirmados recentemente no Asaas com as faturas do Lessa Club
    if (action === 'sync-recent-club-payments') {
      const fetchAsaasJson = async (path: string) => {
        const res = await fetch(`${ASAAS_URL}${path}`, {
          headers: { access_token: ASAAS_API_KEY },
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(`Asaas (${path}): ${json.errors?.[0]?.description || res.statusText}`);
        }
        return json;
      };

      const [confirmedJson, receivedJson] = await Promise.all([
        fetchAsaasJson('/payments?status=CONFIRMED&limit=100').catch(() => ({ data: [] })),
        fetchAsaasJson('/payments?status=RECEIVED&limit=100').catch(() => ({ data: [] })),
      ]);

      const paidPayments = [
        ...(Array.isArray(confirmedJson?.data) ? confirmedJson.data : []),
        ...(Array.isArray(receivedJson?.data) ? receivedJson.data : [])
      ].filter((p: any) => !p.deleted);

      const paidById = new Map<string, any>();
      for (const p of paidPayments) {
        paidById.set(p.id, p);
      }

      const supabaseAdmin = createClient(
        Deno.env.get('SUPABASE_URL') || '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
      );

      let updatedCount = 0;
      let activatedCount = 0;
      const nowIso = new Date().toISOString();
      const updatedByCode = new Map<string, any>();
      const newlyPaidCashbackTargets: Array<{
        cpf: string;
        code: string;
        name: string;
        phone?: string | null;
        amount: number;
        asaasPaymentId: string;
      }> = [];

      const processSubRecentPayments = (sub: any): boolean => {
        let subHasNewlyPaidInvoice = false;

        for (const inv of (sub.invoices || [])) {
          if (inv.status === 'PAID') continue;

          let paidMatch = inv.asaasPaymentId ? paidById.get(inv.asaasPaymentId) : null;
          if (!paidMatch && sub.subscriptionCode) {
            paidMatch = paidPayments.find((p: any) =>
              (p.dueDate === inv.dueDate || !inv.dueDate) &&
              typeof p.description === 'string' &&
              p.description.includes(sub.subscriptionCode)
            );
          }
          if (paidMatch) {
            inv.status = 'PAID';
            inv.asaasPaymentId = paidMatch.id;
            inv.paidAt = paidMatch.paymentDate || paidMatch.clientPaymentDate || paidMatch.confirmedDate || nowIso;
            if (paidMatch.value && Number(paidMatch.value) > 0) {
              inv.amount = Number(paidMatch.value);
            }
            if (paidMatch.billingType) {
              inv.paymentMethod = paidMatch.billingType === 'BOLETO' ? 'BOLETO' : paidMatch.billingType === 'CREDIT_CARD' ? 'CREDIT_CARD' : 'PIX';
            }
            subHasNewlyPaidInvoice = true;
            updatedCount++;
            const cpfDigits = String(sub.holderCpf || '').replace(/\D/g, '');
            const paidVal = Number(paidMatch.value || inv.amount || 0);
            if (cpfDigits.length === 11 && paidVal > 0 && paidMatch.id) {
              newlyPaidCashbackTargets.push({
                cpf: cpfDigits,
                code: String(sub.subscriptionCode || sub.id || ''),
                name: String(sub.holderName || 'Associado').trim(),
                phone: sub.holderPhone || null,
                amount: paidVal,
                asaasPaymentId: paidMatch.id,
              });
            }
          }
        }

        if (subHasNewlyPaidInvoice) {
          const hasOverdue = (sub.invoices || []).some((i: any) => i.status === 'OVERDUE');
          const isManualAdminBlock =
            sub.inactivityReason === 'ADMINISTRATIVO' ||
            sub.inactivityReason === 'SOLICITACAO_CLIENTE' ||
            sub.inactivityReason === 'FALTA_DOCUMENTOS' ||
            (sub.status === 'INACTIVE' && sub.manualStatusOverride && sub.inactivityReason !== 'MENSALIDADE_VENCIDA' && sub.inactivityReason !== 'MENSALIDADE_E_DOCUMENTOS');
          if (!hasOverdue && sub.inactivityReason === 'MENSALIDADE_E_DOCUMENTOS') {
            sub.inactivityReason = 'FALTA_DOCUMENTOS';
            sub.inactivityReasons = ['FALTA_DOCUMENTOS'];
            if (
              sub.inactivityNotes &&
              /mensal|atraso|asaas|pagamento|fatura/i.test(sub.inactivityNotes)
            ) {
              sub.inactivityNotes = 'Falta de documentos comprobatórios para ativação do benefício.';
            }
            (sub.members || []).forEach((m: any) => {
              if (m.inactivityReason === 'MENSALIDADE_E_DOCUMENTOS') {
                m.inactivityReason = 'FALTA_DOCUMENTOS';
                m.inactivityReasons = ['FALTA_DOCUMENTOS'];
              }
            });
          } else if (!hasOverdue && !isManualAdminBlock && sub.status !== 'ACTIVE') {
            sub.status = 'ACTIVE';
            sub.inactivityReason = undefined;
            sub.inactivityReasons = undefined;
            sub.inactivityNotes = undefined;
            sub.transferCompleted = true;
            sub.manuallyConfirmedTransfer = true;
            (sub.members || []).forEach((m: any) => {
              m.status = 'ACTIVE';
              m.inactivityReason = undefined;
              m.inactivityReasons = undefined;
            });
            activatedCount++;
          }
          sub.updatedAt = nowIso;
          sub.isModifiedFromSeed = true;
          return true;
        }
        return false;
      };

      // 1. Consulta paginada direta em `public.club_records` (suporta 10.000+ cadastros sem limite de 1.000 linhas)
      for (let from = 0; from < 50000; from += 1000) {
        const { data: crPage, error: crErr } = await supabaseAdmin
          .from('club_records')
          .select('subscription_code, payload')
          .order('subscription_code', { ascending: true })
          .range(from, from + 999);
        if (crErr || !Array.isArray(crPage) || crPage.length === 0) break;

        for (const row of crPage) {
          const sub = row.payload;
          if (!sub || typeof sub !== 'object') continue;
          if (processSubRecentPayments(sub)) {
            const code = String(row.subscription_code || sub.subscriptionCode || sub.id || '').trim();
            if (code) {
              updatedByCode.set(code, sub);
              await supabaseAdmin.from('club_records').upsert(
                {
                  subscription_code: code,
                  subscription_id: sub.id || code,
                  holder_name: sub.holderName || '',
                  holder_cpf: sub.holderCpf || '',
                  status: sub.status || 'ACTIVE',
                  payload: sub,
                  updated_at: nowIso,
                  updated_by: 'CHECK_PAYMENT_SYNC',
                },
                { onConflict: 'subscription_code' }
              );
            }
          }
        }
        if (crPage.length < 1000) break;
      }

      // 2. Espelha em `site_settings` somente se contiver assinaturas no snapshot legado
      const { data: settingsRow } = await supabaseAdmin
        .from('site_settings')
        .select('value')
        .eq('key', 'lessa_club_ecosystem_v1')
        .maybeSingle();

      if (settingsRow?.value && Array.isArray(settingsRow.value.subscriptions) && settingsRow.value.subscriptions.length > 0) {
        const clubState = settingsRow.value;
        let stateChanged = false;

        for (let idx = 0; idx < clubState.subscriptions.length; idx += 1) {
          const sub = clubState.subscriptions[idx];
          const code = String(sub.subscriptionCode || sub.id || '').trim();
          if (code && updatedByCode.has(code)) {
            clubState.subscriptions[idx] = updatedByCode.get(code);
            stateChanged = true;
            continue;
          }
          if (processSubRecentPayments(sub)) {
            stateChanged = true;
            if (code && !updatedByCode.has(code)) {
              await supabaseAdmin.from('club_records').upsert(
                {
                  subscription_code: code,
                  subscription_id: sub.id || code,
                  holder_name: sub.holderName || '',
                  holder_cpf: sub.holderCpf || '',
                  status: sub.status || 'ACTIVE',
                  payload: sub,
                  updated_at: nowIso,
                  updated_by: 'CHECK_PAYMENT_SYNC',
                },
                { onConflict: 'subscription_code' }
              );
            }
          }
        }

        if (stateChanged) {
          await supabaseAdmin
            .from('site_settings')
            .update({ value: clubState, updated_at: nowIso })
            .eq('key', 'lessa_club_ecosystem_v1');
        }
      }

      // Credita cashback automático para mensalidades recém-confirmadas (idempotente por reference_id)
      if (newlyPaidCashbackTargets.length > 0) {
        try {
          const { data: cbSetting } = await supabaseAdmin
            .from('site_settings')
            .select('value')
            .eq('key', 'lessa_cashback_config_v1')
            .maybeSingle();
          const cbCfg = (cbSetting?.value && typeof cbSetting.value === 'object') ? cbSetting.value : {};
          const cbEnabled = cbCfg.enabled !== false;
          const cbEarnSub = cbCfg.earnOnSubscriptions !== false;
          const cbPct = Math.max(0, Math.min(100, Number(cbCfg.percent ?? 5)));
          const cbExpDays = Math.max(0, Math.round(Number(cbCfg.expirationDays ?? 90)));
          if (cbEnabled && cbEarnSub && cbPct > 0) {
            const expiresAt = cbExpDays > 0
              ? new Date(Date.now() + cbExpDays * 86_400_000).toISOString()
              : null;
            for (const target of newlyPaidCashbackTargets) {
              const creditAmt = Math.round(((target.amount * cbPct) / 100) * 100) / 100;
              if (creditAmt <= 0) continue;
              await supabaseAdmin.from('club_cashback_ledger').insert({
                cpf: target.cpf,
                subscription_code: target.code || null,
                customer_name: target.name,
                customer_phone: target.phone || null,
                tx_type: 'EARN',
                source: 'MENSALIDADE',
                amount: creditAmt,
                reference_id: `earn_inv_${target.asaasPaymentId}`,
                description: `Mensalidade Lessa Club (${cbPct}% de R$ ${target.amount.toFixed(2).replace('.', ',')})`,
                expires_at: expiresAt,
                created_by: 'ASAAS_SYNC_AUTO',
              });
            }
          }
        } catch (cbErr) {
          console.warn('[check-payment] Aviso ao creditar cashback:', cbErr);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          updatedCount,
          activatedCount,
          totalPaidInspected: paidById.size
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // AÇÃO DE AUDITORIA SOMENTE LEITURA: Cruza TODAS as cobranças em aberto (PENDING/OVERDUE) do Asaas
    // com todos os cadastros oficiais de public.club_records (paginado em lotes de 1.000)
    if (action === 'audit-asaas-club') {
      const fetchAsaasJson = async (path: string) => {
        const res = await fetch(`${ASAAS_URL}${path}`, {
          headers: { access_token: ASAAS_API_KEY },
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(`Asaas (${path}): ${json.errors?.[0]?.description || res.statusText}`);
        }
        return json;
      };

      const fetchAllAsaasPages = async (basePath: string, maxPages = 40) => {
        const all: any[] = [];
        const limit = 100;
        for (let page = 0; page < maxPages; page++) {
          const sep = basePath.includes('?') ? '&' : '?';
          const json = await fetchAsaasJson(`${basePath}${sep}limit=${limit}&offset=${page * limit}`);
          const chunk = Array.isArray(json?.data) ? json.data : [];
          all.push(...chunk);
          if (!json?.hasMore || chunk.length < limit) break;
        }
        return all;
      };

      const supabaseAdmin = createClient(
        Deno.env.get('SUPABASE_URL') || '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
      );

      // Carrega 100% de public.club_records com paginação .range() em lotes de 1.000
      const fetchAllClubRecords = async () => {
        const rows: any[] = [];
        const pageSize = 1000;
        for (let from = 0; from < 50000; from += pageSize) {
          const { data, error } = await supabaseAdmin
            .from('club_records')
            .select('subscription_code, holder_name, holder_cpf, status, payload')
            .range(from, from + pageSize - 1);
          if (error) throw error;
          const chunk = Array.isArray(data) ? data : [];
          rows.push(...chunk);
          if (chunk.length < pageSize) break;
        }
        return rows;
      };

      const [pendingPayments, overduePayments, allCustomers, clubRows] = await Promise.all([
        fetchAllAsaasPages('/payments?status=PENDING', 40).catch(() => []),
        fetchAllAsaasPages('/payments?status=OVERDUE', 20).catch(() => []),
        fetchAllAsaasPages('/customers', 30).catch(() => []),
        fetchAllClubRecords(),
      ]);

      const customerMap = new Map<string, { name: string; cpfCnpj: string }>();
      for (const c of allCustomers) {
        if (c?.id) {
          customerMap.set(c.id, {
            name: String(c.name || '').trim(),
            cpfCnpj: String(c.cpfCnpj || '').replace(/\D/g, ''),
          });
        }
      }

      const normCpf = (v: any) => String(v || '').replace(/\D/g, '');
      const normName = (v: any) =>
        String(v || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toUpperCase()
          .replace(/\s+/g, ' ')
          .trim();

      const activeSubsByCpf = new Map<string, any[]>();
      const activeSubsByName = new Map<string, any[]>();
      const inactiveSubsByCpf = new Map<string, any[]>();
      const inactiveSubsByName = new Map<string, any[]>();
      const dependentsByCpf = new Map<string, Array<{ depName: string; depCard: string; titularCode: string; titularName: string; titularStatus: string }>>();
      const dependentsByName = new Map<string, Array<{ depName: string; depCard: string; titularCode: string; titularName: string; titularStatus: string }>>();
      const activeInvoiceByPaymentId = new Map<string, { code: string; holderName: string; status: string }>();
      const inactiveInvoiceByPaymentId = new Map<string, { code: string; holderName: string; status: string }>();

      const pushMap = (map: Map<string, any[]>, key: string, val: any) => {
        if (!key) return;
        const arr = map.get(key) || [];
        arr.push(val);
        map.set(key, arr);
      };

      for (const row of clubRows) {
        const sub = row.payload || {};
        const code = String(row.subscription_code || sub.subscriptionCode || '');
        const holderName = String(row.holder_name || sub.holderName || '').trim();
        const holderCpf = normCpf(row.holder_cpf || sub.holderCpf);
        const holderNameNorm = normName(holderName);
        const status = String(row.status || sub.status || 'ACTIVE').toUpperCase();
        const isActive = status === 'ACTIVE' || status === 'PENDING_TRANSFER';

        const summary = { code, holderName, holderCpf, status };
        if (isActive) {
          pushMap(activeSubsByCpf, holderCpf, summary);
          pushMap(activeSubsByName, holderNameNorm, summary);
        } else {
          pushMap(inactiveSubsByCpf, holderCpf, summary);
          pushMap(inactiveSubsByName, holderNameNorm, summary);
        }

        const invoices = Array.isArray(sub.invoices) ? sub.invoices : [];
        for (const inv of invoices) {
          if (inv?.asaasPaymentId) {
            if (isActive) {
              activeInvoiceByPaymentId.set(inv.asaasPaymentId, { code, holderName, status });
            } else {
              inactiveInvoiceByPaymentId.set(inv.asaasPaymentId, { code, holderName, status });
            }
          }
        }

        if (isActive && Array.isArray(sub.members)) {
          for (const m of sub.members) {
            if (String(m?.role || '').toUpperCase() === 'DEPENDENTE') {
              const depCpf = normCpf(m.cpf);
              const depNameNorm = normName(m.fullName || m.name);
              const depEntry = {
                depName: String(m.fullName || m.name || '').trim(),
                depCard: String(m.cardNumber || ''),
                titularCode: code,
                titularName: holderName,
                titularStatus: status,
              };
              pushMap(dependentsByCpf, depCpf, depEntry);
              pushMap(dependentsByName, depNameNorm, depEntry);
            }
          }
        }
      }

      const openPaymentsMap = new Map<string, any>();
      for (const p of [...pendingPayments, ...overduePayments]) {
        if (!p || p.deleted || !p.id) continue;
        openPaymentsMap.set(p.id, p);
      }
      const openPayments = Array.from(openPaymentsMap.values());

      // Detecta duplicidades (2+ cobranças em aberto no mesmo mês YYYY-MM ou 2+ carnês/assinaturas para o mesmo cliente)
      const byCustomerKey = new Map<string, any[]>();
      for (const p of openPayments) {
        const cust = customerMap.get(p.customer) || { name: '', cpfCnpj: '' };
        const key = cust.cpfCnpj || p.customer || p.id;
        pushMap(byCustomerKey, key, p);
      }

      const duplicatePaymentIds = new Map<string, string>();
      for (const [, list] of byCustomerKey.entries()) {
        if (list.length < 2) continue;
        const byMonth = new Map<string, any[]>();
        const carneKeys = new Set<string>();
        for (const p of list) {
          const ym = String(p.dueDate || '').slice(0, 7);
          if (ym) pushMap(byMonth, ym, p);
          if (p.installment) carneKeys.add(`inst:${p.installment}`);
          if (p.subscription) carneKeys.add(`sub:${p.subscription}`);
        }
        const multiCarne = carneKeys.size >= 2;
        for (const [ym, monthList] of byMonth.entries()) {
          if (monthList.length >= 2) {
            // Ordena por dueDate e só considera duplicidade real no mesmo mês se houver cobranças com < 25 dias de diferença
            // (evita falso positivo quando a parcela do dia 29 de fevereiro cai em 01/03 e a de março em 29/03)
            const sortedMonth = [...monthList].sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')));
            const realDuplicates = new Set<string>();
            for (let i = 0; i < sortedMonth.length; i++) {
              for (let j = i + 1; j < sortedMonth.length; j++) {
                const d1 = new Date(`${String(sortedMonth[i].dueDate).slice(0, 10)}T12:00:00Z`).getTime();
                const d2 = new Date(`${String(sortedMonth[j].dueDate).slice(0, 10)}T12:00:00Z`).getTime();
                const diffDays = isNaN(d1) || isNaN(d2) ? 0 : Math.abs(d2 - d1) / (1000 * 60 * 60 * 24);
                if (diffDays < 25) {
                  realDuplicates.add(sortedMonth[i].id);
                  realDuplicates.add(sortedMonth[j].id);
                }
              }
            }
            if (realDuplicates.size >= 2) {
              for (const p of sortedMonth) {
                if (realDuplicates.has(p.id)) {
                  duplicatePaymentIds.set(
                    p.id,
                    `${realDuplicates.size} cobranças em aberto no mês ${ym}${multiCarne ? ` (${carneKeys.size} carnês/assinaturas no Asaas)` : ''}`
                  );
                }
              }
            }
          }
        }
        if (multiCarne) {
          for (const p of list) {
            if (!duplicatePaymentIds.has(p.id)) {
              duplicatePaymentIds.set(p.id, `Cliente possui ${carneKeys.size} carnês/assinaturas abertos no Asaas`);
            }
          }
        }
      }

      const auditItems: any[] = [];
      let totalOpenAsaasValue = 0;

      for (const p of openPayments) {
        const val = Number(p.value || 0);
        totalOpenAsaasValue += val;

        const cust = customerMap.get(p.customer) || { name: '', cpfCnpj: '' };
        const cCpf = cust.cpfCnpj;
        const cName = cust.name || `Cliente ${p.customer || '—'}`;
        const cNameNorm = normName(cName);
        const desc = String(p.description || '');

        // Ignora reservas avulsas de Day Use / Chalé (não são mensalidades do Lessa Club)
        const isParkReservation =
          /day\s*use|chal[eé]|quiosque|quadriciclo|hospedagem|camping|entrada\s+parque|reserva\s+#/i.test(desc) &&
          !/lessa\s*club|student|kids|professor|servidor|family|mensalidade|clube/i.test(desc);
        if (isParkReservation) continue;

        const activeSubs = (cCpf ? activeSubsByCpf.get(cCpf) : null) || activeSubsByName.get(cNameNorm) || [];
        const inactiveSubs = (cCpf ? inactiveSubsByCpf.get(cCpf) : null) || inactiveSubsByName.get(cNameNorm) || [];
        const depLinks = (cCpf ? dependentsByCpf.get(cCpf) : null) || dependentsByName.get(cNameNorm) || [];
        const knownActiveInv = activeInvoiceByPaymentId.get(p.id);
        const knownInactiveInv = inactiveInvoiceByPaymentId.get(p.id);
        const dupReason = duplicatePaymentIds.get(p.id);

        let category: 'DEPENDENTE_VINCULADO' | 'CADASTRO_CANCELADO_INATIVO' | 'DUPLICIDADE_CARNE' | 'ORFA_NO_ASAAS' | null = null;
        let reason = '';
        let clubCode = knownActiveInv?.code || activeSubs[0]?.code || knownInactiveInv?.code || inactiveSubs[0]?.code || '';
        let clubHolderName = knownActiveInv?.holderName || activeSubs[0]?.holderName || knownInactiveInv?.holderName || inactiveSubs[0]?.holderName || '';
        let clubStatus = knownActiveInv?.status || activeSubs[0]?.status || knownInactiveInv?.status || inactiveSubs[0]?.status || 'NAO_ENCONTRADO';
        let titularCode = '';
        let titularName = '';

        if (depLinks.length > 0 && activeSubs.length === 0) {
          category = 'DEPENDENTE_VINCULADO';
          titularCode = depLinks[0].titularCode;
          titularName = depLinks[0].titularName;
          reason = `Dependente vinculado ao titular ${titularCode} (${titularName}), mas ainda possui cobrança própria em aberto no Asaas.`;
        } else if (activeSubs.length === 0 && (inactiveSubs.length > 0 || knownInactiveInv)) {
          category = 'CADASTRO_CANCELADO_INATIVO';
          reason = `Cadastro ${clubCode} está ${clubStatus} no Lessa Club, mas a cobrança continuou em aberto no Asaas.`;
        } else if (dupReason) {
          category = 'DUPLICIDADE_CARNE';
          reason = dupReason;
        } else if (!knownActiveInv) {
          category = 'ORFA_NO_ASAAS';
          reason =
            activeSubs.length > 0
              ? `Cobrança em aberto no Asaas não consta nas faturas atuais do cadastro ${clubCode} (possivelmente excluída/cancelada só no painel).`
              : `Cliente/CPF não possui cadastro ativo no Lessa Club (cobrança órfã no Asaas).`;
        }

        if (category) {
          auditItems.push({
            paymentId: p.id,
            customerId: p.customer || '',
            customerName: cName,
            customerCpf: cCpf,
            dueDate: p.dueDate || '',
            value: val,
            status: p.status || '',
            billingType: p.billingType || '',
            description: desc,
            installment: p.installment || null,
            subscription: p.subscription || null,
            invoiceUrl: p.invoiceUrl || '',
            category,
            reason,
            clubCode,
            clubHolderName,
            clubStatus,
            titularCode,
            titularName,
          });
        }
      }

      auditItems.sort((a, b) => {
        const catOrder: Record<string, number> = {
          DEPENDENTE_VINCULADO: 1,
          CADASTRO_CANCELADO_INATIVO: 2,
          DUPLICIDADE_CARNE: 3,
          ORFA_NO_ASAAS: 4,
        };
        const diff = (catOrder[a.category] || 9) - (catOrder[b.category] || 9);
        if (diff !== 0) return diff;
        const nameDiff = String(a.customerName || '').localeCompare(String(b.customerName || ''));
        if (nameDiff !== 0) return nameDiff;
        return String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
      });

      const stats = {
        totalOpenAsaasPayments: openPayments.length,
        totalOpenAsaasValue: Math.round(totalOpenAsaasValue * 100) / 100,
        totalClubRecords: clubRows.length,
        totalFlagged: auditItems.length,
        totalFlaggedValue: Math.round(auditItems.reduce((s, i) => s + Number(i.value || 0), 0) * 100) / 100,
        dependentsWithCharges: auditItems.filter((i) => i.category === 'DEPENDENTE_VINCULADO').length,
        cancelledOrInactiveCharges: auditItems.filter((i) => i.category === 'CADASTRO_CANCELADO_INATIVO').length,
        duplicateOrMultiCarneCharges: auditItems.filter((i) => i.category === 'DUPLICIDADE_CARNE').length,
        orphanCharges: auditItems.filter((i) => i.category === 'ORFA_NO_ASAAS').length,
      };

      return new Response(
        JSON.stringify({
          success: true,
          generatedAt: new Date().toISOString(),
          stats,
          items: auditItems,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // AÇÃO: Limpar cobranças antigas não pagas de RESERVAS DO PARQUE (Day Use, Chalé, Quiosque, Quadriciclo, Camping) no Asaas
    if (action === 'cleanup-old-park-reservations') {
      const dryRun = Boolean(body.dryRun);
      const cutoffDate = String(body.cutoffDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

      const fetchAsaasJson = async (path: string) => {
        const res = await fetch(`${ASAAS_URL}${path}`, {
          headers: { access_token: ASAAS_API_KEY },
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(`Asaas (${path}): ${json.errors?.[0]?.description || res.statusText}`);
        }
        return json;
      };

      const fetchAllAsaasPages = async (basePath: string, maxPages = 30) => {
        const all: any[] = [];
        const limit = 100;
        for (let page = 0; page < maxPages; page++) {
          const sep = basePath.includes('?') ? '&' : '?';
          const json = await fetchAsaasJson(`${basePath}${sep}limit=${limit}&offset=${page * limit}`);
          const chunk = Array.isArray(json?.data) ? json.data : [];
          all.push(...chunk);
          if (!json?.hasMore || chunk.length < limit) break;
        }
        return all;
      };

      const [pendingPayments, overduePayments] = await Promise.all([
        fetchAllAsaasPages('/payments?status=PENDING', 30).catch(() => []),
        fetchAllAsaasPages('/payments?status=OVERDUE', 20).catch(() => []),
      ]);

      const openMap = new Map<string, any>();
      for (const p of [...pendingPayments, ...overduePayments]) {
        if (!p || p.deleted || !p.id) continue;
        openMap.set(p.id, p);
      }

      const targets: any[] = [];
      for (const p of openMap.values()) {
        const desc = String(p.description || '');
        const dueDate = String(p.dueDate || '').slice(0, 10);
        const dateCreated = String(p.dateCreated || '').slice(0, 10);
        const isClub = /lessa\s*club|student|kids|professor|servidor|family|mensalidade|clube/i.test(desc);
        const isParkReservation =
          !isClub &&
          /day\s*use|chal[eé]|quiosque|quadriciclo|hospedagem|camping|entrada\s+parque|reserva\s+#|balne[aá]rio\s+lessa/i.test(desc);

        // Antiga: vencimento anterior a hoje OU criada antes de hoje e ainda não paga
        const isOld = (dueDate && dueDate < cutoffDate) || (dateCreated && dateCreated < cutoffDate);
        if (isParkReservation && isOld && !p.installment && !p.subscription) {
          targets.push(p);
        }
      }

      let deletedCount = 0;
      let deletedValue = 0;
      const sample: any[] = [];

      for (const p of targets) {
        if (!dryRun) {
          const delRes = await fetch(`${ASAAS_URL}/payments/${p.id}`, {
            method: 'DELETE',
            headers: { access_token: ASAAS_API_KEY },
          });
          if (delRes.ok) {
            deletedCount += 1;
            deletedValue += Number(p.value || 0);
          }
        } else {
          deletedValue += Number(p.value || 0);
        }
        if (sample.length < 20) {
          sample.push({
            id: p.id,
            dueDate: p.dueDate,
            dateCreated: p.dateCreated,
            value: p.value,
            status: p.status,
            description: p.description,
          });
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          dryRun,
          cutoffDate,
          totalFound: targets.length,
          deletedCount,
          totalValue: Math.round(deletedValue * 100) / 100,
          sample,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // AÇÃO EM LOTE: Listar clientes com assinaturas/parcelas ativas ou em aberto no Asaas (somente leitura/prévia)
    if (action === 'list-asaas-installments') {
      const fetchAsaasJson = async (path: string) => {
        const res = await fetch(`${ASAAS_URL}${path}`, {
          headers: { access_token: ASAAS_API_KEY },
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(`Asaas (${path}): ${json.errors?.[0]?.description || res.statusText}`);
        }
        return json;
      };

      const fetchAllPages = async (basePath: string, maxPages = 6) => {
        const all: any[] = [];
        const limit = 100;
        for (let page = 0; page < maxPages; page++) {
          const sep = basePath.includes('?') ? '&' : '?';
          const json = await fetchAsaasJson(`${basePath}${sep}limit=${limit}&offset=${page * limit}`);
          const chunk = Array.isArray(json?.data) ? json.data : [];
          all.push(...chunk);
          if (!json?.hasMore || chunk.length < limit) break;
        }
        return all;
      };

      const [activeSubs, pendingPayments, overduePayments] = await Promise.all([
        fetchAllPages('/subscriptions?status=ACTIVE', 6).catch(() => []),
        fetchAllPages('/payments?status=PENDING', 6).catch(() => []),
        fetchAllPages('/payments?status=OVERDUE', 4).catch(() => []),
      ]);

      const subsByCustomer = new Map<string, any[]>();
      const activeCustomerIds = new Set<string>();

      for (const s of activeSubs) {
        if (!s?.customer) continue;
        activeCustomerIds.add(s.customer);
        const list = subsByCustomer.get(s.customer) || [];
        list.push({
          id: s.id,
          value: Number(s.value || 0),
          cycle: s.cycle || 'MONTHLY',
          billingType: s.billingType || 'UNDEFINED',
          description: s.description || '',
          status: s.status || 'ACTIVE',
          nextDueDate: s.nextDueDate || '',
          dateCreated: s.dateCreated || '',
        });
        subsByCustomer.set(s.customer, list);
      }

      const openPaymentsByCustomer = new Map<string, any[]>();
      for (const p of [...pendingPayments, ...overduePayments]) {
        if (!p?.customer || p.deleted) continue;
        activeCustomerIds.add(p.customer);
        const list = openPaymentsByCustomer.get(p.customer) || [];
        list.push(p);
        openPaymentsByCustomer.set(p.customer, list);
      }

      const customerIds = Array.from(activeCustomerIds);
      const maxCustomers = Number(body.maxCustomers || 150);
      const truncated = customerIds.length > maxCustomers;
      const targetIds = customerIds.slice(0, maxCustomers);

      const isSubText = (text: string) =>
        /lessa\s*club|assinatura|mensalidade|carn[eê]|student|professor|servidor|vital[ií]cio|kids|pcd|tea|fidelidade|anual|pass/i.test(text);
      const isResText = (text: string) =>
        /reserva|chal[eé]|quiosque|day\s*use|camping|ingresso|entrada\s+avulsa|quadriciclo|voucher|pedido\s+#/i.test(text);

      const items: any[] = [];
      const batchSize = 6;
      for (let i = 0; i < targetIds.length; i += batchSize) {
        const chunk = targetIds.slice(i, i + batchSize);
        const batchResults = await Promise.all(
          chunk.map(async (custId) => {
            try {
              const [custData, custPaymentsRes] = await Promise.all([
                fetchAsaasJson(`/customers/${custId}`),
                fetchAsaasJson(`/payments?customer=${custId}&limit=100`),
              ]);

              const rawPayments = Array.isArray(custPaymentsRes?.data)
                ? custPaymentsRes.data.filter((p: any) => !p.deleted)
                : (openPaymentsByCustomer.get(custId) || []);

              // Ordena por vencimento ascendente
              rawPayments.sort((a: any, b: any) =>
                String(a.dueDate || '').localeCompare(String(b.dueDate || ''))
              );

              const subsList = subsByCustomer.get(custId) || [];
              const mappedPayments = rawPayments.map((p: any) => {
                const text = `${p.description || ''} ${p.externalReference || ''}`.trim();
                const val = Number(p.value || 0);
                const looksLikeReservation = isResText(text) && !p.subscription && !isSubText(text);
                const looksLikeSub =
                  Boolean(p.subscription) ||
                  Boolean(p.installment) ||
                  isSubText(text) ||
                  Math.abs(val - 49.9) < 0.05 ||
                  Math.abs(val - 44.91) < 0.05 ||
                  Math.abs(val - 25.0) < 0.05 ||
                  Math.abs(val - 22.5) < 0.05;

                return {
                  id: p.id,
                  value: val,
                  netValue: Number(p.netValue || val),
                  billingType: p.billingType || 'UNDEFINED',
                  status: p.status || 'PENDING',
                  dueDate: p.dueDate || '',
                  paidAt: p.confirmedDate || p.paymentDate || p.clientPaymentDate || undefined,
                  description: p.description || '',
                  invoiceUrl: p.invoiceUrl || p.bankSlipUrl || '',
                  subscriptionId: p.subscription || undefined,
                  installmentId: p.installment || undefined,
                  installmentNumber: p.installmentNumber || undefined,
                  externalReference: p.externalReference || '',
                  looksLikeReservation,
                  looksLikeSub,
                };
              });

              const hasActiveSubscription = subsList.length > 0;
              const hasInstallments = mappedPayments.some((p: any) => Boolean(p.installmentId));
              const hasSubTextSignal =
                subsList.some((s: any) => isSubText(s.description || '')) ||
                mappedPayments.some((p: any) => p.looksLikeSub);
              const hasResSignal = mappedPayments.some((p: any) => p.looksLikeReservation);
              const hasHalfPriceCharge = mappedPayments.some(
                (p: any) => Math.abs(p.value - 25.0) < 0.05 || Math.abs(p.value - 22.5) < 0.05
              );

              let likelyCategory: 'SUBSCRIPTION' | 'RESERVATION' | 'MIXED' | 'OTHER' = 'OTHER';
              if (hasActiveSubscription || hasInstallments || hasSubTextSignal) {
                likelyCategory = hasResSignal && !hasActiveSubscription ? 'MIXED' : 'SUBSCRIPTION';
              } else if (hasResSignal) {
                likelyCategory = 'RESERVATION';
              }

              return {
                customerId: custId,
                name: custData?.name || 'Cliente Asaas',
                cpfCnpj: custData?.cpfCnpj || '',
                email: custData?.email || '',
                phone: custData?.mobilePhone || custData?.phone || '',
                subscriptions: subsList,
                payments: mappedPayments,
                likelyCategory,
                hasActiveSubscription,
                hasInstallments,
                hasHalfPriceCharge,
              };
            } catch (custErr: any) {
              console.warn(`[check-payment] Error loading customer ${custId}:`, custErr?.message);
              return null;
            }
          })
        );
        for (const r of batchResults) {
          if (r) items.push(r);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          isProd,
          totalFound: customerIds.length,
          returnedCount: items.length,
          truncated,
          items,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    if (!orderId && !paymentId) throw new Error('OrderId ou PaymentId é obrigatório')

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') || '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    )

    let externalId = paymentId;
    let payStatus = 'pending';

    if (!externalId && orderId) {
      // 1. Buscar o external_id do pagamento na tabela payments
      const { data: payData, error: payError } = await supabaseAdmin
        .from('payments')
        .select('external_id, status')
        .eq('order_id', orderId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (payData?.external_id) {
        externalId = payData.external_id;
        payStatus = payData.status;
      } else {
        // 1b. Tentar direto na coluna payment_id de orders
        const { data: orderData } = await supabaseAdmin
          .from('orders')
          .select('payment_id, customer_cpf, total_amount')
          .eq('id', orderId)
          .maybeSingle();

        if (orderData?.payment_id) {
          externalId = orderData.payment_id;
        } else if (orderData?.customer_cpf) {
          // 1c. Tentar buscar cobrança correspondente no Asaas pelo CPF do cliente
          try {
            const cleanCpf = orderData.customer_cpf.replace(/\D/g, '');
            if (cleanCpf) {
              const custRes = await fetch(`${ASAAS_URL}/customers?cpfCnpj=${cleanCpf}`, {
                headers: { access_token: ASAAS_API_KEY },
              });
              const custJson = await custRes.json();
              const custId = custJson?.data?.[0]?.id;
              if (custId) {
                const paysRes = await fetch(`${ASAAS_URL}/payments?customer=${custId}&limit=10`, {
                  headers: { access_token: ASAAS_API_KEY },
                });
                const paysJson = await paysRes.json();
                const pays = paysJson?.data || [];
                const confirmedPay = pays.find((p: any) => !p.deleted && (p.status === 'RECEIVED' || p.status === 'CONFIRMED')) || pays[0];
                if (confirmedPay?.id) {
                  externalId = confirmedPay.id;
                }
              }
            }
          } catch (eCpf) {
            console.warn('[check-payment] Falha ao consultar Asaas por CPF:', eCpf);
          }
        }
      }
    }

    if (!externalId) {
       return new Response(JSON.stringify({ 
         success: false, 
         error: 'Nenhum pagamento Asaas encontrado para este pedido.' 
       }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // 2. Consultar Asaas
    const response = await fetch(`${ASAAS_URL}/payments/${externalId}`, {
      headers: { 'access_token': ASAAS_API_KEY }
    })

    const asaasData = await response.json()
    if (!response.ok) {
      throw new Error(`Asaas: ${asaasData.errors?.[0]?.description || 'Erro ao consultar'}`)
    }

    const asaasStatus = asaasData.status; // RECEIVED, CONFIRMED, OVERDUE, etc.
    const isPaid = asaasStatus === 'RECEIVED' || asaasStatus === 'CONFIRMED';

    let updated = false;
    if (isPaid) {
      // Atualizar orders e payments
      try {
        if (orderId) {
          await supabaseAdmin
            .from('orders')
            .update({ 
              status: 'paid', 
              payment_id: externalId,
              updated_at: new Date().toISOString() 
            })
            .eq('id', orderId);
        }

        if (externalId) {
          await supabaseAdmin
            .from('payments')
            .upsert({
              order_id: orderId || null,
              external_id: externalId,
              metodo: asaasData.billingType || 'PIX',
              status: 'paid',
              updated_at: new Date().toISOString()
            }, { onConflict: 'external_id' });
        }

        if (orderId) {
          const { data: orderData } = await supabaseAdmin.from('orders').select('booking_id').eq('id', orderId).maybeSingle();
          if (orderData?.booking_id) {
            await supabaseAdmin.from('bookings').update({ status: 'paid' }).eq('id', orderData.booking_id);
          }
          await resolveChalePaymentConflict(supabaseAdmin, orderId);
        }
        updated = true;
      } catch (errDb) {
        console.warn('Non-fatal db sync in check-payment:', errDb);
      }

      // Sincronizar Lessa Club Ecosystem diretamente em `public.club_records` (paginado) + espelho legado `site_settings`
      try {
        const nowIso = new Date().toISOString();
        const applySinglePaymentToSub = (sub: any): boolean => {
          let subInvoicePaid = false;
          let changed = false;
          for (const inv of (sub.invoices || [])) {
            const matches =
              (orderId && inv.id === orderId) ||
              (inv.asaasPaymentId && inv.asaasPaymentId === externalId);
            const matchesSubUnified = orderId && orderId.startsWith(`unified_${sub.id}`);

            if (matches || matchesSubUnified) {
              if (inv.status !== 'PAID') {
                inv.status = 'PAID';
                inv.paidAt = asaasData?.paymentDate || asaasData?.clientPaymentDate || asaasData?.confirmedDate || nowIso;
                inv.asaasPaymentId = externalId;
                if (asaasData?.value && Number(asaasData.value) > 0) {
                  inv.amount = Number(asaasData.value);
                }
                if (asaasData?.billingType) {
                  inv.paymentMethod = asaasData.billingType === 'BOLETO' ? 'BOLETO' : asaasData.billingType === 'CREDIT_CARD' ? 'CREDIT_CARD' : 'PIX';
                }
                subInvoicePaid = true;
                changed = true;
              }
            }
          }

          const isSubTarget =
            subInvoicePaid ||
            (sub.asaasPaymentId && sub.asaasPaymentId === externalId) ||
            (orderId && orderId.startsWith(`unified_${sub.id}`));

          if (isSubTarget) {
            const hasOverdue = (sub.invoices || []).some((i: any) => i.status === 'OVERDUE');
            const isManualAdminBlock =
              sub.inactivityReason === 'ADMINISTRATIVO' ||
              sub.inactivityReason === 'SOLICITACAO_CLIENTE' ||
              sub.inactivityReason === 'FALTA_DOCUMENTOS';
            if (!hasOverdue && !isManualAdminBlock && sub.status !== 'ACTIVE') {
              sub.status = 'ACTIVE';
              sub.inactivityReason = undefined;
              sub.inactivityReasons = undefined;
              sub.inactivityNotes = undefined;
              sub.transferCompleted = true;
              sub.manuallyConfirmedTransfer = true;
              (sub.members || []).forEach((m: any) => {
                m.status = 'ACTIVE';
              });
              changed = true;
            }
            if (changed) {
              sub.updatedAt = nowIso;
              sub.isModifiedFromSeed = true;
            }
          }
          return changed;
        };

        const updatedSingleMap = new Map<string, any>();
        for (let from = 0; from < 50000; from += 1000) {
          const { data: crPage, error: crErr } = await supabaseAdmin
            .from('club_records')
            .select('subscription_code, payload')
            .order('subscription_code', { ascending: true })
            .range(from, from + 999);
          if (crErr || !Array.isArray(crPage) || crPage.length === 0) break;

          for (const row of crPage) {
            const sub = row.payload;
            if (!sub || typeof sub !== 'object') continue;
            if (applySinglePaymentToSub(sub)) {
              const code = String(row.subscription_code || sub.subscriptionCode || sub.id || '').trim();
              if (code) {
                updatedSingleMap.set(code, sub);
                await supabaseAdmin.from('club_records').upsert(
                  {
                    subscription_code: code,
                    subscription_id: sub.id || code,
                    holder_name: sub.holderName || '',
                    holder_cpf: sub.holderCpf || '',
                    status: sub.status || 'ACTIVE',
                    payload: sub,
                    updated_at: nowIso,
                    updated_by: 'CHECK_PAYMENT_SINGLE',
                  },
                  { onConflict: 'subscription_code' }
                );
              }
            }
          }
          if (crPage.length < 1000) break;
        }

        // Só toca no espelho legado `site_settings` se o cadastro NÃO foi encontrado em `club_records`
        if (updatedSingleMap.size === 0) {
          const { data: settingsRow } = await supabaseAdmin
            .from('site_settings')
            .select('value')
            .eq('key', 'lessa_club_ecosystem_v1')
            .maybeSingle();

          if (settingsRow?.value && Array.isArray(settingsRow.value.subscriptions) && settingsRow.value.subscriptions.length > 0) {
            const clubState = settingsRow.value;
            let clubUpdated = false;

            for (let idx = 0; idx < clubState.subscriptions.length; idx += 1) {
              const sub = clubState.subscriptions[idx];
              if (applySinglePaymentToSub(sub)) {
                clubUpdated = true;
                const code = String(sub.subscriptionCode || sub.id || '').trim();
                if (code) {
                  await supabaseAdmin.from('club_records').upsert(
                    {
                      subscription_code: code,
                      subscription_id: sub.id || code,
                      holder_name: sub.holderName || '',
                      holder_cpf: sub.holderCpf || '',
                      status: sub.status || 'ACTIVE',
                      payload: sub,
                      updated_at: nowIso,
                      updated_by: 'CHECK_PAYMENT_SINGLE',
                    },
                    { onConflict: 'subscription_code' }
                  );
                }
              }
            }

            if (clubUpdated) {
              await supabaseAdmin
                .from('site_settings')
                .update({ value: clubState, updated_at: nowIso })
                .eq('key', 'lessa_club_ecosystem_v1');
            }
          }
        }
      } catch (clubErr) {
        console.warn('[check-payment] Error syncing club state:', clubErr);
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      status: asaasStatus,
      isPaid,
      updated,
      data: asaasData
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, error: err.message }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
      status: 200 
    })
  }
})
