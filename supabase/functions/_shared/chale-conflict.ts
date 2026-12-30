// Helper compartilhado para resolver conflitos de pagamento simultâneo em chalés.
// Se dois clientes pagarem para o mesmo chalé na mesma data, a segunda reserva paga
// é transferida automaticamente para o próximo chalé livre da mesma categoria.

const ALVENARIA_IDS = [1, 2, 3, 4, 5, 6];
const HARMONIA_IDS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

function parseMeta(raw: any): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' ? raw : {};
}

function datesOverlap(inA: string, outA: string, inB: string, outB: string): boolean {
  if (!inA || !inB) return false;
  const aOut = outA && outA > inA ? outA : inA;
  const bOut = outB && outB > inB ? outB : inB;
  if (inA === aOut && inB === bOut) return inA === inB;
  if (inA === aOut) return inA >= inB && inA < bOut;
  if (inB === bOut) return inB >= inA && inB < aOut;
  return inA < bOut && aOut > inB;
}

function enumerateStayNights(inStr: string, outStr: string): string[] {
  const nights: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inStr)) return nights;
  const start = new Date(`${inStr}T12:00:00Z`);
  const end = /^\d{4}-\d{2}-\d{2}$/.test(outStr) && outStr > inStr
    ? new Date(`${outStr}T12:00:00Z`)
    : new Date(start.getTime() + 86_400_000);
  let cur = start;
  let guard = 0;
  while (cur < end && guard < 31) {
    nights.push(cur.toISOString().split('T')[0]);
    cur = new Date(cur.getTime() + 86_400_000);
    guard += 1;
  }
  return nights;
}

function extractUnitIds(meta: Record<string, any>): number[] {
  if (Array.isArray(meta.chale_ids) && meta.chale_ids.length > 0) {
    return meta.chale_ids.map(Number).filter((n: number) => !isNaN(n) && n > 0);
  }
  if (meta.chale_id) {
    const n = Number(meta.chale_id);
    return !isNaN(n) && n > 0 ? [n] : [];
  }
  return [];
}

export async function resolveChalePaymentConflict(
  supabaseAdmin: any,
  paidOrderId: string
): Promise<{ reallocated: boolean; details?: string }> {
  if (!supabaseAdmin || !paidOrderId) return { reallocated: false };

  try {
    const { data: targetOrder, error: orderErr } = await supabaseAdmin
      .from('orders')
      .select('id, visit_date, notes, updated_at, order_items(id, product_id, product_name, metadata)')
      .eq('id', paidOrderId)
      .maybeSingle();

    if (orderErr || !targetOrder || !Array.isArray(targetOrder.order_items)) {
      return { reallocated: false };
    }

    const chaleItems = targetOrder.order_items.filter((item: any) => {
      const txt = `${item.product_name || ''} ${item.product_id || ''}`.toLowerCase();
      const meta = parseMeta(item.metadata);
      return txt.includes('chal') || Boolean(meta.chale_id) || (Array.isArray(meta.chale_ids) && meta.chale_ids.length > 0);
    });

    if (chaleItems.length === 0) return { reallocated: false };

    // Carregar configurações de bloqueio / indisponibilidade e pedidos pagos concorrentes
    const [{ data: settingsRows }, { data: paidOrders }] = await Promise.all([
      supabaseAdmin
        .from('site_settings')
        .select('key, value')
        .in('key', ['disabled_chale_ids', 'indeterminate_occupied_chale_ids', 'chale_blocked_dates_v1', 'harmonia_chales_owners_v1']),
      supabaseAdmin
        .from('orders')
        .select('id, status, visit_date, updated_at, order_items(id, product_id, product_name, metadata)')
        .in('status', ['paid', 'confirmed', 'checked-in']),
    ]);

    const settingsMap = new Map<string, any>();
    for (const row of settingsRows || []) {
      settingsMap.set(row.key, row.value);
    }

    const disabledIds = new Set<number>(
      Array.isArray(settingsMap.get('disabled_chale_ids'))
        ? settingsMap.get('disabled_chale_ids').map(Number)
        : []
    );
    const indeterminateIds = new Set<number>(
      Array.isArray(settingsMap.get('indeterminate_occupied_chale_ids'))
        ? settingsMap.get('indeterminate_occupied_chale_ids').map(Number)
        : [6]
    );
    const blockedDatesMap: Record<string, string[]> = settingsMap.get('chale_blocked_dates_v1') || {};
    const harmoniaOwners: any[] = Array.isArray(settingsMap.get('harmonia_chales_owners_v1'))
      ? settingsMap.get('harmonia_chales_owners_v1')
      : [];
    const rentableHarmoniaIds = new Set<number>(
      harmoniaOwners
        .filter((o: any) => o?.status === 'OWNED' && o?.allowThirdPartyRentals === true)
        .map((o: any) => (Number(o.chaleId) >= 1 && Number(o.chaleId) <= 12 ? Number(o.chaleId) + 6 : Number(o.chaleId)))
    );

    // Mapear todas as ocupações já pagas de OUTROS pedidos
    const otherOccupied: Array<{ unitId: number; checkIn: string; checkOut: string; orderId: string }> = [];
    for (const o of paidOrders || []) {
      if (!o || o.id === paidOrderId) continue;
      for (const it of o.order_items || []) {
        const txt = `${it.product_name || ''} ${it.product_id || ''}`.toLowerCase();
        const meta = parseMeta(it.metadata);
        if (!txt.includes('chal') && !meta.chale_id && !Array.isArray(meta.chale_ids)) continue;
        const units = extractUnitIds(meta);
        const cIn = String(meta.check_in_date || o.visit_date || '').split('T')[0];
        const cOut = String(meta.check_out_date || cIn).split('T')[0];
        if (!cIn) continue;
        for (const u of units) {
          otherOccupied.push({ unitId: u, checkIn: cIn, checkOut: cOut, orderId: o.id });
        }
      }
    }

    const isUnitFree = (candidateId: number, checkIn: string, checkOut: string): boolean => {
      if (disabledIds.has(candidateId) || indeterminateIds.has(candidateId)) return false;
      const ownedEntry = harmoniaOwners.find(
        (o: any) => (Number(o.chaleId) >= 1 && Number(o.chaleId) <= 12 ? Number(o.chaleId) + 6 : Number(o.chaleId)) === candidateId
      );
      if (candidateId >= 7 && ownedEntry?.status === 'OWNED' && !rentableHarmoniaIds.has(candidateId)) return false;

      const blockedDates = Array.isArray(blockedDatesMap[String(candidateId)]) ? blockedDatesMap[String(candidateId)] : [];
      const nights = enumerateStayNights(checkIn, checkOut);
      if (nights.some((n) => blockedDates.includes(n))) return false;

      const hasPaidConflict = otherOccupied.some(
        (occ) => occ.unitId === candidateId && datesOverlap(checkIn, checkOut, occ.checkIn, occ.checkOut)
      );
      return !hasPaidConflict;
    };

    const reallocationLogs: string[] = [];
    let anyReallocated = false;

    for (const item of chaleItems) {
      const meta = parseMeta(item.metadata);
      const unitIds = extractUnitIds(meta);
      const checkIn = String(meta.check_in_date || targetOrder.visit_date || '').split('T')[0];
      const checkOut = String(meta.check_out_date || checkIn).split('T')[0];
      if (!checkIn || unitIds.length === 0) continue;

      const nextUnitIds: number[] = [];
      let itemChanged = false;
      const movedFrom: Array<{ from: number; to: number }> = [];

      for (const uid of unitIds) {
        const hasConflict = otherOccupied.some(
          (occ) => occ.unitId === uid && datesOverlap(checkIn, checkOut, occ.checkIn, occ.checkOut)
        );
        if (!hasConflict) {
          nextUnitIds.push(uid);
          continue;
        }

        const pool = uid <= 6 ? ALVENARIA_IDS : HARMONIA_IDS;
        const orderedCandidates = [
          ...pool.filter((c) => c > uid),
          ...pool.filter((c) => c < uid),
        ];

        const nextFree = orderedCandidates.find(
          (c) => !nextUnitIds.includes(c) && isUnitFree(c, checkIn, checkOut)
        );

        if (nextFree) {
          nextUnitIds.push(nextFree);
          itemChanged = true;
          anyReallocated = true;
          movedFrom.push({ from: uid, to: nextFree });
          // Marca o novo chalé como ocupado para não colidir dentro do mesmo pedido
          otherOccupied.push({ unitId: nextFree, checkIn, checkOut, orderId: paidOrderId });
          reallocationLogs.push(
            `Chalé ${String(uid).padStart(2, '0')} → Chalé ${String(nextFree).padStart(2, '0')}`
          );
        } else {
          nextUnitIds.push(uid);
          reallocationLogs.push(
            `CONFLITO no Chalé ${String(uid).padStart(2, '0')} (sem unidade livre equivalente)`
          );
        }
      }

      if (itemChanged) {
        const nextChaleKids = { ...(meta.chale_kids || {}) };
        const nextChaleOcc = { ...(meta.chale_occupancies || {}) };
        for (const m of movedFrom) {
          const fromK = String(m.from);
          const toK = String(m.to);
          if (fromK in nextChaleKids) {
            nextChaleKids[toK] = nextChaleKids[fromK];
            delete nextChaleKids[fromK];
          }
          if (fromK in nextChaleOcc) {
            nextChaleOcc[toK] = nextChaleOcc[fromK];
            delete nextChaleOcc[fromK];
          }
        }

        const updatedMeta: Record<string, any> = {
          ...meta,
          chale_id: nextUnitIds[0],
          chale_ids: nextUnitIds,
          chale_kids: nextChaleKids,
          chale_occupancies: nextChaleOcc,
          reallocated_from: movedFrom,
          reallocated_at: new Date().toISOString(),
        };

        if (Array.isArray(meta.chale_allocations)) {
          updatedMeta.chale_allocations = meta.chale_allocations.map((alloc: any) => {
            const match = movedFrom.find((m) => Number(alloc?.chaleId) === m.from);
            return match ? { ...alloc, chaleId: match.to } : alloc;
          });
        }

        const replaceChaleLabel = (raw: string) => {
          let res = raw;
          for (const m of movedFrom) {
            const fromPad = String(m.from).padStart(2, '0');
            const toPad = String(m.to).padStart(2, '0');
            res = res.replace(
              new RegExp(`Chal[eé]\\s*0?${m.from}\\b`, 'gi'),
              `Chalé ${toPad}`
            );
            if (res === raw) {
              res = res.replace(fromPad, toPad);
            }
          }
          return res;
        };

        const updatedName = item.product_name ? replaceChaleLabel(String(item.product_name)) : item.product_name;
        const updatedProductId = item.product_id ? replaceChaleLabel(String(item.product_id)) : item.product_id;

        await supabaseAdmin
          .from('order_items')
          .update({
            metadata: updatedMeta,
            product_name: updatedName,
            product_id: updatedProductId,
          })
          .eq('id', item.id);
      }
    }

    if (reallocationLogs.length > 0) {
      const noteLine = `[AUTO-REALOCAÇÃO ${new Date().toISOString().slice(0, 16).replace('T', ' ')}]: ${reallocationLogs.join('; ')}`;
      const nextNotes = targetOrder.notes ? `${targetOrder.notes}\n${noteLine}` : noteLine;
      await supabaseAdmin
        .from('orders')
        .update({ notes: nextNotes, updated_at: new Date().toISOString() })
        .eq('id', paidOrderId);

      console.log(`[chale-conflict] Order ${paidOrderId}: ${reallocationLogs.join('; ')}`);
    }

    return { reallocated: anyReallocated, details: reallocationLogs.join('; ') };
  } catch (err) {
    console.warn('[chale-conflict] Non-fatal error:', err);
    return { reallocated: false };
  }
}
