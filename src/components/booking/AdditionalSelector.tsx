import { useState, useEffect } from 'react';
import { QuantityStepper } from '@/components/QuantityStepper';
import { AdditionalItem, ADDITIONAL_INFO, formatCurrency } from '@/lib/booking-types';
import { CustomProductItem } from '@/lib/catalog-config';
import {
  Fish,
  CircleDot,
  Sparkles,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  CalendarHeart,
  MessageCircle,
  ZoomIn,
  Ticket,
  Copy,
  Check,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useServices } from '@/hooks/useServices';
import { useCatalogConfig } from '@/hooks/useCatalogConfig';
import { getGlobalSetting } from '@/lib/booking-service';
import { useToast } from '@/hooks/use-toast';

const ICONS: Record<string, typeof Fish> = {
  'pesca': Fish,
  'futebol-sabao': CircleDot,
};

function getEventWhatsAppMessage(prod: CustomProductItem): string {
  const defaultMsg = `Olá${prod.whatsappContactName ? ` ${prod.whatsappContactName}` : ''}! Vi no site do Balneário Lessa sobre "${prod.name}" e gostaria de fazer minha reserva.`;
  return (prod.whatsappMessage || defaultMsg).trim();
}

function buildWhatsAppUrl(prod: CustomProductItem): string {
  const digits = String(prod.whatsappPhone || '5569992157256').replace(/\D/g, '');
  const fullPhone = digits.startsWith('55') ? digits : `55${digits}`;
  const text = encodeURIComponent(getEventWhatsAppMessage(prod));
  return `https://wa.me/${fullPhone}?text=${text}`;
}

function formatPhoneDisplay(phone?: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return phone || '';
}

interface Props {
  additionals: AdditionalItem[];
  onUpdate: (index: number, updates: Partial<AdditionalItem>) => void;
}

export function AdditionalSelector({ additionals, onUpdate }: Props) {
  const { getPrice } = useServices();
  const { config: catalogConfig } = useCatalogConfig();
  const { toast } = useToast();
  const [disabledServices, setDisabledServices] = useState<Record<string, boolean>>({
    'futebol-sabao': false,
    'pesca': false,
  });
  const [expandedInfo, setExpandedInfo] = useState<Record<string, boolean>>({});
  const [previewEvent, setPreviewEvent] = useState<CustomProductItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyText = async (key: string, text: string, label: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedKey(key);
      toast({
        title: `✓ ${label} copiado!`,
        description: text.length > 90 ? `${text.slice(0, 90)}...` : text,
      });
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2500);
    } catch {
      toast({
        title: 'Não foi possível copiar automaticamente',
        description: 'Tente copiar manualmente o número ou clique no botão do WhatsApp.',
        variant: 'destructive',
      });
    }
  };

  const toggleExpand = (type: string) => {
    setExpandedInfo((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  useEffect(() => {
    async function loadSettings() {
      const fsBlocked = await getGlobalSetting('disable_futebol_sabao', false);
      const pescaBlocked = await getGlobalSetting('disable_pesca', false);
      setDisabledServices({
        'futebol-sabao': !!fsBlocked,
        'pesca': !!pescaBlocked,
      });
    }
    loadSettings();
  }, []);

  useEffect(() => {
    additionals.forEach((item, i) => {
      if (disabledServices[item.type] && item.quantity > 0) {
        onUpdate(i, { quantity: 0 });
      }
    });
  }, [disabledServices, additionals, onUpdate]);

  const activeWhatsappEvents = (catalogConfig.customProducts || []).filter(
    (p) => p.active && p.bookingMode === 'whatsapp'
  );

  const visibleAdditionals = additionals.filter((item) => {
    if (item.type === 'futebol-sabao') return false;
    if (ADDITIONAL_INFO[item.type]) return true;
    const customProd = (catalogConfig.customProducts || []).find((p) => p.id === item.type);
    return Boolean(customProd && customProd.active && (customProd.bookingMode || 'online') !== 'whatsapp');
  });

  return (
    <div className="space-y-4">
      {/* 1. ITENS ADICIONAIS COM RESERVA ONLINE (Pesca Esportiva + Produtos/Eventos em modo Online) */}
      {visibleAdditionals.map((item) => {
        const i = additionals.findIndex((a) => a.type === item.type);
        const customProd = (catalogConfig.customProducts || []).find((p) => p.id === item.type);
        const info = ADDITIONAL_INFO[item.type] || {
          label: customProd?.name || item.type,
          price: customProd?.price ?? 0,
          description: customProd?.description || 'Serviço adicional disponível para reserva.',
        };
        const basePrice = customProd
          ? Number(customProd.price || 0)
          : item.type === 'pesca'
            ? (catalogConfig.additionals?.pesca ?? getPrice(`add_${item.type}`, info.price))
            : getPrice(`add_${item.type}`, info.price);
        const Icon = ICONS[item.type] || (customProd?.category === 'Eventos Especiais' ? CalendarHeart : Sparkles);
        const isDisabled = disabledServices[item.type];
        const isSelected = item.quantity > 0;
        const isExpanded = !!expandedInfo[item.type];
        const hasRichDetails = Boolean(customProd?.fullDetails || customProd?.description);

        return (
          <div
            key={item.type}
            className={`bg-white rounded-2xl border-2 p-3.5 sm:p-5 shadow-md transition-all duration-200 ${
              isSelected
                ? 'border-amber-400 ring-2 ring-amber-400/20 shadow-lg'
                : 'border-emerald-200 hover:border-emerald-400'
            }`}
          >
            {/* Banner opcional quando for Evento Especial em modo Online */}
            {customProd?.imageUrl && (
              <div className="mb-3 flex flex-col sm:flex-row gap-3 items-start bg-gradient-to-r from-amber-50 via-white to-emerald-50/60 p-2.5 rounded-xl border border-amber-200/80">
                <button
                  type="button"
                  onClick={() => setPreviewEvent(customProd)}
                  className="relative group w-full sm:w-28 h-36 sm:h-28 rounded-xl overflow-hidden border border-amber-300 shrink-0 cursor-pointer"
                  title="Clique para ampliar o cartaz"
                >
                  <img
                    src={customProd.imageUrl}
                    alt={customProd.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute bottom-1.5 right-1.5 bg-black/70 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-1">
                    <ZoomIn className="w-3 h-3" /> Ampliar
                  </span>
                </button>
                <div className="min-w-0 flex-1 space-y-1">
                  {customProd.eventDateLabel && (
                    <Badge className="bg-amber-400 hover:bg-amber-400 text-slate-950 text-[9.5px] font-black uppercase px-2 py-0.5">
                      ✨ {customProd.eventDateLabel}
                    </Badge>
                  )}
                  <p className="text-xs text-slate-700 font-medium leading-relaxed">
                    {customProd.description}
                  </p>
                  {customProd.priceNote && (
                    <p className="text-[11px] font-black text-emerald-800 bg-emerald-100/80 inline-block px-2 py-0.5 rounded-md">
                      🎟️ {customProd.priceNote}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Linha Principal: Ícone + Título + Valor + Seletor de Quantidade */}
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                <div
                  className={`flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-xl shrink-0 transition-transform ${
                    isSelected ? 'bg-amber-400 text-slate-950 scale-105' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <h4 className="font-sans font-black text-[11px] sm:text-sm md:text-base text-emerald-950 uppercase tracking-tight whitespace-nowrap leading-tight truncate">
                      {info.label}
                    </h4>
                    {isSelected && (
                      <Badge className="bg-amber-400 hover:bg-amber-400 text-slate-950 text-[8.5px] sm:text-[9px] font-black uppercase px-1.5 sm:px-2 py-0.2 whitespace-nowrap shrink-0">
                        {item.quantity}x
                      </Badge>
                    )}
                  </div>

                  <p className="text-emerald-900 font-black text-[11px] sm:text-sm flex items-baseline gap-1 mt-0.5 whitespace-nowrap">
                    {item.quantity >= 1 ? (
                      <span className="flex items-center gap-1 sm:gap-1.5 flex-nowrap">
                        <span className="text-muted-foreground text-[10px] sm:text-xs font-medium">
                          {formatCurrency(basePrice)} x {item.quantity} =
                        </span>
                        <span className="text-amber-600 font-black text-xs sm:text-base">
                          {formatCurrency(basePrice * item.quantity)}
                        </span>
                      </span>
                    ) : (
                      <span className="text-emerald-800 font-bold text-[11px] sm:text-sm">
                        {formatCurrency(basePrice)}
                        {customProd?.unitLabel
                          ? ` / ${customProd.unitLabel.replace(/^por\s+/i, '')}`
                          : item.type === 'futebol-sabao'
                            ? ' / pessoa'
                            : ''}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {isDisabled ? (
                  <span className="text-[10px] font-black text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-xl uppercase tracking-wider whitespace-nowrap">
                    Indisponível
                  </span>
                ) : (
                  <div className="bg-emerald-50/80 p-1 sm:p-1.5 rounded-xl border border-emerald-200">
                    <QuantityStepper
                      value={item.quantity}
                      max={customProd?.maxQuantity || 20}
                      onChange={(q) => onUpdate(i, { quantity: q })}
                      size="sm"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Aba Expansível Chamativa: Saiba mais: Regras e Condições / Detalhes */}
            {(item.type === 'pesca' || item.type === 'futebol-sabao' || hasRichDetails) && (
              <div className="mt-3 pt-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => toggleExpand(item.type)}
                  className="w-full flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-emerald-950 via-[#042817] to-slate-950 hover:from-emerald-900 hover:to-emerald-950 border-2 border-amber-400 text-white shadow-md transition-all cursor-pointer group"
                >
                  <span className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-black uppercase tracking-tight sm:tracking-wider text-amber-300 whitespace-nowrap min-w-0 truncate">
                    <span className="p-1 rounded-lg bg-amber-400 text-slate-950 shrink-0 shadow-2xs">
                      <AlertCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[2.5]" />
                    </span>
                    <span className="truncate">
                      {customProd?.category === 'Eventos Especiais'
                        ? 'Ver cardápio e detalhes completos'
                        : 'Saiba mais: Regras e Condições'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 bg-amber-400 group-hover:bg-amber-300 text-slate-950 font-black text-[9.5px] sm:text-[10px] uppercase px-2 sm:px-2.5 py-1 rounded-lg shrink-0 whitespace-nowrap shadow-2xs transition-colors">
                    {isExpanded ? 'Fechar' : 'Ver detalhes'}
                    {isExpanded ? (
                      <ChevronUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]" />
                    ) : (
                      <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3]" />
                    )}
                  </span>
                </button>

                {isExpanded && (
                  <div className="mt-2 animate-in fade-in slide-in-from-top-1 duration-200">
                    {item.type === 'pesca' && (
                      <div className="bg-amber-50/90 border border-amber-200 p-3.5 rounded-xl space-y-1.5">
                        <div className="flex items-center gap-1.5 text-amber-900 font-black text-xs uppercase tracking-tight">
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>Regras da Pesca Esportiva:</span>
                        </div>
                        <ul className="text-xs text-amber-900/90 leading-relaxed space-y-1 list-disc list-inside font-medium pl-1">
                          <li>Taxa cobrada por cada vara do cliente (traga seu equipamento).</li>
                          <li>Permitido linha 0.50/0.60 sem filamento e anzol sem fisga.</li>
                          <li>Proibido o uso de iscas artificiais.</li>
                          <li>Peixes: Tambaqui, pirarara, pintado e tucunaré (pesque e solte).</li>
                        </ul>
                      </div>
                    )}

                    {item.type === 'futebol-sabao' && (
                      <div className="bg-emerald-50/90 border border-emerald-200 p-3.5 rounded-xl space-y-1.5">
                        <div className="flex items-center gap-1.5 text-emerald-950 font-black text-xs uppercase tracking-tight">
                          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>Informações da Quadra de Sabão:</span>
                        </div>
                        <p className="text-xs text-emerald-900/90 leading-relaxed font-medium">
                          Partidas de pura diversão! Recomendado 2 pessoas adultas para cada time ou 3 crianças para cada equipe (máximo 4 a 6 pessoas por partida simultânea).
                        </p>
                      </div>
                    )}

                    {customProd && (
                      <div className="bg-amber-50/80 border border-amber-200 p-3.5 rounded-xl space-y-2">
                        <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line font-medium">
                          {customProd.fullDetails || customProd.description}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* 2. EVENTOS ESPECIAIS EM MODO WHATSAPP */}
      {activeWhatsappEvents.map((ev) => {
        const isExpanded = !!expandedInfo[ev.id];
        const waUrl = buildWhatsAppUrl(ev);
        const formattedPhone = formatPhoneDisplay(ev.whatsappPhone);

        return (
          <div
            key={ev.id}
            className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-[#042817] via-emerald-950 to-slate-950 text-white shadow-xl overflow-hidden"
          >
            {/* Cabeçalho + Cartaz + Resumo */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4">
              {ev.imageUrl && (
                <button
                  type="button"
                  onClick={() => setPreviewEvent(ev)}
                  className="relative group w-full sm:w-36 md:w-40 h-56 sm:h-52 rounded-2xl overflow-hidden border-2 border-amber-400/70 shadow-lg shrink-0 cursor-pointer bg-black/30"
                  title="Clique para ampliar a imagem do evento"
                >
                  <img
                    src={ev.imageUrl}
                    alt={ev.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute bottom-2 right-2 bg-black/75 text-amber-300 text-[10px] font-black uppercase px-2 py-1 rounded-lg flex items-center gap-1 backdrop-blur-xs border border-amber-400/40">
                    <ZoomIn className="w-3 h-3" /> Ver Cartaz
                  </span>
                </button>
              )}

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge className="bg-amber-400 hover:bg-amber-400 text-slate-950 text-[9.5px] font-black uppercase tracking-wider px-2.5 py-0.5">
                      ✨ Evento Especial
                    </Badge>
                    {ev.eventDateLabel && (
                      <Badge className="bg-white/15 hover:bg-white/15 text-amber-200 border border-amber-300/40 text-[9.5px] font-bold px-2.5 py-0.5">
                        {ev.eventDateLabel}
                      </Badge>
                    )}
                  </div>

                  <h4 className="font-serif text-lg sm:text-xl font-black text-amber-300 tracking-tight leading-tight">
                    {ev.name}
                  </h4>

                  <p className="text-xs sm:text-[13px] text-emerald-100/95 leading-relaxed">
                    {ev.description}
                  </p>

                  {/* Preço + Regra de Crianças */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 bg-amber-400/20 border border-amber-400/60 text-amber-300 font-black text-xs sm:text-sm px-3 py-1 rounded-xl">
                      <Ticket className="w-4 h-4 shrink-0" />
                      {formatCurrency(ev.price)} {ev.unitLabel ? `/ ${ev.unitLabel.replace(/^por\s+/i, '')}` : ''}
                    </span>
                    {ev.priceNote && (
                      <span className="text-[11px] font-bold text-emerald-200 bg-white/10 border border-white/15 px-2.5 py-1 rounded-xl">
                        {ev.priceNote}
                      </span>
                    )}
                  </div>
                </div>

                {/* Ações: WhatsApp + Ver detalhes completos */}
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg transition-all"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>
                      Reservar{ev.whatsappContactName ? ` com ${ev.whatsappContactName}` : ''} no WhatsApp
                      {formattedPhone ? ` • ${formattedPhone}` : ''}
                    </span>
                  </a>

                  {ev.fullDetails && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(ev.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-amber-400/60 text-amber-300 font-black text-[11px] uppercase tracking-wider transition-all cursor-pointer shrink-0"
                    >
                      <span>{isExpanded ? 'Ocultar cardápio' : 'Ver cardápio completo'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {/* Ações rápidas: Copiar Telefone e Copiar Mensagem */}
                <div className="grid grid-cols-2 gap-2">
                  {formattedPhone && (
                    <button
                      type="button"
                      onClick={() => handleCopyText(`phone_${ev.id}`, formattedPhone, 'Telefone')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-emerald-100 font-bold text-[11px] transition-all cursor-pointer"
                    >
                      {copiedKey === `phone_${ev.id}` ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="text-emerald-300">Telefone copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span>Copiar Telefone</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        `msg_${ev.id}`,
                        `${getEventWhatsAppMessage(ev)}${formattedPhone ? `\nWhatsApp${ev.whatsappContactName ? ` (${ev.whatsappContactName})` : ''}: ${formattedPhone}` : ''}`,
                        'Mensagem e telefone'
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-emerald-100 font-bold text-[11px] transition-all cursor-pointer"
                  >
                    {copiedKey === `msg_${ev.id}` ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-emerald-300">Mensagem copiada!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>Copiar Mensagem</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-[10.5px] text-emerald-200/80 font-medium">
                  Abre o WhatsApp em nova aba sem perder sua reserva em andamento (não é cobrado neste carrinho).
                </p>
              </div>
            </div>

            {/* Cardápio e Detalhes Completos Expansíveis */}
            {isExpanded && ev.fullDetails && (
              <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-0 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="bg-white/95 text-slate-900 rounded-xl p-4 border border-amber-300 shadow-inner space-y-3">
                  <p className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-line font-medium">
                    {ev.fullDetails}
                  </p>
                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          `full_${ev.id}`,
                          `${getEventWhatsAppMessage(ev)}${formattedPhone ? `\nWhatsApp${ev.whatsappContactName ? ` (${ev.whatsappContactName})` : ''}: ${formattedPhone}` : ''}`,
                          'Mensagem e telefone'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-black text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      {copiedKey === `full_${ev.id}` ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar Mensagem e Tel</span>
                        </>
                      )}
                    </button>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider shadow-sm transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Garantir vaga pelo WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Modal para ampliar o cartaz do evento */}
      <Dialog open={!!previewEvent} onOpenChange={(open) => !open && setPreviewEvent(null)}>
        <DialogContent className="sm:max-w-lg rounded-3xl p-4 bg-slate-950 border-2 border-amber-400 text-white">
          <DialogHeader>
            <DialogTitle className="text-amber-300 font-black text-base">
              {previewEvent?.name}
            </DialogTitle>
          </DialogHeader>
          {previewEvent?.imageUrl && (
            <div className="rounded-2xl overflow-hidden border border-amber-400/40 max-h-[75vh] flex items-center justify-center bg-black">
              <img
                src={previewEvent.imageUrl}
                alt={previewEvent.name}
                className="w-full h-auto max-h-[75vh] object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
