import React, { useState, useMemo, useEffect } from 'react';
import {
  format,
  parseISO,
  isWithinInterval,
  startOfDay,
  endOfDay,
  subDays,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
} from 'date-fns';
import {
  FileSpreadsheet,
  ShoppingBag,
  DollarSign,
  Filter,
  Clock,
  TrendingUp,
  Tags,
  Users,
  Layers,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatCurrency } from '@/lib/booking-types';
import { exportMultiSheetExcel } from '@/utils/export-utils';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

interface AdminRelatoriosTabProps {
  orders: any[];
}

type ReportScope = 'reservas' | 'associados' | 'ambos';

interface ReportLineItem {
  source: 'RESERVA' | 'ASSOCIADO';
  orderId: string;
  confirmationCode: string;
  orderDate: string; // ISO or yyyy-MM-dd
  visitDate: string; // yyyy-MM-dd
  customerName: string;
  customerPhone: string;
  customerCpf: string;
  productId: string;
  productName: string;
  category: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  orderStatus: string;
  paymentMethod: string;
}

const getProductCategory = (productName: string, productId: string): string => {
  const name = `${productName} ${productId}`.toLowerCase();
  if (name.includes('chalé') || name.includes('chale') || name.includes('hospedagem')) return 'Chalé / Hospedagem';
  if (name.includes('camping') || name.includes('motorhome') || name.includes('barraca')) return 'Camping & Motorhome';
  if (name.includes('quiosque')) return 'Quiosque';
  if (name.includes('quadriciclo') || name.includes('quad')) return 'Quadriciclo';
  if (name.includes('pesca') || name.includes('futebol') || name.includes('sabao') || name.includes('sabão') || name.includes('tirolesa') || name.includes('caiaque') || name.includes('boia')) {
    return 'Diversões / Extras';
  }
  if (
    name.includes('adulto') ||
    name.includes('solidario') ||
    name.includes('solidário') ||
    name.includes('professor') ||
    name.includes('estudante') ||
    name.includes('meia') ||
    name.includes('servidor') ||
    name.includes('assinante') ||
    name.includes('crianca') ||
    name.includes('criança') ||
    name.includes('idoso') ||
    name.includes('pcd') ||
    name.includes('tea') ||
    name.includes('aniversariante') ||
    name.includes('entrada') ||
    name.includes('kids') ||
    name.includes('ingresso') ||
    name.includes('day use') ||
    name.includes('day-use') ||
    name.includes('pulseira') ||
    name.includes('vital') ||
    name.includes('inclus')
  ) {
    return 'Entrada / Ingresso';
  }
  return 'Outros';
};

const normalizeProductName = (productName: string, productId: string, unitPrice?: number): string => {
  const rawName = (productName || productId || '').trim();
  const lower = rawName.toLowerCase();
  const price = unitPrice !== undefined ? Number(unitPrice) : -1;

  if (lower.includes('chalé') || lower.includes('chale') || lower.includes('hospedagem')) {
    return rawName.replace(/\s+/g, ' ').trim();
  }

  if (lower.includes('camping') || lower.includes('motorhome')) {
    if (lower.includes('motorhome')) return 'Motorhome Park';
    return 'Camping (Barraca Própria)';
  }

  if (lower.includes('quiosque')) {
    const match = lower.match(/quiosque\D*(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      return `QUIOSQUE - ${String(num).padStart(2, '0')}`;
    }
    if (lower.includes('grande') || lower.includes('maior')) return 'Quiosque Grande';
    if (lower.includes('médio') || lower.includes('medio') || lower.includes('menor')) return 'Quiosque Médio';
    if (lower.includes('familiar')) return 'Quiosque Familiar';
    return rawName;
  }

  if (lower.includes('quadriciclo') || lower.includes('quad')) {
    if (lower.includes('adult') && (lower.includes('crian') || lower.includes('kids'))) {
      return 'Quadriciclo Adulto + Criança';
    }
    if (lower.includes('dupla') || lower.includes('dupl')) return 'Quadriciclo Dupla';
    return 'Quadriciclo Individual';
  }

  if (lower.includes('pesca')) return 'Pesca Esportiva';
  if (lower.includes('futebol') || lower.includes('sabao') || lower.includes('sabão')) return 'Futebol de Sabão';

  if (
    lower.includes('adulto') ||
    lower.includes('solidario') ||
    lower.includes('solidário') ||
    lower.includes('professor') ||
    lower.includes('estudante') ||
    lower.includes('meia') ||
    lower.includes('servidor') ||
    lower.includes('assinante') ||
    lower.includes('crianca') ||
    lower.includes('criança') ||
    lower.includes('idoso') ||
    lower.includes('pcd') ||
    lower.includes('tea') ||
    lower.includes('aniversariante') ||
    lower.includes('entrada') ||
    lower.includes('kids') ||
    lower.includes('ingresso') ||
    lower.includes('day use') ||
    lower.includes('day-use') ||
    lower.includes('pulseira') ||
    lower.includes('vital') ||
    lower.includes('inclus')
  ) {
    if (lower.includes('solidar') || (lower.includes('adulto') && price === 25)) return 'Ingresso Solidário';
    if (lower.includes('crian') || lower.includes('kids')) return 'Ingresso Criança';
    if (lower.includes('idoso') || lower.includes('vital')) return 'Ingresso Idoso';
    if (lower.includes('pcd') || lower.includes('tea') || lower.includes('inclus')) return 'Ingresso PCD / TEA';
    if (lower.includes('estudant') || lower.includes('meia') || lower.includes('profess') || lower.includes('servidor') || price === 25) return 'Ingresso Meia / Estudante';
    if (lower.includes('assinant') || price === 0) return 'Ingresso Lessa Club (Assinante)';
    if (lower.includes('aniversar')) return 'Ingresso Aniversariante';
    return 'Ingresso Adulto';
  }

  return rawName || 'Produto Geral';
};

const safeParseDate = (value?: string | null): Date | null => {
  if (!value) return null;
  try {
    const clean = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      const d = parseISO(`${clean}T12:00:00`);
      return isNaN(d.getTime()) ? null : d;
    }
    const d = parseISO(clean);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
};

const safeFormatDateBR = (value?: string | null): string => {
  const d = safeParseDate(value);
  return d ? format(d, 'dd/MM/yyyy') : '—';
};

const MONTHS = [
  { value: '01', label: 'Janeiro' },
  { value: '02', label: 'Fevereiro' },
  { value: '03', label: 'Março' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Maio' },
  { value: '06', label: 'Junho' },
  { value: '07', label: 'Julho' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Setembro' },
  { value: '10', label: 'Outubro' },
  { value: '11', label: 'Novembro' },
  { value: '12', label: 'Dezembro' },
];

const ALL_CATEGORIES = [
  'Entrada / Ingresso',
  'Chalé / Hospedagem',
  'Quiosque',
  'Quadriciclo',
  'Camping & Motorhome',
  'Diversões / Extras',
  'Associados (Lessa Club)',
  'Outros',
];

export function AdminRelatoriosTab({ orders = [] }: AdminRelatoriosTabProps) {
  const [reportScope, setReportScope] = useState<ReportScope>('ambos');
  const [dateBasis, setDateBasis] = useState<'compra' | 'visita'>('compra');
  const [statusFilter, setStatusFilter] = useState<'paid_only' | 'all' | 'pending' | 'cancelled'>('paid_only');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [productFilter, setProductFilter] = useState<string>('all');

  // Períodos
  const [periodType, setPeriodType] = useState<'shortcuts' | 'specific_month' | 'custom'>('shortcuts');
  const [shortcutPeriod, setShortcutPeriod] = useState<string>('este_mes');

  const currentYearStr = new Date().getFullYear().toString();
  const [selectedMonth, setSelectedMonth] = useState<string>(format(new Date(), 'MM'));
  const [selectedYear, setSelectedYear] = useState<string>(currentYearStr);

  const [customStartStr, setCustomStartStr] = useState<string>(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [customEndStr, setCustomEndStr] = useState<string>(format(new Date(), 'yyyy-MM-dd'));

  // Carregamento paginado de associados (`public.club_records`) em lotes de 1.000 linhas
  const [clubRecords, setClubRecords] = useState<any[]>([]);
  const [loadingClub, setLoadingClub] = useState<boolean>(false);

  const loadClubRecords = async () => {
    setLoadingClub(true);
    try {
      const collected: any[] = [];
      for (let from = 0; from < 50000; from += 1000) {
        const { data, error } = await (supabase as any)
          .from('club_records')
          .select('subscription_code, holder_name, holder_cpf, status, payload')
          .order('subscription_code', { ascending: true })
          .range(from, from + 999);
        if (error || !Array.isArray(data) || data.length === 0) break;
        collected.push(...data);
        if (data.length < 1000) break;
      }
      setClubRecords(collected);
    } catch (err) {
      console.error('Erro ao carregar associados para relatórios:', err);
    } finally {
      setLoadingClub(false);
    }
  };

  useEffect(() => {
    void loadClubRecords();
  }, []);

  // Calcular intervalo de datas
  const dateRange = useMemo(() => {
    const now = new Date();
    let start = startOfDay(now);
    let end = endOfDay(now);

    if (periodType === 'shortcuts') {
      if (shortcutPeriod === 'hoje') {
        start = startOfDay(now);
        end = endOfDay(now);
      } else if (shortcutPeriod === 'ontem') {
        const yesterday = subDays(now, 1);
        start = startOfDay(yesterday);
        end = endOfDay(yesterday);
      } else if (shortcutPeriod === 'ultimos_7') {
        start = startOfDay(subDays(now, 6));
        end = endOfDay(now);
      } else if (shortcutPeriod === 'ultimos_30') {
        start = startOfDay(subDays(now, 29));
        end = endOfDay(now);
      } else if (shortcutPeriod === 'este_mes') {
        start = startOfMonth(now);
        end = endOfMonth(now);
      } else if (shortcutPeriod === 'mes_passado') {
        const firstOfThisMonth = startOfMonth(now);
        const lastMonthDate = subDays(firstOfThisMonth, 5);
        start = startOfMonth(lastMonthDate);
        end = endOfMonth(lastMonthDate);
      } else if (shortcutPeriod === 'este_ano') {
        start = startOfYear(now);
        end = endOfYear(now);
      } else if (shortcutPeriod === 'todo_periodo') {
        start = new Date('2020-01-01T00:00:00');
        end = new Date('2035-12-31T23:59:59');
      }
    } else if (periodType === 'specific_month') {
      const parsed = safeParseDate(`${selectedYear}-${selectedMonth}-01`);
      start = startOfMonth(parsed || now);
      end = endOfMonth(parsed || now);
    } else {
      const s = safeParseDate(customStartStr);
      const e = safeParseDate(customEndStr);
      start = startOfDay(s || now);
      end = endOfDay(e || now);
      if (end < start) {
        const tmp = start;
        start = startOfDay(end);
        end = endOfDay(tmp);
      }
    }

    return { start, end };
  }, [periodType, shortcutPeriod, selectedMonth, selectedYear, customStartStr, customEndStr]);

  // Base completa de lançamentos (antes dos filtros de categoria/produto) para alimentar o filtro dinâmico de produtos
  const allBaseItems = useMemo(() => {
    const items: ReportLineItem[] = [];

    // 1. Reservas (orders)
    if (reportScope === 'reservas' || reportScope === 'ambos') {
      orders.forEach((order) => {
        const status = (order.status || '').toLowerCase();
        const isPaid = ['paid', 'pago', 'confirmed', 'confirmado', 'checked-in', 'completed'].includes(status);
        const isPending = ['pending', 'pendente', 'awaiting_payment', 'waiting_local', 'waiting_confirmation'].includes(status);
        const isCancelled = ['cancelled', 'cancelado', 'canceled'].includes(status);

        if (statusFilter === 'paid_only' && !isPaid) return;
        if (statusFilter === 'pending' && !isPending) return;
        if (statusFilter === 'cancelled' && !isCancelled) return;

        const dateToCompareStr = dateBasis === 'compra' ? order.created_at : (order.visit_date || order.created_at);
        const dateToCompare = safeParseDate(dateToCompareStr);
        if (!dateToCompare) return;
        if (!isWithinInterval(dateToCompare, { start: dateRange.start, end: dateRange.end })) return;

        const orderItems = Array.isArray(order.order_items) ? order.order_items : [];
        if (orderItems.length === 0) {
          items.push({
            source: 'RESERVA',
            orderId: order.id,
            confirmationCode: order.confirmation_code || String(order.id || '').slice(0, 8),
            orderDate: order.created_at || order.visit_date || '',
            visitDate: (order.visit_date || order.created_at || '').split('T')[0],
            customerName: order.customer_name || 'Cliente Geral',
            customerPhone: order.customer_phone || order.phone || 'Sem Telefone',
            customerCpf: order.customer_cpf || order.cpf || 'Sem CPF',
            productId: 'Reserva Geral',
            productName: 'Reserva Geral',
            category: 'Outros',
            quantity: 1,
            unitPrice: Number(order.total_amount ?? order.total ?? 0),
            totalPrice: Number(order.total_amount ?? order.total ?? 0),
            orderStatus: order.status || 'pending',
            paymentMethod: order.payments?.[0]?.payment_method || 'PIX',
          });
          return;
        }

        orderItems.forEach((item: any) => {
          const rawProductName = item.product_name || item.product_id || 'Produto Geral';
          const productName = normalizeProductName(rawProductName, item.product_id || '', item.unit_price);
          const category = getProductCategory(rawProductName, item.product_id || '');
          const qty = Number(item.quantity || 1);
          const unit = Number(item.unit_price || 0);

          items.push({
            source: 'RESERVA',
            orderId: order.id,
            confirmationCode: order.confirmation_code || String(order.id || '').slice(0, 8),
            orderDate: order.created_at || order.visit_date || '',
            visitDate: (order.visit_date || order.created_at || '').split('T')[0],
            customerName: order.customer_name || 'Cliente Geral',
            customerPhone: order.customer_phone || order.phone || 'Sem Telefone',
            customerCpf: order.customer_cpf || order.cpf || 'Sem CPF',
            productId: item.product_id || rawProductName,
            productName,
            category,
            quantity: qty,
            unitPrice: unit,
            totalPrice: qty * unit,
            orderStatus: order.status || 'pending',
            paymentMethod: order.payments?.[0]?.payment_method || item.metadata?.payment_method || 'PIX',
          });
        });
      });
    }

    // 2. Associados (Lessa Club - club_records)
    if (reportScope === 'associados' || reportScope === 'ambos') {
      clubRecords.forEach((row) => {
        const sub = row?.payload;
        if (!sub || typeof sub !== 'object') return;
        const planName = String(sub.planName || sub.planType || 'Plano Lessa Club').trim();
        const holderName = String(sub.holderName || row.holder_name || 'Associado').trim();
        const holderPhone = String(sub.holderPhone || 'Sem Telefone');
        const holderCpf = String(sub.holderCpf || row.holder_cpf || 'Sem CPF');
        const subCode = String(sub.subscriptionCode || row.subscription_code || '').trim();
        const invoices = Array.isArray(sub.invoices) ? sub.invoices : [];

        invoices.forEach((inv: any) => {
          const invStatus = String(inv.status || '').toUpperCase();
          const isPaid = invStatus === 'PAID';
          const isPending = invStatus === 'PENDING' || invStatus === 'OVERDUE';
          const isCancelled = invStatus === 'CANCELLED' || invStatus === 'CANCELED';

          if (statusFilter === 'paid_only' && !isPaid) return;
          if (statusFilter === 'pending' && !isPending) return;
          if (statusFilter === 'cancelled' && !isCancelled) return;

          // Para Compra/Recebimento: usa paidAt quando pago, senão dueDate; para Visita/Vencimento: usa dueDate
          const refDateStr =
            dateBasis === 'compra'
              ? (isPaid ? (inv.paidAt || inv.dueDate) : inv.dueDate)
              : (inv.dueDate || inv.paidAt);

          const parsed = safeParseDate(refDateStr);
          if (!parsed) return;
          if (!isWithinInterval(parsed, { start: dateRange.start, end: dateRange.end })) return;

          const amount = Number(inv.amount || 0);
          const dueOnly = String(inv.dueDate || refDateStr || '').split('T')[0];

          items.push({
            source: 'ASSOCIADO',
            orderId: `${subCode || sub.id}_${inv.id || inv.installmentNumber}`,
            confirmationCode: subCode ? `CLUB-${subCode}` : 'CLUB',
            orderDate: inv.paidAt || inv.dueDate || '',
            visitDate: dueOnly,
            customerName: holderName,
            customerPhone: holderPhone,
            customerCpf: holderCpf,
            productId: planName,
            productName: planName,
            category: 'Associados (Lessa Club)',
            quantity: 1,
            unitPrice: amount,
            totalPrice: amount,
            orderStatus: invStatus || 'PENDING',
            paymentMethod: String(inv.paymentMethod || 'PIX'),
          });
        });
      });
    }

    return items.sort((a, b) => String(b.orderDate || '').localeCompare(String(a.orderDate || '')));
  }, [orders, clubRecords, reportScope, dateBasis, statusFilter, dateRange]);

  // Lista dinâmica de produtos disponíveis no escopo e categoria selecionados
  const availableProducts = useMemo(() => {
    const map = new Map<string, string>();
    allBaseItems.forEach((it) => {
      if (categoryFilter === 'all' || it.category === categoryFilter) {
        map.set(it.productName, it.category);
      }
    });
    return Array.from(map.entries())
      .map(([name, category]) => ({ name, category }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [allBaseItems, categoryFilter]);

  // Itens finais após filtros de categoria e produto específico
  const filteredItems = useMemo(() => {
    return allBaseItems.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (productFilter !== 'all' && item.productName !== productFilter) return false;
      return true;
    });
  }, [allBaseItems, categoryFilter, productFilter]);

  // Resumos e métricas
  const totalRevenue = useMemo(
    () => filteredItems.reduce((acc, curr) => acc + curr.totalPrice, 0),
    [filteredItems]
  );

  const revenueReservas = useMemo(
    () => filteredItems.filter((i) => i.source === 'RESERVA').reduce((acc, curr) => acc + curr.totalPrice, 0),
    [filteredItems]
  );

  const revenueAssociados = useMemo(
    () => filteredItems.filter((i) => i.source === 'ASSOCIADO').reduce((acc, curr) => acc + curr.totalPrice, 0),
    [filteredItems]
  );

  const totalItemsSold = useMemo(
    () => filteredItems.reduce((acc, curr) => acc + curr.quantity, 0),
    [filteredItems]
  );

  const totalOrdersCount = useMemo(() => {
    const orderIds = new Set(filteredItems.map((item) => item.orderId));
    return orderIds.size;
  }, [filteredItems]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { qty: number; total: number }>();
    filteredItems.forEach((item) => {
      const cur = map.get(item.category) || { qty: 0, total: 0 };
      cur.qty += item.quantity;
      cur.total += item.totalPrice;
      map.set(item.category, cur);
    });
    return Array.from(map.entries())
      .map(([category, stats]) => ({ category, ...stats }))
      .sort((a, b) => b.total - a.total);
  }, [filteredItems]);

  const topProduct = useMemo(() => {
    if (filteredItems.length === 0) return { name: 'Nenhum', qty: 0 };
    const map = new Map<string, number>();
    filteredItems.forEach((item) => {
      map.set(item.productName, (map.get(item.productName) || 0) + item.quantity);
    });
    let maxName = '';
    let maxQty = 0;
    map.forEach((qty, name) => {
      if (qty > maxQty) {
        maxQty = qty;
        maxName = name;
      }
    });
    return { name: maxName, qty: maxQty };
  }, [filteredItems]);

  // Exportação Excel Multi-Abas
  const handleExcelExport = () => {
    if (filteredItems.length === 0) return;

    const periodStr =
      periodType === 'shortcuts'
        ? shortcutPeriod.replace(/_/g, ' ').toUpperCase()
        : periodType === 'specific_month'
          ? `${MONTHS.find((m) => m.value === selectedMonth)?.label} / ${selectedYear}`
          : `${format(dateRange.start, 'dd/MM/yyyy')} até ${format(dateRange.end, 'dd/MM/yyyy')}`;

    const scopeLabel =
      reportScope === 'reservas'
        ? 'Somente Reservas'
        : reportScope === 'associados'
          ? 'Somente Associados (Lessa Club)'
          : 'Ambos (Reservas + Associados)';

    const summaryData = [
      { 'Métrica Financeira': 'Escopo do Relatório', 'Valor Consolidado': scopeLabel },
      { 'Métrica Financeira': 'Período do Relatório', 'Valor Consolidado': periodStr },
      { 'Métrica Financeira': 'Intervalo Exato', 'Valor Consolidado': `${format(dateRange.start, 'dd/MM/yyyy')} — ${format(dateRange.end, 'dd/MM/yyyy')}` },
      { 'Métrica Financeira': 'Base de Data', 'Valor Consolidado': dateBasis === 'compra' ? 'Data de Compra / Pagamento' : 'Data de Visita / Vencimento' },
      { 'Métrica Financeira': 'Categoria Filtrada', 'Valor Consolidado': categoryFilter === 'all' ? 'Todas as Categorias' : categoryFilter },
      { 'Métrica Financeira': 'Produto / Plano Filtrado', 'Valor Consolidado': productFilter === 'all' ? 'Todos' : productFilter },
      { 'Métrica Financeira': 'Status', 'Valor Consolidado': statusFilter === 'paid_only' ? 'Apenas Confirmados/Pagos' : statusFilter === 'all' ? 'Todos os Status' : statusFilter === 'pending' ? 'Apenas Pendentes' : 'Apenas Cancelados' },
      { 'Métrica Financeira': 'Faturamento Total', 'Valor Consolidado': formatCurrency(totalRevenue) },
      { 'Métrica Financeira': 'Subtotal — Reservas', 'Valor Consolidado': formatCurrency(revenueReservas) },
      { 'Métrica Financeira': 'Subtotal — Associados (Lessa Club)', 'Valor Consolidado': formatCurrency(revenueAssociados) },
      { 'Métrica Financeira': 'Pedidos / Parcelas', 'Valor Consolidado': totalOrdersCount },
      { 'Métrica Financeira': 'Itens Totais', 'Valor Consolidado': `${totalItemsSold} unidades` },
      { 'Métrica Financeira': 'Destaque de Vendas', 'Valor Consolidado': `${topProduct.name} (${topProduct.qty} un)` },
      { 'Métrica Financeira': 'Data de Emissão', 'Valor Consolidado': format(new Date(), 'dd/MM/yyyy HH:mm:ss') },
    ];

    const categoryRows = categoryBreakdown.map((c) => ({
      'Categoria': c.category,
      'Quantidade': c.qty,
      'Faturamento Total (R$)': Number(c.total.toFixed(2)),
    }));

    const productMap = new Map<string, { category: string; source: string; qty: number; total: number }>();
    filteredItems.forEach((it) => {
      const key = `${it.source}::${it.productName}`;
      const cur = productMap.get(key) || { category: it.category, source: it.source, qty: 0, total: 0 };
      cur.qty += it.quantity;
      cur.total += it.totalPrice;
      productMap.set(key, cur);
    });
    const productRows = Array.from(productMap.entries())
      .map(([k, v]) => ({
        'Origem': v.source,
        'Categoria': v.category,
        'Produto / Plano': k.split('::')[1],
        'Quantidade': v.qty,
        'Faturamento Total (R$)': Number(v.total.toFixed(2)),
      }))
      .sort((a, b) => b['Faturamento Total (R$)'] - a['Faturamento Total (R$)']);

    const detailedData = filteredItems.map((item, index) => ({
      'Nº': index + 1,
      'Origem': item.source,
      'Código': item.confirmationCode,
      'Data Compra/Pgto': safeFormatDateBR(item.orderDate),
      'Data Visita/Venc.': safeFormatDateBR(item.visitDate),
      'Cliente / Associado': item.customerName,
      'Telefone': item.customerPhone,
      'CPF': item.customerCpf,
      'Categoria': item.category,
      'Produto / Plano': item.productName,
      'Qtd': item.quantity,
      'Valor Unitário': Number(item.unitPrice.toFixed(2)),
      'Valor Total': Number(item.totalPrice.toFixed(2)),
      'Status': item.orderStatus.toUpperCase(),
      'Forma de Pagamento': item.paymentMethod.toUpperCase(),
    }));

    const sheets = [
      { name: 'Resumo Geral', data: summaryData },
      { name: 'Por Categoria', data: categoryRows },
      { name: 'Por Produto e Plano', data: productRows },
      { name: 'Lancamentos Detalhados', data: detailedData },
    ];

    const fileName = `relatorio_${reportScope}_lessa_${format(new Date(), 'yyyy-MM-dd')}`;
    exportMultiSheetExcel(sheets, fileName);
  };

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-[2.5rem] p-5 md:p-9 shadow-2xl border-2 border-emerald-100/50 animate-in fade-in duration-500 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-emerald-50 pb-5">
        <div>
          <h2 className="text-2xl md:text-3xl font-black text-emerald-950 tracking-tight">
            Filtros & Relatórios Financeiros
          </h2>
          <p className="text-emerald-600 font-bold text-xs uppercase tracking-widest mt-1">
            Relatórios de Reservas, Associados (Lessa Club) ou Consolidado com período livre
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            type="button"
            variant="outline"
            onClick={loadClubRecords}
            disabled={loadingClub}
            className="rounded-xl border-emerald-200 text-emerald-900 font-bold h-11 px-4 text-xs"
          >
            {loadingClub ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <RefreshCw className="w-4 h-4 mr-1.5" />}
            Atualizar Associados ({clubRecords.length})
          </Button>
          <Button
            onClick={handleExcelExport}
            disabled={filteredItems.length === 0}
            className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black h-11 px-6 shadow-lg border-2 border-emerald-700/80 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-5 h-5 text-white" />
            EXPORTAR PARA EXCEL
          </Button>
        </div>
      </div>

      {/* Seletor de Escopo: Reservas | Associados | Ambos */}
      <div className="bg-emerald-950/5 border border-emerald-200/70 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-800 shrink-0" />
          <span className="text-xs font-black uppercase tracking-wider text-emerald-950">
            Origem do Relatório:
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setReportScope('reservas');
              if (categoryFilter === 'Associados (Lessa Club)') setCategoryFilter('all');
              setProductFilter('all');
            }}
            className={cn(
              'px-3 sm:px-4 py-2 rounded-xl text-[11px] font-black uppercase transition-all cursor-pointer flex items-center justify-center gap-1.5',
              reportScope === 'reservas'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'bg-white text-slate-600 hover:text-emerald-900 border border-emerald-100'
            )}
          >
            <ShoppingBag className="w-3.5 h-3.5" /> Reservas
          </button>
          <button
            type="button"
            onClick={() => {
              setReportScope('associados');
              setCategoryFilter('all');
              setProductFilter('all');
            }}
            className={cn(
              'px-3 sm:px-4 py-2 rounded-xl text-[11px] font-black uppercase transition-all cursor-pointer flex items-center justify-center gap-1.5',
              reportScope === 'associados'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'bg-white text-slate-600 hover:text-emerald-900 border border-emerald-100'
            )}
          >
            <Users className="w-3.5 h-3.5" /> Associados
          </button>
          <button
            type="button"
            onClick={() => {
              setReportScope('ambos');
              setProductFilter('all');
            }}
            className={cn(
              'px-3 sm:px-4 py-2 rounded-xl text-[11px] font-black uppercase transition-all cursor-pointer flex items-center justify-center gap-1.5',
              reportScope === 'ambos'
                ? 'bg-emerald-950 text-amber-400 shadow-md'
                : 'bg-white text-slate-600 hover:text-emerald-900 border border-emerald-100'
            )}
          >
            <Layers className="w-3.5 h-3.5" /> Ambos
          </button>
        </div>
      </div>

      {/* Filter Matrix Card */}
      <div className="bg-emerald-50/25 rounded-3xl p-5 md:p-7 border border-emerald-100/70 grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Base de Data & Status */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">
              Basear Filtro de Data em
            </Label>
            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setDateBasis('compra')}
                className={cn(
                  'py-2 px-3 text-[10px] font-black uppercase rounded-lg transition-all cursor-pointer',
                  dateBasis === 'compra' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                )}
              >
                {reportScope === 'associados' ? 'Pagamento' : 'Compra / Pgto'}
              </button>
              <button
                type="button"
                onClick={() => setDateBasis('visita')}
                className={cn(
                  'py-2 px-3 text-[10px] font-black uppercase rounded-lg transition-all cursor-pointer',
                  dateBasis === 'visita' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                )}
              >
                {reportScope === 'associados' ? 'Vencimento' : 'Visita / Venc.'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">Status</Label>
            <Select value={statusFilter} onValueChange={(val: any) => setStatusFilter(val)}>
              <SelectTrigger className="rounded-xl border-emerald-100 bg-white h-11 text-xs font-bold text-emerald-950">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-emerald-100">
                <SelectItem value="paid_only" className="text-xs font-bold">Apenas Confirmados / Pagos</SelectItem>
                <SelectItem value="all" className="text-xs font-bold">Todos os Status</SelectItem>
                <SelectItem value="pending" className="text-xs font-bold text-amber-600">Apenas Pendentes / Em Aberto</SelectItem>
                <SelectItem value="cancelled" className="text-xs font-bold text-red-500">Apenas Cancelados</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Categoria & Produto Específico */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">Categoria</Label>
            <Select
              value={categoryFilter}
              onValueChange={(val) => {
                setCategoryFilter(val);
                setProductFilter('all');
              }}
            >
              <SelectTrigger className="rounded-xl border-emerald-100 bg-white h-11 text-xs font-bold text-emerald-950">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-emerald-100">
                <SelectItem value="all" className="text-xs font-bold">Todas as Categorias</SelectItem>
                {ALL_CATEGORIES.filter((cat) =>
                  reportScope === 'reservas'
                    ? cat !== 'Associados (Lessa Club)'
                    : reportScope === 'associados'
                      ? cat === 'Associados (Lessa Club)'
                      : true
                ).map((cat) => (
                  <SelectItem key={cat} value={cat} className="text-xs font-bold">
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">
              Produto / Plano Específico ({availableProducts.length})
            </Label>
            <Select value={productFilter} onValueChange={(val) => setProductFilter(val)}>
              <SelectTrigger className="rounded-xl border-emerald-100 bg-white h-11 text-xs font-bold text-emerald-950">
                <SelectValue placeholder="Todos os Produtos" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-emerald-100 max-h-[300px]">
                <SelectItem value="all" className="text-xs font-bold">Todos os Produtos / Planos</SelectItem>
                {availableProducts.map((prod) => (
                  <SelectItem key={prod.name} value={prod.name} className="text-xs font-bold">
                    {prod.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Tipo de Período & Período Livre */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">Tipo de Período</Label>
            <Select value={periodType} onValueChange={(val: any) => setPeriodType(val)}>
              <SelectTrigger className="rounded-xl border-emerald-100 bg-white h-11 text-xs font-bold text-emerald-950">
                <SelectValue placeholder="Tipo de Período" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-emerald-100">
                <SelectItem value="shortcuts" className="text-xs font-bold">Atalhos Rápidos</SelectItem>
                <SelectItem value="custom" className="text-xs font-bold">Período Livre (Escolher Datas)</SelectItem>
                <SelectItem value="specific_month" className="text-xs font-bold">Mês Específico</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {periodType === 'shortcuts' && (
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">Período</Label>
              <Select value={shortcutPeriod} onValueChange={setShortcutPeriod}>
                <SelectTrigger className="rounded-xl border-emerald-100 bg-white h-11 text-xs font-bold text-emerald-950">
                  <SelectValue placeholder="Atalhos" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-emerald-100">
                  <SelectItem value="hoje" className="text-xs font-bold">Hoje</SelectItem>
                  <SelectItem value="ontem" className="text-xs font-bold">Ontem</SelectItem>
                  <SelectItem value="ultimos_7" className="text-xs font-bold">Últimos 7 Dias</SelectItem>
                  <SelectItem value="ultimos_30" className="text-xs font-bold">Últimos 30 Dias</SelectItem>
                  <SelectItem value="este_mes" className="text-xs font-bold">Este Mês</SelectItem>
                  <SelectItem value="mes_passado" className="text-xs font-bold">Mês Passado</SelectItem>
                  <SelectItem value="este_ano" className="text-xs font-bold">Este Ano</SelectItem>
                  <SelectItem value="todo_periodo" className="text-xs font-bold">Todo o Período</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {periodType === 'specific_month' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">Mês</Label>
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger className="rounded-xl border-emerald-100 bg-white h-11 text-xs font-bold text-emerald-950">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-emerald-100 max-h-[220px]">
                    {MONTHS.map((m) => (
                      <SelectItem key={m.value} value={m.value} className="text-xs font-bold">
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">Ano</Label>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="rounded-xl border-emerald-100 bg-white h-11 text-xs font-bold text-emerald-950">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-emerald-100">
                    {['2024', '2025', '2026', '2027', '2028'].map((y) => (
                      <SelectItem key={y} value={y} className="text-xs font-bold">{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {periodType === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">De</Label>
                <Input
                  type="date"
                  value={customStartStr}
                  onChange={(e) => setCustomStartStr(e.target.value)}
                  className="h-11 rounded-xl border-emerald-200 bg-white text-xs font-bold text-slate-900"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase tracking-wider text-emerald-900">Até</Label>
                <Input
                  type="date"
                  value={customEndStr}
                  onChange={(e) => setCustomEndStr(e.target.value)}
                  className="h-11 rounded-xl border-emerald-200 bg-white text-xs font-bold text-slate-900"
                />
              </div>
            </div>
          )}
        </div>

        {/* Resumo do Período Ativo */}
        <div className="bg-emerald-950 text-white rounded-3xl p-5 flex flex-col justify-between shadow-xl relative overflow-hidden border border-emerald-800">
          <div className="absolute right-[-15px] bottom-[-15px] opacity-10">
            <Clock className="w-32 h-32 text-white" />
          </div>
          <div>
            <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400 block mb-1">
              Período Ativo • {reportScope === 'reservas' ? 'Reservas' : reportScope === 'associados' ? 'Associados' : 'Consolidado'}
            </span>
            <h4 className="text-sm font-black uppercase text-amber-400 tracking-tight leading-tight">
              {periodType === 'shortcuts' && shortcutPeriod.replace(/_/g, ' ')}
              {periodType === 'specific_month' && `${MONTHS.find((m) => m.value === selectedMonth)?.label}/${selectedYear}`}
              {periodType === 'custom' && 'Período Livre'}
            </h4>
            <span className="text-[10px] text-emerald-200 mt-1.5 block font-bold">
              {format(dateRange.start, 'dd/MM/yyyy')} — {format(dateRange.end, 'dd/MM/yyyy')}
            </span>
          </div>
          <div className="border-t border-emerald-800 pt-3 mt-3 flex items-center justify-between">
            <Badge className="bg-emerald-800 text-emerald-300 font-bold uppercase rounded-md text-[9px] tracking-wider px-2 py-0.5 border-0">
              {filteredItems.length} registros
            </Badge>
            <span className="text-[9px] text-emerald-300 font-bold uppercase">
              {dateBasis === 'compra' ? 'Compra / Pgto' : 'Visita / Venc.'}
            </span>
          </div>
        </div>
      </div>

      {/* KPI Dashboard Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <Card className="rounded-[2rem] border-2 border-emerald-100/60 shadow-md bg-gradient-to-br from-emerald-50/20 to-white">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-13 h-13 p-3 bg-emerald-100 rounded-2xl flex items-center justify-center border-2 border-emerald-200 shrink-0">
              <DollarSign className="w-7 h-7 text-emerald-700" />
            </div>
            <div className="min-w-0">
              <span className="text-[9px] font-black text-emerald-700/70 uppercase tracking-widest block mb-0.5">
                Faturamento Total
              </span>
              <span className="text-2xl font-black text-emerald-950 tracking-tight block leading-none">
                {formatCurrency(totalRevenue)}
              </span>
              {reportScope === 'ambos' && (
                <span className="text-[10px] font-bold text-slate-500 block mt-1.5">
                  Res: {formatCurrency(revenueReservas)} · Club: {formatCurrency(revenueAssociados)}
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[2rem] border-2 border-amber-100/60 shadow-md bg-gradient-to-br from-amber-50/20 to-white">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-13 h-13 p-3 bg-amber-100 rounded-2xl flex items-center justify-center border-2 border-amber-200 shrink-0">
              <ShoppingBag className="w-7 h-7 text-amber-700" />
            </div>
            <div>
              <span className="text-[9px] font-black text-amber-700/70 uppercase tracking-widest block mb-0.5">
                {reportScope === 'associados' ? 'Parcelas / Faturas' : 'Pedidos / Faturas'}
              </span>
              <span className="text-2xl font-black text-amber-950 tracking-tight block leading-none">
                {totalOrdersCount}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[2rem] border-2 border-blue-100/60 shadow-md bg-gradient-to-br from-blue-50/20 to-white">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-13 h-13 p-3 bg-blue-100 rounded-2xl flex items-center justify-center border-2 border-blue-200 shrink-0">
              <Tags className="w-7 h-7 text-blue-700" />
            </div>
            <div>
              <span className="text-[9px] font-black text-blue-700/70 uppercase tracking-widest block mb-0.5">
                Itens / Parcelas
              </span>
              <span className="text-2xl font-black text-blue-950 tracking-tight block leading-none">
                {totalItemsSold}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[2rem] border-2 border-purple-100/60 shadow-md bg-gradient-to-br from-purple-50/20 to-white">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-13 h-13 p-3 bg-purple-100 rounded-2xl flex items-center justify-center border-2 border-purple-200 shrink-0">
              <TrendingUp className="w-7 h-7 text-purple-700" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[9px] font-black text-purple-700/70 uppercase tracking-widest block mb-0.5">
                Destaque
              </span>
              <span className="text-sm font-black text-purple-950 tracking-tight block truncate leading-tight uppercase">
                {topProduct.name}
              </span>
              <span className="text-[10px] font-bold text-purple-600 block mt-0.5">
                {topProduct.qty} unidade(s)
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Resumo clicável por categoria */}
      {categoryBreakdown.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categoryBreakdown.map((c) => (
            <button
              key={c.category}
              type="button"
              onClick={() => {
                setCategoryFilter(categoryFilter === c.category ? 'all' : c.category);
                setProductFilter('all');
              }}
              className={cn(
                'px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer',
                categoryFilter === c.category
                  ? 'bg-emerald-950 text-white border-emerald-950 shadow-md'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
              )}
            >
              <span className="uppercase text-[10px] font-black">{c.category}</span>
              <span className={cn('font-mono text-xs font-black', categoryFilter === c.category ? 'text-amber-400' : 'text-emerald-700')}>
                {formatCurrency(c.total)}
              </span>
              <span className="text-[10px] opacity-70">({c.qty})</span>
            </button>
          ))}
        </div>
      )}

      {/* Tabela de Lançamentos */}
      <div className="space-y-4 border-2 border-emerald-50 rounded-[2rem] p-5 bg-slate-50/50 shadow-inner">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-emerald-800" />
            <h3 className="text-sm font-black text-emerald-950 uppercase tracking-wider">
              Visualização Prévia dos Lançamentos ({filteredItems.length})
            </h3>
          </div>
          {filteredItems.length > 200 && (
            <span className="text-[10px] font-bold text-slate-500 uppercase">
              Exibindo os 200 primeiros na tela — o Excel exporta todos os {filteredItems.length} registros
            </span>
          )}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white max-h-[460px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 text-[9px] font-black uppercase text-slate-500 tracking-wider border-b border-slate-200 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3.5 bg-slate-50">Origem</th>
                <th className="px-4 py-3.5 bg-slate-50">Data</th>
                <th className="px-4 py-3.5 bg-slate-50">Visita / Venc.</th>
                <th className="px-4 py-3.5 bg-slate-50">Cliente / Associado</th>
                <th className="px-4 py-3.5 bg-slate-50">Categoria</th>
                <th className="px-4 py-3.5 bg-slate-50">Produto / Plano</th>
                <th className="px-4 py-3.5 bg-slate-50 text-center">Qtd</th>
                <th className="px-4 py-3.5 bg-slate-50 text-right">Total</th>
                <th className="px-4 py-3.5 bg-slate-50 text-center">Pgto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-slate-400 font-bold italic">
                    Nenhum lançamento encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filteredItems.slice(0, 200).map((item, idx) => (
                  <tr key={`${item.orderId}_${idx}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge
                        className={cn(
                          'rounded-md font-black text-[9px] px-2 py-0.5 uppercase border-0',
                          item.source === 'ASSOCIADO'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-900'
                        )}
                      >
                        {item.source === 'ASSOCIADO' ? 'Lessa Club' : 'Reserva'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-medium whitespace-nowrap">
                      {safeFormatDateBR(item.orderDate)}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-500 whitespace-nowrap">
                      {safeFormatDateBR(item.visitDate)}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <div className="flex flex-col">
                        <span className="uppercase">{item.customerName}</span>
                        <span className="font-mono text-[9px] text-slate-400">#{item.confirmationCode}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge
                        className={cn(
                          'rounded-lg font-black text-[8px] px-2 py-0.5 uppercase tracking-wide border-0',
                          item.category === 'Quiosque'
                            ? 'bg-amber-100 text-amber-900'
                            : item.category === 'Quadriciclo'
                              ? 'bg-blue-100 text-blue-900'
                              : item.category === 'Chalé / Hospedagem'
                                ? 'bg-purple-100 text-purple-900'
                                : item.category === 'Associados (Lessa Club)'
                                  ? 'bg-amber-200 text-amber-950'
                                  : item.category === 'Entrada / Ingresso'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : 'bg-slate-100 text-slate-900'
                        )}
                      >
                        {item.category}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-medium max-w-[200px] truncate uppercase" title={item.productName}>
                      {item.productName}
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold">{item.quantity}</td>
                    <td className="px-4 py-3 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                      {formatCurrency(item.totalPrice)}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <Badge className="bg-slate-100 text-slate-700 font-bold uppercase rounded-md text-[8px] px-2 py-0.5 border-0">
                        {item.paymentMethod}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
