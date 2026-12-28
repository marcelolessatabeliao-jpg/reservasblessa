import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { resolveChalePaymentConflict } from '../_shared/chale-conflict.ts'

Deno.serve(async (req) => {
  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  );

  try {
    const payload = await req.json();
    const event = payload.event;
    const payment = payload.payment;

    if (!payment) {
      return new Response(JSON.stringify({ success: true, message: 'No payment payload' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    console.log(`[asaas-webhook] Event: ${event} for payment ${payment.id} (ref: ${payment.externalReference})`);

    if (event === 'PAYMENT_CONFIRMED' || event === 'PAYMENT_RECEIVED') {
      const externalId = payment.id;
      const orderId = payment.externalReference;

      // 1. Atualizar registro na tabela payments (se existir)
      try {
        await supabaseAdmin
          .from('payments')
          .update({ status: 'paid', updated_at: new Date().toISOString() })
          .eq('external_id', externalId);
      } catch (payErr) {
        console.warn('[asaas-webhook] Error updating payments table:', payErr);
      }

      // 2. Atualizar pedido de quiosque/chalé/reserva (se for uma reserva)
      if (orderId) {
        try {
          const { data: orderData } = await supabaseAdmin
            .from('orders')
            .update({ status: 'paid', updated_at: new Date().toISOString() })
            .eq('id', orderId)
            .select('id, confirmation_code, booking_id')
            .maybeSingle();

          if (orderData) {
            // 3. Atualizar reserva associada (booking_id)
            if (orderData.booking_id) {
              await supabaseAdmin
                .from('bookings')
                .update({ status: 'paid' })
                .eq('id', orderData.booking_id);
            }

            // 3.1. Verificar conflito de chalé (se outro cliente já pagou o mesmo chalé na mesma data, transferir para o próximo livre)
            await resolveChalePaymentConflict(supabaseAdmin, orderId);

            // 4. Gerar Voucher da reserva
            const { data: existingVoucher } = await supabaseAdmin
              .from('vouchers')
              .select('id')
              .eq('order_id', orderId)
              .maybeSingle();

            if (!existingVoucher) {
              const code =
                orderData?.confirmation_code ||
                `BL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
              const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${code}`;

              await supabaseAdmin.from('vouchers').insert({
                order_id: orderId,
                code: code,
                qr_code_url: qrCodeUrl,
                status: 'active',
                is_redeemed: false,
                created_at: new Date().toISOString(),
                expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
              });

              console.log(`[asaas-webhook] Voucher generated for order ${orderId}: ${code}`);
            }
          }
        } catch (orderErr) {
          console.warn('[asaas-webhook] Non-fatal order check error:', orderErr);
        }
      }

      // 5. Atualizar Lessa Club Ecosystem diretamente em `public.club_records` (escalável para 10.000+ cadastros)
      // e espelhar em `site_settings` apenas se o registro estiver presente no espelho legado.
      try {
        let paymentCpf = '';
        const rawDesc = String(payment.description || '');
        if (payment.customer) {
          try {
            const asaasKey = Deno.env.get('ASAAS_API_KEY');
            const asaasUrl = (Deno.env.get('ASAAS_API_URL') || 'https://api.asaas.com/v3').replace(/\/+$/, '');
            if (asaasKey) {
              const custRes = await fetch(`${asaasUrl}/customers/${payment.customer}`, {
                headers: { access_token: asaasKey },
              });
              if (custRes.ok) {
                const custJson = await custRes.json();
                paymentCpf = String(custJson.cpfCnpj || '').replace(/\D/g, '');
              }
            }
          } catch (err) {
            console.warn('[asaas-webhook] Customer fetch error:', err);
          }
        }

        const applyPaymentToSub = (sub: any): { changed: boolean; paidAny: boolean } => {
          let subInvoicePaid = false;
          let changed = false;
          const subCpf = (sub.holderCpf || '').replace(/\D/g, '');
          const isSubMatched = Boolean(
            (paymentCpf && subCpf && paymentCpf === subCpf) ||
            (rawDesc && sub.subscriptionCode && rawDesc.includes(sub.subscriptionCode)) ||
            (sub.asaasCustomerId && payment.customer && sub.asaasCustomerId === payment.customer)
          );

          const hasExactMatch = (sub.invoices || []).some((inv: any) =>
            (orderId && inv.id === orderId) ||
            (inv.asaasPaymentId && inv.asaasPaymentId === externalId) ||
            (isSubMatched && payment.dueDate && inv.dueDate === payment.dueDate)
          );
          const matchesSubUnified = Boolean(orderId && orderId.startsWith(`unified_${sub.id}`));
          let fallbackMatchedOne = false;

          for (const inv of sub.invoices || []) {
            const matchesInvoice =
              (orderId && inv.id === orderId) ||
              (inv.asaasPaymentId && inv.asaasPaymentId === externalId) ||
              (isSubMatched && payment.dueDate && inv.dueDate === payment.dueDate);

            // Fallback seguro: se nenhuma fatura casou por id/asaasPaymentId/dueDate,
            // casa no máximo 1 única fatura pendente sem asaasPaymentId cujo valor seja compatível
            const matchesSingleFallback =
              !hasExactMatch &&
              !matchesSubUnified &&
              !fallbackMatchedOne &&
              isSubMatched &&
              !inv.asaasPaymentId &&
              inv.status !== 'PAID' &&
              (!payment.value || Math.abs(Number(payment.value) - Number(inv.amount || 0)) <= 2);

            if (matchesInvoice || matchesSubUnified || matchesSingleFallback) {
              if (matchesSingleFallback) fallbackMatchedOne = true;
              if (inv.status !== 'PAID') {
                inv.status = 'PAID';
                inv.paidAt = payment.paymentDate || payment.clientPaymentDate || payment.confirmedDate || new Date().toISOString();
                inv.asaasPaymentId = externalId;
                if (payment.value && Number(payment.value) > 0) {
                  inv.amount = Number(payment.value);
                }
                if (payment.billingType) {
                  inv.paymentMethod = payment.billingType === 'BOLETO' ? 'BOLETO' : payment.billingType === 'CREDIT_CARD' ? 'CREDIT_CARD' : 'PIX';
                }
                subInvoicePaid = true;
                changed = true;
                console.log(
                  `[asaas-webhook] Invoice ${inv.id} of sub ${sub.subscriptionCode || sub.id} marked PAID`
                );
              }
            }
          }

          const isSubTarget =
            subInvoicePaid ||
            isSubMatched ||
            (sub.asaasPaymentId && sub.asaasPaymentId === externalId) ||
            (orderId && orderId.startsWith(`unified_${sub.id}`));

          if (isSubTarget && (subInvoicePaid || (sub.asaasPaymentId && sub.asaasPaymentId === externalId))) {
            const hasOverdue = (sub.invoices || []).some((i: any) => i.status === 'OVERDUE');
            const isManualAdminBlock =
              sub.inactivityReason === 'ADMINISTRATIVO' ||
              sub.inactivityReason === 'SOLICITACAO_CLIENTE' ||
              sub.inactivityReason === 'FALTA_DOCUMENTOS';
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
              changed = true;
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
              changed = true;
              console.log(
                `[asaas-webhook] Subscription ${sub.subscriptionCode || sub.id} and all members ACTIVATED!`
              );
            }
            if (changed) {
              sub.updatedAt = new Date().toISOString();
              sub.isModifiedFromSeed = true;
            }
          }

          return { changed, paidAny: subInvoicePaid };
        };

        const updatedByCode = new Map<string, any>();
        const nowIso = new Date().toISOString();

        // 5A. Busca diretamente em `public.club_records` com paginação (sem limite de 1.000 linhas)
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
            const res = applyPaymentToSub(sub);
            if (res.changed) {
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
                    updated_by: 'ASAAS_WEBHOOK_PAYMENT',
                  },
                  { onConflict: 'subscription_code' }
                );

                // Creditar cashback automático de mensalidade (idempotente por reference_id)
                if (res.paidAny) {
                  try {
                    const cpfDigits = String(sub.holderCpf || '').replace(/\D/g, '');
                    const paidVal = Number(payment.value || 0);
                    if (cpfDigits.length === 11 && paidVal > 0) {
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
                        const creditAmt = Math.round(((paidVal * cbPct) / 100) * 100) / 100;
                        if (creditAmt > 0) {
                          const expiresAt = cbExpDays > 0
                            ? new Date(Date.now() + cbExpDays * 86_400_000).toISOString()
                            : null;
                          await supabaseAdmin.from('club_cashback_ledger').insert({
                            cpf: cpfDigits,
                            subscription_code: code,
                            customer_name: String(sub.holderName || 'Associado').trim(),
                            customer_phone: sub.holderPhone || null,
                            tx_type: 'EARN',
                            source: 'MENSALIDADE',
                            amount: creditAmt,
                            reference_id: `earn_inv_${externalId}`,
                            description: `Mensalidade Lessa Club (${cbPct}% de R$ ${paidVal.toFixed(2).replace('.', ',')})`,
                            expires_at: expiresAt,
                            created_by: 'ASAAS_WEBHOOK_AUTO',
                          });
                        }
                      }
                    }
                  } catch (cbErr) {
                    console.warn('[asaas-webhook] Aviso ao creditar cashback:', cbErr);
                  }
                }
              }
            }
          }

          if (crPage.length < 1000) break;
        }

        // 5A-2. Limpeza automática de cadastros duplicados do MESMO CPF sem nenhum pagamento confirmado
        // (ex.: cliente tentou pagar 1x e abandonou, depois refez o cadastro e pagou na 2ª tentativa)
        if (updatedByCode.size > 0) {
          const paidCpfs = new Map<string, Set<string>>();
          for (const [code, sub] of updatedByCode.entries()) {
            const cpfDigits = String(sub?.holderCpf || '').replace(/\D/g, '');
            const hasPaid = Array.isArray(sub?.invoices) && sub.invoices.some((inv: any) => inv?.status === 'PAID');
            if (cpfDigits.length === 11 && hasPaid) {
              if (!paidCpfs.has(cpfDigits)) paidCpfs.set(cpfDigits, new Set());
              paidCpfs.get(cpfDigits)!.add(code);
            }
          }

          if (paidCpfs.size > 0) {
            for (let from = 0; from < 50000; from += 1000) {
              const { data: dupPage, error: dupErr } = await supabaseAdmin
                .from('club_records')
                .select('subscription_code, status, holder_cpf, payload')
                .order('subscription_code', { ascending: true })
                .range(from, from + 999);
              if (dupErr || !Array.isArray(dupPage) || dupPage.length === 0) break;

              for (const row of dupPage) {
                const rowCpf = String(row.holder_cpf || row.payload?.holderCpf || '').replace(/\D/g, '');
                const keepCodes = paidCpfs.get(rowCpf);
                if (!keepCodes) continue;
                const rowCode = String(row.subscription_code || '').trim();
                if (!rowCode || keepCodes.has(rowCode)) continue;

                const subPayload = row.payload || {};
                const isSiteOrigin = subPayload.origin === 'SITE';
                const isNotActive = row.status !== 'ACTIVE' && subPayload.status !== 'ACTIVE';
                const hasAnyPaidInvoice =
                  Array.isArray(subPayload.invoices) &&
                  subPayload.invoices.some((inv: any) => inv?.status === 'PAID');

                if (isSiteOrigin && isNotActive && !hasAnyPaidInvoice) {
                  await supabaseAdmin
                    .from('club_records')
                    .delete()
                    .eq('subscription_code', rowCode);
                  console.log(
                    `[asaas-webhook] Removido cadastro duplicado sem pagamento #${rowCode} (CPF ${rowCpf}) após confirmação de pagamento`
                  );
                }
              }

              if (dupPage.length < 1000) break;
            }
          }
        }

        // 5B. Espelho legado em `site_settings` (apenas se não encontrado em `club_records`)
        if (updatedByCode.size === 0) {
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
              const code = String(sub.subscriptionCode || sub.id || '').trim();
              const res = applyPaymentToSub(sub);
              if (res.changed) {
                clubUpdated = true;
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
                      updated_by: 'ASAAS_WEBHOOK_PAYMENT',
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
              console.log('[asaas-webhook] Mirrored updated club state to site_settings');
            }
          }
        }
      } catch (clubErr) {
        console.warn('[asaas-webhook] Error updating Lessa Club:', clubErr);
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('[asaas-webhook] Processing error:', error);
    return new Response(JSON.stringify({ error: error?.message || 'Error processing webhook' }), {
      status: 200, // Retorna 200 para evitar que o Asaas desative o webhook por retry failure
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
