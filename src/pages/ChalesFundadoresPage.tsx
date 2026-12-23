import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Flame,
  Info,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  ZoomIn,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/booking-types';
import { generateStrongPassword, validateStrongPassword } from '@/lib/password-utils';
import {
  HarmoniaOwnerRecord,
  fetchHarmoniaOwners,
  formatHarmoniaUnitNumber,
  getFounderUnitPricing,
  purchaseHarmoniaChale,
  saveHarmoniaOwners,
} from '@/lib/chale-owner-service';

const WHATSAPP_PHONE = '5569992626140';
const buildWhatsAppUrl = (text: string) =>
  `https://api.whatsapp.com/send?phone=${WHATSAPP_PHONE}&text=${encodeURIComponent(text)}`;

// ============================================================================
// CONTEÚDO E MÍDIAS EDITÁVEIS (fácil de trocar textos e fotos)
// ============================================================================
const MEDIA_SLOTS = {
  heroBg: '/chales-fundadores/chale-interior-aframe.webp',
  secondLotTeaser: '/chales-fundadores/lote-2-em-breve.webp',
  splitCardChale: '/chales-fundadores/chale-exterior-entardecer.webp',
  splitCardComplexo: '/images/hero-webp/cachoeira-nova-larga.webp',
  entryBanner: '/chales-fundadores/banner-entrada-programada.jpg',
  catalogPdf: '/chales-fundadores/Catalogo_12_Fundadores_Imagens_1920x1080/Catalogo_12_Fundadores_Balneario_Lessa_16x9.pdf',
  contractDocx: '/chales-fundadores/Contrato_V6_Fundadores_Balneario_Lessa.pdf',
};

const COMPLEXO_HERO_CAROUSEL = [
  '/images/hero-webp/cachoeira-nova-larga.webp',
  '/images/hero-webp/hero-quadriciclo.webp',
  '/images/hero-webp/hero-restaurante-noite.webp',
  '/images/hero-webp/hero-piscina-natural.webp',
  '/images/hero-webp/hero-chale-suite.webp',
  '/images/hero-webp/hero-cachoeira-familia.webp',
];

const CATALOG_PAGES = Array.from({ length: 16 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0');
  return {
    page: i + 1,
    src: `/chales-fundadores/Catalogo_12_Fundadores_Imagens_1920x1080/Fundadores_16x9_${num}.jpg`,
    title: `Catálogo Oficial — Página ${num} de 16`,
  };
});

type ScenarioId = 'conservador' | 'intermediario' | 'otimista' | 'personalizado';
type ManagementMode = 'airbnb' | 'propria' | 'administrada';

const MANAGEMENT_OPTIONS: {
  id: ManagementMode;
  label: string;
  shortLabel: string;
  pct: 0 | 16 | 25;
  badge: string;
  dreLabel: string;
  whatsappLabel: string;
  description: string;
}[] = [
  {
    id: 'airbnb',
    label: 'Airbnb (16%)',
    shortLabel: 'Airbnb',
    pct: 16,
    badge: '16% (Airbnb Brasil • Taxa Única)',
    dreLabel: '16% • Airbnb',
    whatsappLabel: '16% — Airbnb Brasil (taxa única oficial do anfitrião)',
    description:
      '✓ Foco no Airbnb (taxa única oficial de 16% no Brasil em 2026): inclui processamento de pagamentos, divulgação na plataforma e atendimento 24h — com retorno financeiro superior à administração terceirizada (25%).',
  },
  {
    id: 'propria',
    label: 'Gestão Própria (0%)',
    shortLabel: 'Própria',
    pct: 0,
    badge: '0% (Gestão Própria)',
    dreLabel: '0% • própria',
    whatsappLabel: '0% — gestão própria',
    description:
      'Na gestão própria (0%), o proprietário cuida diretamente das reservas particulares e da limpeza do chalé.',
  },
  {
    id: 'administrada',
    label: 'Administrada (25%)',
    shortLabel: '25%',
    pct: 25,
    badge: '25% (Administração Balneário)',
    dreLabel: '25% • administrada',
    whatsappLabel: '25% — administração do Balneário (limpeza e operação inclusas)',
    description:
      'Opcional: na administração do Balneário (25%), nossa equipe cuida de reservas, limpeza, enxoval e toda a operação — sem custo extra de limpeza por noite.',
  },
];

const BUYER_PROFILES = [
  {
    id: 'regional' as const,
    scenario: 'conservador' as const,
    tag: 'Perfil 01 • Lazer',
    title: 'Comprador Regional',
    subtitle: 'Ariquemes e cidades vizinhas',
    summary:
      'Refúgio pronto para curtir os fins de semana com a família, sem trabalho de obra, caseiro ou manutenção de chácara.',
    bullets: [
      'Acesso privativo 24h sem rodízio',
      'Piscinas, cachoeira e lazer completo',
      'Pronto e mobiliado para usar hoje',
    ],
    preset: { nights: 4, dailyRate: 400, managementMode: 'airbnb' as ManagementMode },
    ctaLabel: 'Simular cenário Regional (4\u00A0noites)',
    buttonClass:
      'bg-white hover:bg-emerald-50 text-[#022112] border-2 border-white shadow-md',
    cardClass: 'bg-[#063b21] border border-[#14633c] text-white',
    badgeClass: 'bg-white/15 text-emerald-100',
  },
  {
    id: 'hibrido' as const,
    scenario: 'intermediario' as const,
    tag: 'Perfil 02 • Mais Procurado',
    title: 'Comprador Híbrido',
    subtitle: 'Usa com a família + aluga no Airbnb nos dias livres',
    summary:
      'Aproveite quando quiser e anuncie no Airbnb nos períodos livres para abater as mensalidades e amortizar as parcelas com maior retorno.',
    bullets: [
      'Você escolhe suas datas de uso',
      'Diárias reais entre R$ 320 e R$ 470',
      'Alugue pelo Airbnb (16%), gestão própria (0%) ou administrada (25%)',
    ],
    preset: { nights: 8, dailyRate: 420, managementMode: 'airbnb' as ManagementMode },
    ctaLabel: 'Simular cenário Híbrido (8\u00A0noites)',
    buttonClass:
      'bg-amber-400 hover:bg-amber-300 text-[#022112] border-2 border-amber-300 shadow-lg shadow-amber-500/25',
    cardClass:
      'bg-gradient-to-b from-[#0a4f2d] to-[#04301b] border-2 border-amber-400 text-white shadow-2xl lg:-translate-y-2',
    badgeClass: 'bg-amber-400 text-[#022112]',
  },
  {
    id: 'investidor' as const,
    scenario: 'otimista' as const,
    tag: 'Perfil 03 • Renda',
    title: 'Investidor',
    subtitle: 'Mesmo morando em outra cidade ou estado',
    summary:
      'Ativo real em parque turístico já consolidado, com alto potencial no Airbnb, gestão própria ou administração opcional do Balneário (25%).',
    bullets: [
      'Demanda real já ativa no Balneário',
      'Rentabilize no Airbnb ou com administração opcional (25%)',
      'Acesso privativo 24h + Lessa Upgrade',
    ],
    preset: { nights: 12, dailyRate: 440, managementMode: 'airbnb' as ManagementMode },
    ctaLabel: 'Simular cenário Investidor (12\u00A0noites)',
    buttonClass:
      'bg-emerald-500 hover:bg-emerald-400 text-[#022112] border-2 border-emerald-400 shadow-md shadow-emerald-500/20',
    cardClass: 'bg-[#063b21] border border-emerald-400/40 text-white',
    badgeClass: 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40',
  },
];

const INCLUDED_ITEMS = [
  {
    title: 'Chalé Harmonia 13,50\u00A0m² (3,0\u00A0×\u00A04,5\u00A0m)',
    desc: 'Unidade individualizada à pronta entrega (restam 3) ou na planta (restam 6) em até 90 dias.',
  },
  {
    title: 'Entrega 100% mobiliada',
    desc: 'Cama, climatização, TV, frigobar e mobília completa conforme Anexo I.',
  },
  {
    title: 'Acesso privativo 24 horas',
    desc: 'Sem rodízio, sem limite de semanas e sem disputar reserva da sua unidade.',
  },
  {
    title: 'Estrutura completa de lazer',
    desc: 'Piscinas, toboáguas, cachoeira, biopiscinas, área kids e áreas verdes.',
  },
  {
    title: 'Permanência contratual garantida',
    desc: 'Renovação garantida em contrato sem novo preço de aquisição nem taxa.',
  },
  {
    title: 'Mensalidades protegidas (R$\u00A0300 + R$\u00A0300)',
    desc: 'R$ 300 de permanência + R$ 300 de serviços turísticos, com reajuste anual pelo IPCA e sem rateio condominial.',
  },
  {
    title: 'Hospedagem antecipada (na planta)',
    desc: 'Quem compra na planta já se hospeda sem diárias até a entrega definitiva.',
  },
  {
    title: 'Revenda, transferência e Lessa Upgrade',
    desc: 'Liberdade para revender ou trocar por unidade maior usando seu chalé.',
  },
];

const PURCHASE_STEPS = [
  { num: '01', title: 'Visita e escolha', desc: 'Conheça os chalés prontos no Balneário ou receba o atendimento online.' },
  { num: '02', title: 'Contrato oficial', desc: 'Assinatura física ou digital com todas as cláusulas, garantias e anexos.' },
  { num: '03', title: 'Pagamento', desc: 'À vista (R$ 82.320) ou entrada de 50% (R$ 41.160) no parcelamento próprio.' },
  { num: '04', title: 'Vistoria conjunta', desc: 'Conferência completa das instalações, mobília e inventário do Anexo I.' },
  { num: '05', title: 'Entrega das chaves', desc: 'Acesso privativo 24h liberado imediatamente para sua família.' },
  { num: '06', title: 'Uso ou locação', desc: 'Desfrute quando quiser ou alugue pelo Airbnb, gestão própria ou administrada (25%).' },
];

const CONTRACT_CLAUSES = [
  {
    title: 'Quadro-Resumo Econômico Oficial',
    text: 'Chalé Harmonia (3,0 × 4,5 m • 13,50 m² • mobiliado conforme Anexo I). Preço de lançamento exclusivo para os 5 primeiros fundadores: R$ 82.320,00 à vista (16% / R$ 15.680 abaixo do valor de R$ 98.000,00 das demais unidades, que também incluem mobília) ou parcelamento próprio direto com o Balneário: R$ 41.160,00 + 12× R$ 3.892,00 (total R$ 87.864,00), com 1ª parcela 1 mês após a entrega.',
  },
  {
    title: 'Cláusulas 1 e 2 — Objeto e Titularidade',
    text: 'Propriedade plena do módulo Chalé Harmonia e mobília do Anexo I com cessão onerosa do espaço pelo Balneário Família Lessa Ltda. (CNPJ 46.891.134/0001-40) e anuência expressa do titular do terreno (Marcelo Lessa da Silva). Não inclui fração do solo nem participação societária.',
  },
  {
    title: 'Cláusula 3 — Entrega e Hospedagem Antecipada',
    text: 'Unidades à pronta entrega (5 no total: 2 vendidas, restam 3) entregues na data pactuada com vistoria conjunta. Unidades na planta / sob encomenda (7 no total: 1 vendida, restam 6) entregues em até 90 dias, com hospedagem antecipada sem diárias durante a espera (Anexo IV) e sem mensalidade antes da entrega.',
  },
  {
    title: 'Cláusula 4 — Permanência de 20 + 20 Anos',
    text: 'Cessão por 20 anos renováveis por mais 20 anos (total potencial de 40 anos), sem novo preço de aquisição nem taxa de renovação.',
  },
  {
    title: 'Cláusula 5 — Mensalidades (R$ 300 + R$ 300)',
    text: 'Mensalidade de permanência de R$ 300,00 + mensalidade de serviços turísticos de R$ 300,00 (total R$ 600,00), com reajuste anual exclusivamente pelo IPCA/IBGE, sem rateio condominial e sem taxas extras unilaterais.',
  },
  {
    title: 'Cláusulas 6, 7 e 9 — Uso 24h, Locação, Revenda e Upgrade',
    text: 'Acesso 24h sem rodízio. Locação facultativa (Airbnb, gestão própria ou administrada opcional de 25% com limpeza/operação inclusas, sem garantia de rendimento fixo). Revenda livre (taxa de transferência R$ 600, isenta em sucessão hereditária e Lessa Upgrade).',
  },
];

type FaqCategory =
  | 'Todas'
  | 'Aquisição & Contrato'
  | 'Uso & Lazer'
  | 'Locação & Renda'
  | 'Custos & Manutenção'
  | 'Revenda & Upgrade';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'Todas'>;
  question: string;
  answer: string;
}

const FAQ_MANUAL: FaqItem[] = [
  {
    id: 'aquisicao-objeto',
    category: 'Aquisição & Contrato',
    question: 'O que exatamente estou comprando? Inclui o terreno?',
    answer:
      'Você adquire a propriedade plena do Chalé Harmonia (13,50 m², mobiliado conforme Anexo I) com cessão onerosa do espaço dentro do Balneário Lessa por 20 + 20 anos. Não inclui fração ideal do terreno nem participação societária.',
  },
  {
    id: 'aquisicao-preco',
    category: 'Aquisição & Contrato',
    question: 'Quais são os valores e formas de pagamento?',
    answer:
      'Preço de lançamento para os 5 primeiros fundadores: R$ 82.320,00 à vista com mobília completa (16% / R$ 15.680 abaixo do valor das demais unidades, que serão R$ 98.000,00 também com mobília). Condição especial dos 5 primeiros fundadores no parcelamento próprio direto com o Balneário (sem banco): entrada de R$ 41.160,00 + 12× de R$ 3.892,00 (total R$ 87.864,00), com 1ª parcela 1 mês após a entrega. Temos condição especial para quem adquire 2 ou mais unidades.',
  },
  {
    id: 'aquisicao-encomenda',
    category: 'Aquisição & Contrato',
    question: 'Quantas unidades ainda estão disponíveis (pronta entrega e na planta)?',
    answer:
      'Das 5 unidades à pronta entrega, 2 já foram vendidas e restam 3 disponíveis. Dos 7 chalés na planta (entrega programada em até 90 dias), 1 já foi vendido e restam 6 disponíveis. Na planta, durante a espera você já pode se hospedar sem pagar diárias em chalé do Balneário (Anexo IV) e não paga mensalidade até a entrega definitiva.',
  },
  {
    id: 'uso-acesso',
    category: 'Uso & Lazer',
    question: 'Posso usar quando quiser ou existe rodízio?',
    answer:
      'Uso 100% privativo, 24 horas por dia, sem rodízio nem limite de semanas. Você só respeita as reservas de terceiros que você mesmo autorizar.',
  },
  {
    id: 'locacao-gestao',
    category: 'Locação & Renda',
    question: 'Como funciona a locação no Airbnb, gestão própria ou administrada (25%)?',
    answer:
      'Você tem total liberdade: pode anunciar no Airbnb (taxa única oficial de 16% para anúncios no Brasil em 2026), fazer gestão própria (0%), ou optar pela gestão administrada do Balneário (25% sobre a receita de hospedagem, já incluindo limpeza, troca de enxoval, check-in/out e operação).',
  },
  {
    id: 'locacao-diarias',
    category: 'Locação & Renda',
    question: 'Quais diárias são praticadas hoje no Balneário Lessa?',
    answer:
      'Diárias oficiais praticadas para casal: Quinta→Sexta R$ 340, Sexta→Sábado R$ 440, Sábado→Domingo R$ 470, Domingo→Segunda R$ 320 e Combo 2 noites Sex→Dom R$ 819. Projeções são ilustrativas e não constituem garantia de renda fixa.',
  },
  {
    id: 'custos-mensalidade',
    category: 'Custos & Manutenção',
    question: 'Quanto é a mensalidade e pode haver rateio extra?',
    answer:
      'São R$ 300,00 de mensalidade de permanência + R$ 300,00 de mensalidade de serviços turísticos (total R$ 600,00/mês), protegidos por 20 + 20 anos com reajuste anual exclusivo pelo IPCA. Não é condomínio e não gera rateio de obras ou melhorias do parque.',
  },
  {
    id: 'revenda-upgrade',
    category: 'Revenda & Upgrade',
    question: 'Posso revender, retirar o chalé ou fazer upgrade?',
    answer:
      'Sim. Você pode revender mantendo no Balneário (taxa administrativa inicial de R$ 600, isenta em sucessão hereditária e upgrade), encerrar o uso com aviso de 60 dias sem multa para retirada, ou usar o Programa Lessa Upgrade para trocar por unidade maior.',
  },
];

const FAQ_CATEGORIES: FaqCategory[] = [
  'Todas',
  'Aquisição & Contrato',
  'Uso & Lazer',
  'Locação & Renda',
  'Custos & Manutenção',
  'Revenda & Upgrade',
];

const PERMANENCE_FEE = 300;
const TOURISM_SERVICES_FEE = 300;
const MONTHLY_FEE = PERMANENCE_FEE + TOURISM_SERVICES_FEE;
const CASH_PRICE = 82320;
const TOTAL_DOWN_PAYMENT = 41160;
const INSTALLMENT_VALUE = 3892;
const UNIT_QTY_OPTIONS = [1, 2, 3, 4, 5] as const;

const ENTRY_MODALITIES = [
  { label: 'Entrada personalizada', initial: 5000, parts: 4, full: false, custom: true },
  { label: 'Entrada em 1×', initial: 41160, parts: 0, full: true, custom: false },
  { label: 'Entrada em 2×', initial: 20580, parts: 1, full: false, custom: false },
  { label: 'Entrada em 3×', initial: 13720, parts: 2, full: false, custom: false },
  { label: 'Entrada em 4×', initial: 10290, parts: 3, full: false, custom: false },
  { label: 'Entrada em 5×', initial: 8232, parts: 4, full: false, custom: false },
  { label: 'Entrada em 6×', initial: 6860, parts: 5, full: false, custom: false },
  { label: 'Entrada reduzida', initial: 5000, parts: 5, full: false, custom: false },
];

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

export default function ChalesFundadoresPage() {
  const { toast } = useToast();
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);
  const [catalogIdx, setCatalogIdx] = useState(0);
  const [complexoSlideIdx, setComplexoSlideIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setComplexoSlideIdx((prev) => (prev + 1) % COMPLEXO_HERO_CAROUSEL.length);
    }, 3500);
    return () => clearInterval(timer);
  }, []);
  const [contractModalOpen, setContractModalOpen] = useState(false);

  // Quantidade de unidades selecionadas (sincronizada entre Composição de Entrada e Simulador)
  const [unitQty, setUnitQty] = useState<number>(1);

  // Estado do Simulador de Entrada Programada (valor base por unidade: 50% = R$ 41.160)
  const [initialDownPayment, setInitialDownPayment] = useState<number>(5000);
  const [remainingDownParts, setRemainingDownParts] = useState<number>(5);

  const downPaymentSim = useMemo(() => {
    const clampedInitialPerUnit = Math.min(TOTAL_DOWN_PAYMENT, Math.max(5000, initialDownPayment));
    const totalDownPayment = TOTAL_DOWN_PAYMENT * unitQty;
    const initial = clampedInitialPerUnit * unitQty;
    const remainingBalance = Math.max(0, totalDownPayment - initial);
    const partValue = remainingDownParts > 0 ? remainingBalance / remainingDownParts : 0;
    const installmentTotal = INSTALLMENT_VALUE * unitQty;
    return {
      initialPerUnit: clampedInitialPerUnit,
      initial,
      totalDownPayment,
      remainingBalance,
      parts: remainingDownParts,
      partValue,
      installmentTotal,
    };
  }, [initialDownPayment, remainingDownParts, unitQty]);

  const formatIntCurrency = (value: number) =>
    `R$\u00A0${Math.round(value).toLocaleString('pt-BR')}`;

  // Estado do Simulador (foco em Airbnb primeiro, depois Gestão Própria, e Administrada 25% por último)
  const [scenario, setScenario] = useState<ScenarioId>('intermediario');
  const [nightsPerMonth, setNightsPerMonth] = useState<number>(8);
  const [dailyRate, setDailyRate] = useState<number>(420);
  const [managementMode, setManagementMode] = useState<ManagementMode>('airbnb');
  const [showAmortization, setShowAmortization] = useState<boolean>(true);

  const activeManagement = useMemo(
    () => MANAGEMENT_OPTIONS.find((opt) => opt.id === managementMode) || MANAGEMENT_OPTIONS[0],
    [managementMode]
  );

  // Estado do Manual Q&A
  const [faqCategory, setFaqCategory] = useState<FaqCategory>('Todas');
  const [faqSearch, setFaqSearch] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>('aquisicao-objeto');
  const [copiedFaqId, setCopiedFaqId] = useState<string | null>(null);

  // Formulário de Qualificação em 3 Perguntas (estilo HA Casa)
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadObjective, setLeadObjective] = useState<'Lazer em família' | 'Híbrido (uso + renda)' | 'Investimento / Locação'>('Híbrido (uso + renda)');
  const [leadPayment, setLeadPayment] = useState<'À vista (R$ 82.320)' | 'Parcelamento próprio (50% + 12x)' | 'Quero analisar as opções'>('Parcelamento próprio (50% + 12x)');
  const [leadTimeline, setLeadTimeline] = useState('Esta semana');

  // Fluxo de Aquisição Online dos Chalés Harmonia (Coleção Fundadores)
  const [acquireModalOpen, setAcquireModalOpen] = useState(false);
  const [harmoniaOwners, setHarmoniaOwners] = useState<HarmoniaOwnerRecord[]>([]);
  const [selectedUnitToBuy, setSelectedUnitToBuy] = useState<number>(1);
  const [buyCustomName, setBuyCustomName] = useState('');
  const [buyOwnerName, setBuyOwnerName] = useState('');
  const [buyOwnerCpf, setBuyOwnerCpf] = useState('');
  const [buyOwnerEmail, setBuyOwnerEmail] = useState('');
  const [buyOwnerPhone, setBuyOwnerPhone] = useState('');
  const [buyPixKey, setBuyPixKey] = useState('');
  const [buyAddressCep, setBuyAddressCep] = useState('');
  const [buyAddressStreet, setBuyAddressStreet] = useState('');
  const [buyAddressNumber, setBuyAddressNumber] = useState('');
  const [buyAddressComplement, setBuyAddressComplement] = useState('');
  const [buyAddressNeighborhood, setBuyAddressNeighborhood] = useState('');
  const [buyAddressCity, setBuyAddressCity] = useState('');
  const [buyAddressState, setBuyAddressState] = useState('');
  const [isFetchingBuyCep, setIsFetchingBuyCep] = useState(false);

  const handleBuyCepChange = async (rawVal: string) => {
    const digits = rawVal.replace(/\D/g, '').slice(0, 8);
    const formatted = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    setBuyAddressCep(formatted);
    if (digits.length === 8) {
      setIsFetchingBuyCep(true);
      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
        const data = await res.json();
        if (data && !data.erro) {
          if (data.logradouro) setBuyAddressStreet(data.logradouro);
          if (data.bairro) setBuyAddressNeighborhood(data.bairro);
          if (data.localidade) setBuyAddressCity(data.localidade);
          if (data.uf) setBuyAddressState(data.uf);
        }
      } catch {
      } finally {
        setIsFetchingBuyCep(false);
      }
    }
  };
  const [buyPassword, setBuyPassword] = useState('');
  const [buyPlan, setBuyPlan] = useState<'A_VISTA' | 'ENTRADA_PROGRAMADA'>('A_VISTA');
  const [buyInitialEntry, setBuyInitialEntry] = useState<number>(5000);
  const [buyRemainingParts, setBuyRemainingParts] = useState<number>(5);
  const [buyCustomInstallments, setBuyCustomInstallments] = useState<number[]>([]);
  const [buyPostDeliveryInstallments, setBuyPostDeliveryInstallments] = useState<number>(12);
  const [buyUnifiedAsaasSchedule, setBuyUnifiedAsaasSchedule] = useState<boolean>(true);
  const [buyPaymentMethod, setBuyPaymentMethod] = useState<'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD'>('PIX');
  const [buyCardInstallments, setBuyCardInstallments] = useState<number>(1);
  const [buyCardHolderName, setBuyCardHolderName] = useState('');
  const [buyCardNumber, setBuyCardNumber] = useState('');
  const [buyCardExpiry, setBuyCardExpiry] = useState('');
  const [buyCardCvv, setBuyCardCvv] = useState('');
  const [buyCardHolderCpf, setBuyCardHolderCpf] = useState('');
  const [buyPixData, setBuyPixData] = useState<{ paymentId: string; encodedImage: string; payload: string; invoiceUrl?: string } | null>(null);
  const [buyPixCopied, setBuyPixCopied] = useState(false);
  const [buyPaymentConfirmed, setBuyPaymentConfirmed] = useState(false);
  const [buyPaymentError, setBuyPaymentError] = useState<string | null>(null);
  const [isBuying, setIsBuying] = useState(false);
  const [purchasedOwner, setPurchasedOwner] = useState<HarmoniaOwnerRecord | null>(null);

  const selectedUnitPricing = useMemo(() => getFounderUnitPricing(selectedUnitToBuy), [selectedUnitToBuy]);

  const secondHalfPricing = useMemo(() => {
    const count = Math.max(1, Math.min(12, buyPostDeliveryInstallments));
    if (count === 1) {
      return {
        count: 1,
        total: selectedUnitPricing.downPaymentTotal,
        perInstallment: selectedUnitPricing.downPaymentTotal,
      };
    }
    const extra12 = selectedUnitPricing.financedTotal - selectedUnitPricing.cashPrice;
    const total = selectedUnitPricing.downPaymentTotal + Math.round((extra12 * count) / 12);
    return {
      count,
      total,
      perInstallment: Number((total / count).toFixed(2)),
    };
  }, [selectedUnitPricing, buyPostDeliveryInstallments]);

  useEffect(() => {
    const downTotal = selectedUnitPricing.downPaymentTotal;
    const clampedInitial = Math.max(5000, Math.min(downTotal, Number(buyInitialEntry) || 5000));
    if (clampedInitial !== buyInitialEntry) {
      setBuyInitialEntry(clampedInitial);
    }
    const remaining = Math.max(0, downTotal - clampedInitial);
    if (remaining <= 0 || buyRemainingParts <= 0) {
      setBuyCustomInstallments([]);
      return;
    }
    const parts = Math.max(1, Math.min(5, buyRemainingParts));
    const base = Math.floor((remaining / parts) * 100) / 100;
    const arr = Array.from({ length: parts }, (_, idx) => {
      if (idx === parts - 1) {
        const sumPrev = base * (parts - 1);
        return Number((remaining - sumPrev).toFixed(2));
      }
      return base;
    });
    setBuyCustomInstallments(arr);
  }, [selectedUnitPricing.downPaymentTotal, buyInitialEntry, buyRemainingParts]);

  useEffect(() => {
    if (!buyPixData?.paymentId || buyPaymentConfirmed) return;
    const interval = setInterval(async () => {
      try {
        const { data, error } = await supabase.functions.invoke('check-payment', {
          body: { paymentId: buyPixData.paymentId },
        });
        if (!error && data?.isPaid) {
          setBuyPaymentConfirmed(true);
          if (purchasedOwner) {
            const list = await fetchHarmoniaOwners();
            const updatedList = list.map((o) =>
              o.chaleId === purchasedOwner.chaleId && o.customEntryPlan
                ? { ...o, customEntryPlan: { ...o.customEntryPlan, paymentStatus: 'PAID' as const } }
                : o
            );
            await saveHarmoniaOwners(updatedList);
            setHarmoniaOwners(updatedList);
          }
          toast({ title: 'Pagamento PIX confirmado!', description: 'Seu Chalé Harmonia está quitado/confirmado.' });
        }
      } catch (_) {}
    }, 5000);
    return () => clearInterval(interval);
  }, [buyPixData?.paymentId, buyPaymentConfirmed, purchasedOwner, toast]);

  useEffect(() => {
    const hash = window.location.hash.replace('#', '').trim();
    if (!hash) return;
    const scrollToTarget = () => {
      const el = document.getElementById(hash);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    const t1 = setTimeout(scrollToTarget, 150);
    const t2 = setTimeout(scrollToTarget, 550);
    const t3 = setTimeout(scrollToTarget, 1100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  useEffect(() => {
    fetchHarmoniaOwners().then((list) => {
      setHarmoniaOwners(list);
      const firstAvailable = list.find((o) => o.status === 'AVAILABLE_FOR_SALE');
      if (firstAvailable) setSelectedUnitToBuy(firstAvailable.chaleId);
    });
  }, []);

  useEffect(() => {
    const prevTitle = document.title;
    const pageTitle = 'Balneário Lessa Chalés | Chalés à Venda — Coleção 12 Fundadores em Ariquemes/RO';
    const pageDesc =
      'Chalés Balneário Lessa: adquira seu Chalé Harmonia mobiliado dentro do Balneário Lessa em Ariquemes/RO. Entrada programada a partir de R$ 5.000 em até 6x, acesso 24h, Passaporte Família Fundadora e renda com locações.';
    const pageUrl = 'https://www.balneariolessa.com.br/chales';

    document.title = pageTitle;

    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') || '';
    if (metaDesc) metaDesc.setAttribute('content', pageDesc);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    const prevOgTitle = ogTitle?.getAttribute('content') || '';
    if (ogTitle) ogTitle.setAttribute('content', pageTitle);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    const prevOgDesc = ogDesc?.getAttribute('content') || '';
    if (ogDesc) ogDesc.setAttribute('content', pageDesc);

    const ogUrl = document.querySelector('meta[property="og:url"]');
    const prevOgUrl = ogUrl?.getAttribute('content') || '';
    if (ogUrl) ogUrl.setAttribute('content', pageUrl);

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const prevCanonical = canonical?.getAttribute('href') || '';
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', pageUrl);

    // JSON-LD estruturado para reforçar indexação no Google ("Balneário Lessa Chalés")
    const ldScript = document.createElement('script');
    ldScript.type = 'application/ld+json';
    ldScript.id = 'chales-fundadores-jsonld';
    ldScript.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Chalé Harmonia — Balneário Lessa Chalés (Coleção 12 Fundadores)',
      description: pageDesc,
      image: 'https://www.balneariolessa.com.br/chales-fundadores/chale-exterior-entardecer.webp',
      url: pageUrl,
      brand: {
        '@type': 'Organization',
        name: 'Balneário Família Lessa',
        url: 'https://www.balneariolessa.com.br',
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'BRL',
        price: '82320.00',
        availability: 'https://schema.org/LimitedAvailability',
        url: pageUrl,
      },
    });
    document.head.appendChild(ldScript);

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc) metaDesc.setAttribute('content', prevDesc);
      if (ogTitle && prevOgTitle) ogTitle.setAttribute('content', prevOgTitle);
      if (ogDesc && prevOgDesc) ogDesc.setAttribute('content', prevOgDesc);
      if (ogUrl && prevOgUrl) ogUrl.setAttribute('content', prevOgUrl);
      if (canonical && prevCanonical) canonical.setAttribute('href', prevCanonical);
      document.getElementById('chales-fundadores-jsonld')?.remove();
    };
  }, []);

  const applyPreset = (
    name: Exclude<ScenarioId, 'personalizado'>,
    nights: number,
    rate: number,
    mode: ManagementMode = managementMode
  ) => {
    setScenario(name);
    setNightsPerMonth(nights);
    setDailyRate(rate);
    setManagementMode(mode);
  };

  const handleSelectProfile = (profile: (typeof BUYER_PROFILES)[number]) => {
    setScenario(profile.scenario);
    setNightsPerMonth(profile.preset.nights);
    setDailyRate(profile.preset.dailyRate);
    setManagementMode(profile.preset.managementMode);
    const el = document.getElementById('simulador');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const simulation = useMemo(() => {
    const grossRevenue = nightsPerMonth * dailyRate * unitQty;
    const permanenceFeeTotal = PERMANENCE_FEE * unitQty;
    const tourismServicesFeeTotal = TOURISM_SERVICES_FEE * unitQty;
    const managementCost = Math.round(grossRevenue * (activeManagement.pct / 100));
    const totalCosts = permanenceFeeTotal + tourismServicesFeeTotal + managementCost;
    const netMonthly = grossRevenue - totalCosts;
    const netAnnual = netMonthly * 12;
    const occupancyPct = Math.round((nightsPerMonth / 30) * 100);
    const installmentTotal = INSTALLMENT_VALUE * unitQty;
    const cashPriceTotal = CASH_PRICE * unitQty;

    const installmentCoveragePct =
      netMonthly > 0 ? Math.min(100, Math.round((netMonthly / installmentTotal) * 100)) : 0;
    const netInstallmentOutOfPocket = Math.max(0, installmentTotal - Math.max(0, netMonthly));
    const surplusAfterInstallment = Math.max(0, netMonthly - installmentTotal);
    const estimatedAnnualYieldPct = netAnnual > 0 ? (netAnnual / cashPriceTotal) * 100 : 0;

    return {
      grossRevenue,
      permanenceFeeTotal,
      tourismServicesFeeTotal,
      managementCost,
      totalCosts,
      netMonthly,
      netAnnual,
      occupancyPct,
      installmentTotal,
      cashPriceTotal,
      installmentCoveragePct,
      netInstallmentOutOfPocket,
      surplusAfterInstallment,
      estimatedAnnualYieldPct,
    };
  }, [nightsPerMonth, dailyRate, activeManagement.pct, unitQty]);

  const filteredFaqs = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    return FAQ_MANUAL.filter((item) => {
      const catMatch = faqCategory === 'Todas' || item.category === faqCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q);
    });
  }, [faqCategory, faqSearch]);

  const handleCopyFaq = async (item: FaqItem) => {
    try {
      await navigator.clipboard.writeText(`*${item.question}*\n${item.answer}`);
      setCopiedFaqId(item.id);
      toast({ title: 'Resposta copiada!', description: 'Pronta para colar no WhatsApp.' });
      setTimeout(() => setCopiedFaqId(null), 2000);
    } catch {
      toast({ title: 'Não foi possível copiar automaticamente', variant: 'destructive' });
    }
  };

  const simulationWhatsAppMessage = useMemo(() => {
    const qtyLabel = `${unitQty} ${unitQty === 1 ? 'unidade' : 'unidades'}`;
    const lines = [
      '🏡 *Simulação — Coleção Fundadores (Chalé Harmonia)*',
      `• Quantidade: ${qtyLabel}${unitQty > 1 ? ' ⭐ (Condição Especial Multi-Unidades)' : ''}`,
      `• Cenário: ${scenario.toUpperCase()} (${nightsPerMonth} noites/mês por unidade • Diária ${formatCurrency(dailyRate)})`,
      `• Modalidade: ${activeManagement.whatsappLabel}`,
      `• Receita bruta: ${formatCurrency(simulation.grossRevenue)}/mês`,
      `• Mensalidade de permanência: ${formatCurrency(simulation.permanenceFeeTotal)}/mês`,
      `• Mensalidade de serviços turísticos: ${formatCurrency(simulation.tourismServicesFeeTotal)}/mês`,
      `• Taxa de administração (${activeManagement.pct}%): ${formatCurrency(simulation.managementCost)}/mês`,
      `• *Receita líquida estimada:* ${formatCurrency(simulation.netMonthly)}/mês (${formatCurrency(simulation.netAnnual)}/ano)`,
      `• Amortização da parcela (${formatCurrency(simulation.installmentTotal)}): cobre ~${simulation.installmentCoveragePct}%`,
      '',
    ];
    if (unitQty > 1) {
      lines.push(
        `Quero falar com um consultor sobre a *condição especial para aquisição de ${unitQty} unidades*!`
      );
    } else {
      lines.push(
        'Quero falar com um consultor sobre as unidades disponíveis (3 à pronta entrega e 6 na planta)!'
      );
    }
    return lines.join('\n');
  }, [scenario, nightsPerMonth, dailyRate, activeManagement, simulation, unitQty]);

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = [
      '🏡 *Proposta — Coleção 12 Fundadores (Chalé Harmonia)*',
      `• Nome: ${leadName.trim() || 'Não informado'}`,
      `• WhatsApp: ${leadPhone.trim() || 'Não informado'}`,
      `• Objetivo: ${leadObjective}`,
      `• Pagamento de interesse: ${leadPayment}`,
      `• Previsão de visita: ${leadTimeline}`,
      '',
      'Gostaria de receber a proposta e agendar minha visita ao Balneário Lessa!',
    ].join('\n');
    window.open(buildWhatsAppUrl(msg), '_blank', 'noopener,noreferrer');
  };

  const activeCatalogPage = CATALOG_PAGES[catalogIdx] || CATALOG_PAGES[0];

  return (
    <div className="min-h-screen bg-[#022112] text-white font-body antialiased selection:bg-amber-400 selection:text-slate-950">
      {/* =====================================================================
          HEADER STICKY (76px, estilo HA Casa na paleta Esmeralda + Dourado)
      ===================================================================== */}
      <header className="sticky top-0 z-40 h-[72px] bg-[#022112]/95 backdrop-blur-md border-b border-[#0f4d2e]">
        <div className="container mx-auto max-w-[1320px] px-4 h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200/80 hover:text-amber-300 transition-colors shrink-0 whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Site</span>
            </Link>
            <span className="text-white/20 hidden sm:inline">|</span>
            <a href="#topo" className="inline-flex items-center gap-2 shrink-0">
              <img
                src="/logo-balneario-horizontal.png"
                alt="Balneário Família Lessa"
                className="h-9 sm:h-10 w-auto object-contain"
              />
              <span className="hidden 2xl:inline text-xs font-semibold text-emerald-300/75 whitespace-nowrap">
                • 12 Fundadores
              </span>
            </a>
          </div>

          <nav className="hidden lg:flex items-center gap-4 xl:gap-5 text-xs xl:text-[13px] font-semibold text-emerald-100/90 whitespace-nowrap">
            <a href="#entenda" className="hover:text-amber-300 transition-colors whitespace-nowrap">O investimento</a>
            <a href="#perfis" className="hover:text-amber-300 transition-colors whitespace-nowrap">3 Perfis</a>
            <a href="#catalogo" className="hover:text-amber-300 transition-colors whitespace-nowrap">Catálogo</a>
            <a href="#incluso" className="hover:text-amber-300 transition-colors whitespace-nowrap">O que inclui</a>
            <a href="#processo" className="hover:text-amber-300 transition-colors whitespace-nowrap">Como funciona</a>
            <a href="#simulador" className="hover:text-amber-300 transition-colors whitespace-nowrap">Rentabilidade</a>
            <a href="#duvidas" className="hover:text-amber-300 transition-colors whitespace-nowrap">Dúvidas</a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a href="/proprietario" target="_blank" rel="noopener noreferrer">
              <Button
                type="button"
                className="border border-amber-400/60 bg-[#042d18] hover:bg-amber-400 text-amber-300 hover:text-[#022112] font-bold text-xs rounded-full px-3.5 h-9 sm:h-10 cursor-pointer transition-all whitespace-nowrap shadow-xs"
              >
                <KeyRound className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                <span className="hidden sm:inline">Portal do Proprietário</span>
                <span className="sm:hidden">Proprietário</span>
              </Button>
            </a>
            <Button
              type="button"
              onClick={() => {
                setPurchasedOwner(null);
                setBuyPixData(null);
                setBuyPaymentConfirmed(false);
                setBuyPaymentError(null);
                setAcquireModalOpen(true);
              }}
              className="bg-amber-400 hover:bg-amber-300 text-[#022112] font-black text-xs rounded-full px-4 sm:px-5 h-9 sm:h-10 shadow-lg shadow-amber-500/20 cursor-pointer whitespace-nowrap"
            >
              Adquirir Chalé
            </Button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          1. HERO FULL-BLEED COM ANIMAÇÃO SUAVE + BARRA DE 4 FATOS
      ===================================================================== */}
      <section
        id="topo"
        className="relative min-h-[calc(100svh-72px)] flex flex-col justify-between overflow-hidden bg-[#022112]"
      >
        {/* Foto de fundo em largura total com degradê curto apenas atrás do texto à esquerda */}
        <motion.div
          initial={{ scale: 1.07, opacity: 0.7 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.5, ease: [0.2, 0.7, 0.2, 1] }}
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <img
            src={MEDIA_SLOTS.heroBg}
            alt="Chalé Harmonia mobiliado no Balneário Lessa"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 hidden sm:block"
            style={{
              background:
                'linear-gradient(90deg, rgba(2,33,18,0.94) 0%, rgba(2,33,18,0.82) 28%, rgba(2,33,18,0.35) 44%, rgba(2,33,18,0) 58%)',
            }}
          />
          <div
            className="absolute inset-0 sm:hidden"
            style={{
              background:
                'linear-gradient(180deg, rgba(2,33,18,0.82) 0%, rgba(2,33,18,0.68) 55%, rgba(2,33,18,0.85) 100%)',
            }}
          />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#022112]/75 via-[#022112]/25 to-transparent" />
        </motion.div>

        {/* Copy principal alinhada bem à lateral esquerda para valorizar a imagem à direita */}
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 pt-14 pb-10 sm:pt-20 sm:pb-14 relative z-10 flex-1 flex items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.12 }}
            className="max-w-[540px] space-y-6"
          >
            <div className="flex flex-col items-start gap-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-600/30 border border-red-400/60 text-xs font-bold text-white backdrop-blur-sm">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-85" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                </span>
                <Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  Chalés Harmonia • à pronta entrega • <strong className="text-amber-300">2 restantes</strong>
                  <br className="sm:hidden" />{' '}
                  <span className="whitespace-nowrap">• Lançamento R$&nbsp;82.320</span>
                </span>
              </div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/45 text-[11px] font-bold text-amber-100 backdrop-blur-sm">
                <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                <span>
                  Demais unidades a partir de <strong className="text-amber-300 whitespace-nowrap">R$&nbsp;98 mil</strong> • <strong className="text-white">1/7 vendidos</strong>
                </span>
              </div>
            </div>

            <h1 className="font-display text-[25px] sm:text-4xl lg:text-[42px] xl:text-[46px] font-black tracking-[-0.025em] leading-[1.1] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
              <span className="block whitespace-nowrap">Seu chalé mobiliado,</span>
              <span className="block whitespace-nowrap text-amber-400">pronto para uso e renda,</span>
              <span className="block whitespace-nowrap">dentro do Balneário Lessa.</span>
            </h1>

            <p className="text-base sm:text-lg text-emerald-50/85 leading-relaxed max-w-[540px]">
              5 primeiras unidades por <strong className="text-amber-300 whitespace-nowrap">R$&nbsp;82.320 à vista</strong> (mobiliado) com condições especiais; demais unidades a partir de <strong className="text-white whitespace-nowrap">R$&nbsp;98 mil</strong>, também com mobília.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a href="#simulador">
                <Button className="bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-[#022112] font-black text-sm rounded-full px-7 h-12 shadow-xl shadow-amber-500/25">
                  Simular rentabilidade
                </Button>
              </a>
              <a href="#entenda">
                <Button
                  variant="outline"
                  className="bg-white/10 hover:bg-white/15 text-white border-amber-400/40 backdrop-blur-md font-bold text-sm rounded-full px-6 h-12"
                >
                  Conheça os benefícios
                </Button>
              </a>
            </div>
          </motion.div>
        </div>

        {/* Barra de 4 Benefícios na base do Hero (sem valores) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="relative z-10 border-t border-amber-400/25 bg-[#022112]/80 backdrop-blur-sm"
        >
          <div className="container mx-auto max-w-[1200px] px-4 py-5 grid grid-cols-2 lg:grid-cols-4 gap-y-4">
            {[
              { label: 'Natureza & Atrações', value: 'Piscinas, cachoeira e pesca' },
              { label: 'Uso Exclusivo', value: 'Acesso privativo 24h' },
              { label: 'Lazer em Família', value: 'Passaporte Família Fundadora' },
              { label: 'Comodidade Total', value: '100% mobiliado e pronto' },
            ].map((fact, idx) => (
              <div
                key={fact.label}
                className={`px-3 sm:px-6 ${idx > 0 ? 'lg:border-l lg:border-amber-400/20' : ''}`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300/85 block">
                  {fact.label}
                </span>
                <strong className="font-display text-base sm:text-lg font-black text-white">
                  {fact.value}
                </strong>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* =====================================================================
          1B. EM BREVE — 2º LOTE (IMAGEM LIMPA EM LARGURA TOTAL + TEXTO ABAIXO)
      ===================================================================== */}
      <section
        id="segundo-lote"
        className="w-full bg-[#022112] text-white border-t border-white/10"
      >
        {/* Imagem em largura total com card amarelo destacado posicionado sobre a água do alagado */}
        <div className="relative w-full overflow-hidden bg-[#022112]">
          <button
            type="button"
            onClick={() =>
              setLightboxImage({
                src: MEDIA_SLOTS.secondLotTeaser,
                title: 'Em Breve — 2º Lote de Expansão Balneário Lessa',
              })
            }
            className="block w-full overflow-hidden cursor-zoom-in bg-[#022112]"
            aria-label="Ampliar prévia do 2º Lote"
          >
            <img
              src={MEDIA_SLOTS.secondLotTeaser}
              alt="Em Breve — 2º Lote de Expansão dos Chalés do Balneário Lessa"
              className="w-full h-auto block object-cover"
              loading="lazy"
            />
          </button>

          {/* Sombra suave apenas na faixa inferior da água no desktop/tablet */}
          <div className="hidden sm:block pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#022112]/80 via-[#022112]/25 to-transparent" />

          {/* Desktop/tablet: Card amarelo sobre a área do alagado */}
          <div className="hidden sm:flex pointer-events-none absolute inset-x-0 bottom-6 md:bottom-10 lg:bottom-14 justify-center px-3">
            <div className="inline-flex flex-wrap items-center justify-center gap-3.5 px-7 py-3.5 md:px-9 md:py-4 rounded-full bg-[#022112]/75 backdrop-blur-md border border-amber-300/45 shadow-[0_18px_45px_rgba(0,0,0,0.65)]">
              <div className="inline-flex flex-wrap items-center justify-center gap-3 px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-[#022112] shadow-lg shadow-amber-500/30 border border-amber-100/80">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#022112] text-amber-300 text-xs font-black uppercase tracking-widest shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                  Em Breve
                </span>
                <span className="font-display text-base md:text-lg lg:text-xl font-black tracking-tight text-[#022112] text-center leading-tight">
                  2º Lote de Expansão <span className="text-[#063b21]/70 px-0.5">•</span> Chalés no Alagado
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Texto e CTAs posicionados abaixo da imagem */}
        <div className="container mx-auto max-w-[1200px] px-4 py-10 sm:py-16">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            className="max-w-5xl mx-auto text-center space-y-5"
          >
            {/* Mobile: Card amarelo abaixo da foto para não cobrir a imagem */}
            <div className="sm:hidden flex justify-center">
              <div className="inline-flex flex-wrap items-center justify-center gap-2 p-2 rounded-2xl bg-[#04301b] border border-amber-300/45 shadow-xl">
                <div className="inline-flex flex-col items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-[#022112] border border-amber-100/80">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#022112] text-amber-300 text-[10px] font-black uppercase tracking-widest">
                    <Sparkles className="w-3 h-3" />
                    Em Breve
                  </span>
                  <span className="font-display text-xs font-black tracking-tight text-[#022112] text-center leading-tight">
                    2º Lote de Expansão • Chalés no Alagado
                  </span>
                </div>
              </div>
            </div>

            <h2 className="font-display text-3xl sm:text-5xl font-black tracking-[-0.025em] leading-[1.12] text-white">
              <span className="block">Chalés no alagado para quem ama pescar.</span>
              <span className="block text-[#7da390]">Garanta o 1º lote antes da virada.</span>
            </h2>

            <p className="text-sm sm:text-base text-emerald-50/85 leading-relaxed max-w-4xl mx-auto">
              A próxima fase de expansão do Balneário Lessa trará os novos{' '}
              <strong className="text-white">chalés no alagado com deck privativo à beira d&apos;água</strong> — um cenário pensado especialmente para quem adora pescar e descansar cercado pela natureza.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={buildWhatsAppUrl(
                  '🏡 Olá! Vi a prévia do *2º Lote (Em Breve — Chalés no Alagado)* no site do Balneário Lessa e quero entrar na lista de prioridade!'
                )}
                target="_blank"
                rel="noreferrer"
              >
                <Button
                  className="bg-amber-400 hover:bg-amber-300 text-[#022112] font-black text-xs sm:text-sm uppercase rounded-full px-6 h-12 shadow-xl"
                >
                  Lista de prioridade do 2º Lote <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          2. ENTENDA O INVESTIMENTO (LIGHT · 2 CARDS FOTO-OVERLAY + RESUMO)
      ===================================================================== */}
      <section id="entenda" className="bg-[#F5F7F5] text-[#022112] py-20 sm:py-24 px-4">
        <div className="container mx-auto max-w-[1200px] space-y-12">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            className="text-center max-w-5xl mx-auto space-y-3"
          >
            <h2 className="font-display text-3xl sm:text-5xl font-black tracking-[-0.025em] leading-[1.12] text-[#022112]">
              <span className="block">O chalé é seu patrimônio.</span>
              <span className="block text-[#5a7567]">O Balneário entrega toda a estrutura.</span>
            </h2>
            <p className="text-base text-slate-600 max-w-3xl mx-auto">
              Mostramos cada condição com clareza para você decidir com segurança e sem surpresas.
            </p>
          </motion.div>

          {/* 2 Cards grandes lado a lado com foto de fundo e texto sobreposto */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                img: MEDIA_SLOTS.splitCardChale,
                eyebrow: 'O Chalé Harmonia',
                big: '100%',
                bigSub: 'mobiliado e pronto',
                title: 'Seu refúgio privativo',
                desc: 'Módulo de 13,50 m² (3,0 × 4,5 m) com suíte completa, climatização, TV, frigobar e acesso privativo 24h.',
                footer: 'Propriedade plena do módulo',
              },
              {
                img: COMPLEXO_HERO_CAROUSEL[complexoSlideIdx],
                isCarousel: true,
                eyebrow: 'O Complexo Balneário Lessa',
                big: '24h',
                bigSub: 'acesso privativo ao parque',
                title: 'Lazer de resort sem dor de cabeça',
                desc: 'Piscinas, cachoeira, área kids, pesca, segurança e manutenção das áreas comuns sem rateio condominial.',
                footer: 'Permanência R$ 300 + Serv. Turísticos R$ 300 • IPCA anual',
              },
            ].map((card, i) => (
              <motion.div
                key={card.title}
                variants={fadeUp}
                custom={i * 0.08}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 'some' }}
                className="group relative rounded-[28px] overflow-hidden min-h-[420px] sm:min-h-[460px] flex flex-col justify-end p-7 sm:p-9 text-white shadow-xl"
              >
                {'isCarousel' in card && card.isCarousel ? (
                  COMPLEXO_HERO_CAROUSEL.map((src, sIdx) => (
                    <img
                      key={src}
                      src={src}
                      alt={card.title}
                      className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
                        sIdx === complexoSlideIdx ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ))
                ) : (
                  <img
                    src={card.img}
                    alt={card.title}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#022112] via-[#022112]/70 to-black/20" />

                <div className="relative z-10 space-y-3">
                  <span className="text-xs font-black uppercase tracking-widest text-amber-400 block">
                    {card.eyebrow}
                  </span>
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <span className="font-display text-4xl sm:text-6xl font-black text-white leading-none whitespace-nowrap">
                      {card.big}
                    </span>
                    <span className="text-sm font-semibold text-emerald-100/85">{card.bigSub}</span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-black">{card.title}</h3>
                  <p className="text-sm text-emerald-50/85 leading-relaxed max-w-md">{card.desc}</p>
                  <div className="pt-3 border-t border-white/20 text-xs font-bold uppercase tracking-wider text-amber-300">
                    {card.footer}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Bloco resumo centralizado + Novas Modalidades de Entrada Programada (sem whileInView no container gigante para nunca travar invisível no mobile) */}
          <div className="space-y-10 pt-4">
            {/* Chamada Publicitária Principal + Banner Oficial de Entrada Programada (Acabamento Premium Dourado) */}
            <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-emerald-950 via-[#072e1d] to-slate-950 text-white border-2 border-amber-400/80 ring-8 ring-amber-400/10 p-6 sm:p-10 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Brilhos dourados decorativos */}
              <div className="absolute -top-24 -right-24 w-80 h-80 bg-amber-400/15 blur-3xl rounded-full pointer-events-none" />
              <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-emerald-500/15 blur-3xl rounded-full pointer-events-none" />

              <div className="relative z-10 lg:col-span-7 space-y-5 text-center lg:text-left">
                <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-emerald-950 text-xs font-black uppercase tracking-widest shadow-lg shadow-amber-500/20">
                  <Crown className="w-4 h-4 fill-emerald-950 shrink-0" />
                  <span>
                    Coleção Especial Harmonia
                    <span className="hidden sm:inline"> • Condições Especiais p/ os 5 Primeiros Fundadores</span>
                  </span>
                </span>
                <h3 className="font-display text-2xl sm:text-4xl font-black text-white leading-tight [text-wrap:balance]">
                  Seu próprio chalé no Balneário Lessa começa aqui!
                </h3>
                <div className="flex flex-col sm:flex-row items-center lg:items-baseline justify-center lg:justify-start gap-2 sm:gap-3 flex-wrap">
                  <div className="text-sm sm:text-base font-bold text-amber-100/90">
                    Pagamento inicial a partir de
                  </div>
                  <div className="font-display text-4xl sm:text-5xl font-black bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-500 bg-clip-text text-transparent leading-none">
                    R$ 5.000
                  </div>
                  <span className="px-3.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/50 text-amber-200 text-xs font-black uppercase">
                    Parcele sua entrada em até 6 vezes
                  </span>
                </div>
                <p className="text-sm sm:text-base text-emerald-50/85 leading-relaxed">
                  Programe a entrega do seu chalé mobiliado, aproveite momentos especiais com sua família e gere renda com locações nos períodos livres.
                </p>

                {/* 3 Resumos Financeiros com tons dourados premium */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-left">
                  <div className="rounded-2xl bg-gradient-to-b from-amber-400/20 to-amber-500/5 border border-amber-400/50 p-3.5 sm:p-4 shadow-inner flex flex-col justify-between gap-1.5">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 block">
                        5 Primeiros Fundadores (À Vista)
                      </span>
                      <strong className="font-display text-lg sm:text-xl xl:text-[22px] font-black text-amber-300 block mt-1 whitespace-nowrap">
                        R$ 82.320,00
                      </strong>
                    </div>
                    <span className="text-[11px] text-amber-100/80 leading-snug">
                      Lançamento com mobília • Demais: R$ 98 mil (mobiliado)
                    </span>
                  </div>
                  <div className="rounded-2xl bg-gradient-to-b from-white/10 to-white/5 border border-amber-400/30 p-3.5 sm:p-4 flex flex-col justify-between gap-1.5">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-200/90 block">
                        Entrada Total de 50%
                      </span>
                      <strong className="font-display text-lg sm:text-xl xl:text-[22px] font-black text-white block mt-1 whitespace-nowrap">
                        R$ 41.160,00
                      </strong>
                    </div>
                    <span className="text-[11px] text-emerald-100/75 leading-snug">
                      Sem acréscimos na 1ª etapa
                    </span>
                  </div>
                  <div className="rounded-2xl bg-gradient-to-b from-white/10 to-white/5 border border-amber-400/30 p-3.5 sm:p-4 flex flex-col justify-between gap-1.5">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-200/90 block">
                        Saldo (Sem Banco)
                      </span>
                      <strong className="font-display text-lg sm:text-xl xl:text-[22px] font-black text-white block mt-1 whitespace-nowrap">
                        12× R$ 3.892,00
                      </strong>
                    </div>
                    <span className="text-[11px] text-emerald-100/75 leading-snug">
                      Total R$ 87.864 • 30d pós-entrega
                    </span>
                  </div>
                </div>

                {/* Ações rápidas: Simule sua Entrada + Ler Contrato */}
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
                  <a href="#simulador-entrada">
                    <Button className="bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-emerald-950 font-black text-xs uppercase rounded-full px-6 h-11 shadow-lg shadow-amber-500/25">
                      <Calculator className="w-4 h-4 mr-1.5" /> Simule sua entrada
                    </Button>
                  </a>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setContractModalOpen(true)}
                    className="bg-white/10 hover:bg-amber-400/15 text-amber-100 border-amber-400/45 font-bold text-xs uppercase rounded-full px-6 h-11 cursor-pointer"
                  >
                    <Eye className="w-4 h-4 mr-1.5" /> Ler Contrato
                  </Button>
                </div>
              </div>

              {/* Imagem do Banner de Entrada Programada ao lado */}
              <div className="relative z-10 lg:col-span-5">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxImage({
                      src: MEDIA_SLOTS.entryBanner,
                      title: 'Coleção 12 Fundadores — Entrada Programada a partir de R$ 5.000',
                    })
                  }
                  className="group relative block w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-amber-400/80 ring-4 ring-amber-400/15 shadow-2xl cursor-zoom-in"
                  aria-label="Ampliar banner de entrada programada"
                >
                  <img
                    src={MEDIA_SLOTS.entryBanner}
                    alt="Coleção 12 Fundadores — Entrada Programada a partir de R$ 5.000 em até 6x"
                    className="w-full h-auto block object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                    loading="lazy"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 flex justify-center">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/75 border border-amber-400/40 text-amber-300 text-xs font-bold">
                      <ZoomIn className="w-3.5 h-3.5" /> Ampliar imagem
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Modalidades de Entrada + Simulador Interativo da Entrada Programada (Estilo Premium Dourado) */}
            <div id="simulador-entrada" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch scroll-mt-24">
              {/* Tabela de Modalidades (Card Dourado Premium) */}
              <div className="lg:col-span-6 relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#fffdf7] via-[#fdf9ec] to-[#f8f0d8] border-2 border-amber-400/70 ring-4 ring-amber-400/10 p-6 sm:p-8 shadow-xl space-y-5 flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Destaque Premium para Investidores no topo do card */}
                  <button
                    type="button"
                    onClick={() => unitQty === 1 && setUnitQty(2)}
                    className={`w-full text-left rounded-2xl p-4 flex items-start gap-3 border-2 transition-all ${
                      unitQty >= 2
                        ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 border-amber-500 text-[#022112] shadow-lg shadow-amber-500/20'
                        : 'bg-gradient-to-r from-[#022112] via-[#073b21] to-[#022112] border-amber-400 text-white shadow-lg cursor-pointer hover:border-amber-300 hover:shadow-amber-500/20'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-sm ${
                        unitQty >= 2
                          ? 'bg-[#022112] text-amber-300'
                          : 'bg-gradient-to-br from-amber-300 to-amber-500 text-[#022112]'
                      }`}
                    >
                      <Crown className="w-5 h-5" />
                    </span>
                    <div className="space-y-1 min-w-0 flex-1">
                      <span
                        className={`text-[10px] font-black uppercase tracking-widest block ${
                          unitQty >= 2 ? 'text-[#022112]/80' : 'text-amber-300'
                        }`}
                      >
                        ★ Condição Especial
                      </span>
                      <p className="font-display text-[15px] sm:text-[17px] font-black leading-snug">
                        Condições especiais para investidores que adquirirem a partir de duas unidades
                      </p>
                      {unitQty === 1 ? (
                        <span className="text-[11px] font-bold text-amber-200 underline underline-offset-2 inline-block pt-0.5">
                          Clique aqui ou selecione 2+ abaixo para simular ›
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-[#022112]/85 inline-block pt-0.5">
                          Valores abaixo já calculados para {unitQty} unidades — envie sua proposta ao consultor.
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-500/40 text-[11px] font-black uppercase tracking-widest text-amber-900">
                      <Crown className="w-3.5 h-3.5 text-amber-600" /> Flexibilidade na 1ª Etapa
                    </span>
                    <h4 className="font-display text-xl sm:text-2xl font-black text-[#022112]">
                      Possibilidades de Composição da Entrada
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      Em todas as opções, a entrada total{unitQty > 1 ? ` (${unitQty} unidades)` : ''} permanece em{' '}
                      <strong className="text-[#022112]">{formatCurrency(downPaymentSim.totalDownPayment)}</strong> sem acréscimos nesta primeira etapa. Clique em qualquer opção para simular ao lado:
                    </p>
                  </div>

                  {/* Seletor de Quantidade de Unidades */}
                  <div className="rounded-2xl bg-white/90 border border-amber-400/60 p-3.5 space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-black uppercase tracking-wider text-[#022112]">
                        Quantidade de chalés
                      </span>
                      <span className="text-[11px] font-bold text-amber-800">
                        {unitQty} {unitQty === 1 ? 'unidade' : 'unidades'}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {UNIT_QTY_OPTIONS.map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setUnitQty(qty)}
                          className={`h-9 rounded-xl font-black text-xs border transition-all cursor-pointer ${
                            unitQty === qty
                              ? 'bg-[#022112] text-amber-300 border-[#022112] shadow-sm'
                              : 'bg-amber-50/70 text-[#022112] border-amber-300/60 hover:bg-amber-100'
                          }`}
                        >
                          {qty} {qty === 1 ? 'un.' : 'un.'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {ENTRY_MODALITIES.map((mod) => {
                      const isSelected = mod.full
                        ? initialDownPayment >= TOTAL_DOWN_PAYMENT && remainingDownParts === 0
                        : initialDownPayment === mod.initial && remainingDownParts === mod.parts;
                      const detailText = mod.full
                        ? formatIntCurrency(41160 * unitQty)
                        : mod.custom
                          ? 'Sua escolha'
                          : mod.initial === 5000 && mod.parts === 5
                            ? `${formatIntCurrency(5000 * unitQty)} + 5×\u00A0${formatIntCurrency(7232 * unitQty)}`
                            : `${mod.parts + 1}×\u00A0${formatIntCurrency(mod.initial * unitQty)}`;

                      return (
                        <button
                          key={mod.label}
                          type="button"
                          onClick={() => {
                            if (mod.full) {
                              setInitialDownPayment(TOTAL_DOWN_PAYMENT);
                              setRemainingDownParts(0);
                            } else {
                              setInitialDownPayment(mod.initial);
                              setRemainingDownParts(mod.parts);
                            }
                          }}
                          className={`w-full px-3 sm:px-4 py-3 rounded-2xl flex items-center justify-between gap-2 text-left border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-gradient-to-r from-amber-100 via-amber-50 to-white border-amber-500 shadow-md ring-2 ring-amber-400/30'
                              : 'bg-white/90 hover:bg-amber-50/70 border-amber-300/50 hover:border-amber-400'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 ${
                                isSelected ? 'bg-amber-500 ring-4 ring-amber-400/30' : 'bg-emerald-700/30'
                              }`}
                            />
                            <span className="text-xs sm:text-sm font-bold text-[#022112] leading-tight">
                              {mod.label}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] sm:text-sm font-black text-right leading-tight px-2.5 py-1 rounded-lg shrink-0 ${
                              isSelected
                                ? 'bg-[#022112] text-amber-300'
                                : 'bg-amber-100/70 text-[#022112]'
                            }`}
                          >
                            {detailText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Simulador Interativo da Entrada Programada (Card Esmeralda + Ouro VIP) */}
              <div className="lg:col-span-6 relative overflow-hidden rounded-[28px] bg-gradient-to-br from-emerald-950 via-[#072e1d] to-slate-950 text-white border-2 border-amber-400/80 ring-4 ring-amber-400/15 p-6 sm:p-8 shadow-2xl space-y-5 flex flex-col justify-between">
                <div className="absolute -top-20 -right-20 w-64 h-64 bg-amber-400/15 blur-3xl rounded-full pointer-events-none" />
                <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-emerald-500/15 blur-3xl rounded-full pointer-events-none" />

                <div className="relative z-10 space-y-5">
                  <div className="text-center flex flex-col items-center space-y-2.5 pt-1">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-emerald-950 text-xs font-black uppercase tracking-widest shadow">
                        <Sparkles className="w-3.5 h-3.5" /> Simulador da Entrada Programada
                      </span>
                      {unitQty >= 2 && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[11px] font-black uppercase tracking-wider">
                          <Crown className="w-3 h-3 text-amber-300" /> Condição Especial ({unitQty} unid.)
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-2xl sm:text-3xl lg:text-[32px] font-black text-white leading-tight">
                      Personalize sua entrada de 50%
                    </h4>
                  </div>

                  {/* Seletor de Quantidade sincronizado */}
                  <div className="rounded-2xl bg-white/5 border border-amber-400/25 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-emerald-100">Quantidade de unidades</span>
                      <span className="font-black text-amber-300">
                        {unitQty} {unitQty === 1 ? 'chalé' : 'chalés'}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {UNIT_QTY_OPTIONS.map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setUnitQty(qty)}
                          className={`h-9 rounded-xl font-black text-xs border transition-all cursor-pointer ${
                            unitQty === qty
                              ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-emerald-950 border-amber-200 shadow'
                              : 'bg-white/10 text-white border-amber-400/20 hover:bg-amber-400/15'
                          }`}
                        >
                          {qty}×
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => unitQty === 1 && setUnitQty(2)}
                      className={`w-full text-left rounded-xl px-3 py-2.5 flex items-start gap-2.5 border transition-all ${
                        unitQty >= 2
                          ? 'bg-gradient-to-r from-amber-400/25 via-yellow-400/15 to-amber-500/20 border-amber-300 text-amber-100 shadow-md'
                          : 'bg-amber-400/10 border-amber-400/50 text-amber-100 hover:bg-amber-400/20 cursor-pointer'
                      }`}
                    >
                      <Crown className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <div className="text-[11px] leading-snug">
                        <strong className="text-amber-300 uppercase tracking-wider text-[10px] block">
                          ★ Condição Especial
                        </strong>
                        <span className="font-semibold">
                          Condições especiais para investidores que adquirirem a partir de duas unidades.
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Slider Pagamento Inicial */}
                  <div className="rounded-2xl bg-white/5 border border-amber-400/25 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-emerald-100">
                        Pagamento inicial na contratação{unitQty > 1 ? ` (${unitQty} unid.)` : ''}
                      </span>
                      <span className="font-display font-black text-amber-300 text-lg whitespace-nowrap">
                        {formatCurrency(downPaymentSim.initial)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5000}
                      max={TOTAL_DOWN_PAYMENT}
                      step={500}
                      value={initialDownPayment}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setInitialDownPayment(val);
                        if (val >= TOTAL_DOWN_PAYMENT) {
                          setRemainingDownParts(0);
                        } else if (remainingDownParts === 0) {
                          setRemainingDownParts(1);
                        }
                      }}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] font-semibold text-amber-200/75">
                      <span>{formatIntCurrency(5000 * unitQty)}</span>
                      <span>{formatIntCurrency(20580 * unitQty)}</span>
                      <span>{formatIntCurrency(TOTAL_DOWN_PAYMENT * unitQty)}</span>
                    </div>
                  </div>

                  {/* Total de parcelas da entrada (1× a 6× — sincronizado 1:1 com a tabela ao lado) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-emerald-100">
                        Total de parcelas da entrada
                      </span>
                      <span className="font-black text-amber-300">
                        {remainingDownParts === 0
                          ? '1× (à vista)'
                          : `${remainingDownParts + 1}× (1 inicial + ${remainingDownParts} ${remainingDownParts === 1 ? 'mensal' : 'mensais'})`}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {[1, 2, 3, 4, 5, 6].map((totalParts) => {
                        const targetRemaining = totalParts - 1;
                        const isActive = remainingDownParts === targetRemaining;
                        return (
                          <button
                            key={totalParts}
                            type="button"
                            onClick={() => {
                              setRemainingDownParts(targetRemaining);
                              if (totalParts === 1) {
                                setInitialDownPayment(TOTAL_DOWN_PAYMENT);
                              } else if (initialDownPayment >= TOTAL_DOWN_PAYMENT) {
                                setInitialDownPayment(Math.round(TOTAL_DOWN_PAYMENT / totalParts));
                              }
                            }}
                            className={`h-11 rounded-xl font-black text-sm border transition-all cursor-pointer ${
                              isActive
                                ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-emerald-950 border-amber-200 shadow-lg shadow-amber-500/25'
                                : 'bg-white/10 text-white border-amber-400/20 hover:bg-amber-400/15 hover:border-amber-400/50'
                            }`}
                          >
                            {totalParts}×
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Resultado ao vivo da Composição */}
                  <div className="rounded-2xl bg-gradient-to-br from-amber-400/20 via-amber-500/10 to-emerald-950/60 border border-amber-400/55 p-4 sm:p-5 space-y-3 shadow-inner">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 block">
                        Composição dos 50% iniciais{unitQty > 1 ? ` • ${unitQty} unidades` : ''}
                      </span>
                      <div className="font-display text-lg sm:text-xl xl:text-2xl font-black text-amber-300 mt-0.5 leading-snug">
                        {downPaymentSim.parts === 0 || downPaymentSim.remainingBalance === 0 ? (
                          `${formatCurrency(downPaymentSim.totalDownPayment)} (à vista na entrada)`
                        ) : (
                          <>
                            <span className="whitespace-nowrap">{formatCurrency(downPaymentSim.initial)} +</span>{' '}
                            <span className="whitespace-nowrap">
                              {downPaymentSim.parts}× {formatCurrency(downPaymentSim.partValue)}
                            </span>
                          </>
                        )}
                      </div>
                      <span className="text-xs text-amber-100/80 block">
                        {downPaymentSim.parts === 0 || downPaymentSim.remainingBalance === 0
                          ? 'Entrada 100% integralizada na contratação'
                          : `Saldo restante da entrada: ${formatCurrency(downPaymentSim.remainingBalance)}`}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-3 border-t border-amber-400/25 text-xs">
                      <div className="min-w-0">
                        <span className="text-amber-200/80 block text-[10px] uppercase font-bold">Entrada total</span>
                        <strong className="text-white font-black text-sm sm:text-base whitespace-nowrap block mt-0.5">
                          {formatCurrency(downPaymentSim.totalDownPayment)}
                        </strong>
                      </div>
                      <div className="min-w-0">
                        <span className="text-amber-200/80 block text-[10px] uppercase font-bold">Saldo após a entrada</span>
                        <strong className="text-amber-300 font-black text-sm sm:text-base whitespace-nowrap block mt-0.5">
                          12× {formatCurrency(downPaymentSim.installmentTotal)}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="relative z-10 space-y-2 pt-2">
                  <div className="grid grid-cols-2 gap-2 sm:gap-3">
                    <a
                      href={buildWhatsAppUrl(
                        [
                          '🏡 *Simulação de Entrada Programada — Chalé Harmonia*',
                          `• Quantidade: ${unitQty} ${unitQty === 1 ? 'unidade' : 'unidades'}${unitQty >= 2 ? ' ⭐ *(Condição Especial para Investidores — 2+ unidades)*' : ''}`,
                          `• Pagamento inicial: ${formatCurrency(downPaymentSim.initial)}`,
                          downPaymentSim.parts === 0 || downPaymentSim.remainingBalance === 0
                            ? `• Entrada à vista (50%): ${formatCurrency(downPaymentSim.totalDownPayment)}`
                            : `• Restante da entrada: ${downPaymentSim.parts}× ${formatCurrency(downPaymentSim.partValue)} (Total entrada 50%: ${formatCurrency(downPaymentSim.totalDownPayment)})`,
                          `• Saldo após entrega: 12× ${formatCurrency(downPaymentSim.installmentTotal)}`,
                          '',
                          unitQty >= 2
                            ? `Quero conversar com um consultor sobre a *condição especial para aquisição de ${unitQty} unidades*!`
                            : 'Quero conversar com um consultor sobre esta condição!',
                        ].join('\n')
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="block"
                    >
                      <Button className="w-full h-full min-h-[48px] py-2.5 px-2.5 sm:px-4 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-emerald-950 font-black text-[11px] sm:text-xs uppercase rounded-full shadow-xl shadow-amber-500/25 whitespace-normal text-center leading-tight cursor-pointer">
                        <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 shrink-0" />
                        <span>
                          {unitQty >= 2
                            ? `Enviar Proposta (${unitQty} unid.)`
                            : 'Enviar Proposta'}
                        </span>
                      </Button>
                    </a>
                    <Button
                      type="button"
                      onClick={() => document.getElementById('simulador')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                      className="w-full h-full min-h-[48px] py-2.5 px-2.5 sm:px-4 bg-[#042d18] hover:bg-amber-400 text-amber-300 hover:text-[#022112] border-2 border-amber-400/70 hover:border-amber-300 font-black text-[11px] sm:text-xs uppercase rounded-full whitespace-normal text-center leading-tight cursor-pointer transition-all shadow-md"
                    >
                      <Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 shrink-0" />
                      <span>Simular Renda</span>
                    </Button>
                  </div>
                  <p className="text-[10px] text-amber-100/65 text-center">
                    Simulação comercial. Eventuais diferenças de arredondamento serão ajustadas na última parcela.
                  </p>
                </div>
              </div>
            </div>

            {/* 3 Momentos na Aquisição */}
            <div className="space-y-5">
              <div className="text-center max-w-4xl mx-auto">
                <span className="text-xs font-black uppercase tracking-widest text-amber-600 block">
                  Jornada Clara e Segura
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-black text-[#022112]">
                  Os 3 Momentos da Sua Aquisição
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    num: '01',
                    title: 'Contratação a partir de R$ 5 mil',
                    desc: 'Você contrata uma das unidades da coleção, assegura as condições exclusivas de Fundador e inicia o cronograma da entrada programada.',
                  },
                  {
                    num: '02',
                    title: 'Integralização dos 50% (R$ 41.160)',
                    desc: 'Fica habilitado a receber seu chalé (se pronto) ou utilizar provisoriamente os chalés de alvenaria do Balneário sem cobrança de hospedagem (mediante reserva).',
                  },
                  {
                    num: '03',
                    title: 'Entrega definitiva',
                    desc: 'Recebe seu Chalé Harmonia mobiliado, passa a usufruir de todos os benefícios e pode alugar. As 12 parcelas do saldo e as mensalidades (R$ 300 permanência + R$ 300 serviços turísticos) só começam após a entrega.',
                  },
                ].map((m) => (
                  <div
                    key={m.num}
                    className="rounded-2xl bg-white border border-amber-300/60 p-4 sm:p-5 shadow-sm space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-flex w-8 h-8 rounded-xl bg-gradient-to-br from-[#022112] to-[#0a4f2d] border border-amber-400/50 text-amber-300 font-display font-black text-xs items-center justify-center shrink-0 shadow-sm">
                        {m.num}
                      </span>
                      <h4 className="font-display text-sm sm:text-base font-black text-[#022112] leading-snug">
                        {m.title}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{m.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Comparativo: Pronta Entrega (5 unid. • 2 vend. • restam 3) vs Na Planta / Entrega Programada (7 unid. • 1 vend. • restam 6) */}
            <div className="rounded-[28px] bg-white border border-emerald-200/80 p-5 sm:p-7 shadow-md space-y-4">
              <div>
                <span className="text-[11px] font-black uppercase tracking-widest text-emerald-700 block">
                  Duas Categorias Dentro da Mesma Coleção
                </span>
                <h4 className="font-display text-xl sm:text-2xl font-black text-[#022112]">
                  Pronta Entrega × Entrega Programada (Na Planta)
                </h4>
              </div>

              {/* Mobile: cards empilhados fixos sem barra de rolagem horizontal */}
              <div className="md:hidden space-y-3">
                {[
                  ['Disponibilidade atual', '5 unid. (2 vendidas • restam 3)', '7 unid. (1 vendida • restam 6)'],
                  ['Condição de fundador', 'Lançamento (5 primeiros): R$ 82.320 à vista (mobiliado)', 'Demais unidades: R$ 98.000 (também com mobília)'],
                  ['Entrada parcelada', 'Conforme disponibilidade (preferência 50% imediato)', 'Sim — até 6× sem acréscimo'],
                  ['Entrega da unidade', 'Imediata após pagamento dos 50%', 'Concluída fabricação + entrada'],
                  ['Hospedagem provisória gratuita', 'Se necessária, conforme regras', 'Após integralização dos 50%'],
                  ['Antecipação de parcelas', 'Sim', 'Sim, respeitando prazo de fabricação'],
                ].map(([k, v1, v2]) => (
                  <div key={k} className="rounded-2xl border border-emerald-100 bg-[#F8FAF8] p-3.5 space-y-2">
                    <div className="text-xs font-black text-[#022112]">{k}</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-white border border-emerald-200/70 p-2.5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 block">
                          Pronta Entrega (restam 3)
                        </span>
                        <span className="text-[11px] text-slate-700 leading-snug block mt-0.5">{v1}</span>
                      </div>
                      <div className="rounded-xl bg-amber-50/70 border border-amber-300/60 p-2.5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                          Na Planta (restam 6)
                        </span>
                        <span className="text-[11px] text-slate-700 leading-snug block mt-0.5">{v2}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop: tabela completa */}
              <div className="hidden md:block">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-emerald-200 text-[#022112]">
                      <th className="py-2.5 pr-4 font-black">Benefício</th>
                      <th className="py-2.5 px-4 font-black text-emerald-800">
                        Pronta Entrega (5 unid. • 2 vend. • restam 3)
                      </th>
                      <th className="py-2.5 pl-4 font-black text-amber-700">
                        Na Planta / Programada (7 unid. • 1 vend. • restam 6)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {[
                      ['Condição de fundador', 'Lançamento (5 primeiros): R$ 82.320 à vista (mobiliado)', 'Demais unidades: R$ 98.000 (também com mobília)'],
                      ['Entrada parcelada', 'Conforme disponibilidade (preferência 50% imediato)', 'Sim — até 6× sem acréscimo'],
                      ['Entrega da unidade', 'Imediata após pagamento dos 50%', 'Concluída fabricação + entrada'],
                      ['Hospedagem provisória gratuita', 'Se necessária, conforme regras', 'Após integralização dos 50%'],
                      ['Antecipação de parcelas', 'Sim', 'Sim, respeitando prazo de fabricação'],
                    ].map(([k, v1, v2]) => (
                      <tr key={k}>
                        <td className="py-2.5 pr-4 font-bold text-slate-900">{k}</td>
                        <td className="py-2.5 px-4">{v1}</td>
                        <td className="py-2.5 pl-4">{v2}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Passaporte Família Fundadora + Programa Lessa Personaliza */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Passaporte Família Fundadora */}
              <div className="rounded-[28px] bg-[#022112] text-white border border-amber-400/40 p-6 sm:p-7 shadow-xl space-y-4">
                <span className="inline-block px-3 py-1 rounded-full bg-amber-400 text-[#022112] text-[10px] font-black uppercase tracking-wider">
                  Benefício Integrado às Mensalidades
                </span>
                <h4 className="font-display text-2xl font-black text-white">
                  Passaporte Família Fundadora
                </h4>
                <p className="text-sm text-amber-300 font-semibold leading-snug">
                  Mesmo quando seu chalé estiver alugado, sua família poderá aproveitar o Balneário.
                </p>
                <ul className="space-y-2 text-xs text-emerald-50/90">
                  {[
                    'Acesso às atrações incluídas para o titular e dependentes cadastrados',
                    'Independência entre o uso familiar do parque e a ocupação do chalé',
                    'Benefício integrado às mensalidades (R$ 300 permanência + R$ 300 serviços turísticos)',
                    'Validade durante toda a vigência contratual, observadas as regras de uso',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Programa Lessa Personaliza */}
              <div className="rounded-[28px] bg-white text-[#022112] border-2 border-emerald-200 p-6 sm:p-7 shadow-md space-y-4">
                <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-black uppercase tracking-wider">
                  Adesão Opcional • Complementar ao Upgrade
                </span>
                <h4 className="font-display text-2xl font-black text-[#022112]">
                  Programa Lessa Personaliza
                </h4>
                <p className="text-sm text-slate-600 leading-snug">
                  Preservamos o preço atrativo dos Fundadores — e você pode contratar melhorias opcionais quando quiser, à vista ou parcelado:
                </p>
                <ul className="space-y-2 text-xs text-slate-700">
                  {[
                    'Área gourmet privativa',
                    'Churrasqueira e bancada',
                    'Ampliação do deck externo',
                    'Paisagismo personalizado e outros acessórios',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. OS 3 PERFIS COMPRADORES + CARROSSEL DO CATÁLOGO V8 (DARK)
      ===================================================================== */}
      <section id="perfis" className="bg-[#022112] text-white py-20 sm:py-24 px-4">
        <div className="container mx-auto max-w-[1200px] space-y-20">
          {/* Sub-bloco A: 3 Públicos Compradores */}
          <div className="space-y-10">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 'some' }}
              className="text-center max-w-5xl mx-auto space-y-3"
            >
              <h2 className="font-display text-3xl sm:text-5xl font-black tracking-[-0.025em] leading-[1.12]">
                <span className="block">Escolha como você quer usar.</span>
                <span className="block text-[#7da390]">Três perfis, a mesma oportunidade.</span>
              </h2>
              <p className="text-sm sm:text-base text-emerald-100/75">
                Clique em qualquer perfil para abrir direto o cenário correspondente no simulador.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {BUYER_PROFILES.map((profile, idx) => (
                <motion.div
                  key={profile.id}
                  variants={fadeUp}
                  custom={idx * 0.08}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 'some' }}
                  className={`rounded-[28px] p-7 flex flex-col justify-between gap-6 transition-all ${profile.cardClass}`}
                >
                  <div className="space-y-4">
                    <span className={`inline-block px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${profile.badgeClass}`}>
                      {profile.tag}
                    </span>
                    <div>
                      <h3 className="font-display text-2xl font-black">{profile.title}</h3>
                      <p className="text-xs font-bold text-amber-300 mt-0.5">{profile.subtitle}</p>
                    </div>
                    <p className="text-sm text-emerald-50/80 leading-relaxed">{profile.summary}</p>
                    <ul className="space-y-2 pt-1">
                      {profile.bullets.map((b) => (
                        <li key={b} className="flex items-center gap-2 text-xs text-emerald-50/90">
                          <span className="w-4 h-4 rounded-full bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3" />
                          </span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectProfile(profile)}
                    className={`w-full h-12 px-4 rounded-full font-black text-xs uppercase tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer ${profile.buttonClass}`}
                  >
                    <span>{profile.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Sub-bloco B: Carrossel Oficial do Catálogo (11 páginas sem sobras laterais) */}
          <div id="catalogo" className="space-y-8 pt-4">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 'some' }}
              className="flex flex-col md:flex-row md:items-end justify-between gap-4"
            >
              <div className="space-y-2 max-w-3xl">
                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-amber-400">
                  <BookOpen className="w-4 h-4" /> Catálogo Oficial
                </span>
                <h2 className="font-display text-3xl sm:text-4xl font-black tracking-[-0.02em] leading-[1.12]">
                  <span className="block">Conheça o projeto página por página.</span>
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full md:w-auto">
                <a
                  href={MEDIA_SLOTS.catalogPdf}
                  download="Catalogo_Colecao_Fundadores_Balneario_Lessa.pdf"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full sm:w-auto"
                >
                  <Button className="w-full sm:w-auto bg-amber-400 hover:bg-amber-300 text-[#022112] font-black text-[11px] sm:text-xs uppercase rounded-full px-3.5 sm:px-5 h-9 sm:h-10">
                    <Download className="w-3.5 h-3.5 mr-1 shrink-0" /> Catálogo PDF
                  </Button>
                </a>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setContractModalOpen(true)}
                  className="w-full sm:w-auto bg-white/10 hover:bg-white/20 text-white border-white/25 font-bold text-[11px] sm:text-xs uppercase rounded-full px-3.5 sm:px-5 h-9 sm:h-10 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 mr-1 shrink-0" /> Ler Contrato
                </Button>
              </div>
            </motion.div>

            <div className="space-y-5">
              {/* Palco com animação de rolagem: no desktop exibe anterior e próxima ofuscadas ao lado da principal */}
              {(() => {
                const total = CATALOG_PAGES.length;
                const prevIdx = (catalogIdx - 1 + total) % total;
                const nextIdx = (catalogIdx + 1) % total;
                const prevPage = CATALOG_PAGES[prevIdx];
                const nextPage = CATALOG_PAGES[nextIdx];

                return (
                  <div className="relative flex items-center justify-center gap-4 lg:gap-6 max-w-7xl mx-auto">
                    {/* Página Anterior (Desktop, ofuscada) */}
                    <button
                      type="button"
                      onClick={() => setCatalogIdx(prevIdx)}
                      aria-label={`Ir para página ${prevPage.page}`}
                      className="hidden lg:block w-[220px] xl:w-[270px] aspect-video shrink-0 rounded-[16px] overflow-hidden border border-white/15 opacity-35 blur-[1px] scale-90 hover:opacity-75 hover:blur-0 hover:scale-95 transition-all duration-300 cursor-pointer bg-[#022112] shadow-xl"
                    >
                      <img
                        src={prevPage.src}
                        alt={prevPage.title}
                        className="w-full h-full object-cover block"
                        loading="lazy"
                      />
                    </button>

                    {/* Palco Principal (16:9 — sem botões sobre a imagem) */}
                    <div className="relative w-full max-w-[680px] xl:max-w-[740px] shrink-0 z-10">
                      <motion.button
                        key={activeCatalogPage.src}
                        initial={{ opacity: 0.55, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.28, ease: 'easeOut' }}
                        type="button"
                        onClick={() => setLightboxImage({ src: activeCatalogPage.src, title: activeCatalogPage.title })}
                        className="group relative block w-full aspect-video mx-auto rounded-[18px] overflow-hidden border-2 border-amber-400/70 shadow-2xl cursor-zoom-in bg-[#022112]"
                      >
                        <img
                          src={activeCatalogPage.src}
                          alt={activeCatalogPage.title}
                          className="w-full h-full object-contain block mx-auto"
                        />
                      </motion.button>
                    </div>

                    {/* Próxima Página (Desktop, ofuscada) */}
                    <button
                      type="button"
                      onClick={() => setCatalogIdx(nextIdx)}
                      aria-label={`Ir para página ${nextPage.page}`}
                      className="hidden lg:block w-[220px] xl:w-[270px] aspect-video shrink-0 rounded-[16px] overflow-hidden border border-white/15 opacity-35 blur-[1px] scale-90 hover:opacity-75 hover:blur-0 hover:scale-95 transition-all duration-300 cursor-pointer bg-[#022112] shadow-xl"
                    >
                      <img
                        src={nextPage.src}
                        alt={nextPage.title}
                        className="w-full h-full object-cover block"
                        loading="lazy"
                      />
                    </button>
                  </div>
                );
              })()}

              {/* Controles de navegação e zoom abaixo da imagem (sem obstruir a lâmina) */}
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCatalogIdx((catalogIdx - 1 + CATALOG_PAGES.length) % CATALOG_PAGES.length)}
                  aria-label="Página anterior"
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#063b21] hover:bg-amber-400 text-amber-200 hover:text-[#022112] border border-amber-400/50 text-xs font-black transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxImage({ src: activeCatalogPage.src, title: activeCatalogPage.title })}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#063b21] hover:bg-[#0a4f2d] border border-amber-400/50 text-xs font-black text-amber-200 transition-colors cursor-pointer"
                >
                  <span>Página {activeCatalogPage.page} de {CATALOG_PAGES.length}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1"><ZoomIn className="w-3.5 h-3.5" /> Ampliar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogIdx((catalogIdx + 1) % CATALOG_PAGES.length)}
                  aria-label="Próxima página"
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#063b21] hover:bg-amber-400 text-amber-200 hover:text-[#022112] border border-amber-400/50 text-xs font-black transition-colors cursor-pointer"
                >
                  Próxima <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Dots rápidos no desktop + grade de miniaturas no mobile */}
              <div className="hidden lg:flex items-center justify-center gap-2">
                {CATALOG_PAGES.map((p, idx) => (
                  <button
                    key={p.src}
                    type="button"
                    onClick={() => setCatalogIdx(idx)}
                    aria-label={`Página ${p.page}`}
                    className={`h-2.5 rounded-full transition-all cursor-pointer ${
                      idx === catalogIdx
                        ? 'w-8 bg-amber-400'
                        : 'w-2.5 bg-white/25 hover:bg-white/50'
                    }`}
                  />
                ))}
              </div>

              {/* Miniaturas das 16 páginas (visível no mobile/tablet) */}
              <div className="grid grid-cols-4 sm:grid-cols-6 lg:hidden gap-2">
                {CATALOG_PAGES.map((p, idx) => (
                  <button
                    key={p.src}
                    type="button"
                    onClick={() => setCatalogIdx(idx)}
                    className={`relative rounded-xl overflow-hidden border-2 aspect-video transition-all cursor-pointer ${
                      idx === catalogIdx
                        ? 'border-amber-400 ring-2 ring-amber-400/40 scale-[1.03]'
                        : 'border-white/15 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={p.src} alt={p.title} className="w-full h-full object-cover" loading="lazy" />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-black text-white">
                      {p.page}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. O QUE ESTÁ INCLUSO (DARK · CHECKLIST 2×4 IGUAL AO #KIT HA CASA)
      ===================================================================== */}
      <section id="incluso" className="bg-[#022112] text-white border-t border-white/10 py-20 sm:py-24 px-4">
        <div className="container mx-auto max-w-[1200px] space-y-10">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            className="text-center max-w-5xl mx-auto space-y-3"
          >
            <h2 className="font-display text-3xl sm:text-5xl font-black tracking-[-0.025em] leading-[1.12]">
              <span className="block">O que vem incluso.</span>
              <span className="block text-[#7da390]">Tudo pronto para usar e rentabilizar.</span>
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/80">
              Regra simples: <strong className="text-white">você recebe o chalé pronto e mobiliado + estrutura completa do parque</strong>, sem custos escondidos.
            </p>
          </motion.div>

          <div className="rounded-[28px] bg-[#063b21] border border-[#14633c] p-6 sm:p-10 space-y-6">
            <span className="text-xs font-black uppercase tracking-widest text-amber-400 block">
              Incluso na Coleção Fundadores
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-5">
              {INCLUDED_ITEMS.map((item, idx) => (
                <motion.div
                  key={item.title}
                  variants={fadeUp}
                  custom={idx * 0.04}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 'some' }}
                  className="flex items-start gap-3.5 pb-4 border-b border-white/10"
                >
                  <span className="w-6 h-6 rounded-full bg-amber-400 text-[#022112] flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-white">{item.title}</h3>
                    <p className="text-xs text-emerald-100/75 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. COMO FUNCIONA EM 6 PASSOS + BARRA DE PAGAMENTO (LIGHT)
      ===================================================================== */}
      <section id="processo" className="bg-[#F5F7F5] text-[#022112] py-20 sm:py-24 px-4">
        <div className="container mx-auto max-w-[1200px] space-y-12">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            className="text-center max-w-5xl mx-auto space-y-3"
          >
            <h2 className="font-display text-[21px] sm:text-4xl lg:text-5xl font-black tracking-[-0.025em] leading-[1.15]">
              <span className="block whitespace-nowrap">Como funciona a aquisição.</span>
              <span className="block whitespace-nowrap text-[#5a7567]">Da visita às chaves, em 6 passos.</span>
            </h2>
          </motion.div>

          {/* Timeline Horizontal de 6 Passos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-5 relative">
            {PURCHASE_STEPS.map((st, idx) => (
              <motion.div
                key={st.num}
                variants={fadeUp}
                custom={idx * 0.06}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 'some' }}
                className="relative bg-white rounded-2xl border border-amber-300/60 p-4 sm:p-5 shadow-sm space-y-2"
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-display text-xs font-black shrink-0 ${
                      idx === PURCHASE_STEPS.length - 1
                        ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-[#022112]'
                        : 'bg-gradient-to-br from-[#022112] to-[#0a4f2d] text-amber-300 border border-amber-400/40'
                    }`}
                  >
                    {st.num}
                  </div>
                  <h3 className="font-display text-sm font-black text-[#022112] leading-snug">{st.title}</h3>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{st.desc}</p>
              </motion.div>
            ))}
          </div>

          {/* Barra Proporcional de Pagamento (igual ao 60/40 da HA Casa → 50/50 Lessa) */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            className="rounded-[28px] bg-white border border-emerald-200/80 p-6 sm:p-8 shadow-md space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-display text-xl font-black text-[#022112]">
                Parcelamento Próprio Direto (Sem Banco)
              </h3>
              <span className="text-xs font-semibold text-slate-500">
                5 primeiros fundadores: <strong className="text-emerald-800">R$ 82.320,00</strong> à vista • Demais unidades: <strong className="text-slate-700">R$ 98.000,00</strong> (também com mobília)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 rounded-2xl overflow-hidden font-display">
              <div className="bg-[#022112] text-white p-5 sm:p-6">
                <div className="text-3xl font-black">50%</div>
                <div className="text-sm font-bold text-amber-300 mt-0.5">R$ 41.160,00 na entrada</div>
                <div className="text-xs text-emerald-100/75 mt-1">Na assinatura do contrato</div>
              </div>
              <div className="bg-amber-400 text-[#022112] p-5 sm:p-6">
                <div className="text-3xl font-black">12×</div>
                <div className="text-sm font-black mt-0.5">de R$ 3.892,00 (total R$ 87.864)</div>
                <div className="text-xs text-[#022112]/80 mt-1">1ª parcela 1 mês após a entrega • Quitação com desconto</div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          7. SIMULADOR DE RENTABILIDADE (DARK · FOCO AIRBNB PRIMEIRO, ADM POR ÚLTIMO)
      ===================================================================== */}
      <section id="simulador" className="bg-[#022112] text-white py-20 sm:py-24 px-4 scroll-mt-24">
        <div className="container mx-auto max-w-[1200px] space-y-10">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            className="text-center max-w-5xl mx-auto space-y-3"
          >
            <h2 className="font-display text-3xl sm:text-5xl font-black tracking-[-0.025em] leading-[1.12]">
              <span className="block">Quanto o seu chalé pode render.</span>
              <span className="block text-[#7da390]">No aluguel por temporada.</span>
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/80">
              Alugue nos finais de semana e também por temporada.
            </p>
          </motion.div>

          {/* 3 Cenários Prontos sincronizados com os botões dos perfis (foco no Airbnb primeiro) */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {[
              { id: 'conservador' as const, label: 'Conservador (Regional)', sub: '4 noites · R$ 400 · Airbnb 16%', nights: 4, rate: 400, mode: 'airbnb' as ManagementMode },
              { id: 'intermediario' as const, label: 'Intermediário (Híbrido)', sub: '8 noites · R$ 420 · Airbnb 16%', nights: 8, rate: 420, mode: 'airbnb' as ManagementMode },
              { id: 'otimista' as const, label: 'Otimista (Investidor)', sub: '12 noites · R$ 440 · Airbnb 16%', nights: 12, rate: 440, mode: 'airbnb' as ManagementMode },
            ].map((item) => {
              const active = scenario === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item.id, item.nights, item.rate, item.mode)}
                  className={`px-5 py-2.5 rounded-full border-2 text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-[#022112] border-amber-300 shadow-lg scale-[1.03]'
                      : 'bg-[#063b21] text-white border-[#14633c] hover:border-amber-400/50'
                  }`}
                >
                  <div className="text-xs font-black uppercase tracking-wide">{item.label}</div>
                  <div className={`text-[11px] font-semibold ${active ? 'text-[#022112]/80' : 'text-emerald-200/80'}`}>
                    {item.sub}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Painel 2 Colunas (estilo HA Casa #rentabilidade) */}
          <div className="rounded-[28px] bg-[#063b21] border border-[#14633c] p-4 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start shadow-2xl">
            {/* Resumo Fixo no Mobile junto aos botões de configuração para evitar rolar a tela */}
            <div className="lg:hidden sticky top-16 z-20 -mx-1 px-3.5 py-2.5 rounded-2xl bg-[#022112]/95 backdrop-blur-md border border-amber-400/50 shadow-lg flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/80 block truncate">
                  Receita líquida/mês{unitQty > 1 ? ` (${unitQty} unid.)` : ''}
                </span>
                <span className="font-display text-2xl font-black text-amber-400 tabular-nums leading-tight">
                  {formatCurrency(simulation.netMonthly)}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] text-emerald-200/80 block">
                  {nightsPerMonth} noites · {formatCurrency(dailyRate)}
                </span>
                <span className="text-[11px] font-black text-white">
                  {formatCurrency(simulation.netAnnual)}/ano
                </span>
              </div>
            </div>

            {/* Controles (Coluna Esquerda) */}
            <div className="lg:col-span-5 space-y-4 sm:space-y-5">
              {/* Título Premium no topo da coluna para atrair investidores (2+ unidades) */}
              <button
                type="button"
                onClick={() => unitQty === 1 && setUnitQty(2)}
                className={`w-full text-left relative overflow-hidden rounded-2xl p-4 sm:p-5 border-2 transition-all ${
                  unitQty >= 2
                    ? 'bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 border-amber-100 text-[#022112] shadow-xl shadow-amber-500/25'
                    : 'bg-gradient-to-br from-[#022112] via-[#042d18] to-[#022112] border-amber-400/80 text-white shadow-xl cursor-pointer hover:border-amber-300 hover:shadow-amber-500/20'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                      unitQty >= 2
                        ? 'bg-[#022112] text-amber-300'
                        : 'bg-gradient-to-br from-amber-300 to-amber-500 text-[#022112]'
                    }`}
                  >
                    <Crown className="w-5 h-5" />
                  </span>
                  <div className="space-y-1 min-w-0 flex-1">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest ${
                        unitQty >= 2 ? 'text-[#022112]/80' : 'text-amber-300'
                      }`}
                    >
                      ★ Condição Especial
                    </span>
                    <h3
                      className={`font-display text-[15px] sm:text-[17px] font-black leading-snug ${
                        unitQty >= 2 ? 'text-[#022112]' : 'text-white'
                      }`}
                    >
                      Condições especiais para investidores que adquirirem a partir de duas unidades
                    </h3>
                    <p
                      className={`text-xs font-semibold leading-snug ${
                        unitQty >= 2 ? 'text-[#022112]/85' : 'text-amber-200/90'
                      }`}
                    >
                      {unitQty >= 2
                        ? `Valores abaixo já multiplicados para ${unitQty} chalés — envie sua simulação ao consultor.`
                        : 'Toque aqui para simular 2+ unidades.'}
                    </p>
                  </div>
                </div>
              </button>

              {/* Seletor de Quantidade */}
              <div className="rounded-2xl bg-[#022112]/65 border border-amber-400/35 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-100">Quantidade de chalés</span>
                  <span className="font-black text-amber-400 text-xs sm:text-sm whitespace-nowrap">
                    {unitQty} {unitQty === 1 ? 'unidade' : 'unidades'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {UNIT_QTY_OPTIONS.map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setUnitQty(qty)}
                      className={`h-9 rounded-xl font-black text-xs border transition-all cursor-pointer ${
                        unitQty === qty
                          ? 'bg-amber-400 text-[#022112] border-amber-300 shadow'
                          : 'bg-[#063b21] text-emerald-100 border-white/15 hover:border-amber-400/50'
                      }`}
                    >
                      {qty}×
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-100">
                    Noites alugadas no mês{unitQty > 1 ? ' (por chalé)' : ''}
                  </span>
                  <span className="font-black text-amber-400 text-sm sm:text-base whitespace-nowrap">
                    {nightsPerMonth} {nightsPerMonth === 1 ? 'noite' : 'noites'} ({simulation.occupancyPct}%)
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={nightsPerMonth}
                  onChange={(e) => {
                    setScenario('personalizado');
                    setNightsPerMonth(Number(e.target.value));
                  }}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-emerald-200/65">
                  <span>1 noite</span>
                  <span>8 noites (fins de semana)</span>
                  <span>20 noites</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-100">Valor médio da diária</span>
                  <span className="font-black text-amber-400 text-sm sm:text-base whitespace-nowrap">
                    {formatCurrency(dailyRate)}
                  </span>
                </div>
                <input
                  type="range"
                  min={320}
                  max={550}
                  step={10}
                  value={dailyRate}
                  onChange={(e) => {
                    setScenario('personalizado');
                    setDailyRate(Number(e.target.value));
                  }}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-emerald-200/65">
                  <span>R$ 320</span>
                  <span>R$ 420 (média real)</span>
                  <span>R$ 550</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs gap-y-1 flex-wrap">
                  <span className="font-bold text-emerald-100">Gestão e taxa de administração</span>
                  <span className="font-black text-amber-400 text-xs sm:text-sm whitespace-nowrap">
                    {activeManagement.badge}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {MANAGEMENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setScenario('personalizado');
                        setManagementMode(opt.id);
                      }}
                      className={`py-2.5 px-1.5 sm:px-2 rounded-xl text-[11px] sm:text-xs font-black border text-center leading-tight transition-all cursor-pointer ${
                        managementMode === opt.id
                          ? 'bg-amber-400 text-[#022112] border-amber-300 shadow-md'
                          : 'bg-[#022112]/60 text-emerald-100 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-emerald-200/80 leading-snug">
                  {activeManagement.description}
                </p>
              </div>
            </div>

            {/* Resultado ao Vivo (Coluna Direita) */}
            <div className="lg:col-span-7 lg:sticky lg:top-24 border-t border-white/15 pt-4 lg:border-t-0 lg:pt-0 lg:border-l lg:border-white/15 lg:pl-8 space-y-4 sm:space-y-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/80 block">
                    Receita líquida estimada por mês{unitQty > 1 ? ` (${unitQty} unidades)` : ''}
                  </span>
                  {unitQty >= 2 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[10px] font-black uppercase">
                      <Crown className="w-3 h-3 text-amber-300" /> Condição Especial Investidor
                    </span>
                  )}
                </div>
                <div className="font-display text-4xl sm:text-6xl font-black text-amber-400 mt-0.5 tabular-nums">
                  {formatCurrency(simulation.netMonthly)}
                </div>
                <span className="text-xs text-emerald-100/75 block mt-1">
                  Projeção anual estimada: <strong className="text-white whitespace-nowrap">{formatCurrency(simulation.netAnnual)}/ano</strong>
                  {simulation.estimatedAnnualYieldPct > 0 &&
                    ` (~${simulation.estimatedAnnualYieldPct.toFixed(1)}% a.a. sobre ${formatCurrency(simulation.cashPriceTotal)})`}
                </span>
              </div>

              {/* DRE enxuto */}
              <div className="space-y-2 border-y border-white/15 py-3.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-emerald-100/80">
                    Receita bruta ({unitQty > 1 ? `${unitQty} unid. × ` : ''}{nightsPerMonth}× {formatCurrency(dailyRate)})
                  </span>
                  <strong className="text-white whitespace-nowrap shrink-0 tabular-nums">
                    {formatCurrency(simulation.grossRevenue)}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-emerald-100/70">
                    (-) Mensalidade de permanência{unitQty > 1 ? ` (${unitQty}× R$ 300)` : ''}
                  </span>
                  <span className="text-rose-300 font-bold whitespace-nowrap shrink-0 tabular-nums">
                    -{formatCurrency(simulation.permanenceFeeTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-emerald-100/70">
                    (-) Mensalidade de serviços turísticos{unitQty > 1 ? ` (${unitQty}× R$ 300)` : ''}
                  </span>
                  <span className="text-rose-300 font-bold whitespace-nowrap shrink-0 tabular-nums">
                    -{formatCurrency(simulation.tourismServicesFeeTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-emerald-100/70">
                    (-) Administração ({activeManagement.dreLabel})
                  </span>
                  <span className="text-rose-300 font-bold whitespace-nowrap shrink-0 tabular-nums">
                    -{formatCurrency(simulation.managementCost)}
                  </span>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#022112]/60 border border-white/10 px-3.5 py-2.5 cursor-pointer">
                <span className="text-xs font-bold text-emerald-100">
                  Simular amortização das 12 parcelas ({formatCurrency(simulation.installmentTotal)})
                </span>
                <input
                  type="checkbox"
                  checked={showAmortization}
                  onChange={(e) => setShowAmortization(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 shrink-0"
                />
              </label>

              {showAmortization && (
                <div className="rounded-2xl bg-[#022112]/70 border border-amber-400/35 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-black text-amber-300 flex items-center gap-1.5">
                      <Wallet className="w-4 h-4" /> Amortização da parcela ({formatCurrency(simulation.installmentTotal)}/mês)
                    </span>
                    <span className="font-black text-white">Cobre {simulation.installmentCoveragePct}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all duration-300"
                      style={{ width: `${simulation.installmentCoveragePct}%` }}
                    />
                  </div>
                  <div className="text-xs text-emerald-100/85">
                    {simulation.surplusAfterInstallment > 0 ? (
                      <>Sobra líquida após pagar a parcela: <strong className="text-amber-300">+{formatCurrency(simulation.surplusAfterInstallment)}/mês</strong></>
                    ) : (
                      <>Complemento mensal estimado: <strong className="text-white">{formatCurrency(simulation.netInstallmentOutOfPocket)}/mês</strong></>
                    )}
                  </div>
                </div>
              )}

              {/* Botões WhatsApp + Atalho Simular Entradas lado a lado */}
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  <a href={buildWhatsAppUrl(simulationWhatsAppMessage)} target="_blank" rel="noreferrer" className="block">
                    <Button className="w-full h-full min-h-[48px] py-2.5 px-2.5 sm:px-4 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-[#022112] font-black text-[11px] sm:text-xs uppercase rounded-full shadow-lg whitespace-normal text-center leading-tight cursor-pointer">
                      <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 shrink-0" />
                      <span>
                        {unitQty >= 2
                          ? `Enviar Simulação (${unitQty} unid.)`
                          : 'Enviar Simulação'}
                      </span>
                    </Button>
                  </a>
                  <Button
                    type="button"
                    onClick={() => document.getElementById('simulador-entrada')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="w-full h-full min-h-[48px] py-2.5 px-2.5 sm:px-4 bg-[#042d18] hover:bg-amber-400 text-amber-300 hover:text-[#022112] border-2 border-amber-400/70 hover:border-amber-300 font-black text-[11px] sm:text-xs uppercase rounded-full whitespace-normal text-center leading-tight cursor-pointer transition-all shadow-md"
                  >
                    <Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 shrink-0" />
                    <span>Simular Entradas</span>
                  </Button>
                </div>
                <p className="text-[11px] text-emerald-200/65 flex items-start gap-1.5 leading-relaxed">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                  <span>
                    Simulação ilustrativa baseada nas diárias praticadas pelo Balneário Lessa. A locação é facultativa e não representa garantia de rendimento, ocupação ou valorização.
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          8. MANUAL DE PERGUNTAS E RESPOSTAS (LIGHT · 2 COLUNAS STICKY)
      ===================================================================== */}
      <section id="duvidas" className="bg-[#F5F7F5] text-[#022112] py-20 sm:py-24 px-4">
        <div className="container mx-auto max-w-[1200px] grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Esquerda Sticky (exatamente como o #duvidas da HA Casa) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <h2 className="font-display text-3xl sm:text-5xl font-black tracking-[-0.025em] leading-[1.12] text-[#022112]">
              <span className="block">Antes de avançar.</span>
              <span className="block text-[#5a7567]">O que você precisa saber.</span>
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Manual oficial de perguntas e respostas alinhado ao Contrato Oficial — com botão de copiar resposta para atendimento comercial.
            </p>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                placeholder="Buscar dúvida (ex: 25%, terreno, mensalidade...)"
                className="pl-10 h-11 rounded-full bg-white border-emerald-200 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {FAQ_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFaqCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                    faqCategory === cat
                      ? 'bg-[#022112] text-white border-[#022112]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-500'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap gap-3 text-xs font-bold">
              <a href="#contato" className="text-emerald-800 hover:text-amber-600 underline underline-offset-4">
                Não encontrou sua dúvida? Fale com um consultor ›
              </a>
            </div>
          </div>

          {/* Direita: Accordion limpo com + girando para × */}
          <div className="lg:col-span-7 divide-y divide-slate-200 border-t border-b border-slate-200">
            {filteredFaqs.map((item) => {
              const isOpen = openFaqId === item.id;
              const isCopied = copiedFaqId === item.id;
              return (
                <div key={item.id} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    className="w-full text-left flex items-center justify-between gap-4 cursor-pointer group"
                  >
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block mb-0.5">
                        {item.category}
                      </span>
                      <span className="font-display font-bold text-base text-[#022112] group-hover:text-emerald-800 transition-colors">
                        {item.question}
                      </span>
                    </div>
                    <span
                      className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                        isOpen
                          ? 'bg-amber-400 border-amber-400 text-[#022112] rotate-45'
                          : 'border-slate-300 text-slate-600'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="pt-3 pr-10 space-y-3">
                      <p className="text-sm text-slate-600 leading-relaxed">{item.answer}</p>
                      <button
                        type="button"
                        onClick={() => handleCopyFaq(item)}
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 hover:text-[#022112] bg-emerald-100 hover:bg-emerald-200 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Resposta copiada!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copiar resposta para atendimento
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          9. FORMULÁRIO DE QUALIFICAÇÃO EM 3 PERGUNTAS + MATERIAIS (DARK)
      ===================================================================== */}
      <section id="contato" className="bg-[#022112] text-white py-20 sm:py-24 px-4 border-t border-[#0f4d2e]">
        <div className="container mx-auto max-w-[1200px] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <span className="text-xs font-black uppercase tracking-widest text-amber-400 block">
              Proposta sem compromisso
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-black tracking-[-0.025em] leading-[1.12]">
              <span className="block">Fale com um consultor.</span>
              <span className="block text-[#7da390]">Receba sua proposta.</span>
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed">
              Responda 3 perguntas rápidas. Assim o consultor já chega na conversa sabendo qual das unidades disponíveis (3 à pronta entrega ou 6 na planta) combina melhor com você.
            </p>
            <div className="text-[11px] sm:text-xs text-emerald-200/75 flex items-center gap-1.5 whitespace-nowrap">
              <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
              <span>Rua Araras, 3290 • Balneário Lessa — Ariquemes/RO</span>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <a href={MEDIA_SLOTS.catalogPdf} download="Catalogo_Colecao_Fundadores_Balneario_Lessa.pdf" target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm" className="border-amber-400/50 bg-white/5 hover:bg-amber-400/15 text-amber-200 font-bold text-xs rounded-full h-9 px-4">
                  <FileText className="w-3.5 h-3.5 mr-1.5" /> Catálogo (PDF)
                </Button>
              </a>
              <a href={MEDIA_SLOTS.contractDocx} download="Contrato_Colecao_Fundadores_Balneario_Lessa.docx">
                <Button variant="outline" size="sm" className="border-emerald-400/50 bg-white/5 hover:bg-emerald-400/15 text-emerald-200 font-bold text-xs rounded-full h-9 px-4">
                  <FileCheck2 className="w-3.5 h-3.5 mr-1.5" /> Contrato (.docx)
                </Button>
              </a>
            </div>
          </div>

          <form
            onSubmit={handleLeadSubmit}
            className="lg:col-span-7 rounded-[28px] bg-white text-[#022112] p-6 sm:p-9 shadow-2xl space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Nome completo</label>
                <Input
                  required
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="Seu nome"
                  className="h-11 rounded-xl border-slate-300"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">WhatsApp com DDD</label>
                <Input
                  required
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  placeholder="(69) 99999-9999"
                  className="h-11 rounded-xl border-slate-300"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">1. Qual é o seu objetivo?</label>
              <div className="flex flex-wrap gap-2">
                {(['Lazer em família', 'Híbrido (uso + renda)', 'Investimento / Locação'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setLeadObjective(opt)}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      leadObjective === opt
                        ? 'bg-[#022112] text-white border-[#022112]'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-emerald-600'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">2. Qual condição de pagamento prefere?</label>
              <div className="flex flex-wrap gap-2">
                {(['À vista (R$ 82.320)', 'Parcelamento próprio (50% + 12x)', 'Quero analisar as opções'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setLeadPayment(opt)}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      leadPayment === opt
                        ? 'bg-[#022112] text-white border-[#022112]'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-emerald-600'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">3. Quando pretende conhecer o chalé?</label>
              <select
                value={leadTimeline}
                onChange={(e) => setLeadTimeline(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-800"
              >
                <option value="Esta semana">Esta semana</option>
                <option value="Nos próximos 15 dias">Nos próximos 15 dias</option>
                <option value="Neste mês">Neste mês</option>
                <option value="Estou pesquisando primeiro">Estou pesquisando primeiro</option>
              </select>
            </div>

            <Button
              type="submit"
              className="w-full h-auto min-h-12 py-3 px-4 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-[#022112] font-black text-xs sm:text-sm uppercase tracking-wide rounded-full shadow-lg whitespace-normal text-center leading-tight"
            >
              <MessageCircle className="w-4 h-4 mr-1.5 shrink-0" />
              <span>Falar com consultor no WhatsApp</span>
            </Button>
          </form>
        </div>
      </section>

      {/* Botão Flutuante WhatsApp (igual à referência) */}
      <a
        href={buildWhatsAppUrl('🏡 Olá! Estou na página dos Chalés Fundadores e gostaria de falar com um consultor.')}
        target="_blank"
        rel="noreferrer"
        aria-label="Falar no WhatsApp"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 bg-[#25D366] hover:bg-[#1EBE5A] text-white font-black text-xs sm:text-sm px-4 sm:px-5 h-13 py-3 rounded-full shadow-2xl transition-transform hover:scale-105"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="hidden sm:inline">Falar no WhatsApp</span>
      </a>

      {/* Lightbox Imagens / Catálogo / Banner */}
      <Dialog open={Boolean(lightboxImage)} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="max-w-4xl p-2 sm:p-4 bg-slate-950 border-amber-400/40">
          <DialogHeader className="px-2 pt-1">
            <DialogTitle className="text-sm font-black text-amber-300">
              {lightboxImage?.title || 'Visualização'}
            </DialogTitle>
          </DialogHeader>
          {lightboxImage && (
            <div className="max-h-[82vh] overflow-y-auto rounded-xl">
              <img src={lightboxImage.src} alt={lightboxImage.title} className="w-full h-auto rounded-xl" />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Leitura do Contrato Oficial (V5) */}
      <Dialog open={contractModalOpen} onOpenChange={setContractModalOpen}>
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto bg-white text-slate-900 border-2 border-emerald-200">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-[#022112] flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-emerald-700" />
              Contrato Oficial — Os 12 Proprietários Fundadores
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {CONTRACT_CLAUSES.map((clause) => (
              <div key={clause.title} className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-3.5 space-y-1">
                <h4 className="text-xs font-black uppercase tracking-wide text-emerald-900">{clause.title}</h4>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{clause.text}</p>
              </div>
            ))}
            <div className="pt-2 flex justify-end">
              <a href={MEDIA_SLOTS.contractDocx} download="Contrato_Colecao_Fundadores_Balneario_Lessa.docx">
                <Button className="bg-[#022112] hover:bg-[#063b21] text-white font-black text-xs rounded-full px-5">
                  <Download className="w-4 h-4 mr-1.5" /> Baixar Minuta Completa (.docx)
                </Button>
              </a>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de Aquisição Online do Chalé Harmonia (Coleção Fundadores) */}
      <Dialog open={acquireModalOpen} onOpenChange={(o) => !isBuying && setAcquireModalOpen(o)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white text-slate-900 border-2 border-amber-400">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-[#022112] flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              Adquirir Chalé Harmonia — Coleção Fundadores
            </DialogTitle>
          </DialogHeader>

          {purchasedOwner ? (
            <div className="space-y-4 py-2">
              <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-400 p-4 space-y-2">
                <div className="flex items-center gap-2 text-emerald-900 font-black text-sm">
                  <Check className="w-5 h-5 text-emerald-600" />
                  {buyPaymentConfirmed
                    ? 'Pagamento confirmado e aquisição concluída!'
                    : 'Aquisição registrada! Conclua o pagamento abaixo.'}
                </div>
                <p className="text-xs text-emerald-900">
                  Seu chalé <strong>{purchasedOwner.customName}</strong> (Unidade #{formatHarmoniaUnitNumber(purchasedOwner.chaleId)}) foi vinculado ao seu acesso exclusivo de proprietário.
                </p>
              </div>

              {buyPixData && !buyPaymentConfirmed && (
                <div className="rounded-2xl border-2 border-emerald-600 bg-white p-4 space-y-3 text-center">
                  <div className="text-sm font-black uppercase text-emerald-950">
                    Pague via PIX ({formatCurrency(purchasedOwner.customEntryPlan?.initialAmount || purchasedOwner.purchaseValue || 0)})
                  </div>
                  <div className="flex justify-center bg-white p-3 rounded-2xl border border-emerald-100">
                    <img
                      src={`data:image/png;base64,${buyPixData.encodedImage}`}
                      alt="QR Code PIX Chalé Harmonia"
                      className="w-44 h-44"
                    />
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(buyPixData.payload);
                      setBuyPixCopied(true);
                      setTimeout(() => setBuyPixCopied(false), 2000);
                      toast({ title: 'Código PIX copiado!' });
                    }}
                    className="w-full h-11 rounded-xl bg-[#064e3b] hover:bg-[#022c22] text-white font-black text-xs uppercase cursor-pointer"
                  >
                    <Copy className="w-4 h-4 mr-1.5" />
                    {buyPixCopied ? 'Código PIX Copiado!' : 'Copiar Código PIX (Copia e Cola)'}
                  </Button>
                  <div className="text-[11px] text-slate-500">
                    Assim que você pagar, esta tela confirma automaticamente em alguns segundos.
                  </div>
                </div>
              )}

              {purchasedOwner.customEntryPlan && purchasedOwner.purchasePlan === 'ENTRADA_PROGRAMADA' && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5 text-xs">
                  <div className="font-black text-amber-950 uppercase">Seu Plano Personalizado de Entrada (até 6×)</div>
                  <div>
                    1ª Entrada (hoje): <strong>{formatCurrency(purchasedOwner.customEntryPlan.initialAmount)}</strong>
                  </div>
                  {purchasedOwner.customEntryPlan.remainingInstallments.length > 0 && (
                    <div className="text-[11px] text-amber-900">
                      Parcelas restantes da entrada ({purchasedOwner.customEntryPlan.remainingInstallments.length}×):{' '}
                      {purchasedOwner.customEntryPlan.remainingInstallments
                        .map((v, i) => `${i + 2}ª: ${formatCurrency(v)}`)
                        .join(' • ')}
                    </div>
                  )}
                  <div className="text-[11px] text-amber-900">
                    Saldo pós-entrega: <strong>{purchasedOwner.customEntryPlan.postDeliveryCount}× de {formatCurrency(purchasedOwner.customEntryPlan.postDeliveryInstallmentValue)}</strong>
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
                <div className="font-black uppercase text-slate-700">Seus Dados de Acesso ao Portal do Proprietário</div>
                <div>Link: <strong className="text-emerald-800">/proprietario</strong></div>
                <div>Login (CPF ou E-mail): <strong className="font-mono">{purchasedOwner.ownerCpf || purchasedOwner.ownerEmail}</strong></div>
                <div>Senha: <strong className="font-mono">{purchasedOwner.accessPassword}</strong></div>
                <p className="text-[11px] text-slate-500 pt-1">
                  No portal você define os valores das diárias, dias de bloqueio para uso pessoal, acompanha hóspedes e confere seus repasses (75% líquido após 25% de taxa administrativa do Balneário).
                </p>
              </div>

              <div className="flex flex-wrap gap-2 justify-end">
                <a
                  href={buildWhatsAppUrl(
                    `🏡 *Aquisição Chalé Harmonia — Coleção Fundadores*\n• Unidade: Chalé ${formatHarmoniaUnitNumber(purchasedOwner.chaleId)} (${purchasedOwner.customName})\n• Proprietário: ${purchasedOwner.ownerName} (CPF: ${purchasedOwner.ownerCpf})\n• Modalidade: ${purchasedOwner.purchasePlan === 'A_VISTA' ? `À Vista (${formatCurrency(purchasedOwner.purchaseValue || 0)})` : `Entrada Personalizada (${formatCurrency(purchasedOwner.customEntryPlan?.initialAmount || 0)} hoje)`}\nGostaria de prosseguir com a formalização!`
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button variant="outline" className="border-emerald-600 text-emerald-900 font-bold text-xs cursor-pointer">
                    <MessageCircle className="w-4 h-4 mr-1.5" /> Enviar p/ Consultor
                  </Button>
                </a>
                <a href={`/proprietario?chale=${purchasedOwner.chaleId}`} target="_blank" rel="noopener noreferrer">
                  <Button className="bg-[#022112] hover:bg-[#063b21] text-amber-300 font-black text-xs cursor-pointer">
                    <KeyRound className="w-4 h-4 mr-1.5" /> Acessar Meu Portal (Nova Guia)
                  </Button>
                </a>
              </div>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBuyPaymentError(null);

                const cleanCpf = buyOwnerCpf.replace(/\D/g, '');
                if (cleanCpf.length !== 11) {
                  setBuyPaymentError('Informe um CPF válido com 11 dígitos.');
                  return;
                }

                const cleanPhone = buyOwnerPhone.replace(/\D/g, '');
                if (cleanPhone.length < 10) {
                  setBuyPaymentError('Informe seu WhatsApp com DDD (mínimo 10 dígitos).');
                  return;
                }

                const pwdCheck = validateStrongPassword(buyPassword, [cleanCpf]);
                if (!pwdCheck.valid) {
                  setBuyPaymentError(pwdCheck.error || 'Defina uma senha forte para o Portal do Proprietário.');
                  return;
                }

                const chargeNow = buyPlan === 'A_VISTA' ? selectedUnitPricing.cashPrice : buyInitialEntry;
                if (buyPlan === 'ENTRADA_PROGRAMADA') {
                  const sumCustom = buyInitialEntry + buyCustomInstallments.reduce((acc, v) => acc + v, 0);
                  if (Math.abs(sumCustom - selectedUnitPricing.downPaymentTotal) > 1) {
                    setBuyPaymentError('A soma da entrada + parcelas deve fechar exatamente 50% do valor do chalé.');
                    return;
                  }
                }

                setIsBuying(true);
                try {
                  const orderRef = `chale_${String(selectedUnitToBuy).padStart(2, '0')}_${Date.now()}`;
                  const paymentBody: Record<string, any> = {
                    orderId: orderRef,
                    name: buyOwnerName.trim(),
                    email: buyOwnerEmail.trim(),
                    phone: cleanPhone,
                    cpf: cleanCpf,
                    billingType: buyPaymentMethod,
                    value: chargeNow,
                    totalValue: chargeNow,
                    installmentCount: buyPaymentMethod === 'CREDIT_CARD' ? buyCardInstallments : 1,
                    installmentValue: Number((chargeNow / (buyPaymentMethod === 'CREDIT_CARD' ? buyCardInstallments : 1)).toFixed(2)),
                    description: `Aquisição Chalé Harmonia #${formatHarmoniaUnitNumber(selectedUnitToBuy)} (${buyPlan === 'A_VISTA' ? 'À Vista' : 'Entrada Programada'}) - ${buyOwnerName.trim()}`,
                  };

                  if (buyPaymentMethod !== 'PIX' && buyCardNumber.replace(/\D/g, '').length >= 13) {
                    const rawExpiry = buyCardExpiry.trim();
                    const expiryParts = rawExpiry.split('/');
                    const expiryMonth = (expiryParts[0] || '').padStart(2, '0');
                    const rawYear = (expiryParts[1] || '').trim();
                    const expiryYear = rawYear.length === 2 ? `20${rawYear}` : rawYear;

                    paymentBody.creditCard = {
                      holderName: (buyCardHolderName || buyOwnerName).toUpperCase().trim(),
                      number: buyCardNumber.replace(/\D/g, ''),
                      expiryMonth,
                      expiryYear,
                      ccv: buyCardCvv.trim(),
                    };
                    paymentBody.creditCardHolderInfo = {
                      name: (buyCardHolderName || buyOwnerName).toUpperCase().trim(),
                      email: buyOwnerEmail.trim(),
                      cpfCnpj: (buyCardHolderCpf || cleanCpf).replace(/\D/g, ''),
                      postalCode: '76870000',
                      addressNumber: 'S/N',
                      phone: cleanPhone,
                      mobilePhone: cleanPhone,
                    };
                  }

                  const response = await supabase.functions.invoke('create-payment', { body: paymentBody });
                  let serverError: string | null = null;
                  if (response.error) {
                    try {
                      if (typeof (response.error as any).context?.json === 'function') {
                        const jsonErr = await (response.error as any).context.json();
                        serverError = jsonErr?.error || jsonErr?.message;
                      }
                    } catch (_) {}
                    if (!serverError) serverError = response.error.message;
                  } else if (response.data?.error) {
                    serverError = response.data.error;
                  }
                  if (serverError) throw new Error(serverError);

                  const pData = response.data?.data;
                  const isPaidNow = Boolean(pData?.isPaid || pData?.status === 'CONFIRMED' || pData?.status === 'RECEIVED');

                  const created = await purchaseHarmoniaChale({
                    chaleId: selectedUnitToBuy,
                    customName: buyCustomName,
                    ownerName: buyOwnerName,
                    ownerCpf: buyOwnerCpf,
                    ownerEmail: buyOwnerEmail,
                    ownerPhone: buyOwnerPhone,
                    pixKey: buyPixKey,
                    addressCep: buyAddressCep,
                    addressStreet: buyAddressStreet,
                    addressNumber: buyAddressNumber,
                    addressComplement: buyAddressComplement,
                    addressNeighborhood: buyAddressNeighborhood,
                    addressCity: buyAddressCity,
                    addressState: buyAddressState,
                    accessPassword: buyPassword,
                    purchasePlan: buyPlan,
                    purchaseValue:
                      buyPlan === 'A_VISTA'
                        ? selectedUnitPricing.cashPrice
                        : selectedUnitPricing.downPaymentTotal + secondHalfPricing.total,
                    customEntryPlan: {
                      initialAmount: chargeNow,
                      remainingInstallments: buyPlan === 'ENTRADA_PROGRAMADA' ? buyCustomInstallments : [],
                      postDeliveryCount: buyPlan === 'ENTRADA_PROGRAMADA' ? secondHalfPricing.count : 0,
                      postDeliveryInstallmentValue: buyPlan === 'ENTRADA_PROGRAMADA' ? secondHalfPricing.perInstallment : 0,
                      paymentMethod: buyPaymentMethod,
                      asaasPaymentId: pData?.paymentId,
                      paymentStatus: isPaidNow ? 'PAID' : 'PENDING',
                    },
                  });

                  // Se o cliente optou por gerar todo o cronograma (1ª metade até 6x + 2ª metade até 12x) no mesmo fechamento Asaas
                  if (buyPlan === 'ENTRADA_PROGRAMADA' && buyUnifiedAsaasSchedule) {
                    const addMonthsISO = (months: number) => {
                      const d = new Date();
                      d.setMonth(d.getMonth() + months);
                      return d.toISOString().split('T')[0];
                    };
                    const futureCharges: Array<{ orderId: string; value: number; dueDate: string; desc: string }> = [];
                    buyCustomInstallments.forEach((val, idx) => {
                      if (val > 0) {
                        futureCharges.push({
                          orderId: `${orderRef}_ent_${idx + 2}`,
                          value: val,
                          dueDate: addMonthsISO(idx + 1),
                          desc: `Entrada ${idx + 2}/${buyCustomInstallments.length + 1} Chalé Harmonia #${formatHarmoniaUnitNumber(selectedUnitToBuy)} - ${buyOwnerName.trim()}`,
                        });
                      }
                    });
                    const baseMonthOffset = buyCustomInstallments.length + 1;
                    for (let i = 0; i < secondHalfPricing.count; i++) {
                      futureCharges.push({
                        orderId: `${orderRef}_saldo_${i + 1}`,
                        value: secondHalfPricing.perInstallment,
                        dueDate: addMonthsISO(baseMonthOffset + i),
                        desc: `Saldo ${i + 1}/${secondHalfPricing.count} Chalé Harmonia #${formatHarmoniaUnitNumber(selectedUnitToBuy)} - ${buyOwnerName.trim()}`,
                      });
                    }
                    // Dispara geração das demais parcelas em paralelo sem bloquear o fechamento principal
                    Promise.allSettled(
                      futureCharges.map((fc) =>
                        supabase.functions.invoke('create-payment', {
                          body: {
                            orderId: fc.orderId,
                            name: buyOwnerName.trim(),
                            email: buyOwnerEmail.trim(),
                            phone: cleanPhone,
                            cpf: cleanCpf,
                            billingType: buyPaymentMethod === 'PIX' ? 'PIX' : 'UNDEFINED',
                            value: fc.value,
                            dueDate: fc.dueDate,
                            description: fc.desc,
                          },
                        })
                      )
                    ).catch(() => {});
                  }

                  setPurchasedOwner(created);
                  setHarmoniaOwners(await fetchHarmoniaOwners());
                  setBuyPaymentConfirmed(isPaidNow);

                  if (buyPaymentMethod === 'PIX' && pData?.pix) {
                    setBuyPixData({
                      paymentId: pData.paymentId,
                      encodedImage: pData.pix.encodedImage,
                      payload: pData.pix.payload,
                      invoiceUrl: pData.invoiceUrl,
                    });
                    toast({ title: 'PIX gerado com sucesso!', description: 'Conclua o pagamento no QR Code abaixo.' });
                  } else if (!isPaidNow && pData?.invoiceUrl) {
                    toast({ title: 'Redirecionando para o Asaas...', description: 'Conclua o pagamento na página oficial.' });
                    window.open(pData.invoiceUrl, '_blank', 'noopener,noreferrer');
                  } else {
                    toast({ title: `${created.customName} adquirido com sucesso!` });
                  }
                } catch (err: any) {
                  const msg = err?.message || 'Erro ao processar aquisição.';
                  setBuyPaymentError(msg);
                  toast({ title: 'Não foi possível concluir', description: msg, variant: 'destructive' });
                } finally {
                  setIsBuying(false);
                }
              }}
              className="space-y-4 py-1"
            >
              {/* 1. Escolha da Unidade (07 a 18) */}
              <div className="space-y-2.5">
                <label className="text-xs font-black text-slate-700 block">1. Escolha a Unidade Harmonia (07 a 18)</label>

                <div className="rounded-xl bg-amber-50/80 border border-amber-300 p-2.5 space-y-2">
                  <div className="text-[11px] font-black uppercase text-amber-900 flex items-center justify-between">
                    <span>5 Primeiros Fundadores (Lançamento c/ Mobília)</span>
                    <span>R$ 82.320 à vista</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {harmoniaOwners.filter((u) => u.chaleId <= 5).map((u) => {
                      const isOwned = u.status === 'OWNED';
                      const isSelected = selectedUnitToBuy === u.chaleId;
                      return (
                        <button
                          key={u.chaleId}
                          type="button"
                          disabled={isOwned}
                          onClick={() => setSelectedUnitToBuy(u.chaleId)}
                          className={`p-2 rounded-xl border-2 text-center text-[11px] font-black transition-all ${
                            isOwned
                              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                              : isSelected
                              ? 'bg-amber-400 border-amber-600 text-[#022112] shadow'
                              : 'bg-white border-amber-200 text-emerald-950 hover:border-amber-400 cursor-pointer'
                          }`}
                        >
                          <div>Chalé {formatHarmoniaUnitNumber(u.chaleId)}</div>
                          <div className="text-[9px] font-bold">{isOwned ? 'Vendido' : 'R$ 82.320'}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-2.5 space-y-2">
                  <div className="text-[11px] font-black uppercase text-emerald-900 flex items-center justify-between">
                    <span>Unidades 12 a 18 (Com Mobília)</span>
                    <span>R$ 98.000 à vista</span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                    {harmoniaOwners.filter((u) => u.chaleId >= 6).map((u) => {
                      const isOwned = u.status === 'OWNED';
                      const isSelected = selectedUnitToBuy === u.chaleId;
                      return (
                        <button
                          key={u.chaleId}
                          type="button"
                          disabled={isOwned}
                          onClick={() => setSelectedUnitToBuy(u.chaleId)}
                          className={`p-2 rounded-xl border-2 text-center text-[11px] font-black transition-all ${
                            isOwned
                              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                              : isSelected
                              ? 'bg-emerald-700 border-emerald-900 text-white shadow'
                              : 'bg-white border-emerald-200 text-emerald-950 hover:border-emerald-400 cursor-pointer'
                          }`}
                        >
                          <div>Chalé {formatHarmoniaUnitNumber(u.chaleId)}</div>
                          <div className="text-[9px] font-bold">{isOwned ? 'Vendido' : 'R$ 98.000'}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 2. Nome e Dados */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">2. Escolha o Nome do Seu Chalé *</label>
                <Input
                  required
                  value={buyCustomName}
                  onChange={(e) => setBuyCustomName(e.target.value)}
                  placeholder="Ex: Chalé Harmonia Sol Nascente"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Nome Completo do Proprietário *</label>
                  <Input required value={buyOwnerName} onChange={(e) => setBuyOwnerName(e.target.value)} placeholder="Seu nome completo" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">CPF *</label>
                  <Input required value={buyOwnerCpf} onChange={(e) => setBuyOwnerCpf(e.target.value)} placeholder="000.000.000-00" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">E-mail *</label>
                  <Input required type="email" value={buyOwnerEmail} onChange={(e) => setBuyOwnerEmail(e.target.value)} placeholder="seu@email.com" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">WhatsApp *</label>
                  <Input required value={buyOwnerPhone} onChange={(e) => setBuyOwnerPhone(e.target.value)} placeholder="(69) 99999-9999" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Chave PIX para Repasses (75% das locações) *</label>
                  <Input required value={buyPixKey} onChange={(e) => setBuyPixKey(e.target.value)} placeholder="CPF, e-mail, telefone ou aleatória" />
                </div>
                <div className="sm:col-span-2 pt-2 border-t border-slate-200 space-y-2.5">
                  <span className="text-xs font-black uppercase text-emerald-900 block">
                    Endereço do Proprietário (CEP preenche automaticamente)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">CEP * {isFetchingBuyCep ? '(buscando...)' : ''}</label>
                      <Input required value={buyAddressCep} onChange={(e) => handleBuyCepChange(e.target.value)} placeholder="00000-000" maxLength={9} />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-xs font-bold text-slate-700">Rua / Logradouro *</label>
                      <Input required value={buyAddressStreet} onChange={(e) => setBuyAddressStreet(e.target.value)} placeholder="Rua, Avenida..." />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Número *</label>
                      <Input required value={buyAddressNumber} onChange={(e) => setBuyAddressNumber(e.target.value)} placeholder="Nº" />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-xs font-bold text-slate-700">Complemento</label>
                      <Input value={buyAddressComplement} onChange={(e) => setBuyAddressComplement(e.target.value)} placeholder="Apto, casa, quadra..." />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Bairro *</label>
                      <Input required value={buyAddressNeighborhood} onChange={(e) => setBuyAddressNeighborhood(e.target.value)} placeholder="Bairro" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Cidade *</label>
                      <Input required value={buyAddressCity} onChange={(e) => setBuyAddressCity(e.target.value)} placeholder="Cidade" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">UF *</label>
                      <Input required value={buyAddressState} onChange={(e) => setBuyAddressState(e.target.value.toUpperCase().slice(0, 2))} placeholder="RO" maxLength={2} />
                    </div>
                  </div>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">Crie sua Senha Forte do Portal *</label>
                    <button
                      type="button"
                      onClick={() => setBuyPassword(generateStrongPassword('Lessa'))}
                      className="text-[11px] font-black text-emerald-800 hover:underline cursor-pointer"
                    >
                      Gerar Senha Forte
                    </button>
                  </div>
                  <Input
                    required
                    type="text"
                    value={buyPassword}
                    onChange={(e) => setBuyPassword(e.target.value)}
                    placeholder="Mín. 8 chars: Maiúscula, minúscula, número e símbolo (ex: Lessa@2026)"
                    minLength={8}
                    className="font-mono text-xs"
                  />
                  {(() => {
                    const st = validateStrongPassword(buyPassword, [buyOwnerCpf]);
                    return (
                      <div className="flex flex-wrap gap-2 text-[10px] pt-0.5">
                        <span className={st.checks.minLen ? 'text-emerald-700 font-bold' : 'text-slate-400'}>✓ 8+ caracteres</span>
                        <span className={st.checks.hasUpper && st.checks.hasLower ? 'text-emerald-700 font-bold' : 'text-slate-400'}>✓ Maiúscula e minúscula</span>
                        <span className={st.checks.hasDigit ? 'text-emerald-700 font-bold' : 'text-slate-400'}>✓ Número</span>
                        <span className={st.checks.hasSpecial ? 'text-emerald-700 font-bold' : 'text-slate-400'}>✓ Símbolo (@#$!)</span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* 3. Modalidade e Entrada Personalizada */}
              <div className="space-y-2.5">
                <label className="text-xs font-black text-slate-700 block">3. Modalidade de Aquisição</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBuyPlan('A_VISTA')}
                    className={`p-3 rounded-xl border-2 text-left text-xs cursor-pointer ${
                      buyPlan === 'A_VISTA' ? 'border-emerald-600 bg-emerald-50 font-black' : 'border-slate-200'
                    }`}
                  >
                    <div>À Vista — {formatCurrency(selectedUnitPricing.cashPrice)}</div>
                    <div className="text-[10px] text-slate-500 font-normal">
                      {selectedUnitPricing.isLaunchTier ? '5 primeiros fundadores c/ mobília' : 'Unidade completa c/ mobília'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuyPlan('ENTRADA_PROGRAMADA')}
                    className={`p-3 rounded-xl border-2 text-left text-xs cursor-pointer ${
                      buyPlan === 'ENTRADA_PROGRAMADA' ? 'border-emerald-600 bg-emerald-50 font-black' : 'border-slate-200'
                    }`}
                  >
                    <div>1ª Metade (até 6×) + 2ª Metade (até 12×)</div>
                    <div className="text-[10px] text-slate-500 font-normal">
                      50% ({formatCurrency(selectedUnitPricing.downPaymentTotal)}) + {secondHalfPricing.count}× de {formatCurrency(secondHalfPricing.perInstallment)}
                    </div>
                  </button>
                </div>

                {buyPlan === 'ENTRADA_PROGRAMADA' && (
                  <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-3.5 space-y-3">
                    <div className="flex items-center justify-between text-xs font-black text-emerald-950">
                      <span>Personalize sua Entrada (50% = {formatCurrency(selectedUnitPricing.downPaymentTotal)})</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-950">Limite total: 6×</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 block">
                          1ª Entrada Hoje (mín. R$ 5.000)
                        </label>
                        <Input
                          type="number"
                          min={5000}
                          max={selectedUnitPricing.downPaymentTotal}
                          step={100}
                          value={buyInitialEntry}
                          onChange={(e) => setBuyInitialEntry(Number(e.target.value))}
                          className="font-black bg-white"
                        />
                      </div>

                      {buyInitialEntry < selectedUnitPricing.downPaymentTotal && (
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700 block">
                            Parcelas para completar os 50% (até 5×)
                          </label>
                          <select
                            value={buyRemainingParts}
                            onChange={(e) => setBuyRemainingParts(Number(e.target.value))}
                            className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-xs font-bold"
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                {n}× restantes (total {n + 1}× na entrada)
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {buyCustomInstallments.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-bold text-slate-700">
                          Ajuste o valor de cada parcela restante (a última parcela fecha o saldo automaticamente):
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {buyCustomInstallments.map((val, idx) => {
                            const isLast = idx === buyCustomInstallments.length - 1;
                            return (
                              <div key={idx} className="space-y-1">
                                <label className="text-[10px] font-bold text-slate-600 block">
                                  Parcela {idx + 2} {isLast ? '(saldo)' : ''}
                                </label>
                                <Input
                                  type="number"
                                  min={100}
                                  step={50}
                                  disabled={isLast}
                                  value={val}
                                  onChange={(e) => {
                                    const nextVal = Math.max(0, Number(e.target.value) || 0);
                                    const remainingTotal = Math.max(0, selectedUnitPricing.downPaymentTotal - buyInitialEntry);
                                    const updated = [...buyCustomInstallments];
                                    updated[idx] = nextVal;
                                    const sumExceptLast = updated
                                      .slice(0, updated.length - 1)
                                      .reduce((a, b) => a + b, 0);
                                    updated[updated.length - 1] = Math.max(0, Number((remainingTotal - sumExceptLast).toFixed(2)));
                                    setBuyCustomInstallments(updated);
                                  }}
                                  className="h-9 text-xs font-bold bg-white"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 2ª Metade (Saldo até 12x) + Opção de Gerar Tudo no Mesmo Fechamento */}
                    <div className="border-t border-emerald-200 pt-3 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700 block">
                            2ª Metade — Saldo de 50% (1× até 12×)
                          </label>
                          <select
                            value={buyPostDeliveryInstallments}
                            onChange={(e) => setBuyPostDeliveryInstallments(Number(e.target.value))}
                            className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-xs font-bold"
                          >
                            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
                              const extra12 = selectedUnitPricing.financedTotal - selectedUnitPricing.cashPrice;
                              const tot = n === 1
                                ? selectedUnitPricing.downPaymentTotal
                                : selectedUnitPricing.downPaymentTotal + Math.round((extra12 * n) / 12);
                              const each = tot / n;
                              return (
                                <option key={n} value={n}>
                                  {n}× de {formatCurrency(each)} {n === 1 ? '(sem acréscimo)' : `(total ${formatCurrency(tot)})`}
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <label className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-white p-2.5 cursor-pointer text-[11px] text-emerald-950">
                          <input
                            type="checkbox"
                            checked={buyUnifiedAsaasSchedule}
                            onChange={(e) => setBuyUnifiedAsaasSchedule(e.target.checked)}
                            className="mt-0.5 accent-emerald-700"
                          />
                          <span>
                            <strong>Gerar tudo no mesmo pagamento/fechamento Asaas</strong> (1ª entrada hoje + parcelas restantes até 6× + saldo até 12×)
                          </span>
                        </label>
                      </div>
                    </div>

                    <div className="text-[11px] text-emerald-900 bg-white/80 rounded-xl p-2.5 border border-emerald-200">
                      <strong>Resumo Completo:</strong> 1ª Metade: <strong>{formatCurrency(buyInitialEntry)}</strong> hoje
                      {buyCustomInstallments.length > 0 && ` + ${buyCustomInstallments.length}× personalizadas`} • 2ª Metade:{' '}
                      <strong>{secondHalfPricing.count}× de {formatCurrency(secondHalfPricing.perInstallment)}</strong>.
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Forma de Pagamento (Motor Asaas) */}
              <div className="space-y-2.5">
                <label className="text-xs font-black text-slate-700 block">
                  4. Pagamento Agora ({formatCurrency(buyPlan === 'A_VISTA' ? selectedUnitPricing.cashPrice : buyInitialEntry)}) — Mesmo Motor Asaas
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'PIX', label: 'PIX na Hora', icon: QrCode },
                    { id: 'CREDIT_CARD', label: 'Crédito (até 12×)', icon: CreditCard },
                    { id: 'DEBIT_CARD', label: 'Débito (à vista)', icon: CreditCard },
                  ] as const).map((m) => {
                    const Icon = m.icon;
                    const active = buyPaymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setBuyPaymentMethod(m.id)}
                        className={`p-2.5 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                          active ? 'border-emerald-700 bg-[#022112] text-amber-300' : 'border-slate-200 text-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {buyPaymentMethod !== 'PIX' && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                    {buyPaymentMethod === 'CREDIT_CARD' && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 block">Parcelamento no Cartão</label>
                        <select
                          value={buyCardInstallments}
                          onChange={(e) => setBuyCardInstallments(Number(e.target.value))}
                          className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-xs font-bold"
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
                            const val = (buyPlan === 'A_VISTA' ? selectedUnitPricing.cashPrice : buyInitialEntry) / n;
                            return (
                              <option key={n} value={n}>
                                {n}× de {formatCurrency(val)}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Input
                        placeholder="Nome no Cartão (opcional p/ link Asaas)"
                        value={buyCardHolderName}
                        onChange={(e) => setBuyCardHolderName(e.target.value.toUpperCase())}
                        className="bg-white text-xs"
                      />
                      <Input
                        placeholder="Número do Cartão"
                        value={buyCardNumber}
                        onChange={(e) => setBuyCardNumber(e.target.value)}
                        className="bg-white text-xs font-mono"
                      />
                      <Input
                        placeholder="Validade MM/AA"
                        value={buyCardExpiry}
                        onChange={(e) => setBuyCardExpiry(e.target.value)}
                        className="bg-white text-xs font-mono"
                      />
                      <Input
                        placeholder="CVV"
                        type="password"
                        maxLength={4}
                        value={buyCardCvv}
                        onChange={(e) => setBuyCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        className="bg-white text-xs font-mono"
                      />
                    </div>
                    <Input
                      placeholder="CPF do Titular do Cartão (se diferente)"
                      value={buyCardHolderCpf}
                      onChange={(e) => setBuyCardHolderCpf(e.target.value)}
                      className="bg-white text-xs font-mono"
                    />
                    <div className="text-[10px] text-slate-500 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      Se deixar os dados do cartão em branco, abriremos a página oficial segura do Asaas para concluir.
                    </div>
                  </div>
                )}
              </div>

              {buyPaymentError && (
                <div className="rounded-xl bg-rose-50 border border-rose-300 p-3 text-xs text-rose-900 font-bold">
                  {buyPaymentError}
                </div>
              )}

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-950">
                <strong>Operação de Locação:</strong> Ao disponibilizar seu chalé para terceiros no Portal do Proprietário, os pagamentos entram no Asaas do Balneário Lessa com taxa administrativa de <strong>25%</strong> e repasse de <strong>75%</strong> para sua chave PIX.
              </div>

              <Button
                type="submit"
                disabled={isBuying || harmoniaOwners.every((u) => u.status === 'OWNED')}
                className="w-full h-11 bg-[#022112] hover:bg-[#063b21] text-amber-300 font-black uppercase rounded-xl cursor-pointer flex items-center justify-center gap-2"
              >
                {isBuying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processando Pagamento...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>
                      {buyPaymentMethod === 'PIX'
                        ? `Gerar PIX (${formatCurrency(buyPlan === 'A_VISTA' ? selectedUnitPricing.cashPrice : buyInitialEntry)})`
                        : `Pagar ${formatCurrency(buyPlan === 'A_VISTA' ? selectedUnitPricing.cashPrice : buyInitialEntry)} & Adquirir`}
                    </span>
                  </>
                )}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
