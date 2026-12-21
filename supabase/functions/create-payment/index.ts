import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  console.log(`[create-payment] Started ${req.method}`);
  
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json();
    const {
      action,
      paymentId,
      orderId,
      name,
      email,
      phone,
      cpf,
      billingType,
      value,
      description,
      dueDate,
      installmentCount,
      installmentValue,
      totalValue,
    } = body;

    // 1. Chave de API e URL (Ambiente Real)
    const ASAAS_API_KEY = Deno.env.get('ASAAS_API_KEY');
    if (!ASAAS_API_KEY) throw new Error('A variável ASAAS_API_KEY não foi configurada.');

    const isProd = ASAAS_API_KEY.startsWith('aact_live_');
    const DEFAULT_URL = isProd ? 'https://www.asaas.com/api/v3' : 'https://sandbox.asaas.com/api/v3';
    const ASAAS_URL = Deno.env.get('ASAAS_BASE_URL') || DEFAULT_URL;

    // Sincronização / Atualização de Vencimento e Valor no Asaas
    if (action === 'update-due-date' || action === 'update') {
      const targetPaymentId = paymentId || orderId;
      if (!targetPaymentId) throw new Error('paymentId é obrigatório para atualizar cobrança no Asaas.');
      
      const updatePayload: Record<string, any> = {};
      if (dueDate) updatePayload.dueDate = dueDate;
      if (value) updatePayload.value = Number(Number(value).toFixed(2));

      const updateReq = await fetch(`${ASAAS_URL}/payments/${targetPaymentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'access_token': ASAAS_API_KEY },
        body: JSON.stringify(updatePayload),
      });

      const updateData = await updateReq.json();
      if (!updateReq.ok) {
        throw new Error(`Asaas (Atualizar Cobrança): ${updateData.errors?.[0]?.description || 'Erro ao sincronizar cobrança no Asaas'}`);
      }

      return new Response(JSON.stringify({
        success: true,
        data: updateData,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
    }

    // Exclusão / Cancelamento Oficial de Cobrança no Asaas
    if (action === 'delete' || action === 'delete-payment' || action === 'delete-if-unpaid') {
      const targetPaymentId = paymentId || orderId;
      if (!targetPaymentId) throw new Error('paymentId é obrigatório para excluir cobrança no Asaas.');

      const onlyIfUnpaid = action === 'delete-if-unpaid' || Boolean(body.onlyIfUnpaid);
      if (onlyIfUnpaid) {
        const checkReq = await fetch(`${ASAAS_URL}/payments/${targetPaymentId}`, {
          headers: { 'access_token': ASAAS_API_KEY },
        });
        if (checkReq.status === 404) {
          return new Response(JSON.stringify({
            success: true,
            deleted: false,
            alreadyDeleted: true,
            status: 'NOT_FOUND',
          }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
        }
        const checkData = await checkReq.json().catch(() => ({}));
        if (checkReq.ok) {
          if (checkData?.deleted) {
            return new Response(JSON.stringify({
              success: true,
              deleted: false,
              alreadyDeleted: true,
              status: 'DELETED',
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
          }
          const st = String(checkData?.status || '').toUpperCase();
          if (st === 'RECEIVED' || st === 'CONFIRMED' || st === 'RECEIVED_IN_CASH') {
            return new Response(JSON.stringify({
              success: true,
              deleted: false,
              alreadyPaidInAsaas: true,
              status: st,
              data: checkData,
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
          }
        }
      }

      const deleteReq = await fetch(`${ASAAS_URL}/payments/${targetPaymentId}`, {
        method: 'DELETE',
        headers: {
          'access_token': ASAAS_API_KEY,
          'Content-Type': 'application/json',
        },
      });

      const deleteData = await deleteReq.json().catch(() => ({}));
      if (!deleteReq.ok && deleteReq.status !== 404) {
        const errMsg = deleteData.errors?.[0]?.description || 'Erro ao excluir cobrança no Asaas';
        throw new Error(`Asaas (Excluir Cobrança): ${errMsg}`);
      }

      return new Response(JSON.stringify({
        success: true,
        deleted: deleteReq.status !== 404,
        alreadyDeleted: deleteReq.status === 404,
        data: deleteData,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
    }

    // Obter QR Code PIX e Dados da Cobrança Existente no Asaas (sem duplicar cobranças)
    if (action === 'get-pix-qr-code' || action === 'get-pix') {
      let targetPaymentId = paymentId || orderId;
      if (!targetPaymentId && body.invoiceUrl) {
        const match = String(body.invoiceUrl).match(/\/i\/([a-zA-Z0-9]+)/);
        if (match) {
          targetPaymentId = `pay_${match[1]}`;
        }
      }
      if (!targetPaymentId) throw new Error('paymentId ou invoiceUrl é obrigatório para obter o QR Code do PIX.');

      // Busca dados da cobrança
      const payReq = await fetch(`${ASAAS_URL}/payments/${targetPaymentId}`, {
        headers: { 'access_token': ASAAS_API_KEY },
      });
      const payData = payReq.ok ? await payReq.json() : null;

      const isPaid =
        payData?.status === 'CONFIRMED' ||
        payData?.status === 'RECEIVED' ||
        payData?.status === 'RECEIVED_IN_CASH';
      const isDeleted = Boolean(payData?.deleted);

      // Busca QR Code PIX apenas se a cobrança ainda estiver em aberto e não excluída
      let pixOk = false;
      let pixData: any = null;
      let pixError: string | null = null;
      if (!isPaid && !isDeleted) {
        const pixReq = await fetch(`${ASAAS_URL}/payments/${targetPaymentId}/pixQrCode`, {
          headers: { 'access_token': ASAAS_API_KEY },
        });
        pixOk = pixReq.ok;
        pixData = await pixReq.json().catch(() => null);
        if (!pixOk) {
          pixError = pixData?.errors?.[0]?.description || `HTTP ${pixReq.status}`;
        }
      }

      return new Response(JSON.stringify({
        success: true,
        data: {
          paymentId: targetPaymentId,
          invoiceUrl: payData?.invoiceUrl,
          status: payData?.status,
          isPaid,
          deleted: isDeleted,
          value: payData?.value !== undefined ? Number(payData.value) : undefined,
          originalValue: payData?.originalValue !== undefined && payData?.originalValue !== null ? Number(payData.originalValue) : undefined,
          interestValue: payData?.interestValue !== undefined && payData?.interestValue !== null ? Number(payData.interestValue) : undefined,
          dueDate: payData?.dueDate,
          paidAt: payData?.paymentDate || payData?.clientPaymentDate || payData?.confirmedDate || undefined,
          billingType: payData?.billingType,
          pix: pixOk && pixData ? {
            encodedImage: pixData.encodedImage,
            payload: pixData.payload,
            expirationDate: pixData.expirationDate,
          } : null,
          pixError,
        },
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
    }

    // Consulta de Todas as Cobranças do Cliente no Asaas por CPF, PaymentId ou CustomerId
    if (action === 'list-customer-charges' || action === 'get-customer-payments') {
      const cleanCpf = cpf ? String(cpf).replace(/\D/g, '') : '';
      const targetCustomerIds: string[] = [];

      if (body.customerId) {
        targetCustomerIds.push(String(body.customerId));
      }

      if (cleanCpf) {
        const custReq = await fetch(`${ASAAS_URL}/customers?cpfCnpj=${cleanCpf}`, {
          headers: { access_token: ASAAS_API_KEY },
        });
        const custData = await custReq.json();
        if (Array.isArray(custData?.data)) {
          for (const c of custData.data) {
            if (c.id && !targetCustomerIds.includes(c.id)) {
              targetCustomerIds.push(c.id);
            }
          }
        }
      }

      if (paymentId) {
        const payReq = await fetch(`${ASAAS_URL}/payments/${paymentId}`, {
          headers: { access_token: ASAAS_API_KEY },
        });
        if (payReq.ok) {
          const payData = await payReq.json();
          if (payData.customer && !targetCustomerIds.includes(payData.customer)) {
            targetCustomerIds.push(payData.customer);
          }
        }
      }

      // Fallback por Nome quando o CPF ainda não está preenchido no cadastro (ex: importado da Labcard)
      const rawSearchName = String(body.name || body.customerName || '').trim();
      if (targetCustomerIds.length === 0 && rawSearchName.length >= 4) {
        const norm = (s: string) =>
          s
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();
        const targetNorm = norm(rawSearchName);
        const custNameReq = await fetch(
          `${ASAAS_URL}/customers?name=${encodeURIComponent(rawSearchName)}&limit=10`,
          { headers: { access_token: ASAAS_API_KEY } }
        );
        const custNameData = await custNameReq.json().catch(() => ({}));
        if (Array.isArray(custNameData?.data)) {
          const exactMatches = custNameData.data.filter(
            (c: any) => c?.id && norm(String(c.name || '')) === targetNorm
          );
          const chosen = exactMatches.length > 0 ? exactMatches : custNameData.data;
          for (const c of chosen) {
            if (c?.id && !targetCustomerIds.includes(c.id)) {
              targetCustomerIds.push(c.id);
            }
          }
        }
      }

      if (targetCustomerIds.length === 0) {
        return new Response(JSON.stringify({
          success: true,
          payments: [],
          customers: [],
          message: 'Nenhum cliente encontrado no Asaas com este CPF ou ID.',
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
      }

      const allPayments: any[] = [];
      const customersFound: any[] = [];
      const allSubscriptions: any[] = [];
      const debugList: any[] = [];

      for (const custId of targetCustomerIds) {
        const [cDetailsRes, cPaymentsRes, cSubsRes] = await Promise.all([
          fetch(`${ASAAS_URL}/customers/${custId}`, { headers: { access_token: ASAAS_API_KEY } }),
          fetch(`${ASAAS_URL}/payments?customer=${custId}&limit=100`, { headers: { access_token: ASAAS_API_KEY } }),
          fetch(`${ASAAS_URL}/subscriptions?customer=${custId}&limit=20`, { headers: { access_token: ASAAS_API_KEY } }),
        ]);

        if (cDetailsRes.ok) {
          customersFound.push(await cDetailsRes.json());
        }

        if (cSubsRes.ok) {
          const subsJson = await cSubsRes.json();
          if (Array.isArray(subsJson?.data)) {
            allSubscriptions.push(...subsJson.data);
          }
        }

        const payJson = await cPaymentsRes.json().catch((e) => ({ error: e.message }));
        debugList.push({ custId, status: cPaymentsRes.status, payJson });

        if (cPaymentsRes.ok && Array.isArray(payJson?.data)) {
          allPayments.push(...payJson.data);
        }
      }

      allPayments.sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')));

      return new Response(JSON.stringify({
        success: true,
        targetCustomerIds,
        debugList,
        customers: customersFound,
        subscriptions: allSubscriptions,
        payments: allPayments,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
    }

    // Estorno de parcelamento duplicado no Asaas (installmentId ou paymentId)
    if (action === 'refund-installment') {
      const targetInstallmentId = body.installmentId ? String(body.installmentId).trim() : '';
      const targetPaymentId = paymentId ? String(paymentId).trim() : '';
      if (!targetInstallmentId && !targetPaymentId) {
        throw new Error('Informe installmentId ou paymentId para realizar o estorno.');
      }

      const endpoint = targetInstallmentId
        ? `${ASAAS_URL}/installments/${targetInstallmentId}/refund`
        : `${ASAAS_URL}/payments/${targetPaymentId}/refund`;

      const refundReq = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', access_token: ASAAS_API_KEY },
        body: JSON.stringify(body.value ? { value: Number(body.value) } : {}),
      });
      const refundData = await refundReq.json().catch(() => ({}));
      if (!refundReq.ok) {
        throw new Error(
          `Asaas (Estorno): ${refundData?.errors?.[0]?.description || refundData?.message || 'Erro ao estornar cobrança'}`
        );
      }

      return new Response(JSON.stringify({
        success: true,
        refunded: refundData,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
    }

    // Criar Assinatura Recorrente no Cartão de Crédito (cliente preenche o cartão no link da 1ª fatura)
    if (action === 'create-recurring-subscription') {
      const cleanRecCpf = cpf ? String(cpf).replace(/\D/g, '') : '';
      if (!cleanRecCpf) {
        throw new Error('O CPF do titular é obrigatório para gerar assinatura recorrente no Asaas.');
      }
      const recValue = Number(value || 0);
      if (!Number.isFinite(recValue) || recValue < 5) {
        throw new Error('O valor mensal da assinatura deve ser de no mínimo R$ 5,00.');
      }
      const nextDueDate = String(body.nextDueDate || dueDate || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDueDate)) {
        throw new Error('Data do 1º vencimento inválida (use YYYY-MM-DD).');
      }

      let recName = String(name || '').trim();
      if (recName && !recName.includes(' ')) recName = `${recName} Associado`;
      if (!recName) recName = 'Associado Lessa Club';

      let recPhone = phone ? String(phone).replace(/\D/g, '') : '';
      if ((recPhone.length === 12 || recPhone.length === 13) && recPhone.startsWith('55')) {
        recPhone = recPhone.slice(2);
      }
      const hasValidRecPhone = recPhone.length === 10 || recPhone.length === 11;

      // 1. Encontrar ou criar cliente no Asaas
      let targetCustId: string | null = body.customerId ? String(body.customerId).trim() : null;
      if (!targetCustId) {
        const custRes = await fetch(`${ASAAS_URL}/customers?cpfCnpj=${cleanRecCpf}`, {
          headers: { access_token: ASAAS_API_KEY },
        });
        if (custRes.ok) {
          const custJson = await custRes.json().catch(() => ({}));
          if (Array.isArray(custJson?.data) && custJson.data.length > 0) {
            targetCustId = custJson.data[0].id;
          }
        }
      }

      if (!targetCustId) {
        const createCustPayload: Record<string, any> = {
          name: recName,
          cpfCnpj: cleanRecCpf,
          email: email || 'cliente@balneariolessa.com.br',
          notificationDisabled: !hasValidRecPhone,
        };
        if (hasValidRecPhone) createCustPayload.mobilePhone = recPhone;

        const createCustRes = await fetch(`${ASAAS_URL}/customers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', access_token: ASAAS_API_KEY },
          body: JSON.stringify(createCustPayload),
        });
        const createCustData = await createCustRes.json().catch(() => ({}));
        if (!createCustRes.ok || !createCustData?.id) {
          throw new Error(
            `Asaas (Cliente): ${createCustData?.errors?.[0]?.description || 'Não foi possível criar/localizar o cliente.'}`
          );
        }
        targetCustId = createCustData.id;
      }

      // 2. Criar Assinatura Recorrente em Cartão de Crédito (sem dados de cartão -> cliente digita no link da 1ª fatura)
      const subPayload: Record<string, any> = {
        customer: targetCustId,
        billingType: 'CREDIT_CARD',
        value: Number(recValue.toFixed(2)),
        nextDueDate,
        cycle: String(body.cycle || 'MONTHLY').toUpperCase(),
        description: String(description || 'Mensalidade Lessa Club').slice(0, 500),
      };
      if (body.maxPayments && Number(body.maxPayments) >= 1) {
        subPayload.maxPayments = Math.floor(Number(body.maxPayments));
      }
      if (body.endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.endDate))) {
        subPayload.endDate = String(body.endDate);
      }
      if (body.externalReference || orderId) {
        subPayload.externalReference = String(body.externalReference || orderId).slice(0, 100);
      }

      const subRes = await fetch(`${ASAAS_URL}/subscriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', access_token: ASAAS_API_KEY },
        body: JSON.stringify(subPayload),
      });
      const subData = await subRes.json().catch(() => ({}));
      if (!subRes.ok || !subData?.id) {
        throw new Error(
          `Asaas (Assinatura): ${subData?.errors?.[0]?.description || subData?.message || 'Erro ao criar assinatura recorrente.'}`
        );
      }

      // 3. Buscar a 1ª cobrança gerada pela assinatura (para obter o link seguro de pagamento/cadastro do cartão)
      let firstPayment: any = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, 500));
        }
        const subPaysRes = await fetch(`${ASAAS_URL}/subscriptions/${subData.id}/payments?limit=5`, {
          headers: { access_token: ASAAS_API_KEY },
        });
        if (subPaysRes.ok) {
          const subPaysJson = await subPaysRes.json().catch(() => ({}));
          const list = Array.isArray(subPaysJson?.data)
            ? subPaysJson.data.filter((p: any) => !p.deleted)
            : [];
          if (list.length > 0) {
            list.sort((a: any, b: any) => String(a.dueDate || '').localeCompare(String(b.dueDate || '')));
            firstPayment = list[0];
            break;
          }
        }
      }

      // 4. Cancelar cobranças avulsas em aberto solicitadas (apenas se NÃO estiverem pagas)
      const cancelPaymentIds: string[] = Array.isArray(body.cancelPaymentIds)
        ? body.cancelPaymentIds.map((id: any) => String(id || '').trim()).filter(Boolean)
        : [];
      const cancelledIds: string[] = [];
      const skippedPaidIds: string[] = [];

      for (const oldPayId of cancelPaymentIds) {
        if (firstPayment?.id && oldPayId === firstPayment.id) continue;
        try {
          const checkRes = await fetch(`${ASAAS_URL}/payments/${oldPayId}`, {
            headers: { access_token: ASAAS_API_KEY },
          });
          if (checkRes.status === 404) {
            cancelledIds.push(oldPayId);
            continue;
          }
          if (checkRes.ok) {
            const existingPay = await checkRes.json().catch(() => ({}));
            const st = String(existingPay?.status || '').toUpperCase();
            if (st === 'RECEIVED' || st === 'CONFIRMED' || st === 'RECEIVED_IN_CASH') {
              skippedPaidIds.push(oldPayId);
              continue;
            }
            if (existingPay?.deleted) {
              cancelledIds.push(oldPayId);
              continue;
            }
          }
          const delRes = await fetch(`${ASAAS_URL}/payments/${oldPayId}`, {
            method: 'DELETE',
            headers: { access_token: ASAAS_API_KEY },
          });
          if (delRes.ok || delRes.status === 404) {
            cancelledIds.push(oldPayId);
          }
        } catch (cancelErr) {
          console.warn(`[create-payment] Falha ao cancelar cobrança avulsa ${oldPayId}:`, cancelErr);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          subscription: {
            id: subData.id,
            customer: targetCustId,
            value: Number(subData.value || recValue),
            nextDueDate: subData.nextDueDate || nextDueDate,
            cycle: subData.cycle || 'MONTHLY',
            maxPayments: subData.maxPayments || subPayload.maxPayments || null,
            endDate: subData.endDate || subPayload.endDate || null,
            status: subData.status || 'ACTIVE',
            billingType: subData.billingType || 'CREDIT_CARD',
            description: subData.description || subPayload.description,
          },
          firstPayment: firstPayment
            ? {
                id: firstPayment.id,
                value: Number(firstPayment.value || recValue),
                dueDate: firstPayment.dueDate || nextDueDate,
                status: firstPayment.status || 'PENDING',
                billingType: firstPayment.billingType || 'CREDIT_CARD',
                invoiceUrl: firstPayment.invoiceUrl || '',
                description: firstPayment.description || subPayload.description,
              }
            : null,
          cancelledIds,
          skippedPaidIds,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // 2. Limpeza e Validação de Dados
    const cleanCpf = cpf ? cpf.replace(/\D/g, '') : '';
    if (!cleanCpf) throw new Error('Para cobranças reais em produção, o CPF é obrigatório.');

    let cleanName = (name || '').trim();
    if (cleanName && !cleanName.includes(' ')) {
      cleanName = `${cleanName} Visitante`;
    }
    if (!cleanName) cleanName = 'Cliente Balneário Lessa';

    let rawPhone = phone ? phone.replace(/\D/g, '') : '';
    if ((rawPhone.length === 12 || rawPhone.length === 13) && rawPhone.startsWith('55')) {
      rawPhone = rawPhone.slice(2);
    }
    const hasValidPhone = rawPhone.length === 10 || rawPhone.length === 11;
    const validPhone = hasValidPhone ? rawPhone : null;

    const rawEmail = String(email || '').trim();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)
      ? rawEmail
      : 'cliente@balneariolessa.com.br';
    
    // 2.5 Idempotência: Verificar se já existe um pagamento pendente para este pedido/método (apenas se orderId for UUID válido)
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(orderId || ''));
    if (isUuid) {
      try {
        const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
        const { data: existingPayment } = await supabaseAdmin
            .from('payments')
            .select('*')
            .eq('order_id', orderId)
            .eq('metodo', billingType)
            .eq('status', 'pending')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (existingPayment?.external_id && existingPayment?.payment_url) {
            // Se for PIX, precisamos recuperar o QR Code novamente
            let pixData = null;
            if (billingType === 'PIX') {
                const pixReq = await fetch(`${ASAAS_URL}/payments/${existingPayment.external_id}/pixQrCode`, {
                    headers: { 'access_token': ASAAS_API_KEY }
                });
                if (pixReq.ok) pixData = await pixReq.json();
            }

            return new Response(JSON.stringify({
                success: true,
                is_reused: true,
                data: {
                    paymentId: existingPayment.external_id,
                    invoiceUrl: existingPayment.payment_url,
                    pix: pixData ? { encodedImage: pixData.encodedImage, payload: pixData.payload } : null
                }
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
        }
      } catch (errIdemp) {
        console.warn('Erro ao verificar idempotência no banco:', errIdemp);
      }
    }

    // 3. Obter ou Criar Cliente no Asaas (reutiliza se já existir pelo CPF)
    let asaasCustomerId: string | null = null;

    if (cleanCpf) {
      try {
        const existingCustRes = await fetch(`${ASAAS_URL}/customers?cpfCnpj=${cleanCpf}`, {
          headers: { 'access_token': ASAAS_API_KEY }
        });
        if (existingCustRes.ok) {
          const custJson = await existingCustRes.json();
          if (custJson?.data && custJson.data.length > 0) {
            asaasCustomerId = custJson.data[0].id;
          }
        }
      } catch (searchErr) {
        console.warn('Erro ao pesquisar cliente por CPF no Asaas:', searchErr);
      }
    }

    if (!asaasCustomerId) {
      const customerPayload: Record<string, any> = {
        name: cleanName,
        cpfCnpj: cleanCpf,
        email: validEmail,
        notificationDisabled: !hasValidPhone,
      };
      if (validPhone) {
        customerPayload.mobilePhone = validPhone;
      }

      const customerReq = await fetch(`${ASAAS_URL}/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'access_token': ASAAS_API_KEY },
        body: JSON.stringify(customerPayload)
      });

      const customerData = await customerReq.json();
      if (customerReq.ok && customerData?.id) {
        asaasCustomerId = customerData.id;
      } else {
        // Se falhou ao criar (ex: duplicidade de CPF detectada pelo Asaas), faz uma segunda busca
        if (cleanCpf) {
          try {
            const retryCustRes = await fetch(`${ASAAS_URL}/customers?cpfCnpj=${cleanCpf}`, {
              headers: { 'access_token': ASAAS_API_KEY }
            });
            if (retryCustRes.ok) {
              const retryJson = await retryCustRes.json();
              if (retryJson?.data && retryJson.data.length > 0) {
                asaasCustomerId = retryJson.data[0].id;
              }
            }
          } catch (_) {}
        }

        if (!asaasCustomerId) {
          throw new Error(`Asaas (Cliente): ${customerData.errors?.[0]?.description || 'Erro ao criar cadastro'}`);
        }
      }
    }

    // 4. Gerar Cobrança (PIX, CARTÃO CRÉDITO/DÉBITO ou CARNÊ com Parcelas)
    const isInstallment = billingType === 'CREDIT_CARD' && Number(installmentCount) > 1;

    // Garantir que a data de vencimento nunca seja inferior a hoje (exigência estrita do Asaas)
    const todayStr = new Date().toISOString().split('T')[0];
    let sanitizedDueDate = dueDate || todayStr;
    if (sanitizedDueDate < todayStr) {
      sanitizedDueDate = todayStr;
    }

    // Garantir que a descrição não contenha emojis ou caracteres especiais (rejeitados pela API do Asaas)
    const rawDescription = String(description || 'Reserva Balneário Lessa');
    const sanitizedDescription = rawDescription
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
      .replace(/[\u2600-\u27BF\uE000-\uF8FF\u2011-\u2027\u2030-\u205E\u2060-\u20CF\u2100-\u214F\u2190-\u21FF\u2300-\u23FF\u2B50-\u2BFF]/g, '')
      .replace(/[•●▪■]/g, '-')
      .replace(/[^\w\sÀ-ÿ.,:;()_\-\/\\@#%&*+!?]/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .trim()
      .slice(0, 500);

    const asaasBillingType =
      billingType === 'DEBIT_CARD'
        ? body.creditCard
          ? 'CREDIT_CARD'
          : 'UNDEFINED'
        : billingType;

    const paymentBody: Record<string, any> = {
      customer: asaasCustomerId,
      billingType: asaasBillingType,
      dueDate: sanitizedDueDate,
      description: sanitizedDescription,
      externalReference: orderId,
      postalService: false,
    };

    if (isInstallment) {
      paymentBody.installmentCount = Number(installmentCount);
      if (totalValue) {
        paymentBody.totalValue = Number(Number(totalValue).toFixed(2));
      } else if (installmentValue) {
        paymentBody.installmentValue = Number(Number(installmentValue).toFixed(2));
      } else {
        paymentBody.totalValue = Number(Number(value).toFixed(2));
      }
    } else {
      paymentBody.value = Number(Number(value || totalValue).toFixed(2));
    }

    if (body.creditCard) {
      paymentBody.creditCard = body.creditCard;
    }
    if (body.creditCardHolderInfo) {
      const holderEmailRaw = String(body.creditCardHolderInfo.email || '').trim();
      const holderEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(holderEmailRaw)
        ? holderEmailRaw
        : validEmail;
      let holderPhone = String(body.creditCardHolderInfo.phone || body.creditCardHolderInfo.mobilePhone || '').replace(/\D/g, '');
      if ((holderPhone.length === 12 || holderPhone.length === 13) && holderPhone.startsWith('55')) {
        holderPhone = holderPhone.slice(2);
      }
      if (holderPhone.length !== 10 && holderPhone.length !== 11) {
        holderPhone = validPhone || '69999999999';
      }
      paymentBody.creditCardHolderInfo = {
        ...body.creditCardHolderInfo,
        email: holderEmail,
        phone: holderPhone,
        mobilePhone: holderPhone,
      };
    }

    let supabaseAdminForLock: ReturnType<typeof createClient> | null = null;
    let lockedPaymentRowId: string | null = null;

    if ((billingType === 'CREDIT_CARD' || billingType === 'DEBIT_CARD') && orderId) {
      if (isUuid) {
        try {
          supabaseAdminForLock = createClient(
            Deno.env.get('SUPABASE_URL') || '',
            Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
          );

          const { data: orderRow } = await supabaseAdminForLock
            .from('orders')
            .select('status, payment_id')
            .eq('id', orderId)
            .maybeSingle();

          if (orderRow && (orderRow.status === 'paid' || orderRow.status === 'confirmed')) {
            return new Response(JSON.stringify({
              success: true,
              duplicatePrevented: true,
              data: {
                paymentId: orderRow.payment_id || null,
                invoiceUrl: null,
                status: 'CONFIRMED',
                isPaid: true,
                pix: null,
              },
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
          }

          const { data: recentPayments } = await supabaseAdminForLock
            .from('payments')
            .select('id, status, external_id, payment_url, created_at')
            .eq('order_id', orderId)
            .eq('metodo', billingType)
            .order('created_at', { ascending: false })
            .limit(5);

          const paidRow = (recentPayments || []).find((p: any) => p.status === 'paid');
          if (paidRow) {
            return new Response(JSON.stringify({
              success: true,
              duplicatePrevented: true,
              data: {
                paymentId: paidRow.external_id,
                invoiceUrl: paidRow.payment_url,
                status: 'CONFIRMED',
                isPaid: true,
                pix: null,
              },
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
          }

          const nowMs = Date.now();
          const inFlightRow = (recentPayments || []).find(
            (p: any) =>
              p.status === 'pending' &&
              p.created_at &&
              nowMs - new Date(p.created_at).getTime() < 45000
          );
          if (inFlightRow) {
            throw new Error('Pagamento já está sendo processado. Aguarde alguns segundos antes de tentar novamente.');
          }

          // Cria trava imediata antes de chamar o Asaas para impedir cliques duplos simultâneos
          const { data: lockInserted } = await supabaseAdminForLock
            .from('payments')
            .insert({
              order_id: orderId,
              gateway: 'asaas',
              metodo: billingType,
              status: 'pending',
            })
            .select('id')
            .single();
          if (lockInserted?.id) {
            lockedPaymentRowId = lockInserted.id;
          }
        } catch (lockErr: any) {
          if (lockErr?.message?.includes('já está sendo processado')) {
            throw lockErr;
          }
          console.warn('Aviso ao verificar trava de pagamento:', lockErr);
        }
      }

      try {
        const existingReq = await fetch(
          `${ASAAS_URL}/payments?customer=${asaasCustomerId}&externalReference=${encodeURIComponent(String(orderId))}&limit=20`,
          { headers: { access_token: ASAAS_API_KEY } }
        );
        if (existingReq.ok) {
          const existingJson = await existingReq.json();
          const alreadyPaid = (existingJson?.data || []).find(
            (p: any) => p.status === 'CONFIRMED' || p.status === 'RECEIVED'
          );
          if (alreadyPaid) {
            if (supabaseAdminForLock && lockedPaymentRowId) {
              await supabaseAdminForLock.from('payments').delete().eq('id', lockedPaymentRowId);
            }
            return new Response(JSON.stringify({
              success: true,
              duplicatePrevented: true,
              data: {
                paymentId: alreadyPaid.id,
                invoiceUrl: alreadyPaid.invoiceUrl,
                status: alreadyPaid.status,
                isPaid: true,
                pix: null,
              },
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
          }
        }
      } catch (e) {
        console.warn('Erro ao verificar cobrança duplicada no Asaas:', e);
      }
    }

    const paymentReq = await fetch(`${ASAAS_URL}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'access_token': ASAAS_API_KEY },
      body: JSON.stringify(paymentBody)
    });

    const paymentData = await paymentReq.json();
    if (!paymentReq.ok) {
      if (supabaseAdminForLock && lockedPaymentRowId) {
        try {
          await supabaseAdminForLock
            .from('payments')
            .update({ status: 'failed' })
            .eq('id', lockedPaymentRowId);
        } catch (_) {}
      }
      throw new Error(`Asaas (Cobrança): ${paymentData.errors?.[0]?.description || 'Erro ao gerar cobrança'}`);
    }

    // 5. Dados do PIX (Se for PIX)
    let pixData = null;
    if (billingType === 'PIX') {
      const pixReq = await fetch(`${ASAAS_URL}/payments/${paymentData.id}/pixQrCode`, {
        headers: { 'access_token': ASAAS_API_KEY }
      });
      pixData = await pixReq.json();
    }

    const isPaid = paymentData.status === 'CONFIRMED' || paymentData.status === 'RECEIVED';

    // 6. Registro no Supabase (Opcional - apenas para pedidos com UUID)
    if (isUuid) {
      try {
        const supabaseAdmin = supabaseAdminForLock || createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
        if (lockedPaymentRowId) {
          await supabaseAdmin
            .from('payments')
            .update({
              status: isPaid ? 'paid' : 'pending',
              external_id: paymentData.id,
              payment_url: paymentData.invoiceUrl,
            })
            .eq('id', lockedPaymentRowId);
        } else {
          await supabaseAdmin.from('payments').insert({
              order_id: orderId,
              gateway: 'asaas',
              metodo: billingType,
              status: isPaid ? 'paid' : 'pending',
              external_id: paymentData.id,
              payment_url: paymentData.invoiceUrl
          });
        }

        if (isPaid) {
          await supabaseAdmin.from('orders').update({
            status: 'paid',
            payment_id: paymentData.id,
            updated_at: new Date().toISOString()
          }).eq('id', orderId);
        }
      } catch (e) { console.warn('Erro ao salvar log de pagamento:', e); }
    }

    return new Response(JSON.stringify({
      success: true,
      data: {
        paymentId: paymentData.id,
        invoiceUrl: paymentData.invoiceUrl,
        status: paymentData.status,
        isPaid,
        pix: pixData ? { encodedImage: pixData.encodedImage, payload: pixData.payload } : null
      }
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });

  } catch (err: any) {
    console.error('[create-payment] Error:', err);
    return new Response(JSON.stringify({ success: false, error: err.message }), { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
        status: 400 
    });
  }
})
