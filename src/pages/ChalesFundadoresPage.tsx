import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Flame,
  HelpCircle,
  Info,
  KeyRound,
  MapPin,
  MessageCircle,
  Ruler,
  Search,
  ShieldCheck,
  Sofa,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  ZoomIn,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/booking-types';

const WHATSAPP_PHONE = '5569992626140';

const buildWhatsAppUrl = (text: string) =>
  `https://api.whatsapp.com/send?phone=${WHATSAPP_PHONE}&text=${encodeURIComponent(text)}`;

const GALLERY_IMAGES = [
  {
    src: '/images/hero-webp/hero-chale-suite.webp',
    title: 'Suíte Casal Mobiliada — Chalé Harmonia',
    caption: 'Conforto pronto para uso imediato ou locação por temporada',
  },
  {
    src: '/images/hero-webp/mobile/mobile-chale-colagem.webp',
    title: 'Acabamentos e Interiores',
    caption: 'Detalhes internos do projeto Chalé Harmonia (13,50 m²)',
  },
  {
    src: '/images/hero-webp/cachoeira-nova-larga.webp',
    title: 'Cachoeira e Natureza do Complexo',
    caption: 'Estrutura completa de lazer incluída para sua família e hóspedes',
  },
  {
    src: '/images/hero-webp/hero-piscina-natural.webp',
    title: 'Piscinas Naturais e Lazer',
    caption: 'Parque turístico já consolidado e em operação em Ariquemes/RO',
  },
];

const CATALOG_PAGES = Array.from({ length: 9 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0');
  return {
    page: i + 1,
    src: `/chales-fundadores/catalogo-pages/pagina-${num}.webp`,
    title: `Catálogo Oficial V8 — Página ${num} de 09`,
  };
});

const CONTRACT_CLAUSES = [
  {
    title: 'Quadro-Resumo Econômico Oficial',
    text: 'Chalé Harmonia (3,0 × 4,5 m • 13,50 m² • mobiliado conforme Anexo I). Preço exclusivo Fundadores: R$ 82.320,00 à vista (16% / R$ 15.680 abaixo do 2º lote de R$ 98.000 sem mobília) ou parcelamento próprio direto com o Balneário: R$ 41.160,00 de entrada + 12× de R$ 3.892,00 (total R$ 87.864,00), com 1ª parcela 1 mês após a entrega.',
  },
  {
    title: 'Cláusulas 1 e 2 — Objeto, Titularidade e Garantias',
    text: 'Compra plena do módulo Chalé Harmonia e mobília do Anexo I com cessão onerosa do espaço pelo Balneário Família Lessa Ltda. (CNPJ 46.891.134/0001-40) e anuência expressa do titular do terreno (Marcelo Lessa da Silva). Não inclui fração ideal do solo nem participação societária.',
  },
  {
    title: 'Cláusula 3 — Entrega, Vistoria e Hospedagem Antecipada',
    text: 'Unidades prontas entregues na data pactuada com vistoria conjunta. Unidades sob encomenda (7 unidades) entregues em até 90 dias, com direito à hospedagem antecipada sem cobrança de diárias em chalé do Balneário durante a espera (Anexo IV) e sem incidência de mensalidade antes da entrega.',
  },
  {
    title: 'Cláusula 4 — Permanência de 20 + 20 Anos',
    text: 'Cessão onerosa por 20 anos a partir da entrega efetiva, com direito contratual de renovação por mais 20 anos (total potencial de 40 anos), sem novo preço de aquisição e sem taxa de renovação. Realocação definitiva exige ponto equivalente e consentimento expresso do Comprador.',
  },
  {
    title: 'Cláusula 5 — Mensalidade Única Protegida (R$ 600,00)',
    text: 'Mensalidade inicial única de R$ 600,00 para permanência, segurança, manutenção das áreas comuns e serviços turísticos (Anexo III). Reajuste anual exclusivamente pelo IPCA/IBGE (inclusive negativo), sem rateio condominial e sem cobranças extras unilaterais.',
  },
  {
    title: 'Cláusulas 6 e 7 — Acesso Privativo 24h, Conservação e Lessa Upgrade',
    text: 'Uso privativo 24h sem rodízio ou limite de semanas. O Balneário mantém áreas comuns e redes até os pontos de conexão. Programa Lessa Upgrade permite trocar por unidade maior usando o chalé como parte do pagamento (isento de taxa de transferência).',
  },
  {
    title: 'Cláusula 9 e Anexo IV — Locação por Temporada, Revenda e Saída',
    text: 'Locação por temporada facultativa (gestão própria ou gestão administrada de 25% com limpeza e operação inclusas, sem garantia de rendimento fixo). Revenda livre (taxa de transferência inicial de R$ 600, isenta em sucessão hereditária e upgrade). Encerramento voluntário com aviso de 60 dias sem multa e sem perda da propriedade do chalé.',
  },
];

const BUYER_PROFILES = [
  {
    id: 'regional' as const,
    badge: 'Perfil 01 • Lazer em Família',
    title: 'Comprador Regional',
    subtitle: 'Ariquemes e cidades vizinhas',
    description:
      'Para quem deseja um refúgio próprio pronto para aproveitar os finais de semana e feriados com a família, com acesso 24h e zero preocupação com obra, caseiro ou manutenção de chácara.',
    highlights: [
      'Acesso privativo 24 horas sem rodízio ou limite de semanas',
      'Estrutura completa de resort: piscinas, cachoeira, pesca e restaurante',
      'Pronta entrega mobiliada: fechou, pegou a chave e já usa no mesmo fim de semana',
    ],
    preset: { nights: 4, dailyRate: 420, managementPct: 0 },
    ctaLabel: 'Simular cenário Regional (4 noites/mês)',
  },
  {
    id: 'hibrido' as const,
    badge: 'Perfil 02 • Mais Procurado',
    title: 'Comprador Híbrido',
    subtitle: 'Usa com a família + aluga nos dias livres',
    description:
      'O perfil mais promissor da Coleção Fundadores: você aproveita o chalé quando quiser com sua família e disponibiliza para locação nos finais de semana livres, ajudando a cobrir a mensalidade e amortizar as parcelas.',
    highlights: [
      'Liberdade total para bloquear suas datas e alugar o restante do mês',
      'Diárias reais praticadas entre R$ 320 e R$ 470 (Combo 2 noites R$ 819)',
      'Gestão administrada de 25% já inclui limpeza, enxoval e toda a operação',
    ],
    preset: { nights: 8, dailyRate: 420, managementPct: 25 },
    featured: true,
    ctaLabel: 'Simular cenário Híbrido (8 noites/mês)',
  },
  {
    id: 'investidor' as const,
    badge: 'Perfil 03 • Geração de Renda',
    title: 'Investidor',
    subtitle: 'Inclusive morando em outra cidade ou estado',
    description:
      'Para quem busca uma alternativa de ativo real em turismo de natureza já validado, com baixa barreira de entrada (R$ 82.320 à vista), opção de gestão facultativa (25% tudo incluso) e potencial de receita recorrente.',
    highlights: [
      'Demanda real já existente no Balneário Lessa (parque em plena operação)',
      'Gestão administrada de 25% com limpeza, enxoval, repasse e prestação de contas',
      'Direito de permanência de 20 + 20 anos e possibilidade de revenda ou upgrade',
    ],
    preset: { nights: 12, dailyRate: 430, managementPct: 25 },
    ctaLabel: 'Simular cenário Investidor (12 noites/mês)',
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
      'Você adquire a propriedade plena do Chalé Harmonia (módulo individualizado de 13,50 m², 3,0 m × 4,5 m, mobiliado conforme inventário do Anexo I) combinada com a cessão onerosa de uso do espaço dentro do Balneário Lessa. A compra não inclui fração ideal do terreno nem participação societária no parque — toda a operação é formalizada em contrato particular com anuência expressa do titular do imóvel.',
  },
  {
    id: 'aquisicao-preco',
    category: 'Aquisição & Contrato',
    question: 'Qual o valor e quais as condições de pagamento dos 12 Fundadores?',
    answer:
      'Na Coleção Especial Os 12 Fundadores (5 prontos — restando apenas 3 — e 7 sob encomenda), o valor exclusivo à vista é R$ 82.320,00 (vantagem de R$ 15.680,00 / 16% frente ao preço-base previsto de R$ 98.000,00 do 2º lote sem mobília). No parcelamento próprio direto com o Balneário (sem banco): entrada de R$ 41.160,00 (50%) + 12 parcelas de R$ 3.892,00 (total R$ 87.864,00), com a 1ª parcela vencendo 1 mês após a entrega e possibilidade de quitação antecipada com redução proporcional dos juros.',
  },
  {
    id: 'aquisicao-prazo',
    category: 'Aquisição & Contrato',
    question: 'Qual o prazo de permanência do chalé no Balneário Lessa?',
    answer:
      'A cessão do espaço vigora por 20 (vinte) anos a partir da entrega efetiva, com direito contratual de renovação por mais 20 (vinte) anos (total potencial de 40 anos), sem novo preço de aquisição e sem taxa de renovação, preservando as mesmas condições de fundador.',
  },
  {
    id: 'aquisicao-encomenda',
    category: 'Aquisição & Contrato',
    question: 'Como funciona para as unidades sob encomenda após acabarem as 3 de pronta entrega?',
    answer:
      'As 7 unidades sob encomenda têm entrega garantida em até 90 dias após a contratação e confirmação do pagamento integral ou entrada de 50%. Durante o período de espera, o Fundador tem direito à hospedagem antecipada sem cobrança de diárias em chalé próprio do Balneário (conforme calendário do Anexo IV) e não paga mensalidade até a entrega definitiva da sua unidade.',
  },
  {
    id: 'uso-acesso',
    category: 'Uso & Lazer',
    question: 'Posso usar meu chalé quando quiser ou existe rodízio de datas?',
    answer:
      'O chalé é 100% privativo seu — não existe rodízio, cota de semanas nem necessidade de disputar reserva da sua própria unidade. Após a entrega, você tem acesso privativo 24 horas mediante identificação na portaria, respeitando apenas as reservas de terceiros que você mesmo autorizar.',
  },
  {
    id: 'uso-estrutura',
    category: 'Uso & Lazer',
    question: 'Quais áreas do Balneário Lessa eu e meus convidados podemos utilizar?',
    answer:
      'Você desfruta da estrutura completa de lazer do complexo: piscinas, toboáguas, cachoeira, biopiscinas, área kids, áreas verdes e convivência, respeitando os horários de funcionamento do parque. Atrações opcionais cobradas à parte (como passeios de quadriciclo, tirolesa e consumo no restaurante) são discriminadas com total transparência no Anexo III do contrato.',
  },
  {
    id: 'locacao-como-funciona',
    category: 'Locação & Renda',
    question: 'Posso alugar o chalé no Airbnb ou com gestão do Balneário?',
    answer:
      'Sim! A locação por temporada é facultativa e pode ser feita de duas formas: (1) gestão própria pelo proprietário (Airbnb, Booking ou reservas diretas, informando os dados dos hóspedes à portaria) ou (2) locação administrada facultativa mediante termo específico com comissão sobre reservas, repasses e prestação de contas. O Balneário nunca loca seu chalé sem sua autorização.',
  },
  {
    id: 'locacao-diarias',
    category: 'Locação & Renda',
    question: 'Quais são as diárias realmente praticadas hoje no Balneário Lessa?',
    answer:
      'Os valores oficiais atualmente praticados no site para hospedagem casal em chalé são: Quinta→Sexta R$ 340, Sexta→Sábado R$ 440, Sábado→Domingo R$ 470, Domingo→Segunda R$ 320 e Combo 2 noites Sexta→Domingo R$ 819 (com 10% OFF). Essas diárias servem de base real para o nosso simulador acima.',
  },
  {
    id: 'locacao-garantia',
    category: 'Locação & Renda',
    question: 'Existe garantia de rentabilidade fixa ou promessa de ocupação mínima?',
    answer:
      'Não. Por transparência jurídica e comercial, o contrato deixa claro que não há promessa de renda fixa, ocupação garantida ou valorização obrigatória. Os cenários Conservador, Intermediário e Otimista do simulador são projeções ilustrativas baseadas nas diárias praticadas hoje, para apoiar sua decisão consciente.',
  },
  {
    id: 'custos-mensalidade',
    category: 'Custos & Manutenção',
    question: 'Quanto custa a mensalidade e o que ela cobre? Pode ter rateio extra?',
    answer:
      'A mensalidade única inicial do Chalé Harmonia Fundador é de R$ 600,00, protegida por todo o período de 20 + 20 anos com reajuste anual exclusivamente pelo IPCA/IBGE (inclusive se negativo). Ela não é taxa de condomínio e não gera rateios extras de obras ou melhorias do parque — o Balneário assume os custos ordinários das áreas comuns.',
  },
  {
    id: 'custos-manutencao',
    category: 'Custos & Manutenção',
    question: 'Quem cuida da manutenção das áreas comuns e da limpeza interna?',
    answer:
      'O Balneário cuida integralmente dos acessos, áreas comuns, jardins, piscinas, segurança e redes até os pontos de conexão do chalé. Já a conservação interna do módulo e da mobília é do proprietário (e nas locações por temporada, a limpeza/troca de enxoval entre hóspedes é combinada no Anexo IV).',
  },
  {
    id: 'revenda-transferencia',
    category: 'Revenda & Upgrade',
    question: 'Posso revender meu chalé ou transferir o contrato para outra pessoa?',
    answer:
      'Sim! Você pode vender o chalé mantendo-o instalado no Balneário (transferindo a cessão pelo prazo restante com taxa administrativa inicial de R$ 600,00 — isenta em sucessão hereditária e upgrade direto) ou vendê-lo para retirada do local. O Balneário tem apenas direito de preferência em igualdade de condições nos primeiros 180 dias após a compra.',
  },
  {
    id: 'revenda-upgrade',
    category: 'Revenda & Upgrade',
    question: 'Como funciona o Programa Lessa Upgrade e a Prioridade dos Fundadores?',
    answer:
      'Os 12 Fundadores têm prioridade formal para conhecer novos modelos e fases antes da oferta pública. Pelo Programa Lessa Upgrade (cláusula 7.9), você pode solicitar a troca por um chalé maior ou personalizado, usando sua unidade como parte do pagamento mediante avaliação técnica/comercial, com isenção da taxa de transferência.',
  },
  {
    id: 'revenda-saida',
    category: 'Revenda & Upgrade',
    question: 'Se um dia eu quiser encerrar o contrato, perco o chalé?',
    answer:
      'Jamais! O chalé é um bem móvel de sua propriedade. Você pode encerrar o uso com aviso prévio de 60 dias sem multa e retirar seu módulo (ou vendê-lo). Mesmo em caso de inadimplência de mensalidade, o contrato proíbe expressamente confisco ou perda automática da propriedade do chalé.',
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

const MONTHLY_FEE = 600;
const CASH_PRICE = 82320;
const DOWN_PAYMENT = 41160;
const INSTALLMENT_VALUE = 3892;

export default function ChalesFundadoresPage() {
  const { toast } = useToast();
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);
  const [catalogIdx, setCatalogIdx] = useState(0);
  const [contractModalOpen, setContractModalOpen] = useState(false);

  // Estado do Simulador de Receitas (taxa de administração 25% com limpeza/operação já inclusa, ou 0% gestão própria)
  const [scenario, setScenario] = useState<'conservador' | 'intermediario' | 'otimista' | 'personalizado'>('intermediario');
  const [nightsPerMonth, setNightsPerMonth] = useState<number>(8);
  const [dailyRate, setDailyRate] = useState<number>(420);
  const [managementPct, setManagementPct] = useState<0 | 25>(25);
  const [showAmortization, setShowAmortization] = useState<boolean>(true);

  // Estado do Manual Q&A
  const [faqCategory, setFaqCategory] = useState<FaqCategory>('Todas');
  const [faqSearch, setFaqSearch] = useState('');
  const [openFaqIds, setOpenFaqIds] = useState<string[]>(['aquisicao-objeto', 'aquisicao-preco', 'locacao-como-funciona']);
  const [copiedFaqId, setCopiedFaqId] = useState<string | null>(null);

  const applyPreset = (
    name: 'conservador' | 'intermediario' | 'otimista',
    nights: number,
    rate: number,
    mgmtPct: 0 | 25 = managementPct
  ) => {
    setScenario(name);
    setNightsPerMonth(nights);
    setDailyRate(rate);
    setManagementPct(mgmtPct);
  };

  const handleSelectProfile = (profile: (typeof BUYER_PROFILES)[number]) => {
    setScenario('personalizado');
    setNightsPerMonth(profile.preset.nights);
    setDailyRate(profile.preset.dailyRate);
    setManagementPct(profile.preset.managementPct as 0 | 25);
    const el = document.getElementById('simulador');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const simulation = useMemo(() => {
    const grossRevenue = nightsPerMonth * dailyRate;
    const managementCost = Math.round(grossRevenue * (managementPct / 100));
    const totalCosts = MONTHLY_FEE + managementCost;
    const netMonthly = grossRevenue - totalCosts;
    const netAnnual = netMonthly * 12;
    const occupancyPct = Math.round((nightsPerMonth / 30) * 100);

    // Amortização da parcela de R$ 3.892,00 (parcelamento próprio 12x)
    const installmentCoveragePct =
      netMonthly > 0 ? Math.min(100, Math.round((netMonthly / INSTALLMENT_VALUE) * 100)) : 0;
    const netInstallmentOutOfPocket = Math.max(0, INSTALLMENT_VALUE - Math.max(0, netMonthly));
    const surplusAfterInstallment = Math.max(0, netMonthly - INSTALLMENT_VALUE);

    const estimatedPaybackMonths = netMonthly > 0 ? Math.ceil(CASH_PRICE / netMonthly) : null;
    const estimatedAnnualYieldPct = netAnnual > 0 ? (netAnnual / CASH_PRICE) * 100 : 0;

    return {
      grossRevenue,
      managementCost,
      totalCosts,
      netMonthly,
      netAnnual,
      occupancyPct,
      installmentCoveragePct,
      netInstallmentOutOfPocket,
      surplusAfterInstallment,
      estimatedPaybackMonths,
      estimatedAnnualYieldPct,
    };
  }, [nightsPerMonth, dailyRate, managementPct]);

  const filteredFaqs = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    return FAQ_MANUAL.filter((item) => {
      const catMatch = faqCategory === 'Todas' || item.category === faqCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q);
    });
  }, [faqCategory, faqSearch]);

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCopyFaq = async (item: FaqItem) => {
    const text = `*${item.question}*\n${item.answer}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFaqId(item.id);
      toast({ title: 'Resposta copiada!', description: 'Pronta para colar no WhatsApp do cliente.' });
      setTimeout(() => setCopiedFaqId(null), 2000);
    } catch {
      toast({ title: 'Não foi possível copiar automaticamente', variant: 'destructive' });
    }
  };

  const simulationWhatsAppMessage = useMemo(() => {
    return [
      '🏡 *Simulação — Coleção Fundadores (Chalé Harmonia)*',
      `• Cenário: ${scenario.toUpperCase()} (${nightsPerMonth} noites/mês • Diária média ${formatCurrency(dailyRate)})`,
      `• Receita bruta estimada: ${formatCurrency(simulation.grossRevenue)}/mês`,
      `• Mensalidade única: ${formatCurrency(MONTHLY_FEE)}/mês`,
      `• Taxa de administração (${managementPct === 25 ? '25% — limpeza, enxoval e operação inclusos' : '0% — gestão própria'}): ${formatCurrency(simulation.managementCost)}/mês`,
      `• *Receita líquida estimada:* ${formatCurrency(simulation.netMonthly)}/mês (${formatCurrency(simulation.netAnnual)}/ano)`,
      `• Amortização parcela 12x (${formatCurrency(INSTALLMENT_VALUE)}): cobre ~${simulation.installmentCoveragePct}% da parcela`,
      '',
      'Gostaria de conversar com um consultor e agendar uma visita para conhecer as 3 unidades disponíveis para pronta entrega!',
    ].join('\n');
  }, [scenario, nightsPerMonth, dailyRate, managementPct, simulation]);

  const activeImage = GALLERY_IMAGES[activeImageIdx] || GALLERY_IMAGES[0];
  const activeCatalogPage = CATALOG_PAGES[catalogIdx] || CATALOG_PAGES[0];

  return (
    <div className="min-h-screen bg-[#f6fbf8] text-slate-900 font-body">
      {/* BARRA SUPERIOR FIXA ESTILO EDITORIAL */}
      <header className="sticky top-0 z-40 bg-[#022c16]/95 backdrop-blur-md border-b border-amber-400/25 text-white">
        <div className="container mx-auto max-w-6xl px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200 hover:text-amber-300 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Voltar ao Site</span>
            </Link>
            <span className="text-white/20 hidden sm:inline">|</span>
            <div className="truncate">
              <span className="font-display font-black text-sm sm:text-base tracking-tight text-white">
                Balneário <span className="text-amber-400">Lessa</span>
              </span>
              <span className="hidden md:inline text-[11px] text-emerald-200/80 font-semibold ml-2">
                • Coleção 12 Fundadores
              </span>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-5 text-xs font-bold text-emerald-100/90">
            <a href="#modelo" className="hover:text-amber-300 transition-colors">O Chalé</a>
            <a href="#catalogo-carrossel" className="hover:text-amber-300 transition-colors">Catálogo</a>
            <a href="#perfis" className="hover:text-amber-300 transition-colors">3 Perfis</a>
            <a href="#simulador" className="hover:text-amber-300 transition-colors">Simulador</a>
            <a href="#manual-qa" className="hover:text-amber-300 transition-colors">Manual Q&A</a>
            <a href="#materiais" className="hover:text-amber-300 transition-colors">Contrato</a>
          </nav>

          <a
            href={buildWhatsAppUrl(
              '🏡 Olá! Estou na página exclusiva da *Coleção Fundadores — Chalé Harmonia* e quero falar com um consultor sobre as 3 unidades para pronta entrega.'
            )}
            target="_blank"
            rel="noreferrer"
            className="shrink-0"
          >
            <Button
              size="sm"
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl px-3.5 h-9 shadow-md"
            >
              <MessageCircle className="w-3.5 h-3.5 mr-1.5" />
              Falar com Consultor
            </Button>
          </a>
        </div>
      </header>

      {/* 1. HERO EDITORIAL + QUADRO DE TRANSPARÊNCIA DE INVESTIMENTO (ESTILO HA CASA NA PALETA LESSA) */}
      <section
        id="modelo"
        className="relative overflow-hidden bg-gradient-to-br from-[#022c16] via-[#063f24] to-[#122218] text-white pt-8 pb-14 sm:pt-12 sm:pb-16 px-4 border-b-4 border-amber-400"
      >
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-emerald-400/10 blur-3xl" />

        <div className="container mx-auto max-w-6xl relative z-10 space-y-8">
          {/* Selos + Alerta de Escassez em 1 linha */}
          <div className="text-center space-y-4 max-w-5xl mx-auto">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 text-slate-950 shadow-md">
                <Sparkles className="w-3.5 h-3.5" />
                Coleção Especial • Os 12 Fundadores
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-white/10 text-amber-200 border border-amber-400/35">
                Chalé Harmonia • 13,50 m² Mobiliado
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-emerald-500/20 text-emerald-200 border border-emerald-400/35">
                <KeyRound className="w-3.5 h-3.5" /> Permanência 20 + 20 Anos
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.4rem] font-black tracking-tight leading-[1.08] text-white">
              Seu Próprio Chalé Mobiliado{' '}
              <span className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-500 bg-clip-text text-transparent">
                Dentro do Balneário Lessa
              </span>
            </h1>

            <p className="text-sm sm:text-lg text-emerald-50/90 max-w-3xl mx-auto leading-relaxed">
              Lazer privativo 24h em um parque turístico já consolidado, com{' '}
              <strong className="text-amber-300">transparência total de custos</strong> e liberdade para usar com sua família ou gerar renda com locações por temporada.
            </p>

            {/* Alerta de Escassez */}
            <div className="flex justify-center pt-1">
              <div className="inline-flex items-center justify-center gap-2.5 px-4 sm:px-6 py-2.5 rounded-2xl bg-gradient-to-r from-red-600/35 via-amber-600/25 to-red-600/35 border border-red-400/60 shadow-lg">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-85" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
                </span>
                <Flame className="w-4 h-4 text-amber-300 shrink-0" />
                <p className="text-xs sm:text-sm font-semibold text-white lg:whitespace-nowrap">
                  Restam apenas <strong className="text-amber-300 font-black">3 Chalés Harmonia mobiliados para pronta entrega</strong> no 1º lote — garanta o seu antes que esgote!
                </p>
              </div>
            </div>
          </div>

          {/* Grid Principal estilo HA Casa: Galeria à Esquerda + Transparência de Investimento à Direita */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Coluna Esquerda: Galeria Interativa */}
            <div className="lg:col-span-6 space-y-3">
              <button
                type="button"
                onClick={() => setLightboxImage({ src: activeImage.src, title: activeImage.title })}
                className="group relative block w-full rounded-3xl overflow-hidden border-2 border-amber-400/45 bg-black/40 shadow-2xl cursor-pointer aspect-[4/3]"
                aria-label={`Ampliar foto: ${activeImage.title}`}
              >
                <img
                  src={activeImage.src}
                  alt={activeImage.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4 text-left flex items-end justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-amber-300 uppercase tracking-wider">
                      {activeImage.title}
                    </div>
                    <div className="text-xs text-white/90">{activeImage.caption}</div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 border border-amber-400/50 text-[11px] font-bold text-amber-200 shrink-0">
                    <ZoomIn className="w-3.5 h-3.5" /> Ampliar
                  </span>
                </div>
              </button>

              {/* Miniaturas */}
              <div className="grid grid-cols-4 gap-2">
                {GALLERY_IMAGES.map((img, idx) => (
                  <button
                    key={img.src}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`rounded-xl overflow-hidden border-2 aspect-[4/3] transition-all cursor-pointer ${
                      idx === activeImageIdx
                        ? 'border-amber-400 ring-2 ring-amber-400/40 scale-[1.02]'
                        : 'border-white/15 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img.src} alt={img.title} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Coluna Direita: Quadro de Transparência Total de Investimento */}
            <div className="lg:col-span-6 rounded-3xl bg-white text-slate-900 p-5 sm:p-7 shadow-2xl border-2 border-amber-400/60 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-widest text-emerald-700 block">
                    Quadro-Resumo Econômico Oficial
                  </span>
                  <h2 className="font-display text-xl sm:text-2xl font-black text-slate-950">
                    Chalé Harmonia — Fundador
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Suíte casal mobiliada • 13,50 m² (3,0 × 4,5 m) • Lote limitado a 12 unidades
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-black uppercase">
                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-700" />
                  16% OFF vs 2º Lote
                </span>
              </div>

              {/* Bloco de Preços (À vista vs Parcelamento Próprio) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-emerald-950 text-white p-4 border-2 border-amber-400/70 space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 block">
                    Condição Exclusiva à Vista
                  </span>
                  <div className="font-display text-2xl sm:text-3xl font-black text-amber-300">
                    R$ 82.320,00
                  </div>
                  <p className="text-[11px] text-emerald-100/85 leading-snug">
                    Economia de <strong>R$ 15.680</strong> sobre o 2º lote (R$ 98.000 sem mobília).
                  </p>
                </div>

                <div className="rounded-2xl bg-emerald-50 text-slate-900 p-4 border border-emerald-200 space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 block">
                    Parcelamento Próprio (Sem Banco)
                  </span>
                  <div className="font-display text-lg sm:text-xl font-black text-emerald-950 leading-tight">
                    R$ 41.160 + 12× R$ 3.892
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    Total a prazo R$ 87.864 • 1ª parcela só 1 mês após entrega • Quitação com desconto proporcional.
                  </p>
                </div>
              </div>

              {/* Custos Fixos & Garantias Transparentes */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Mensalidade Única</span>
                  <strong className="text-sm font-black text-emerald-900 block">R$ 600,00/mês</strong>
                  <span className="text-[10px] text-slate-500">IPCA anual • Sem rateio</span>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Permanência</span>
                  <strong className="text-sm font-black text-emerald-900 block">20 + 20 Anos</strong>
                  <span className="text-[10px] text-slate-500">Renovação sem taxa</span>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Disponibilidade</span>
                  <strong className="text-sm font-black text-red-700 block">3 Pronta Entrega</strong>
                  <span className="text-[10px] text-slate-500">+ 7 sob encomenda (90d)</span>
                </div>
              </div>

              {/* Botões de Ação */}
              <div className="space-y-2.5 pt-1">
                <a
                  href={buildWhatsAppUrl(
                    '🏡 Olá! Vi o Quadro-Resumo da *Coleção Fundadores (Chalé Harmonia — R$ 82.320,00)* e quero agendar uma visita para conhecer as 3 unidades disponíveis para pronta entrega!'
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="block"
                >
                  <Button className="w-full h-12 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wide rounded-xl shadow-lg">
                    <MessageCircle className="w-4 h-4 mr-2" />
                    Agendar Visita e Conhecer Pessoalmente
                  </Button>
                </a>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a href="#simulador" className="block">
                    <Button
                      variant="outline"
                      className="w-full h-11 border-2 border-emerald-700 text-emerald-900 hover:bg-emerald-50 font-black text-xs rounded-xl"
                    >
                      <Calculator className="w-4 h-4 mr-1.5" />
                      Simular Receita de Locação
                    </Button>
                  </a>
                  <a
                    href="/chales-fundadores/Catalogo_12_Fundadores_V8_Locacao.pdf"
                    download="Catalogo_Colecao_Fundadores_Balneario_Lessa.pdf"
                    target="_blank"
                    rel="noreferrer"
                    className="block"
                  >
                    <Button
                      variant="outline"
                      className="w-full h-11 border-slate-300 text-slate-800 hover:bg-slate-100 font-bold text-xs rounded-xl"
                    >
                      <Download className="w-4 h-4 mr-1.5" />
                      Baixar Catálogo V8 (PDF)
                    </Button>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FICHA TÉCNICA EM FAIXA LIMPA (ESTILO ARCHITECTURAL STRIP) */}
      <section className="bg-white border-b border-emerald-100 py-7 px-4">
        <div className="container mx-auto max-w-6xl grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { icon: Ruler, label: 'Área do Módulo', value: '13,50 m² (3 × 4,5m)' },
            { icon: Sofa, label: 'Entrega', value: '100% Mobiliado' },
            { icon: KeyRound, label: 'Acesso Privativo', value: '24 Horas • Sem Rodízio' },
            { icon: ShieldCheck, label: 'Segurança Jurídica', value: 'Contrato 20 + 20 Anos' },
            { icon: Wallet, label: 'Sem Rateio', value: 'Mensalidade Única' },
            { icon: TrendingUp, label: 'Flexibilidade', value: 'Locação & Upgrade' },
          ].map((spec) => (
            <div
              key={spec.label}
              className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-3.5 text-center flex flex-col items-center justify-center gap-1"
            >
              <spec.icon className="w-5 h-5 text-emerald-800" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {spec.label}
              </span>
              <span className="text-xs font-black text-emerald-950">{spec.value}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 2B. CATÁLOGO OFICIAL V8 EM CARROSSEL + BANNER DO INVESTIDOR SEPARADO */}
      <section id="catalogo-carrossel" className="py-12 sm:py-16 px-4 bg-[#f0f9f4] border-b border-emerald-100">
        <div className="container mx-auto max-w-6xl space-y-12">
          {/* Bloco 1: Carrossel Interativo do Catálogo V8 (9 páginas) */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black uppercase tracking-wider">
                  <BookOpen className="w-3.5 h-3.5" /> Catálogo Oficial V8 • Folheie Online
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-black text-emerald-950">
                  Catálogo Completo dos 12 Fundadores
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Navegue pelas 9 páginas do catálogo oficial direto aqui na página ou clique para ampliar / baixar em PDF.
                </p>
              </div>
              <a
                href="/chales-fundadores/Catalogo_12_Fundadores_V8_Locacao.pdf"
                download="Catalogo_Colecao_Fundadores_Balneario_Lessa.pdf"
                target="_blank"
                rel="noreferrer"
                className="shrink-0"
              >
                <Button className="bg-emerald-900 hover:bg-emerald-800 text-white font-black text-xs rounded-xl h-10 px-4">
                  <Download className="w-4 h-4 mr-1.5" />
                  Baixar Catálogo V8 (PDF)
                </Button>
              </a>
            </div>

            <div className="rounded-3xl bg-white border-2 border-emerald-200 shadow-xl p-4 sm:p-6 space-y-4">
              <div className="relative flex items-center justify-center bg-slate-950 rounded-2xl overflow-hidden border border-slate-200">
                <button
                  type="button"
                  onClick={() => setCatalogIdx((prev) => (prev - 1 + CATALOG_PAGES.length) % CATALOG_PAGES.length)}
                  aria-label="Página anterior do catálogo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/70 hover:bg-amber-400 hover:text-slate-950 text-white border border-white/25 flex items-center justify-center transition-all cursor-pointer shadow-lg"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={() => setLightboxImage({ src: activeCatalogPage.src, title: activeCatalogPage.title })}
                  className="block w-full cursor-pointer"
                  aria-label={`Ampliar ${activeCatalogPage.title}`}
                >
                  <img
                    src={activeCatalogPage.src}
                    alt={activeCatalogPage.title}
                    className="w-full max-h-[620px] object-contain mx-auto bg-slate-950"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setCatalogIdx((prev) => (prev + 1) % CATALOG_PAGES.length)}
                  aria-label="Próxima página do catálogo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/70 hover:bg-amber-400 hover:text-slate-950 text-white border border-white/25 flex items-center justify-center transition-all cursor-pointer shadow-lg"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/75 border border-amber-400/50 text-xs font-black text-amber-200 pointer-events-none">
                  <span>Página {activeCatalogPage.page} de {CATALOG_PAGES.length}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1"><ZoomIn className="w-3 h-3" /> Clique para ampliar</span>
                </div>
              </div>

              {/* Miniaturas das 9 páginas do catálogo */}
              <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
                {CATALOG_PAGES.map((p, idx) => (
                  <button
                    key={p.src}
                    type="button"
                    onClick={() => setCatalogIdx(idx)}
                    className={`relative rounded-xl overflow-hidden border-2 aspect-[3/4] transition-all cursor-pointer bg-slate-900 ${
                      idx === catalogIdx
                        ? 'border-emerald-700 ring-2 ring-emerald-400 scale-[1.03]'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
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

          {/* Bloco 2: Banner Oficial do Investidor (Separado) */}
          <div className="rounded-3xl bg-gradient-to-br from-[#022c16] via-[#063f24] to-[#122218] text-white border-2 border-amber-400/50 p-5 sm:p-8 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5">
              <button
                type="button"
                onClick={() =>
                  setLightboxImage({
                    src: '/chales-fundadores/chale-fundadores-v2.jpg',
                    title: 'Banner Oficial do Investidor — Coleção Fundadores',
                  })
                }
                className="group relative block w-full rounded-2xl overflow-hidden border-2 border-amber-400/60 shadow-2xl cursor-pointer"
                aria-label="Ampliar banner oficial do investidor"
              >
                <img
                  src="/chales-fundadores/chale-fundadores-v2.jpg"
                  alt="Banner Oficial do Investidor — Coleção Fundadores Balneário Lessa"
                  className="w-full h-auto object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  loading="lazy"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-transparent to-transparent p-3 flex justify-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/75 border border-amber-400/60 text-amber-200 text-xs font-bold">
                    <ZoomIn className="w-3.5 h-3.5" /> Ampliar Banner do Investidor
                  </span>
                </div>
              </button>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider">
                <TrendingUp className="w-3.5 h-3.5" /> Material Exclusivo • Banner do Investidor
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-black text-white leading-tight">
                Resumo Visual da Oportunidade para Investidores e Parceiros
              </h3>
              <p className="text-sm text-emerald-100/90 leading-relaxed">
                O banner oficial reúne em uma única lâmina os números-chave da Coleção Fundadores: aquisição facilitada (R$ 82.320 à vista ou parcelamento próprio), estrutura de parque turístico em operação e gestão administrada opcional de <strong className="text-amber-300">25% com limpeza, enxoval e operação já inclusos</strong>.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href="/chales-fundadores/chale-fundadores-v2.jpg"
                  download="Banner_Investidor_Chales_Fundadores_Balneario_Lessa.jpg"
                  className="inline-block"
                >
                  <Button className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase rounded-xl h-11 px-5">
                    <Download className="w-4 h-4 mr-1.5" />
                    Baixar Banner do Investidor
                  </Button>
                </a>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setContractModalOpen(true)}
                  className="border-emerald-300/60 bg-white/10 hover:bg-white/20 text-white font-black text-xs uppercase rounded-xl h-11 px-5 cursor-pointer"
                >
                  <Eye className="w-4 h-4 mr-1.5" />
                  Ler Contrato Oficial (V5)
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. OS 3 PÚBLICOS COMPRADORES (COM ATALHO DIRETO PARA O SIMULADOR) */}
      <section id="perfis" className="py-14 sm:py-16 px-4">
        <div className="container mx-auto max-w-6xl space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black uppercase tracking-wider">
              <Users className="w-3.5 h-3.5" /> Para Quem É Este Projeto
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-black text-emerald-950">
              3 Formas Inteligentes de Aproveitar Seu Chalé
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Escolha o perfil que mais combina com o seu objetivo — cada clique configura o simulador de receitas automaticamente para você.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {BUYER_PROFILES.map((profile) => (
              <div
                key={profile.id}
                className={`rounded-3xl p-6 flex flex-col justify-between gap-5 transition-all ${
                  profile.featured
                    ? 'bg-gradient-to-b from-[#043d1f] to-[#022c16] text-white border-2 border-amber-400 shadow-2xl lg:-translate-y-1'
                    : 'bg-white text-slate-900 border border-emerald-200 shadow-md hover:shadow-lg'
                }`}
              >
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        profile.featured
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {profile.badge}
                    </span>
                    <h3 className="font-display text-2xl font-black">{profile.title}</h3>
                    <p
                      className={`text-xs font-bold uppercase tracking-wide ${
                        profile.featured ? 'text-amber-300' : 'text-emerald-700'
                      }`}
                    >
                      {profile.subtitle}
                    </p>
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      profile.featured ? 'text-emerald-50/90' : 'text-slate-600'
                    }`}
                  >
                    {profile.description}
                  </p>

                  <ul className="space-y-2.5 pt-1">
                    {profile.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 text-xs leading-relaxed">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            profile.featured ? 'text-amber-400' : 'text-emerald-600'
                          }`}
                        />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  type="button"
                  onClick={() => handleSelectProfile(profile)}
                  className={`w-full h-11 rounded-xl font-black text-xs uppercase tracking-wide cursor-pointer ${
                    profile.featured
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      : 'bg-emerald-900 hover:bg-emerald-800 text-white'
                  }`}
                >
                  {profile.ctaLabel}
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. SIMULADOR INTERATIVO DE RECEITAS DE LOCAÇÃO */}
      <section
        id="simulador"
        className="py-14 sm:py-16 px-4 bg-gradient-to-b from-[#022c16] via-[#043d1f] to-[#022c16] text-white border-y-4 border-amber-400/70"
      >
        <div className="container mx-auto max-w-6xl space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider">
              <Calculator className="w-3.5 h-3.5" /> Simulador Comercial Interativo
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-black text-white">
              Simulador de Receitas de Locação
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/90">
              Calcule cenários reais com base nas <strong className="text-amber-300">diárias efetivamente praticadas pelo Balneário Lessa</strong> (Qui R$ 340 • Sex R$ 440 • Sáb R$ 470 • Dom R$ 320 • Combo 2n R$ 819).
            </p>
          </div>

          {/* Botões dos 3 Cenários Padrão */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {[
              {
                id: 'conservador' as const,
                label: 'Cenário Conservador',
                sub: '4 noites/mês • R$ 400',
                nights: 4,
                rate: 400,
              },
              {
                id: 'intermediario' as const,
                label: 'Cenário Intermediário',
                sub: '8 noites/mês • R$ 420',
                nights: 8,
                rate: 420,
              },
              {
                id: 'otimista' as const,
                label: 'Cenário Otimista',
                sub: '12 noites/mês • R$ 440',
                nights: 12,
                rate: 440,
              },
            ].map((item) => {
              const active = scenario === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item.id, item.nights, item.rate)}
                  className={`px-4 py-2.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-lg scale-[1.02]'
                      : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
                  }`}
                >
                  <div className="text-xs font-black uppercase tracking-wide">{item.label}</div>
                  <div className={`text-[11px] font-semibold ${active ? 'text-slate-900/80' : 'text-emerald-200'}`}>
                    {item.sub}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Grid do Simulador: Controles à Esquerda + Demonstrativo Financeiro à Direita */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Controles */}
            <div className="lg:col-span-5 rounded-3xl bg-white/10 border border-white/15 backdrop-blur-md p-5 sm:p-6 space-y-5">
              <h3 className="text-sm font-black uppercase tracking-wider text-amber-300">
                Ajuste os Parâmetros da Simulação
              </h3>

              {/* Noites por mês */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-100">Noites alugadas por mês</span>
                  <span className="font-black text-amber-300 text-sm">
                    {nightsPerMonth} noites ({simulation.occupancyPct}% ocupação)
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
                <div className="flex justify-between text-[10px] text-emerald-200/75">
                  <span>1 noite</span>
                  <span>8 noites (fins de semana)</span>
                  <span>20 noites</span>
                </div>
              </div>

              {/* Diária média */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-100">Diária média estimada</span>
                  <span className="font-black text-amber-300 text-sm">{formatCurrency(dailyRate)}/noite</span>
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
                <div className="flex justify-between text-[10px] text-emerald-200/75">
                  <span>R$ 320 (Dom)</span>
                  <span>R$ 420 (Média real)</span>
                  <span>R$ 550 (Alta temp.)</span>
                </div>
              </div>

              {/* Modalidade de gestão (25% tudo incluso ou 0% gestão própria — sem custo extra de limpeza) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-100">Taxa de administração das locações</span>
                  <span className="font-black text-amber-300 text-sm">
                    {managementPct === 0 ? '0% (Gestão Própria)' : '25% (Tudo Incluso)'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setScenario('personalizado');
                      setManagementPct(25);
                    }}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                      managementPct === 25
                        ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md'
                        : 'bg-black/25 text-emerald-100 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    Administrada (25%)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScenario('personalizado');
                      setManagementPct(0);
                    }}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                      managementPct === 0
                        ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md'
                        : 'bg-black/25 text-emerald-100 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    Gestão Própria (0%)
                  </button>
                </div>
                <p className="text-[11px] text-emerald-100/80 leading-snug">
                  {managementPct === 25
                    ? '✓ A taxa única de 25% já inclui limpeza, enxoval, check-in/out e gestão operacional — sem cobrança extra de limpeza por noite.'
                    : 'Na gestão própria (0%), o proprietário cuida diretamente das reservas, atendimento e limpeza.'}
                </p>
              </div>

              {/* Toggle Amortização */}
              <label className="flex items-center justify-between gap-3 rounded-xl bg-black/25 border border-white/15 px-3.5 py-2.5 cursor-pointer">
                <span className="text-xs font-bold text-emerald-100">
                  Mostrar amortização das 12 parcelas (R$ 3.892/mês)
                </span>
                <input
                  type="checkbox"
                  checked={showAmortization}
                  onChange={(e) => setShowAmortization(e.target.checked)}
                  className="w-4 h-4 accent-amber-400"
                />
              </label>
            </div>

            {/* Demonstrativo Financeiro */}
            <div className="lg:col-span-7 rounded-3xl bg-white text-slate-900 p-5 sm:p-7 shadow-2xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 block">
                    Demonstrativo Mensal Estimado
                  </span>
                  <h3 className="font-display text-xl font-black text-slate-950">
                    {nightsPerMonth} noites/mês × {formatCurrency(dailyRate)}
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black uppercase">
                  Ocupação: {simulation.occupancyPct}%
                </span>
              </div>

              {/* Linhas do DRE Simplificado */}
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="font-semibold text-slate-700">Receita Bruta de Hospedagem</span>
                  <span className="font-black text-emerald-800 text-base">
                    {formatCurrency(simulation.grossRevenue)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 text-xs sm:text-sm">
                  <span className="text-slate-600">(-) Mensalidade de permanência e serviços turísticos</span>
                  <span className="font-bold text-rose-700">- {formatCurrency(MONTHLY_FEE)}</span>
                </div>
                <div className="flex items-center justify-between py-1.5 text-xs sm:text-sm border-b border-slate-200 pb-3">
                  <span className="text-slate-600">
                    (-) Taxa de administração das locações ({managementPct === 25 ? '25% — inclui limpeza e operação' : '0% — gestão própria'})
                  </span>
                  <span className="font-bold text-rose-700">- {formatCurrency(simulation.managementCost)}</span>
                </div>
              </div>

              {/* Destaque Receita Líquida Mensal e Anual */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className={`rounded-2xl p-4 border-2 ${
                    simulation.netMonthly >= 0
                      ? 'bg-emerald-950 text-white border-amber-400'
                      : 'bg-rose-50 text-rose-950 border-rose-300'
                  }`}
                >
                  <span
                    className={`text-[10px] font-black uppercase tracking-wider block ${
                      simulation.netMonthly >= 0 ? 'text-amber-300' : 'text-rose-700'
                    }`}
                  >
                    Receita Líquida Mensal Estimada
                  </span>
                  <div className="font-display text-2xl sm:text-3xl font-black mt-0.5">
                    {formatCurrency(simulation.netMonthly)}
                  </div>
                  <span
                    className={`text-[11px] block mt-0.5 ${
                      simulation.netMonthly >= 0 ? 'text-emerald-200' : 'text-rose-700'
                    }`}
                  >
                    Já descontada a mensalidade de R$ 600,00
                  </span>
                </div>

                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 block">
                    Projeção Anual Estimada (12 meses)
                  </span>
                  <div className="font-display text-2xl sm:text-3xl font-black text-emerald-950 mt-0.5">
                    {formatCurrency(simulation.netAnnual)}
                  </div>
                  <span className="text-[11px] text-slate-600 block mt-0.5">
                    {simulation.estimatedPaybackMonths
                      ? `Referência ilustrativa: ~${simulation.estimatedAnnualYieldPct.toFixed(1)}% a.a. sobre R$ 82.320`
                      : 'Ajuste o número de noites para simular resultado líquido positivo'}
                  </span>
                </div>
              </div>

              {/* Bloco de Amortização das Parcelas */}
              {showAmortization && (
                <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wide text-amber-950 flex items-center gap-1.5">
                      <Wallet className="w-4 h-4 text-amber-700" />
                      Amortização das Parcelas (Parcelamento Próprio 12× R$ 3.892)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[11px] font-black">
                      Cobre até {simulation.installmentCoveragePct}% da parcela
                    </span>
                  </div>

                  {/* Barra de progresso visual */}
                  <div className="w-full h-3 rounded-full bg-amber-200/70 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-600 to-emerald-500 transition-all duration-300"
                      style={{ width: `${simulation.installmentCoveragePct}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-amber-950">
                    <div>
                      Parcela mensal do contrato: <strong>{formatCurrency(INSTALLMENT_VALUE)}</strong>
                    </div>
                    <div>
                      {simulation.surplusAfterInstallment > 0 ? (
                        <>
                          Sobra líquida após parcela:{' '}
                          <strong className="text-emerald-800">
                            +{formatCurrency(simulation.surplusAfterInstallment)}/mês
                          </strong>
                        </>
                      ) : (
                        <>
                          Complemento mensal estimado:{' '}
                          <strong>{formatCurrency(simulation.netInstallmentOutOfPocket)}/mês</strong>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Aviso Legal Transparente + Botão WhatsApp com a Simulação */}
              <div className="space-y-3 pt-1">
                <div className="flex items-start gap-2 rounded-xl bg-slate-100 border border-slate-200 p-3 text-[11px] text-slate-600 leading-relaxed">
                  <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Aviso de transparência:</strong> esta simulação tem caráter exclusivamente ilustrativo, com base nas diárias atualmente praticadas pelo Balneário Lessa. A locação é facultativa e <strong>não representa promessa ou garantia de rendimento, ocupação ou valorização</strong>.
                  </span>
                </div>

                <a
                  href={buildWhatsAppUrl(simulationWhatsAppMessage)}
                  target="_blank"
                  rel="noreferrer"
                  className="block"
                >
                  <Button className="w-full h-12 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs sm:text-sm uppercase tracking-wide rounded-xl shadow-md">
                    <MessageCircle className="w-4 h-4 mr-2" />
                    Enviar Esta Simulação para o Consultor no WhatsApp
                  </Button>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. MANUAL DE PERGUNTAS E RESPOSTAS (PADRONIZAÇÃO COMERCIAL & TRANSPARÊNCIA) */}
      <section id="manual-qa" className="py-14 sm:py-16 px-4 bg-white">
        <div className="container mx-auto max-w-5xl space-y-7">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black uppercase tracking-wider">
              <HelpCircle className="w-3.5 h-3.5" /> Manual Oficial de Perguntas & Respostas
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-black text-emerald-950">
              Todas as Dúvidas Respondidas com Clareza
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Respostas padronizadas e 100% alinhadas ao Contrato Oficial dos 12 Fundadores — ideal para compradores e consultores comerciais.
            </p>
          </div>

          {/* Busca + Filtros por Categoria */}
          <div className="space-y-3">
            <div className="relative max-w-xl mx-auto">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                placeholder="Buscar dúvida (ex: mensalidade, Airbnb, parcelamento, terreno, revenda...)"
                className="pl-10 h-11 rounded-xl border-emerald-200 bg-emerald-50/30 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {FAQ_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFaqCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    faqCategory === cat
                      ? 'bg-emerald-900 text-white border-emerald-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Lista de Perguntas Expansíveis com Botão Copiar Resposta */}
          <div className="space-y-3">
            {filteredFaqs.map((item) => {
              const isOpen = openFaqIds.includes(item.id);
              const isCopied = copiedFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border transition-all overflow-hidden ${
                    isOpen
                      ? 'border-emerald-400 bg-emerald-50/40 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-emerald-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(item.id)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="space-y-1">
                      <span className="inline-block text-[10px] font-black uppercase tracking-wider text-emerald-700">
                        {item.category}
                      </span>
                      <div className="font-bold text-sm sm:text-base text-slate-900 leading-snug">
                        {item.question}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-emerald-800 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 border-t border-emerald-100 space-y-3">
                      <p className="text-sm text-slate-700 leading-relaxed">{item.answer}</p>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleCopyFaq(item)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 hover:text-emerald-950 bg-emerald-100/80 hover:bg-emerald-200/80 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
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
                    </div>
                  )}
                </div>
              );
            })}

            {filteredFaqs.length === 0 && (
              <div className="text-center py-8 text-sm text-slate-500">
                Nenhuma pergunta encontrada para &ldquo;{faqSearch}&rdquo;. Fale diretamente com nossa equipe no WhatsApp abaixo.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. CENTRAL DE MATERIAIS OFICIAIS & CTA FINAL */}
      <section
        id="materiais"
        className="py-14 px-4 bg-gradient-to-br from-[#022c16] via-[#063f24] to-[#122218] text-white border-t-4 border-amber-400"
      >
        <div className="container mx-auto max-w-5xl space-y-8">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-amber-400/40 text-amber-300 text-xs font-black uppercase tracking-wider">
              <Building2 className="w-3.5 h-3.5" /> Documentação & Transparência
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-black text-white">
              Baixe os Materiais Oficiais e Agende Sua Visita
            </h2>
            <p className="text-sm text-emerald-100/85 max-w-2xl mx-auto">
              Analise o Catálogo Completo e a Minuta do Contrato antes mesmo de visitar o Balneário Lessa.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <a
              href="/chales-fundadores/Catalogo_12_Fundadores_V8_Locacao.pdf"
              download="Catalogo_Colecao_Fundadores_Balneario_Lessa.pdf"
              target="_blank"
              rel="noreferrer"
              className="group flex items-center justify-between gap-3 rounded-2xl bg-white/10 hover:bg-amber-400/15 border border-amber-400/40 p-5 transition-all"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center shrink-0">
                  <FileText className="w-6 h-6 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-black text-white group-hover:text-amber-200 transition-colors">
                    Catálogo Completo dos Fundadores
                  </div>
                  <div className="text-xs text-emerald-100/75">
                    Versão V8 • Fotos, planta, locação e detalhes (PDF)
                  </div>
                </div>
              </div>
              <Download className="w-5 h-5 text-amber-300 shrink-0" />
            </a>

            <div className="rounded-2xl bg-white/10 border border-emerald-400/40 p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-emerald-400/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-6 h-6 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-black text-white">
                    Minuta Oficial do Contrato (V5)
                  </div>
                  <div className="text-xs text-emerald-100/75">
                    Cláusulas, garantias, 20+20 anos e anexos (Word .docx)
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setContractModalOpen(true)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl h-9 px-3.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 mr-1.5" />
                  Ler Resumo das Cláusulas
                </Button>
                <a
                  href="/chales-fundadores/Contrato_V5_Fundadores.docx"
                  download="Contrato_Colecao_Fundadores_Balneario_Lessa.docx"
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="border-emerald-300/60 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl h-9 px-3.5"
                  >
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Baixar Contrato (.docx)
                  </Button>
                </a>
              </div>
            </div>
          </div>

          {/* Card CTA Final */}
          <div className="rounded-3xl bg-gradient-to-r from-amber-400/20 via-amber-500/15 to-amber-400/10 border-2 border-amber-400/55 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                <MapPin className="w-4 h-4" /> Rua Araras, nº 3290 • Balneário Lessa — Ariquemes/RO
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-black text-white">
                Venha conhecer pessoalmente os 3 Chalés Harmonia para pronta entrega
              </h3>
              <p className="text-xs sm:text-sm text-emerald-50/90">
                Assine o contrato, receba sua chave e aproveite ainda nesta temporada de férias.
              </p>
            </div>

            <a
              href={buildWhatsAppUrl(
                '🏡 Olá! Quero agendar minha visita ao Balneário Lessa para conhecer pessoalmente os 3 Chalés Harmonia disponíveis para pronta entrega!'
              )}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 w-full lg:w-auto"
            >
              <Button className="w-full lg:w-auto h-12 px-6 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wide rounded-xl shadow-xl">
                <MessageCircle className="w-4 h-4 mr-2" />
                Agendar Visita no WhatsApp — (69) 99262-6140
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* Lightbox Galeria / Catálogo / Banner */}
      <Dialog open={Boolean(lightboxImage)} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="max-w-4xl p-2 sm:p-4 bg-slate-950 border-amber-400/40">
          <DialogHeader className="px-2 pt-1">
            <DialogTitle className="text-sm font-black text-amber-300">
              {lightboxImage?.title || 'Visualização'}
            </DialogTitle>
          </DialogHeader>
          {lightboxImage && (
            <div className="max-h-[82vh] overflow-y-auto rounded-xl">
              <img
                src={lightboxImage.src}
                alt={lightboxImage.title}
                className="w-full h-auto rounded-xl"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Leitura do Contrato Oficial (V5) */}
      <Dialog open={contractModalOpen} onOpenChange={setContractModalOpen}>
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto bg-white text-slate-900 border-2 border-emerald-200">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-emerald-950 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-emerald-700" />
              Contrato Oficial — Os 12 Proprietários Fundadores (V5)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {CONTRACT_CLAUSES.map((clause) => (
              <div key={clause.title} className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-3.5 space-y-1">
                <h4 className="text-xs font-black uppercase tracking-wide text-emerald-900">{clause.title}</h4>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{clause.text}</p>
              </div>
            ))}
            <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
              <a
                href="/chales-fundadores/Contrato_V5_Fundadores.docx"
                download="Contrato_Colecao_Fundadores_Balneario_Lessa.docx"
              >
                <Button className="bg-emerald-800 hover:bg-emerald-900 text-white font-black text-xs rounded-xl">
                  <Download className="w-4 h-4 mr-1.5" />
                  Baixar Minuta Completa em Word (.docx)
                </Button>
              </a>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
