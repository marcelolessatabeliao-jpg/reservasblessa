import { useState, useCallback, useMemo, useEffect } from 'react';
import {
  BookingState, ChildInfo, AdultInfo, KioskItem, QuadItem, AdditionalItem,
  ChaleBooking, CampingBooking, CHALE_PACKAGES, CAMPING_PRICE_PER_PERSON, calculateCampingTotal, calculateCampingGrossTotal,
  KIOSK_INFO, ADDITIONAL_INFO,
  QUAD_BLACK_FRIDAY_ACTIVE, QUAD_REGULAR_PRICES, QUAD_BLACK_FRIDAY_PRICES,
  isQuadPromoDate, getQuadDiscount, getKioskDynamicPrice, calculateEntryTotal, calculateChaleTotal, calculateChaleGrossTotal
} from '@/lib/booking-types';
import { useServices } from '@/hooks/useServices';
import { useCatalogConfig } from '@/hooks/useCatalogConfig';

const initialState: BookingState = {
  entry: {
    name: '',
    lastName: '',
    phone: '',
    cpf: '',
    email: '',
    visitDate: null,
    adults: [],
    children: [],
    dayOfWeek: 'sabado',
  },
  kiosks: [
    { type: 'maior',    quantity: 0, date: null },
    { type: 'menor',    quantity: 0, date: null },
    { type: 'familiar', quantity: 0, date: null },
  ],
  quads: [
    { type: 'individual', quantity: 0, date: null, time: null },
    { type: 'dupla', quantity: 0, date: null, time: null },
  ],
  additionals: [
    { type: 'pesca', quantity: 0 },
  ],
  chale: {
    packageType: null,
    chaleId: null,
    chaleIds: [],
    adultsCount: 0,
    childrenCount: 0,
    checkInDate: null,
    checkOutDate: null,
    notes: '',
  },
  camping: {
    peopleCount: 0,
    date: null,
    notes: '',
  },
};

export function useBooking() {
  const [booking, setBooking] = useState<BookingState>(initialState);
  const { config: catalogConfig } = useCatalogConfig();

  // Sincroniza produtos personalizados ativos (modo online) criados no Painel Admin com a lista de adicionais
  useEffect(() => {
    const allCustom = catalogConfig.customProducts || [];
    const activeOnlineCustom = allCustom.filter((p) => p.active && (p.bookingMode || 'online') !== 'whatsapp');
    const whatsappOrPausedIds = new Set(
      allCustom.filter((p) => !p.active || p.bookingMode === 'whatsapp').map((p) => p.id)
    );

    setBooking((prev) => {
      const existingTypes = new Set(prev.additionals.map((a) => a.type));
      const missing = activeOnlineCustom.filter((p) => !existingTypes.has(p.id));
      const needsReset = prev.additionals.some((a) => whatsappOrPausedIds.has(a.type) && a.quantity > 0);
      if (missing.length === 0 && !needsReset) return prev;
      return {
        ...prev,
        additionals: [
          ...prev.additionals.map((a) => (whatsappOrPausedIds.has(a.type) ? { ...a, quantity: 0 } : a)),
          ...missing.map((p) => ({ type: p.id, quantity: 0 })),
        ],
      };
    });
  }, [catalogConfig.customProducts]);

  const updateEntry = useCallback((updates: Partial<BookingState['entry']>) => {
    setBooking(prev => {
      const newEntry = { ...prev.entry, ...updates };
      
      // If visitDate changed, sync it to all extras to ensure they match (as requested by user)
      let newKiosks = prev.kiosks;
      let newQuads = prev.quads;
      
      if (updates.visitDate) {
        newKiosks = prev.kiosks.map(k => ({ ...k, date: updates.visitDate }));
        newQuads = prev.quads.map(q => ({ ...q, date: updates.visitDate }));
      }
      
      return {
        ...prev,
        entry: newEntry,
        kiosks: newKiosks,
        quads: newQuads
      };
    });
  }, []);

  const addAdult = useCallback(() => {
    setBooking(prev => ({
      ...prev,
      entry: { ...prev.entry, adults: [...prev.entry.adults, { age: 30, takeDonation: false }] },
    }));
  }, []);

  const removeAdult = useCallback((index: number) => {
    setBooking(prev => ({
      ...prev,
      entry: { ...prev.entry, adults: prev.entry.adults.filter((_, i) => i !== index) },
    }));
  }, []);

  const updateAdult = useCallback((index: number, updates: Partial<AdultInfo>) => {
    setBooking(prev => ({
      ...prev,
      entry: {
        ...prev.entry,
        adults: prev.entry.adults.map((a, i) => i === index ? { ...a, ...updates } : a),
      },
    }));
  }, []);

  const addChild = useCallback(() => {
    setBooking(prev => ({
      ...prev,
      entry: { ...prev.entry, children: [...prev.entry.children, { age: 0, takeDonation: false }] },
    }));
  }, []);

  const removeChild = useCallback((index: number) => {
    setBooking(prev => ({
      ...prev,
      entry: { ...prev.entry, children: prev.entry.children.filter((_, i) => i !== index) },
    }));
  }, []);

  const updateChild = useCallback((index: number, updates: Partial<ChildInfo>) => {
    setBooking(prev => ({
      ...prev,
      entry: {
        ...prev.entry,
        children: prev.entry.children.map((c, i) => i === index ? { ...c, ...updates } : c),
      },
    }));
  }, []);

  const updateKiosk = useCallback((index: number, updates: Partial<KioskItem>) => {
    setBooking(prev => ({
      ...prev,
      kiosks: prev.kiosks.map((k, i) => i === index ? { ...k, ...updates } : k),
    }));
  }, []);

  const setQuads = useCallback((newQuads: QuadItem[]) => {
    setBooking(prev => ({
      ...prev,
      quads: newQuads,
    }));
  }, []);

  const addQuad = useCallback((quad: QuadItem) => {
    setBooking(prev => ({
      ...prev,
      quads: [...prev.quads, quad]
    }));
  }, []);

  const removeQuad = useCallback((index: number) => {
    setBooking(prev => ({
      ...prev,
      quads: prev.quads.filter((_, i) => i !== index)
    }));
  }, []);

  const updateQuad = useCallback((index: number, updates: Partial<QuadItem>) => {
    setBooking(prev => ({
      ...prev,
      quads: prev.quads.map((q, i) => i === index ? { ...q, ...updates } : q),
    }));
  }, []);

  const updateAdditional = useCallback((index: number, updates: Partial<AdditionalItem>) => {
    setBooking(prev => ({
      ...prev,
      additionals: prev.additionals.map((a, i) => i === index ? { ...a, ...updates } : a),
    }));
  }, []);

  const updateChale = useCallback((updates: Partial<ChaleBooking>) => {
    setBooking(prev => {
      const mergedIds = updates.chaleIds !== undefined ? updates.chaleIds : prev.chale.chaleIds;
      const mergedId = updates.chaleId !== undefined ? updates.chaleId : prev.chale.chaleId;
      const chaletsCount = (mergedIds && mergedIds.length > 0)
        ? mergedIds.length
        : (mergedId ? 1 : 0);
      const maxAllowedAdults = chaletsCount * 2;
      const nextAdults = updates.adultsCount !== undefined
        ? (chaletsCount === 0 ? 0 : Math.min(maxAllowedAdults, Math.max(1, updates.adultsCount)))
        : prev.chale.adultsCount;
      return {
        ...prev,
        chale: {
          ...prev.chale,
          ...updates,
          adultsCount: nextAdults
        },
      };
    });
  }, []);

  const resetOptionalServices = useCallback(() => {
    setBooking(prev => {
      const vDate = prev.entry.visitDate || prev.chale.checkInDate || null;
      return {
        ...prev,
        kiosks: [
          { type: 'maior', quantity: 0, date: vDate },
          { type: 'menor', quantity: 0, date: vDate },
          { type: 'familiar', quantity: 0, date: vDate },
        ],
        quads: [
          { type: 'individual', quantity: 0, date: vDate, time: null },
          { type: 'dupla', quantity: 0, date: vDate, time: null },
        ],
        additionals: [
          { type: 'pesca', quantity: 0 },
        ]
      };
    });
  }, []);

  const updateCamping = useCallback((updates: Partial<CampingBooking>) => {
    setBooking(prev => ({
      ...prev,
      camping: { ...prev.camping, ...updates },
    }));
  }, []);

  const { getPrice, isLoading } = useServices();
  const [dynamicOccupancyTick, setDynamicOccupancyTick] = useState(0);

  useEffect(() => {
    const onOccUpdate = () => setDynamicOccupancyTick((v) => v + 1);
    window.addEventListener('dynamic_occupancy_updated', onOccUpdate);
    return () => window.removeEventListener('dynamic_occupancy_updated', onOccUpdate);
  }, []);

  const totals = useMemo(() => {
    if (isLoading) return { entriesTotal: 0, kiosksTotal: 0, quadsTotal: 0, additionalsTotal: 0, chaleTotal: 0, campingTotal: 0, subtotal: 0, onlineDiscount: 0, total: 0 };
    const entriesTotal = calculateEntryTotal(booking.entry, getPrice);
    
    // Kiosks: respeita valores dinâmicos do catálogo do painel admin
    const kiosksFallback: Record<string, number> = {
      maior: catalogConfig.kiosks.maior?.price ?? 150,
      menor: catalogConfig.kiosks.menor?.price ?? 100,
      familiar: catalogConfig.kiosks.familiar?.price ?? 75,
    };
    const kiosksTotal = booking.kiosks.reduce((sum, k) => {
      const baseKioskPrice = kiosksFallback[k.type] ?? getPrice(`kiosk_${k.type}`, 75);
      const dynKioskPrice = getKioskDynamicPrice(baseKioskPrice, booking.entry.visitDate).finalPrice;
      return sum + k.quantity * dynKioskPrice;
    }, 0);
    
    // Quads: Seg-Sex (exceto feriados) = promocional; Sáb/Dom/Feriados = valor normal sem promoção
    const isPromoEnabled = catalogConfig.quads?.blackFridayActive ?? QUAD_BLACK_FRIDAY_ACTIVE;
    const quadTargetDate = booking.entry.visitDate || booking.chale?.checkInDate || null;
    const isBlackActive = isQuadPromoDate(quadTargetDate, isPromoEnabled);
    const indMod = catalogConfig.quads?.modalities?.find((m) => m.id === 'individual');
    const dupMod = catalogConfig.quads?.modalities?.find((m) => m.id === 'dupla');
    const dynamicQuadRegular: Record<string, number> = {
      individual: indMod?.regularPrice ?? QUAD_REGULAR_PRICES.individual,
      dupla: dupMod?.regularPrice ?? QUAD_REGULAR_PRICES.dupla,
      'adulto-crianca': dupMod?.regularPrice ?? QUAD_REGULAR_PRICES.dupla,
    };
    const dynamicQuadPromo: Record<string, number> = {
      individual: indMod?.promoPrice ?? QUAD_BLACK_FRIDAY_PRICES.individual,
      dupla: dupMod?.promoPrice ?? QUAD_BLACK_FRIDAY_PRICES.dupla,
      'adulto-crianca': dupMod?.promoPrice ?? QUAD_BLACK_FRIDAY_PRICES.dupla,
    };

    const quadsGrossTotal = booking.quads.reduce((sum, q) => {
      if (q.quantity <= 0) return sum;
      const regularBase = dynamicQuadRegular[q.type] ?? 130;
      return sum + q.quantity * regularBase;
    }, 0);
    const quadsNetTotal = booking.quads.reduce((sum, q) => {
      if (q.quantity <= 0) return sum;
      if (isBlackActive) {
        return sum + q.quantity * (dynamicQuadPromo[q.type] ?? 95);
      }
      const base = dynamicQuadRegular[q.type] ?? 130;
      return sum + q.quantity * base;
    }, 0);
    const quadsDiscount = Math.max(0, Math.round((quadsGrossTotal - quadsNetTotal) * 100) / 100);
    
    // Additionals + Produtos personalizados criados no Painel Admin
    const addsFallback: Record<string, number> = {
      pesca: catalogConfig.additionals?.pesca ?? 20,
      'futebol-sabao': 10,
    };
    const customPriceMap: Record<string, number> = {};
    (catalogConfig.customProducts || []).forEach((p) => {
      customPriceMap[p.id] = Number(p.price || 0);
    });
    const additionalsTotal = booking.additionals.reduce((sum, a) => {
      if (a.quantity <= 0) return sum;
      const unit = customPriceMap[a.type] !== undefined
        ? customPriceMap[a.type]
        : getPrice(`add_${a.type}`, addsFallback[a.type] ?? 0);
      return sum + a.quantity * unit;
    }, 0);
    
    // Chalés calculation (somente quando ao menos 1 chalé estiver selecionado)
    let chaleTotal = 0;
    let chaleGrossTotal = 0;
    const selectedChalesCount = (booking.chale.chaleIds && booking.chale.chaleIds.length > 0)
      ? booking.chale.chaleIds.length
      : (booking.chale.chaleId ? 1 : 0);

    if (booking.chale.packageType && selectedChalesCount > 0) {
      const effectiveIds = (booking.chale.chaleIds && booking.chale.chaleIds.length > 0)
        ? booking.chale.chaleIds
        : (booking.chale.chaleId ? [booking.chale.chaleId] : []);
      chaleTotal = calculateChaleTotal(
        booking.chale.packageType,
        booking.chale.adultsCount,
        booking.chale.childrenCount || 0,
        getPrice,
        true,
        selectedChalesCount,
        booking.chale.checkInDate,
        booking.chale.checkOutDate,
        booking.chale.chaleOccupancies,
        effectiveIds,
        booking.chale.childrenAges,
        booking.chale.chaleKids
      );
      chaleGrossTotal = calculateChaleGrossTotal(
        booking.chale.packageType,
        booking.chale.adultsCount,
        booking.chale.childrenCount || 0,
        selectedChalesCount,
        booking.chale.checkInDate,
        booking.chale.checkOutDate,
        booking.chale.chaleOccupancies,
        effectiveIds,
        booking.chale.childrenAges,
        booking.chale.chaleKids
      );
    }

    // Camping & Motorhome Park (1 pernoite: tabela fechada | 2 pernoites: 10% OFF oficial)
    const campingGrossTotal = calculateCampingGrossTotal(booking.camping);
    const campingTotal = calculateCampingTotal(booking.camping);
    const campingDiscount = Math.max(0, Math.round((campingGrossTotal - campingTotal) * 100) / 100);

    // Demais serviços (entradas, quiosques, adicionais) têm 10% de desconto online; quadriciclos usam Black Friday; camping usa tarifa oficial fechada (com 10% OFF nos pacotes de 2 pernoites)
    const onlineDiscountRate = Math.max(0, Math.min(50, catalogConfig.entries?.onlineDiscountPct ?? 10)) / 100;
    const nonQuadGross = Math.round((entriesTotal + kiosksTotal + additionalsTotal) * 100) / 100;
    const nonQuadDiscount = nonQuadGross > 0 ? Math.round(nonQuadGross * onlineDiscountRate * 100) / 100 : 0;
    const otherGross = Math.round((nonQuadGross + quadsGrossTotal + campingGrossTotal) * 100) / 100;
    const otherDiscount = Math.round((nonQuadDiscount + quadsDiscount + campingDiscount) * 100) / 100;
    const chaleSiteNet = chaleGrossTotal > chaleTotal
      ? chaleTotal
      : Math.round(chaleGrossTotal * 0.90 * 100) / 100;
    const chaleDiscount = Math.max(0, Math.round((chaleGrossTotal - chaleSiteNet) * 100) / 100);

    const subtotal = Math.round((otherGross + chaleGrossTotal) * 100) / 100;
    const onlineDiscount = Math.round((otherDiscount + chaleDiscount) * 100) / 100;
    const total = Math.max(0, Math.round((subtotal - onlineDiscount) * 100) / 100);

    return { 
      entriesTotal, 
      kiosksTotal, 
      quadsTotal: quadsNetTotal, 
      additionalsTotal, 
      chaleTotal: chaleSiteNet,
      campingTotal,
      subtotal, 
      onlineDiscount, 
      total 
    };
  }, [booking, getPrice, isLoading, catalogConfig, dynamicOccupancyTick]);

  const hasItems = useMemo(() => {
    return booking.entry.adults.length > 0 ||
      booking.entry.children.length > 0 ||
      booking.kiosks.some(k => k.quantity > 0) ||
      booking.quads.some(q => q.quantity > 0) ||
      booking.additionals.some(a => a.quantity > 0) ||
      (booking.chale.packageType !== null && ((booking.chale.chaleIds && booking.chale.chaleIds.length > 0) || booking.chale.chaleId !== null)) ||
      (booking.camping.peopleCount || 0) > 0;
  }, [booking]);

  return { booking, updateEntry, addAdult, removeAdult, updateAdult, addChild, removeChild, updateChild, updateKiosk, updateQuad, addQuad, removeQuad, setQuads, updateAdditional, updateChale, updateCamping, resetOptionalServices, totals, hasItems, getPrice, isLoading };
}
