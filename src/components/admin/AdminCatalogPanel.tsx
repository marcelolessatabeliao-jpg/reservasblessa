import React, { useState, useEffect } from 'react';
import {
  Bike,
  Home,
  Tent,
  Plus,
  Trash2,
  Save,
  Sparkles,
  CheckCircle2,
  PackagePlus,
  Minus,
  Flame,
  RefreshCw,
  MessageCircle,
  ShoppingCart,
  Pencil,
  X,
  CalendarDays,
  Lock,
  Unlock,
  Filter,
  Ticket,
  Crown,
  TrendingUp,
} from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useCatalogConfig } from '@/hooks/useCatalogConfig';
import { CatalogConfig, CustomProductBookingMode, CustomProductItem } from '@/lib/catalog-config';
import { formatCurrency } from '@/lib/booking-types';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function AdminCatalogPanel() {
  const { config, save, refresh, isLoading } = useCatalogConfig();
  const { toast } = useToast();
  const [draft, setDraft] = useState<CatalogConfig>(config);
  const [saving, setSaving] = useState(false);
  const [calendarMode, setCalendarMode] = useState<'block' | 'open'>('block');
  const [dateListFilter, setDateListFilter] = useState<'all' | 'blocked' | 'opened'>('all');

  // Formulário de Novo Produto / Evento Especial (suporta criação e edição)
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<CustomProductItem['category']>('Eventos Especiais');
  const [newProdBookingMode, setNewProdBookingMode] = useState<CustomProductBookingMode>('online');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdUnit, setNewProdUnit] = useState('por pessoa');
  const [newProdMaxQty, setNewProdMaxQty] = useState('10');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdEventDateLabel, setNewProdEventDateLabel] = useState('');
  const [newProdPriceNote, setNewProdPriceNote] = useState('');
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [newProdFullDetails, setNewProdFullDetails] = useState('');
  const [newProdWhatsappContact, setNewProdWhatsappContact] = useState('Elaine');
  const [newProdWhatsappPhone, setNewProdWhatsappPhone] = useState('(69) 99215-7256');
  const [newProdWhatsappMessage, setNewProdWhatsappMessage] = useState('');

  const resetProductForm = () => {
    setEditingProdId(null);
    setNewProdName('');
    setNewProdCategory('Eventos Especiais');
    setNewProdBookingMode('online');
    setNewProdPrice('');
    setNewProdUnit('por pessoa');
    setNewProdMaxQty('10');
    setNewProdDesc('');
    setNewProdEventDateLabel('');
    setNewProdPriceNote('');
    setNewProdImageUrl('');
    setNewProdFullDetails('');
    setNewProdWhatsappContact('Elaine');
    setNewProdWhatsappPhone('(69) 99215-7256');
    setNewProdWhatsappMessage('');
  };

  const handleStartEditProduct = (prod: CustomProductItem) => {
    setEditingProdId(prod.id);
    setNewProdName(prod.name);
    setNewProdCategory(prod.category);
    setNewProdBookingMode(prod.bookingMode || 'online');
    setNewProdPrice(String(prod.price ?? ''));
    setNewProdUnit(prod.unitLabel || 'por pessoa');
    setNewProdMaxQty(String(prod.maxQuantity || 10));
    setNewProdDesc(prod.description || '');
    setNewProdEventDateLabel(prod.eventDateLabel || '');
    setNewProdPriceNote(prod.priceNote || '');
    setNewProdImageUrl(prod.imageUrl || '');
    setNewProdFullDetails(prod.fullDetails || '');
    setNewProdWhatsappContact(prod.whatsappContactName || 'Elaine');
    setNewProdWhatsappPhone(prod.whatsappPhone || '(69) 99215-7256');
    setNewProdWhatsappMessage(prod.whatsappMessage || '');
  };

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await save(draft);
      toast({
        title: 'Catálogo, Quantidades e Preços atualizados!',
        description: 'As alterações já foram sincronizadas com o site de reservas, painel interno e relatórios.',
      });
    } catch (err) {
      console.error('Erro ao salvar catálogo:', err);
      toast({
        title: 'Erro ao salvar alterações',
        description: 'Tente novamente em alguns segundos.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomProduct = () => {
    const name = newProdName.trim();
    const price = Number(String(newProdPrice).replace(',', '.'));
    if (!name) {
      toast({ title: 'Informe o nome do produto ou evento', variant: 'destructive' });
      return;
    }
    if (isNaN(price) || price < 0) {
      toast({ title: 'Informe um valor válido', variant: 'destructive' });
      return;
    }

    const cleanWaDigits = newProdWhatsappPhone.replace(/\D/g, '');
    const normalizedWaPhone = cleanWaDigits
      ? cleanWaDigits.startsWith('55')
        ? cleanWaDigits
        : `55${cleanWaDigits}`
      : undefined;

    if (editingProdId) {
      setDraft((prev) => ({
        ...prev,
        customProducts: prev.customProducts.map((p) =>
          p.id === editingProdId
            ? {
                ...p,
                name,
                category: newProdCategory,
                bookingMode: newProdBookingMode,
                price,
                description: newProdDesc.trim() || p.description,
                unitLabel: newProdUnit.trim() || 'por pessoa',
                maxQuantity: Math.max(1, Number(newProdMaxQty) || 10),
                eventDateLabel: newProdEventDateLabel.trim() || undefined,
                priceNote: newProdPriceNote.trim() || undefined,
                imageUrl: newProdImageUrl.trim() || undefined,
                fullDetails: newProdFullDetails.trim() || undefined,
                whatsappContactName: newProdWhatsappContact.trim() || undefined,
                whatsappPhone: normalizedWaPhone,
                whatsappMessage: newProdWhatsappMessage.trim() || undefined,
              }
            : p
        ),
      }));

      resetProductForm();
      toast({
        title: `"${name}" atualizado!`,
        description: 'Clique em "Salvar e Aplicar em Todo o Sistema" para publicar no site.',
      });
      return;
    }

    const slug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const item: CustomProductItem = {
      id: `custom_${slug}_${Date.now().toString(36)}`,
      name,
      category: newProdCategory,
      bookingMode: newProdBookingMode,
      price,
      description:
        newProdDesc.trim() ||
        (newProdBookingMode === 'whatsapp'
          ? `${name} — atendimento e reservas via WhatsApp.`
          : `${name} disponível para reserva online.`),
      unitLabel: newProdUnit.trim() || 'por unidade',
      maxQuantity: Math.max(1, Number(newProdMaxQty) || 10),
      active: true,
      eventDateLabel: newProdEventDateLabel.trim() || undefined,
      priceNote: newProdPriceNote.trim() || undefined,
      imageUrl: newProdImageUrl.trim() || undefined,
      fullDetails: newProdFullDetails.trim() || undefined,
      whatsappContactName: newProdWhatsappContact.trim() || undefined,
      whatsappPhone: normalizedWaPhone,
      whatsappMessage: newProdWhatsappMessage.trim() || undefined,
    };

    setDraft((prev) => ({
      ...prev,
      customProducts: [...prev.customProducts, item],
    }));

    resetProductForm();
    toast({
      title: `Item "${name}" adicionado!`,
      description: 'Clique em "Salvar e Aplicar em Todo o Sistema" para publicar no site.',
    });
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Botão Mestre Salvar */}
      <div className="bg-gradient-to-r from-emerald-950 via-[#042817] to-slate-950 text-white rounded-3xl p-5 md:p-7 border-2 border-amber-400/70 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Autonomia Total do Painel
          </span>
          <h3 className="text-xl md:text-2xl font-black tracking-tight mt-0.5">
            Catálogo de Serviços, Quantidades, Preços & Novos Produtos
          </h3>
          <p className="text-xs text-emerald-200 mt-1">
            Altere quantidades de quadriciclos, chalés e quiosques, ajuste valores ou crie novos produtos — tudo sincroniza automaticamente com o site e painel interno.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={refresh}
            disabled={isLoading}
            className="h-11 px-3 rounded-xl bg-white/10 border-white/20 text-white hover:bg-white/20"
            title="Recarregar do banco"
          >
            <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} />
          </Button>
          <Button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className="h-11 px-5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar e Aplicar em Todo o Sistema'}
          </Button>
        </div>
      </div>

      {/* 0. CONTROLE COMPLETO DE FUNCIONAMENTO, FILTRO POR DIA E CALENDÁRIO DE BLOQUEIOS */}
      <div className="bg-white rounded-3xl border-2 border-amber-300 p-5 md:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-amber-100 text-amber-800">
              <CalendarDays className="w-5 h-5" />
            </span>
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900">
                Funcionamento, Filtros de Dias & Calendário de Bloqueios
              </h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Escolha quais dias da semana ficam liberados, bloqueie datas específicas ou libere datas extras no calendário.
              </p>
            </div>
          </div>

          <Button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="h-10 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[11px] uppercase tracking-wider shadow-sm flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Salvando...' : 'Salvar Regras e Bloqueios'}
          </Button>
        </div>

        {/* Presets rápidos + Filtro por Dia da Semana */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5" /> Modos rápidos:
            </span>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  openAllDaysTemporary: true,
                  allowedWeekdays: [0, 1, 2, 3, 4, 5, 6],
                }))
              }
              className={cn(
                'px-3 py-1.5 rounded-xl text-[11px] font-black uppercase border transition-all cursor-pointer',
                (draft.allowedWeekdays || []).length === 7
                  ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              )}
            >
              ✅ Todos os Dias (Seg a Dom)
            </button>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  openAllDaysTemporary: false,
                  allowedWeekdays: [0, 5, 6],
                  allowHolidays: true,
                }))
              }
              className={cn(
                'px-3 py-1.5 rounded-xl text-[11px] font-black uppercase border transition-all cursor-pointer',
                (draft.allowedWeekdays || []).length === 3 &&
                  [0, 5, 6].every((d) => (draft.allowedWeekdays || []).includes(d))
                  ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              )}
            >
              📅 Padrão (Sex a Dom + Feriados)
            </button>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  openAllDaysTemporary: false,
                  allowedWeekdays: [0, 4, 5, 6],
                }))
              }
              className={cn(
                'px-3 py-1.5 rounded-xl text-[11px] font-black uppercase border transition-all cursor-pointer',
                (draft.allowedWeekdays || []).length === 4 &&
                  [0, 4, 5, 6].every((d) => (draft.allowedWeekdays || []).includes(d))
                  ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              )}
            >
              🏡 Qui a Dom
            </button>
          </div>

          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase text-slate-700">
                Filtro por Dia da Semana (clique para liberar ou bloquear):
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    allowHolidays: !(prev.allowHolidays ?? true),
                  }))
                }
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border transition-all cursor-pointer',
                  draft.allowHolidays ?? true
                    ? 'bg-amber-400 text-slate-950 border-amber-500'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                )}
              >
                {draft.allowHolidays ?? true ? '🎉 Feriados: Liberados' : '🚫 Feriados: Bloqueados'}
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {[
                { day: 1, label: 'Seg' },
                { day: 2, label: 'Ter' },
                { day: 3, label: 'Qua' },
                { day: 4, label: 'Qui' },
                { day: 5, label: 'Sex' },
                { day: 6, label: 'Sáb' },
                { day: 0, label: 'Dom' },
              ].map((item) => {
                const allowed = (draft.allowedWeekdays || [0, 1, 2, 3, 4, 5, 6]).includes(item.day);
                return (
                  <button
                    key={item.day}
                    type="button"
                    onClick={() => {
                      setDraft((prev) => {
                        const current = prev.allowedWeekdays || [0, 1, 2, 3, 4, 5, 6];
                        const next = allowed
                          ? current.filter((d) => d !== item.day)
                          : [...current, item.day].sort();
                        return {
                          ...prev,
                          allowedWeekdays: next,
                          openAllDaysTemporary: next.length === 7,
                        };
                      });
                    }}
                    className={cn(
                      'py-2 rounded-xl text-xs font-black uppercase border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5',
                      allowed
                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    )}
                  >
                    <span>{item.label}</span>
                    <span className="text-[8px] opacity-90">{allowed ? 'Aberto' : 'Bloq.'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filtro de Entrada Solidária por Dia da Semana */}
          <div className="bg-amber-50/70 rounded-2xl p-3.5 border border-amber-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-black uppercase text-amber-950 block">
                  ❤️ Entrada Solidária (1kg de donativo) — Dias Liberados:
                </span>
                <span className="text-[10px] text-amber-900/80 font-medium">
                  Escolha em quais dias da semana o cliente pode escolher a opção Solidária.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, solidariaWeekdays: [1, 2, 3, 4, 5] }))
                  }
                  className="px-2 py-1 rounded-lg text-[10px] font-black uppercase border border-amber-300 bg-white text-amber-950 hover:bg-amber-100 cursor-pointer"
                >
                  Seg a Sex
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, solidariaWeekdays: [5] }))
                  }
                  className="px-2 py-1 rounded-lg text-[10px] font-black uppercase border border-amber-300 bg-white text-amber-950 hover:bg-amber-100 cursor-pointer"
                >
                  Só Sextas
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      solidariaAllowHolidays: !(prev.solidariaAllowHolidays ?? false),
                    }))
                  }
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border transition-all cursor-pointer',
                    draft.solidariaAllowHolidays
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  )}
                >
                  {draft.solidariaAllowHolidays ? '🎉 Feriados: Liberado' : '🚫 Feriados: Bloqueado'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {[
                { day: 1, label: 'Seg' },
                { day: 2, label: 'Ter' },
                { day: 3, label: 'Qua' },
                { day: 4, label: 'Qui' },
                { day: 5, label: 'Sex' },
                { day: 6, label: 'Sáb' },
                { day: 0, label: 'Dom' },
              ].map((item) => {
                const allowed = (draft.solidariaWeekdays || [1, 2, 3, 4, 5]).includes(item.day);
                return (
                  <button
                    key={`sol-${item.day}`}
                    type="button"
                    onClick={() => {
                      setDraft((prev) => {
                        const current = prev.solidariaWeekdays || [1, 2, 3, 4, 5];
                        const next = allowed
                          ? current.filter((d) => d !== item.day)
                          : [...current, item.day].sort();
                        return { ...prev, solidariaWeekdays: next };
                      });
                    }}
                    className={cn(
                      'py-2 rounded-xl text-xs font-black uppercase border transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5',
                      allowed
                        ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-xs'
                        : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'
                    )}
                  >
                    <span>{item.label}</span>
                    <span className="text-[8px] opacity-90">{allowed ? 'Solid.' : 'Bloq.'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Calendário Interativo de Bloqueios e Liberações Específicas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pt-1">
          <div className="lg:col-span-6 bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCalendarMode('block')}
                className={cn(
                  'py-2 px-3 rounded-xl text-[11px] font-black uppercase border flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  calendarMode === 'block'
                    ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-rose-50'
                )}
              >
                <Lock className="w-3.5 h-3.5" /> Bloquear Datas
              </button>
              <button
                type="button"
                onClick={() => setCalendarMode('open')}
                className={cn(
                  'py-2 px-3 rounded-xl text-[11px] font-black uppercase border flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  calendarMode === 'open'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                )}
              >
                <Unlock className="w-3.5 h-3.5" /> Liberar Datas Extras
              </button>
            </div>

            <p className="text-[11px] text-slate-600 font-medium text-center">
              {calendarMode === 'block'
                ? 'Clique nas datas do calendário abaixo para bloquear ou desbloquear.'
                : 'Clique nas datas para liberar excepcionalmente (mesmo se o dia da semana estiver bloqueado).'}
            </p>

            <div className="flex justify-center bg-white rounded-2xl border border-slate-200 p-2">
              <Calendar
                mode="single"
                locale={ptBR}
                onSelect={(date) => {
                  if (!date) return;
                  const ymd = format(date, 'yyyy-MM-dd');
                  setDraft((prev) => {
                    const currentBlocked = prev.blockedDates || [];
                    const currentOpened = prev.openedDates || [];
                    if (calendarMode === 'block') {
                      const exists = currentBlocked.includes(ymd);
                      return {
                        ...prev,
                        blockedDates: exists
                          ? currentBlocked.filter((d) => d !== ymd)
                          : [...currentBlocked, ymd].sort(),
                        openedDates: currentOpened.filter((d) => d !== ymd),
                      };
                    } else {
                      const exists = currentOpened.includes(ymd);
                      return {
                        ...prev,
                        openedDates: exists
                          ? currentOpened.filter((d) => d !== ymd)
                          : [...currentOpened, ymd].sort(),
                        blockedDates: currentBlocked.filter((d) => d !== ymd),
                      };
                    }
                  });
                }}
                modifiers={{
                  blocked: (draft.blockedDates || []).map((s) => new Date(`${s}T12:00:00`)),
                  opened: (draft.openedDates || []).map((s) => new Date(`${s}T12:00:00`)),
                }}
                modifiersClassNames={{
                  blocked: 'bg-rose-600 text-white font-black rounded-lg hover:bg-rose-700',
                  opened: 'bg-emerald-600 text-white font-black rounded-lg hover:bg-emerald-700',
                }}
              />
            </div>
          </div>

          {/* Lista com Filtro de Datas Bloqueadas e Liberadas */}
          <div className="lg:col-span-6 bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3 h-full">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <span className="text-xs font-black uppercase text-slate-800">
                Datas Configuradas no Calendário
              </span>
              <div className="flex items-center gap-1">
                {[
                  { id: 'all' as const, label: 'Todas' },
                  { id: 'blocked' as const, label: `Bloq. (${(draft.blockedDates || []).length})` },
                  { id: 'opened' as const, label: `Extras (${(draft.openedDates || []).length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDateListFilter(f.id)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border cursor-pointer transition-all',
                      dateListFilter === f.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 max-h-[290px] overflow-y-auto pr-1">
              {(dateListFilter === 'all' || dateListFilter === 'blocked') && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-rose-700">
                      🔴 Datas Bloqueadas ({(draft.blockedDates || []).length})
                    </span>
                    {(draft.blockedDates || []).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, blockedDates: [] }))}
                        className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Limpar bloqueios
                      </button>
                    )}
                  </div>
                  {(draft.blockedDates || []).length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic">Nenhuma data bloqueada.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {(draft.blockedDates || []).map((ds) => (
                        <span
                          key={`blk-${ds}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 border border-rose-300 text-[11px] font-black"
                        >
                          {ds.split('-').reverse().join('/')}
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                blockedDates: (prev.blockedDates || []).filter((d) => d !== ds),
                              }))
                            }
                            className="hover:text-rose-600 cursor-pointer"
                            title="Remover bloqueio"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(dateListFilter === 'all' || dateListFilter === 'opened') && (
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-emerald-700">
                      🟢 Datas Extras Liberadas ({(draft.openedDates || []).length})
                    </span>
                    {(draft.openedDates || []).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, openedDates: [] }))}
                        className="text-[10px] font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Limpar extras
                      </button>
                    )}
                  </div>
                  {(draft.openedDates || []).length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic">Nenhuma data extra liberada.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {(draft.openedDates || []).map((ds) => (
                        <span
                          key={`opn-${ds}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-black"
                        >
                          {ds.split('-').reverse().join('/')}
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                openedDates: (prev.openedDates || []).filter((d) => d !== ds),
                              }))
                            }
                            className="hover:text-emerald-700 cursor-pointer"
                            title="Remover data extra"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 0B. ENTRADAS DAY USE — VALORES & DESCONTO ONLINE */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <Ticket className="w-5 h-5" />
            </span>
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900">
                Entradas Day Use — Valores & Desconto Online
              </h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Valores aplicados automaticamente no site, resumo de reserva, WhatsApp e painel interno.
              </p>
            </div>
          </div>
          <Badge className="bg-emerald-100 text-emerald-900 border-0 text-[10px] font-black uppercase w-fit">
            Online ({draft.entries?.onlineDiscountPct ?? 10}% OFF): Inteira{' '}
            {formatCurrency(
              Math.round(
                (draft.entries?.full ?? 60) *
                  (1 - (draft.entries?.onlineDiscountPct ?? 10) / 100) *
                  100
              ) / 100
            )}{' '}
            · Meia{' '}
            {formatCurrency(
              Math.round(
                (draft.entries?.half ?? 30) *
                  (1 - (draft.entries?.onlineDiscountPct ?? 10) / 100) *
                  100
              ) / 100
            )}
          </Badge>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-1.5">
            <Label className="text-[10px] font-black uppercase text-slate-600">Inteira (R$)</Label>
            <Input
              type="number"
              value={draft.entries?.full ?? 60}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  entries: {
                    full: Number(e.target.value) || 0,
                    half: prev.entries?.half ?? 30,
                    solidaria: prev.entries?.solidaria ?? 30,
                    onlineDiscountPct: prev.entries?.onlineDiscountPct ?? 10,
                  },
                }))
              }
              className="h-9 bg-white text-xs font-bold"
            />
          </div>
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-1.5">
            <Label className="text-[10px] font-black uppercase text-slate-600">Meia Legal (R$)</Label>
            <Input
              type="number"
              value={draft.entries?.half ?? 30}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  entries: {
                    full: prev.entries?.full ?? 60,
                    half: Number(e.target.value) || 0,
                    solidaria: prev.entries?.solidaria ?? 30,
                    onlineDiscountPct: prev.entries?.onlineDiscountPct ?? 10,
                  },
                }))
              }
              className="h-9 bg-white text-xs font-bold"
            />
          </div>
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-1.5">
            <Label className="text-[10px] font-black uppercase text-slate-600">Solidária (R$)</Label>
            <Input
              type="number"
              value={draft.entries?.solidaria ?? 30}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  entries: {
                    full: prev.entries?.full ?? 60,
                    half: prev.entries?.half ?? 30,
                    solidaria: Number(e.target.value) || 0,
                    onlineDiscountPct: prev.entries?.onlineDiscountPct ?? 10,
                  },
                }))
              }
              className="h-9 bg-white text-xs font-bold"
            />
          </div>
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-1.5">
            <Label className="text-[10px] font-black uppercase text-emerald-800">Desconto Online (%)</Label>
            <Input
              type="number"
              min={0}
              max={50}
              value={draft.entries?.onlineDiscountPct ?? 10}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  entries: {
                    full: prev.entries?.full ?? 60,
                    half: prev.entries?.half ?? 30,
                    solidaria: prev.entries?.solidaria ?? 30,
                    onlineDiscountPct: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                  },
                }))
              }
              className="h-9 bg-white text-xs font-bold"
            />
          </div>
        </div>
      </div>

      {/* 0C. PLANOS DE ASSOCIADOS (LESSA CLUB) — CADA PLANO INDIVIDUALMENTE */}
      <div className="bg-white rounded-3xl border-2 border-amber-200 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-amber-100 text-amber-800">
              <Crown className="w-5 h-5" />
            </span>
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900">
                Planos de Associados (Lessa Club) — Valores Individuais por Plano
              </h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Configure cada plano separadamente (Integral, Student, Professor, Servidor e Parceiro) — sincroniza com o site, simulador e cobrança Asaas.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200 shrink-0">
            <Label className="text-[10px] font-black uppercase text-amber-900 whitespace-nowrap">
              Desconto Anual (%):
            </Label>
            <Input
              type="number"
              min={0}
              max={50}
              value={draft.clubPlans?.annualDiscountPct ?? 10}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  clubPlans: {
                    adultMonthly: prev.clubPlans?.adultMonthly ?? 59.9,
                    halfMonthly: prev.clubPlans?.halfMonthly ?? 30.0,
                    studentMonthly: prev.clubPlans?.studentMonthly ?? 30.0,
                    professorMonthly: prev.clubPlans?.professorMonthly ?? 30.0,
                    servidorMonthly: prev.clubPlans?.servidorMonthly ?? 30.0,
                    parceiroMonthly: prev.clubPlans?.parceiroMonthly ?? 25.0,
                    annualDiscountPct: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                  },
                }))
              }
              className="h-8 w-16 bg-white text-xs font-black text-center"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {(() => {
            const disc = draft.clubPlans?.annualDiscountPct ?? 10;
            const factor = 1 - disc / 100;
            const planFields = [
              {
                key: 'adultMonthly' as const,
                title: 'Lessa Club (Integral)',
                subtitle: 'Adulto Padrão',
                val: draft.clubPlans?.adultMonthly ?? 59.9,
              },
              {
                key: 'studentMonthly' as const,
                title: 'Lessa Student Pass',
                subtitle: 'Estudante',
                val: draft.clubPlans?.studentMonthly ?? draft.clubPlans?.halfMonthly ?? 30.0,
              },
              {
                key: 'professorMonthly' as const,
                title: 'Lessa Professor Pass',
                subtitle: 'Professor(a)',
                val: draft.clubPlans?.professorMonthly ?? draft.clubPlans?.halfMonthly ?? 30.0,
              },
              {
                key: 'servidorMonthly' as const,
                title: 'Lessa Servidor Pass',
                subtitle: 'Servidor Público',
                val: draft.clubPlans?.servidorMonthly ?? draft.clubPlans?.halfMonthly ?? 30.0,
              },
              {
                key: 'parceiroMonthly' as const,
                title: 'Lessa Parceiro',
                subtitle: 'Convênio / Parceiro',
                val: draft.clubPlans?.parceiroMonthly ?? 25.0,
              },
            ];

            return planFields.map((pf) => {
              const annualTotal = Number((pf.val * 12 * factor).toFixed(2));
              const annualInst = Number((annualTotal / 12).toFixed(2));
              return (
                <div key={pf.key} className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-2">
                  <div>
                    <span className="text-[11px] font-black uppercase text-emerald-950 block leading-tight">
                      {pf.title}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500">{pf.subtitle}</span>
                  </div>
                  <div>
                    <Label className="text-[10px] font-bold text-slate-600">Mensal (R$)</Label>
                    <Input
                      type="number"
                      step="0.10"
                      value={pf.val}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value) || 0;
                        setDraft((prev) => ({
                          ...prev,
                          clubPlans: {
                            adultMonthly: prev.clubPlans?.adultMonthly ?? 59.9,
                            halfMonthly:
                              pf.key === 'studentMonthly'
                                ? nextVal
                                : prev.clubPlans?.halfMonthly ?? 30.0,
                            studentMonthly: prev.clubPlans?.studentMonthly ?? 30.0,
                            professorMonthly: prev.clubPlans?.professorMonthly ?? 30.0,
                            servidorMonthly: prev.clubPlans?.servidorMonthly ?? 30.0,
                            parceiroMonthly: prev.clubPlans?.parceiroMonthly ?? 25.0,
                            annualDiscountPct: prev.clubPlans?.annualDiscountPct ?? 10,
                            [pf.key]: nextVal,
                          },
                        }));
                      }}
                      className="h-8 bg-white text-xs font-bold"
                    />
                  </div>
                  <div className="pt-1 border-t border-slate-200 text-[10px] text-emerald-800 font-bold leading-tight">
                    <div>Anual: {formatCurrency(annualTotal)}</div>
                    <div className="text-slate-500 font-medium">12x {formatCurrency(annualInst)}</div>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </div>

      {/* 1. QUADRICICLOS */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-blue-100 text-blue-800">
              <Bike className="w-5 h-5" />
            </span>
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900">Quadriciclos — Frota, Capacidade, Modalidades & Preços</h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Configure a quantidade de quadriciclos, capacidade máxima de pessoas por quadriciclo e valores — tudo sincroniza automaticamente com o site e o painel admin.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-amber-50/70 border border-amber-200 rounded-xl px-2.5 py-1">
              <Label className="text-[10px] font-black uppercase text-amber-800 whitespace-nowrap">Nome da Promoção:</Label>
              <Input
                value={draft.quads.promoName ?? 'Black Friday'}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    quads: { ...prev.quads, promoName: val },
                  }));
                }}
                placeholder="Ex: Promoção de Férias"
                className="h-7 w-40 sm:w-48 bg-white border-amber-300 text-xs font-bold px-2"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                const nextActive = !draft.quads.blackFridayActive;
                const promoLabel = (draft.quads.promoName || 'Promoção').trim();
                const nextDraft: CatalogConfig = {
                  ...draft,
                  quads: { ...draft.quads, blackFridayActive: nextActive, promoName: promoLabel },
                };
                setDraft(nextDraft);
                setSaving(true);
                try {
                  await save(nextDraft);
                  toast({
                    title: nextActive ? `${promoLabel} ATIVADA!` : `${promoLabel} DESATIVADA!`,
                    description: nextActive
                      ? `Valores promocionais (${promoLabel}) já estão ativos no site.`
                      : 'Os quadriciclos voltaram para os valores regulares (com 10% OFF online).',
                  });
                } catch (err) {
                  console.error('Erro ao alternar promoção de quadriciclos:', err);
                  toast({
                    title: 'Erro ao atualizar promoção',
                    description: 'Tente novamente em alguns segundos.',
                    variant: 'destructive',
                  });
                } finally {
                  setSaving(false);
                }
              }}
              className={cn(
                'px-3.5 py-2 rounded-xl text-[11px] font-black uppercase flex items-center gap-1.5 border transition-all cursor-pointer shrink-0 disabled:opacity-60',
                draft.quads.blackFridayActive
                  ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
                  : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
              )}
            >
              <Flame className="w-3.5 h-3.5" />
              {(draft.quads.promoName || 'Black Friday').trim() || 'Promoção'}: {draft.quads.blackFridayActive ? 'ATIVA' : 'DESATIVADA'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Quantidade Total e Capacidade por Quadriciclo */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase text-slate-500 block">Qtd. de Quadriciclos</span>
                <span className="text-[11px] font-bold text-slate-700">Frota disponível / horário</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      quads: { ...prev.quads, totalUnits: Math.max(1, prev.quads.totalUnits - 1) },
                    }))
                  }
                  className="h-8 w-8 p-0 rounded-lg bg-white"
                >
                  <Minus className="w-3.5 h-3.5" />
                </Button>
                <span className="w-8 text-center font-black text-lg text-emerald-950">{draft.quads.totalUnits}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      quads: { ...prev.quads, totalUnits: Math.min(20, prev.quads.totalUnits + 1) },
                    }))
                  }
                  className="h-8 w-8 p-0 rounded-lg bg-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase text-slate-500 block">Capacidade / Quadriciclo</span>
                <span className="text-[11px] font-bold text-slate-700">Máx. de pessoas por quad</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      quads: { ...prev.quads, maxPeoplePerUnit: Math.max(1, prev.quads.maxPeoplePerUnit - 1) },
                    }))
                  }
                  className="h-8 w-8 p-0 rounded-lg bg-white"
                >
                  <Minus className="w-3.5 h-3.5" />
                </Button>
                <span className="w-8 text-center font-black text-lg text-emerald-950">{draft.quads.maxPeoplePerUnit}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      quads: { ...prev.quads, maxPeoplePerUnit: Math.min(6, prev.quads.maxPeoplePerUnit + 1) },
                    }))
                  }
                  className="h-8 w-8 p-0 rounded-lg bg-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>

          {/* Modalidades */}
          {draft.quads.modalities.map((mod, idx) => (
            <div key={mod.id} className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-slate-900">
                  {mod.id === 'individual' ? 'Individual (1 pessoa)' : 'Dupla (até 2 pessoas)'}
                </span>
                <Badge className="bg-emerald-100 text-emerald-800 border-0 text-[9px] font-black uppercase">
                  Ativo: {formatCurrency(draft.quads.blackFridayActive ? mod.promoPrice : mod.regularPrice)}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-[10px] font-bold text-slate-600">Valor Original (R$)</Label>
                  <Input
                    type="number"
                    value={mod.regularPrice}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setDraft((prev) => {
                        const nextMods = [...prev.quads.modalities];
                        nextMods[idx] = { ...nextMods[idx], regularPrice: val };
                        return { ...prev, quads: { ...prev.quads, modalities: nextMods } };
                      });
                    }}
                    className="h-9 bg-white text-xs font-bold"
                  />
                </div>
                <div>
                  <Label className="text-[10px] font-bold text-amber-700">
                    Valor Promo ({(draft.quads.promoName || 'Promoção').trim() || 'Promo'}) (R$)
                  </Label>
                  <Input
                    type="number"
                    value={mod.promoPrice}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setDraft((prev) => {
                        const nextMods = [...prev.quads.modalities];
                        nextMods[idx] = { ...nextMods[idx], promoPrice: val };
                        return { ...prev, quads: { ...prev.quads, modalities: nextMods } };
                      });
                    }}
                    className="h-9 bg-amber-50/50 border-amber-200 text-xs font-bold"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. CHALÉS */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-purple-100 text-purple-800">
              <Home className="w-5 h-5" />
            </span>
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900">Chalés — Quantidade Ativa & Valores das Diárias</h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Controla quantos chalés (01 a 18) estão liberados para reserva e os preços base por dia da semana.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-purple-50 px-3.5 py-2 rounded-xl border border-purple-200">
            <span className="text-[10px] font-black uppercase text-purple-900">Chalés Liberados:</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setDraft((prev) => {
                  const nextCount = Math.max(1, prev.chales.activeUnitsCount - 1);
                  const nextIds = Array.from({ length: nextCount }, (_, i) => i + 1);
                  return {
                    ...prev,
                    chales: { ...prev.chales, activeUnitsCount: nextCount, enabledChaleIds: nextIds },
                  };
                })
              }
              className="h-7 w-7 p-0 rounded-lg bg-white"
            >
              <Minus className="w-3 h-3" />
            </Button>
            <span className="w-7 text-center font-black text-base text-purple-950">
              {Array.isArray(draft.chales.enabledChaleIds) ? draft.chales.enabledChaleIds.length : draft.chales.activeUnitsCount}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setDraft((prev) => {
                  const nextCount = Math.min(18, prev.chales.activeUnitsCount + 1);
                  const nextIds = Array.from({ length: nextCount }, (_, i) => i + 1);
                  return {
                    ...prev,
                    chales: { ...prev.chales, activeUnitsCount: nextCount, enabledChaleIds: nextIds },
                  };
                })
              }
              className="h-7 w-7 p-0 rounded-lg bg-white"
            >
              <Plus className="w-3 h-3" />
            </Button>
            <span className="text-[10px] font-bold text-purple-700">
              ({Array.isArray(draft.chales.enabledChaleIds) ? `${draft.chales.enabledChaleIds.length} ativo(s)` : `01 a ${String(draft.chales.activeUnitsCount).padStart(2, '0')}`})
            </span>
          </div>
        </div>

        {/* Seleção individual por chalé (01 a 18) */}
        {(() => {
          const activeIds = Array.isArray(draft.chales.enabledChaleIds)
            ? draft.chales.enabledChaleIds
            : Array.from({ length: draft.chales.activeUnitsCount }, (_, i) => i + 1);
          const toggleUnit = (id: number) => {
            setDraft((prev) => {
              const cur = Array.isArray(prev.chales.enabledChaleIds)
                ? prev.chales.enabledChaleIds
                : Array.from({ length: prev.chales.activeUnitsCount }, (_, i) => i + 1);
              const exists = cur.includes(id);
              const nextIds = exists
                ? cur.filter((x) => x !== id)
                : [...cur, id].sort((a, b) => a - b);
              return {
                ...prev,
                chales: {
                  ...prev.chales,
                  enabledChaleIds: nextIds,
                  activeUnitsCount: nextIds.length,
                },
              };
            });
          };
          return (
            <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase text-slate-800">
                  Escolha especificamente quais chalés ficam disponíveis para reserva:
                </span>
                <span className="text-[10px] font-bold text-slate-500">
                  Verde = Liberado · Cinza = Bloqueado/Indisponível (clique em Salvar Alterações)
                </span>
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase text-slate-500 mr-1">Alvenaria (01–06):</span>
                  {[1, 2, 3, 4, 5, 6].map((id) => {
                    const active = activeIds.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleUnit(id)}
                        className={cn(
                          'px-2.5 py-1.5 rounded-lg text-[11px] font-black border transition-all cursor-pointer',
                          active
                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                            : 'bg-white text-slate-500 border-slate-300 hover:border-slate-400'
                        )}
                      >
                        CH {String(id).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase text-amber-700 mr-1">Harmonia (07–18):</span>
                  {[7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((id) => {
                    const active = activeIds.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleUnit(id)}
                        className={cn(
                          'px-2.5 py-1.5 rounded-lg text-[11px] font-black border transition-all cursor-pointer',
                          active
                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                            : 'bg-white text-slate-500 border-slate-300 hover:border-slate-400'
                        )}
                      >
                        CH {String(id).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-500">
            Configure os valores individuais de cada dia da semana (Segunda a Domingo):
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                chales: {
                  ...prev.chales,
                  mondayIndividual: prev.chales.thursdayIndividual,
                  mondayCasal: prev.chales.thursdayCasal,
                  tuesdayIndividual: prev.chales.thursdayIndividual,
                  tuesdayCasal: prev.chales.thursdayCasal,
                  wednesdayIndividual: prev.chales.thursdayIndividual,
                  wednesdayCasal: prev.chales.thursdayCasal,
                },
              }))
            }
            className="h-8 text-[10px] font-black uppercase rounded-xl"
          >
            Copiar Quinta para Seg–Qua
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Segunda-feira', indKey: 'mondayIndividual' as const, casalKey: 'mondayCasal' as const },
            { label: 'Terça-feira', indKey: 'tuesdayIndividual' as const, casalKey: 'tuesdayCasal' as const },
            { label: 'Quarta-feira', indKey: 'wednesdayIndividual' as const, casalKey: 'wednesdayCasal' as const },
            { label: 'Quinta-feira', indKey: 'thursdayIndividual' as const, casalKey: 'thursdayCasal' as const },
            { label: 'Sexta-feira', indKey: 'fridayIndividual' as const, casalKey: 'fridayCasal' as const },
            { label: 'Sábado', indKey: 'saturdayIndividual' as const, casalKey: 'saturdayCasal' as const },
            { label: 'Domingo', indKey: 'sundayIndividual' as const, casalKey: 'sundayCasal' as const },
          ].map((day) => (
            <div key={day.label} className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-2">
              <span className="text-[11px] font-black uppercase text-emerald-950 block">{day.label}</span>
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Individual (R$)</Label>
                <Input
                  type="number"
                  value={draft.chales[day.indKey] ?? draft.chales.thursdayIndividual}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      chales: { ...prev.chales, [day.indKey]: Number(e.target.value) || 0 },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Casal (R$)</Label>
                <Input
                  type="number"
                  value={draft.chales[day.casalKey] ?? draft.chales.thursdayCasal}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      chales: { ...prev.chales, [day.casalKey]: Number(e.target.value) || 0 },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2B. TARIFA DINÂMICA POR OCUPAÇÃO (ESTILO HOTÉIS & COMPANHIAS AÉREAS) */}
      {(() => {
        const dp = draft.dynamicPricing || {
          enabled: true,
          applyToChales: true,
          applyToKiosks: false,
          showScarcityBadge: true,
          tiers: [
            { minOccupancyPct: 50, increasePct: 10, label: 'Alta Procura (50%+)' },
            { minOccupancyPct: 75, increasePct: 20, label: 'Últimas Unidades (75%+)' },
          ],
        };
        const sortedTiers = [...(dp.tiers || [])].sort((a, b) => a.minOccupancyPct - b.minOccupancyPct);
        const totalActiveChales = Array.isArray(draft.chales.enabledChaleIds) && draft.chales.enabledChaleIds.length > 0
          ? draft.chales.enabledChaleIds.length
          : Math.max(1, draft.chales.activeUnitsCount || 5);
        const satCasalBase = Number(draft.chales.saturdayCasal || 470);
        const satIndBase = Number(draft.chales.saturdayIndividual || 370);
        const kioskMedBase = Number(draft.kiosks.menor?.price || 100);

        const updateDp = (patch: Partial<typeof dp>) => {
          setDraft((prev) => ({
            ...prev,
            dynamicPricing: {
              ...(prev.dynamicPricing || dp),
              ...patch,
            },
          }));
        };

        return (
          <div className="bg-white rounded-3xl border-2 border-indigo-200 p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-indigo-100 text-indigo-800">
                  <TrendingUp className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="text-sm font-black uppercase text-slate-900">
                    Tarifa Dinâmica por Ocupação (Hotéis &amp; Companhias Aéreas)
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Quanto menos unidades livres restarem na data, maior fica o valor automaticamente. Se houver cancelamento, o preço volta sozinho.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => updateDp({ enabled: !dp.enabled })}
                className={cn(
                  "rounded-xl font-black text-xs uppercase h-10 px-4 shrink-0 border-2 transition-all",
                  dp.enabled
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-sm"
                    : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300"
                )}
              >
                {dp.enabled ? '✓ Tarifa Dinâmica ATIVA' : 'Tarifa Dinâmica DESATIVADA'}
              </Button>
            </div>

            {/* Escopo: Chalés, Quiosques e Aviso de Escassez */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => updateDp({ applyToChales: !dp.applyToChales })}
                className={cn(
                  "p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-2",
                  dp.applyToChales
                    ? "bg-emerald-50 border-emerald-400 text-emerald-950"
                    : "bg-slate-50 border-slate-200 text-slate-500"
                )}
              >
                <div>
                  <span className="text-xs font-black uppercase block">Aplicar nos Chalés</span>
                  <span className="text-[10.5px] font-medium block">Diárias sobem conforme ocupação</span>
                </div>
                <Badge className={cn("text-[10px] font-black", dp.applyToChales ? "bg-emerald-600 text-white" : "bg-slate-300 text-slate-700")}>
                  {dp.applyToChales ? 'SIM' : 'NÃO'}
                </Badge>
              </button>

              <button
                type="button"
                onClick={() => updateDp({ applyToKiosks: !dp.applyToKiosks })}
                className={cn(
                  "p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-2",
                  dp.applyToKiosks
                    ? "bg-amber-50 border-amber-400 text-amber-950"
                    : "bg-slate-50 border-slate-200 text-slate-500"
                )}
              >
                <div>
                  <span className="text-xs font-black uppercase block">Aplicar nos Quiosques</span>
                  <span className="text-[10.5px] font-medium block">Opcional p/ datas concorridas</span>
                </div>
                <Badge className={cn("text-[10px] font-black", dp.applyToKiosks ? "bg-amber-500 text-slate-950" : "bg-slate-300 text-slate-700")}>
                  {dp.applyToKiosks ? 'SIM' : 'NÃO'}
                </Badge>
              </button>

              <button
                type="button"
                onClick={() => updateDp({ showScarcityBadge: !dp.showScarcityBadge })}
                className={cn(
                  "p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-2",
                  dp.showScarcityBadge
                    ? "bg-indigo-50 border-indigo-400 text-indigo-950"
                    : "bg-slate-50 border-slate-200 text-slate-500"
                )}
              >
                <div>
                  <span className="text-xs font-black uppercase block">Selo "Últimas Unidades"</span>
                  <span className="text-[10.5px] font-medium block">Exibe aviso de alta procura no site</span>
                </div>
                <Badge className={cn("text-[10px] font-black", dp.showScarcityBadge ? "bg-indigo-600 text-white" : "bg-slate-300 text-slate-700")}>
                  {dp.showScarcityBadge ? 'SIM' : 'NÃO'}
                </Badge>
              </button>
            </div>

            {/* Editor de Faixas (Lotes de Ocupação) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-black uppercase text-slate-700">
                  Faixas de Acréscimo Automático por Ocupação:
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const lastMin = sortedTiers.length > 0 ? sortedTiers[sortedTiers.length - 1].minOccupancyPct : 50;
                    const lastInc = sortedTiers.length > 0 ? sortedTiers[sortedTiers.length - 1].increasePct : 10;
                    const nextMin = Math.min(95, lastMin + 15);
                    const nextInc = Math.min(100, lastInc + 10);
                    updateDp({
                      tiers: [
                        ...dp.tiers,
                        { minOccupancyPct: nextMin, increasePct: nextInc, label: `Lotação Máxima (${nextMin}%+)` },
                      ],
                    });
                  }}
                  className="h-8 rounded-xl text-[11px] font-black border-indigo-300 text-indigo-800 hover:bg-indigo-50"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Adicionar Faixa
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dp.tiers.map((tier, idx) => (
                  <div key={idx} className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Input
                        value={tier.label}
                        onChange={(e) => {
                          const next = [...dp.tiers];
                          next[idx] = { ...next[idx], label: e.target.value };
                          updateDp({ tiers: next });
                        }}
                        className="h-8 bg-white text-xs font-black text-slate-900"
                        placeholder="Nome da faixa"
                      />
                      {dp.tiers.length > 1 && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            const next = dp.tiers.filter((_, i) => i !== idx);
                            updateDp({ tiers: next });
                          }}
                          className="h-8 w-8 text-rose-600 hover:bg-rose-50 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <Label className="text-[10px] font-bold uppercase text-slate-500">A partir de (% ocupado)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={99}
                          value={tier.minOccupancyPct}
                          onChange={(e) => {
                            const next = [...dp.tiers];
                            next[idx] = { ...next[idx], minOccupancyPct: Math.max(1, Math.min(99, Number(e.target.value) || 1)) };
                            updateDp({ tiers: next });
                          }}
                          className="h-9 bg-white text-sm font-black text-indigo-900"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px] font-bold uppercase text-slate-500">Acréscimo (+%)</Label>
                        <Input
                          type="number"
                          min={0}
                          max={150}
                          value={tier.increasePct}
                          onChange={(e) => {
                            const next = [...dp.tiers];
                            next[idx] = { ...next[idx], increasePct: Math.max(0, Math.min(150, Number(e.target.value) || 0)) };
                            updateDp({ tiers: next });
                          }}
                          className="h-9 bg-white text-sm font-black text-emerald-800"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Simulador ao Vivo com os Valores Reais do Catálogo */}
            <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-emerald-950 rounded-2xl p-4 text-white space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                  📊 Simulação ao Vivo (Base: Sábado / Feriado • {totalActiveChales} Chalés Ativos)
                </span>
                <span className="text-[10px] font-bold text-emerald-200">
                  * Chalés Harmonia de proprietários mantêm a tabela contratada
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="bg-white/10 border border-white/15 rounded-xl p-3">
                  <span className="text-[10px] font-black uppercase text-emerald-300 block">
                    0% até {(sortedTiers[0]?.minOccupancyPct || 50) - 1}% ocupado
                  </span>
                  <span className="text-xs font-black text-white block mt-1">
                    Casal: {formatCurrency(satCasalBase)} • Indiv.: {formatCurrency(satIndBase)}
                  </span>
                  <span className="text-[10px] text-slate-300 block mt-0.5">
                    Preço normal (+0%)
                  </span>
                </div>

                {sortedTiers.slice(0, 2).map((t, i) => {
                  const unitsNeeded = Math.ceil((t.minOccupancyPct / 100) * totalActiveChales);
                  const casPrice = Math.round(satCasalBase * (1 + t.increasePct / 100));
                  const indPrice = Math.round(satIndBase * (1 + t.increasePct / 100));
                  const kioskSim = Math.round(kioskMedBase * (1 + t.increasePct / 100));
                  return (
                    <div key={i} className="bg-amber-400/15 border border-amber-400/40 rounded-xl p-3">
                      <span className="text-[10px] font-black uppercase text-amber-300 block">
                        {t.minOccupancyPct}%+ ocupado ({unitsNeeded}+ de {totalActiveChales} chalés)
                      </span>
                      <span className="text-xs font-black text-white block mt-1">
                        Casal: {formatCurrency(casPrice)} • Indiv.: {formatCurrency(indPrice)}
                      </span>
                      <span className="text-[10px] text-amber-200 font-bold block mt-0.5">
                        +{t.increasePct}% automático{dp.applyToKiosks ? ` · Quiosque Médio: ${formatCurrency(kioskSim)}` : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3. QUIOSQUES */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <span className="p-2 rounded-xl bg-amber-100 text-amber-800">
            <Tent className="w-5 h-5" />
          </span>
          <div>
            <h4 className="text-sm font-black uppercase text-slate-900">Quiosques — Quantidades, Valores & Informações</h4>
            <p className="text-[11px] text-slate-500 font-medium">
              Ajuste o preço, a quantidade disponível, a capacidade e a descrição exibida aos clientes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['maior', 'menor', 'familiar'] as const).map((kKey) => {
            const k = draft.kiosks[kKey];
            return (
              <div key={kKey} className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Input
                    value={k.label}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        kiosks: { ...prev.kiosks, [kKey]: { ...prev.kiosks[kKey], label: e.target.value } },
                      }))
                    }
                    className="h-8 bg-white text-xs font-black text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[10px] font-bold text-slate-600">Valor (R$)</Label>
                    <Input
                      type="number"
                      value={k.price}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          kiosks: { ...prev.kiosks, [kKey]: { ...prev.kiosks[kKey], price: Number(e.target.value) || 0 } },
                        }))
                      }
                      className="h-9 bg-white text-xs font-bold"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] font-bold text-slate-600">Quantidade</Label>
                    <Input
                      type="number"
                      min={0}
                      max={30}
                      value={k.available}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          kiosks: {
                            ...prev.kiosks,
                            [kKey]: { ...prev.kiosks[kKey], available: Math.max(0, Number(e.target.value) || 0) },
                          },
                        }))
                      }
                      className="h-9 bg-white text-xs font-bold"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-[10px] font-bold text-slate-600">Capacidade</Label>
                  <Input
                    value={k.capacity}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        kiosks: { ...prev.kiosks, [kKey]: { ...prev.kiosks[kKey], capacity: e.target.value } },
                      }))
                    }
                    className="h-8 bg-white text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10px] font-bold text-slate-600">Informações / Descrição</Label>
                  <Input
                    value={k.description}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        kiosks: { ...prev.kiosks, [kKey]: { ...prev.kiosks[kKey], description: e.target.value } },
                      }))
                    }
                    className="h-8 bg-white text-xs"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3B. CAMPING, MOTORHOME & PESCA ESPORTIVA — VALORES */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <Tent className="w-5 h-5" />
            </span>
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900">
                Camping, Motorhome & Pesca Esportiva — Valores
              </h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Configure as diárias do Camping, Motorhome e a taxa da Pesca Esportiva — tudo sincroniza automaticamente com o site.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 shrink-0">
            <Label className="text-[10px] font-black uppercase text-emerald-900 whitespace-nowrap">
              Desc. 2 Pernoites (%):
            </Label>
            <Input
              type="number"
              min={0}
              max={50}
              value={draft.camping?.twoNightDiscountPct ?? 10}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  camping: {
                    tentIndividual: prev.camping?.tentIndividual ?? 115,
                    tentCouple: prev.camping?.tentCouple ?? 190,
                    tentExtra: prev.camping?.tentExtra ?? 95,
                    motorhomeIndividual: prev.camping?.motorhomeIndividual ?? 150,
                    motorhomeCouple: prev.camping?.motorhomeCouple ?? 240,
                    motorhomeExtra: prev.camping?.motorhomeExtra ?? 100,
                    twoNightDiscountPct: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                  },
                }))
              }
              className="h-8 w-16 bg-white text-xs font-black text-center"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Barraca Própria */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <span className="text-xs font-black uppercase text-slate-900 block">⛺ Camping Barraca Própria</span>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Indiv. (R$)</Label>
                <Input
                  type="number"
                  value={draft.camping?.tentIndividual ?? 115}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      camping: {
                        tentIndividual: Number(e.target.value) || 0,
                        tentCouple: prev.camping?.tentCouple ?? 190,
                        tentExtra: prev.camping?.tentExtra ?? 95,
                        motorhomeIndividual: prev.camping?.motorhomeIndividual ?? 150,
                        motorhomeCouple: prev.camping?.motorhomeCouple ?? 240,
                        motorhomeExtra: prev.camping?.motorhomeExtra ?? 100,
                        twoNightDiscountPct: prev.camping?.twoNightDiscountPct ?? 10,
                      },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Casal (R$)</Label>
                <Input
                  type="number"
                  value={draft.camping?.tentCouple ?? 190}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      camping: {
                        tentIndividual: prev.camping?.tentIndividual ?? 115,
                        tentCouple: Number(e.target.value) || 0,
                        tentExtra: prev.camping?.tentExtra ?? 95,
                        motorhomeIndividual: prev.camping?.motorhomeIndividual ?? 150,
                        motorhomeCouple: prev.camping?.motorhomeCouple ?? 240,
                        motorhomeExtra: prev.camping?.motorhomeExtra ?? 100,
                        twoNightDiscountPct: prev.camping?.twoNightDiscountPct ?? 10,
                      },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Adic. (R$)</Label>
                <Input
                  type="number"
                  value={draft.camping?.tentExtra ?? 95}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      camping: {
                        tentIndividual: prev.camping?.tentIndividual ?? 115,
                        tentCouple: prev.camping?.tentCouple ?? 190,
                        tentExtra: Number(e.target.value) || 0,
                        motorhomeIndividual: prev.camping?.motorhomeIndividual ?? 150,
                        motorhomeCouple: prev.camping?.motorhomeCouple ?? 240,
                        motorhomeExtra: prev.camping?.motorhomeExtra ?? 100,
                        twoNightDiscountPct: prev.camping?.twoNightDiscountPct ?? 10,
                      },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
            </div>
          </div>

          {/* Motorhome / Trailer */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <span className="text-xs font-black uppercase text-slate-900 block">🚐 Motorhome / Trailer</span>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Indiv. (R$)</Label>
                <Input
                  type="number"
                  value={draft.camping?.motorhomeIndividual ?? 150}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      camping: {
                        tentIndividual: prev.camping?.tentIndividual ?? 115,
                        tentCouple: prev.camping?.tentCouple ?? 190,
                        tentExtra: prev.camping?.tentExtra ?? 95,
                        motorhomeIndividual: Number(e.target.value) || 0,
                        motorhomeCouple: prev.camping?.motorhomeCouple ?? 240,
                        motorhomeExtra: prev.camping?.motorhomeExtra ?? 100,
                        twoNightDiscountPct: prev.camping?.twoNightDiscountPct ?? 10,
                      },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Casal (R$)</Label>
                <Input
                  type="number"
                  value={draft.camping?.motorhomeCouple ?? 240}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      camping: {
                        tentIndividual: prev.camping?.tentIndividual ?? 115,
                        tentCouple: prev.camping?.tentCouple ?? 190,
                        tentExtra: prev.camping?.tentExtra ?? 95,
                        motorhomeIndividual: prev.camping?.motorhomeIndividual ?? 150,
                        motorhomeCouple: Number(e.target.value) || 0,
                        motorhomeExtra: prev.camping?.motorhomeExtra ?? 100,
                        twoNightDiscountPct: prev.camping?.twoNightDiscountPct ?? 10,
                      },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <Label className="text-[10px] font-bold text-slate-600">Adic. (R$)</Label>
                <Input
                  type="number"
                  value={draft.camping?.motorhomeExtra ?? 100}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      camping: {
                        tentIndividual: prev.camping?.tentIndividual ?? 115,
                        tentCouple: prev.camping?.tentCouple ?? 190,
                        tentExtra: prev.camping?.tentExtra ?? 95,
                        motorhomeIndividual: prev.camping?.motorhomeIndividual ?? 150,
                        motorhomeCouple: prev.camping?.motorhomeCouple ?? 240,
                        motorhomeExtra: Number(e.target.value) || 0,
                        twoNightDiscountPct: prev.camping?.twoNightDiscountPct ?? 10,
                      },
                    }))
                  }
                  className="h-8 bg-white text-xs font-bold"
                />
              </div>
            </div>
          </div>

          {/* Pesca Esportiva */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5 flex flex-col justify-between">
            <span className="text-xs font-black uppercase text-slate-900 block">🎣 Pesca Esportiva (Diversões)</span>
            <div>
              <Label className="text-[10px] font-bold text-slate-600">Taxa por pessoa / vara (R$)</Label>
              <Input
                type="number"
                value={draft.additionals?.pesca ?? 20}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    additionals: {
                      pesca: Math.max(0, Number(e.target.value) || 0),
                    },
                  }))
                }
                className="h-9 bg-white text-xs font-bold mt-1"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 4. CRIAR NOVOS PRODUTOS / EVENTOS ESPECIAIS */}
      <div className="bg-white rounded-3xl border-2 border-emerald-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <PackagePlus className="w-5 h-5" />
            </span>
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900">
                Eventos Especiais & Produtos Adicionais (Online ou WhatsApp)
              </h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Itens criados aqui aparecem junto com a Pesca Esportiva na etapa de Diversões / Extras. Você escolhe se o cliente reserva pelo site ou se é encaminhado para o WhatsApp.
              </p>
            </div>
          </div>
          {editingProdId && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={resetProductForm}
              className="h-8 px-3 rounded-lg text-xs font-bold text-slate-700"
            >
              <X className="w-3.5 h-3.5 mr-1" /> Cancelar Edição
            </Button>
          )}
        </div>

        <div className="space-y-3 bg-emerald-50/50 p-4 rounded-2xl border border-emerald-200/70">
          {/* Seletor de Modo de Reserva */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="text-[10px] font-black uppercase text-emerald-950 shrink-0">
              Modo de Reserva:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
              <button
                type="button"
                onClick={() => setNewProdBookingMode('online')}
                className={cn(
                  'px-3 py-2 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center gap-2',
                  newProdBookingMode === 'online'
                    ? 'bg-emerald-700 border-emerald-800 text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
                )}
              >
                <ShoppingCart className="w-4 h-4 shrink-0" />
                <div>
                  <div className="text-[11px] font-black uppercase">Reserva Online pelo Site</div>
                  <div className={cn('text-[10px]', newProdBookingMode === 'online' ? 'text-emerald-100' : 'text-slate-500')}>
                    Cliente escolhe quantidade e paga no carrinho
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setNewProdBookingMode('whatsapp')}
                className={cn(
                  'px-3 py-2 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center gap-2',
                  newProdBookingMode === 'whatsapp'
                    ? 'bg-amber-400 border-amber-500 text-slate-950 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                )}
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <div>
                  <div className="text-[11px] font-black uppercase">Encaminhar para WhatsApp</div>
                  <div className={cn('text-[10px]', newProdBookingMode === 'whatsapp' ? 'text-slate-900' : 'text-slate-500')}>
                    Divulga no site e direciona para a coordenadora
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5">
            <div className="md:col-span-2">
              <Label className="text-[10px] font-black uppercase text-emerald-950">Nome do Evento / Produto *</Label>
              <Input
                placeholder="Ex: Jantar de Réveillon, Dia dos Namorados..."
                value={newProdName}
                onChange={(e) => setNewProdName(e.target.value)}
                className="h-9 bg-white text-xs font-bold"
              />
            </div>
            <div>
              <Label className="text-[10px] font-black uppercase text-emerald-950">Categoria</Label>
              <select
                value={newProdCategory}
                onChange={(e) => setNewProdCategory(e.target.value as CustomProductItem['category'])}
                className="w-full h-9 px-2 rounded-md border border-slate-300 bg-white text-xs font-bold"
              >
                <option value="Eventos Especiais">Eventos Especiais</option>
                <option value="Diversões / Extras">Diversões / Extras</option>
                <option value="Aluguel / Equipamentos">Aluguel / Equipamentos</option>
                <option value="Experiências">Experiências</option>
                <option value="Outros">Outros</option>
              </select>
            </div>
            <div>
              <Label className="text-[10px] font-black uppercase text-emerald-950">Valor (R$) *</Label>
              <Input
                type="number"
                placeholder="150"
                value={newProdPrice}
                onChange={(e) => setNewProdPrice(e.target.value)}
                className="h-9 bg-white text-xs font-bold"
              />
            </div>
            <div>
              <Label className="text-[10px] font-black uppercase text-emerald-950">Unidade</Label>
              <Input
                placeholder="por pessoa"
                value={newProdUnit}
                onChange={(e) => setNewProdUnit(e.target.value)}
                className="h-9 bg-white text-xs"
              />
            </div>
            <div>
              <Label className="text-[10px] font-black uppercase text-emerald-950">Qtd Máx (Online)</Label>
              <Input
                type="number"
                min={1}
                max={50}
                placeholder="10"
                value={newProdMaxQty}
                onChange={(e) => setNewProdMaxQty(e.target.value)}
                className="h-9 bg-white text-xs font-bold"
              />
            </div>

            <div className="md:col-span-2">
              <Label className="text-[10px] font-black uppercase text-emerald-950">Data / Destaque do Evento</Label>
              <Input
                placeholder="Ex: 31 de Dezembro • Ariquemes/RO"
                value={newProdEventDateLabel}
                onChange={(e) => setNewProdEventDateLabel(e.target.value)}
                className="h-8 bg-white text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-[10px] font-black uppercase text-emerald-950">Regra de Crianças / Observação</Label>
              <Input
                placeholder="Ex: Crianças de até 11 anos não pagam"
                value={newProdPriceNote}
                onChange={(e) => setNewProdPriceNote(e.target.value)}
                className="h-8 bg-white text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-[10px] font-black uppercase text-emerald-950">Imagem / Cartaz (URL ou /images/...)</Label>
              <Input
                placeholder="Ex: /images/reveillon-2027.jpg"
                value={newProdImageUrl}
                onChange={(e) => setNewProdImageUrl(e.target.value)}
                className="h-8 bg-white text-xs"
              />
            </div>

            <div className="md:col-span-6">
              <Label className="text-[10px] font-black uppercase text-emerald-950">Resumo Curto (visível no card)</Label>
              <Input
                placeholder="Descrição resumida exibida no cartão do evento ou serviço"
                value={newProdDesc}
                onChange={(e) => setNewProdDesc(e.target.value)}
                className="h-8 bg-white text-xs"
              />
            </div>

            <div className="md:col-span-6">
              <Label className="text-[10px] font-black uppercase text-emerald-950">
                Texto Completo / Cardápio / Detalhes (aba expansível "Ver detalhes")
              </Label>
              <Textarea
                rows={4}
                placeholder="Cole aqui o texto completo do evento, cardápio, horários e informações adicionais..."
                value={newProdFullDetails}
                onChange={(e) => setNewProdFullDetails(e.target.value)}
                className="bg-white text-xs"
              />
            </div>

            {newProdBookingMode === 'whatsapp' && (
              <>
                <div className="md:col-span-2">
                  <Label className="text-[10px] font-black uppercase text-emerald-950">Nome da Coordenadora / Contato</Label>
                  <Input
                    placeholder="Ex: Elaine"
                    value={newProdWhatsappContact}
                    onChange={(e) => setNewProdWhatsappContact(e.target.value)}
                    className="h-8 bg-white text-xs font-bold"
                  />
                </div>
                <div className="md:col-span-2">
                  <Label className="text-[10px] font-black uppercase text-emerald-950">WhatsApp para Reserva</Label>
                  <Input
                    placeholder="(69) 99215-7256"
                    value={newProdWhatsappPhone}
                    onChange={(e) => setNewProdWhatsappPhone(e.target.value)}
                    className="h-8 bg-white text-xs font-bold"
                  />
                </div>
                <div className="md:col-span-2">
                  <Label className="text-[10px] font-black uppercase text-emerald-950">Mensagem Pré-preenchida (opcional)</Label>
                  <Input
                    placeholder="Olá Elaine! Gostaria de reservar..."
                    value={newProdWhatsappMessage}
                    onChange={(e) => setNewProdWhatsappMessage(e.target.value)}
                    className="h-8 bg-white text-xs"
                  />
                </div>
              </>
            )}

            <div className="md:col-span-6 flex justify-end pt-1">
              <Button
                type="button"
                onClick={handleAddCustomProduct}
                className="h-9 px-5 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs uppercase rounded-xl cursor-pointer"
              >
                <Plus className="w-4 h-4 mr-1" />
                {editingProdId ? 'Atualizar Item na Lista' : 'Adicionar Evento / Produto'}
              </Button>
            </div>
          </div>
        </div>

        {/* Lista de Produtos Personalizados e Eventos Especiais */}
        {draft.customProducts.length > 0 ? (
          <div className="grid grid-cols-1 gap-3">
            {draft.customProducts.map((prod) => {
              const isWa = prod.bookingMode === 'whatsapp';
              return (
                <div
                  key={prod.id}
                  className={cn(
                    'p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                    prod.active ? 'bg-white border-emerald-200' : 'bg-slate-50 border-slate-200 opacity-60'
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {prod.imageUrl && (
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        className="w-12 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-black text-slate-900 uppercase">{prod.name}</span>
                        <Badge className="bg-emerald-100 text-emerald-800 border-0 text-[9px] font-black">
                          {formatCurrency(prod.price)}
                        </Badge>
                        <Badge
                          className={cn(
                            'border-0 text-[9px] font-black uppercase',
                            isWa ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'
                          )}
                        >
                          {isWa ? 'WhatsApp' : 'Reserva Online'}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                        {prod.eventDateLabel ? `${prod.eventDateLabel} · ` : ''}
                        {prod.category} · {prod.unitLabel}
                        {prod.priceNote ? ` · ${prod.priceNote}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          customProducts: prev.customProducts.map((p) =>
                            p.id === prod.id
                              ? { ...p, bookingMode: p.bookingMode === 'whatsapp' ? 'online' : 'whatsapp' }
                              : p
                          ),
                        }))
                      }
                      className="h-8 px-2.5 text-[10px] font-black uppercase rounded-lg"
                      title="Alternar entre Reserva Online pelo Site e Encaminhar para WhatsApp"
                    >
                      {isWa ? (
                        <>
                          <ShoppingCart className="w-3.5 h-3.5 mr-1 text-blue-600" />
                          Mudar p/ Site
                        </>
                      ) : (
                        <>
                          <MessageCircle className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          Mudar p/ WhatsApp
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleStartEditProduct(prod)}
                      className="h-8 px-2.5 text-[10px] font-black uppercase rounded-lg"
                      title="Editar detalhes do evento/produto"
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1" />
                      Editar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          customProducts: prev.customProducts.map((p) =>
                            p.id === prod.id ? { ...p, active: !p.active } : p
                          ),
                        }))
                      }
                      className="h-8 px-2.5 text-[10px] font-black uppercase rounded-lg"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      {prod.active ? 'Ativo' : 'Pausado'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          customProducts: prev.customProducts.filter((p) => p.id !== prod.id),
                        }))
                      }
                      className="h-8 w-8 p-0 text-rose-600 hover:bg-rose-50 rounded-lg"
                      title="Excluir produto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic text-center py-4">
            Nenhum produto personalizado ou evento especial criado ainda. Use o formulário acima para criar!
          </p>
        )}
      </div>
    </div>
  );
}
