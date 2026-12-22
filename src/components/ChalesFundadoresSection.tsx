import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Home,
  KeyRound,
  Ruler,
  Sofa,
  Sparkles,
  TrendingUp,
  ZoomIn,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const CATALOG_VERTICAL_PAGES = Array.from({ length: 16 }, (_, i) => {
  const num = String(i + 1).padStart(2, '0');
  return {
    page: i + 1,
    src: `/chales-fundadores/Catalogo_12_Fundadores_Imagens_1080x1350/Fundadores_${num}.jpg`,
    title: `Catálogo Coleção Fundadores — Página ${num} de 16`,
  };
});

const ADVANTAGES = [
  {
    title: 'Uso imediato',
    text: 'Fechou o negócio, a chave e o contrato já são seus para começar a desfrutar ainda nesta temporada.',
  },
  {
    title: 'Pronto, mobiliado e a pronta entrega',
    text: 'Sem obra, sem espera e sem burocracia — conheça pessoalmente o seu chalé hoje mesmo.',
  },
  {
    title: 'Refúgio particular com estrutura resort',
    text: 'Acesso às piscinas, cachoeira, áreas de lazer, restaurante, pesca esportiva e entretenimento.',
  },
  {
    title: 'Zero preocupação com manutenção de chácara',
    text: 'Sem precisar comprar terreno, construir piscinas, contratar caseiro ou manter uma grande propriedade sozinho.',
  },
  {
    title: 'Potencial de locação por temporada e Airbnb',
    text: 'Alugue e fature nos períodos em que não estiver usando, oferecendo acesso às áreas de lazer do complexo.',
  },
  {
    title: 'Possibilidade de revenda e transferência',
    text: 'Possibilidade de revender seu chalé e transferir seus direitos de ocupação, conforme contrato.',
  },
  {
    title: 'Potencial de valorização',
    text: 'Prioridade e potencial de valorização com a futura expansão do empreendimento (sem garantia de valorização).',
  },
];

const WHATSAPP_URL = `https://api.whatsapp.com/send?phone=5569992626140&text=${encodeURIComponent(
  '🏡 Olá! Vi no site o lançamento da *Coleção Fundadores — Chalé Harmonia (R$ 82.320,00)* dentro do Balneário Lessa e gostaria de mais informações e agendar uma visita!'
)}`;

export function ChalesFundadoresSection() {
  const [flyerZoomOpen, setFlyerZoomOpen] = useState(false);
  const [catalogIdx, setCatalogIdx] = useState(0);
  const activeSlide = CATALOG_VERTICAL_PAGES[catalogIdx] || CATALOG_VERTICAL_PAGES[0];
  const prevSlide = () => setCatalogIdx((i) => (i - 1 + CATALOG_VERTICAL_PAGES.length) % CATALOG_VERTICAL_PAGES.length);
  const nextSlide = () => setCatalogIdx((i) => (i + 1) % CATALOG_VERTICAL_PAGES.length);

  return (
    <section
      id="chales-fundadores"
      className="relative py-10 sm:py-14 px-4 overflow-hidden bg-gradient-to-br from-[#1b120a] via-[#102218] to-[#1d140b] text-white border-y border-amber-400/25"
    >
      {/* Brilhos decorativos sutis */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="container mx-auto max-w-6xl relative z-10 space-y-10">
        {/* Cabeçalho da Seção */}
        <div className="text-center max-w-4xl mx-auto space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 text-slate-950 shadow-md">
              <Sparkles className="w-3.5 h-3.5" />
              Lançamento • Coleção Fundadores
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-white/10 text-amber-200 border border-amber-400/35">
              1º Lote • Apenas 5 Unidades
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-emerald-500/20 text-emerald-200 border border-emerald-400/35">
              <KeyRound className="w-3.5 h-3.5" /> Pronta Entrega
            </span>
          </div>

          <h2 className="font-display text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight text-white">
            Seja Proprietário do Seu Próprio Chalé{' '}
            <span className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-500 bg-clip-text text-transparent">
              Dentro do Balneário Lessa
            </span>
          </h2>

          <p className="text-sm sm:text-base text-amber-50/90 max-w-5xl mx-auto leading-relaxed">
            As 5 primeiras unidades saem ao preço de lançamento de{' '}
            <strong className="text-amber-300 whitespace-nowrap">R$&nbsp;82.320 à vista</strong> com mobília e condições especiais para os 5 primeiros fundadores; as demais unidades serão{' '}
            <strong className="text-white whitespace-nowrap">R$&nbsp;98.000</strong>, também com mobília.
            <br className="hidden md:inline" />{' '}
            <strong className="text-amber-300">
              Você conhece o seu chalé mobiliado e já sai com a chave e o contrato em mãos para usar imediatamente.
            </strong>
          </p>

          {/* Alerta de Escassez / Urgência */}
          <div className="pt-1 flex flex-col items-center gap-2">
            <div className="inline-flex items-center justify-center gap-2.5 px-4 sm:px-6 py-2.5 rounded-2xl bg-gradient-to-r from-red-600/30 via-amber-600/25 to-red-600/30 border border-red-400/60 shadow-lg shadow-red-950/50 backdrop-blur-sm">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-85" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
              </span>
              <Flame className="w-4 h-4 text-amber-300 shrink-0" />
              <p className="text-xs sm:text-sm font-semibold text-white text-center leading-snug lg:whitespace-nowrap">
                Chalés Harmonia • à pronta entrega • <strong className="text-amber-300 font-black">2 restantes</strong> • Lançamento <strong className="text-amber-300 font-black whitespace-nowrap">R$&nbsp;82.320</strong>
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-xs font-semibold text-amber-100">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                Demais unidades a partir de <strong className="text-amber-300 whitespace-nowrap">R$&nbsp;98 mil</strong> • <strong className="text-white">1/7 vendidos</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Grid Principal: Flyer à Esquerda + Oferta e Vantagens à Direita */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Coluna Esquerda: Carrossel Vertical do Catálogo Oficial (1080x1350) + Bloco Airbnb */}
          <div className="lg:col-span-5 space-y-4">
            <div className="relative rounded-2xl overflow-hidden border-2 border-amber-400/45 shadow-2xl shadow-black/50 bg-[#022112] aspect-[4/5]">
              <button
                type="button"
                onClick={() => setFlyerZoomOpen(true)}
                className="group relative block w-full h-full cursor-zoom-in"
                aria-label={activeSlide.title}
              >
                <img
                  src={activeSlide.src}
                  alt={activeSlide.title}
                  className="w-full h-full object-contain block"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent pt-8 pb-3 px-3 flex items-center justify-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/75 border border-amber-400/60 text-amber-200 text-[11px] font-bold shadow-lg">
                    <ZoomIn className="w-3.5 h-3.5" /> Página {activeSlide.page} de {CATALOG_VERTICAL_PAGES.length} • Ampliar
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={prevSlide}
                aria-label="Página anterior do catálogo"
                className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-[#063b21]/90 hover:bg-amber-400 text-white hover:text-[#022112] border border-amber-400/50 shadow-lg flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={nextSlide}
                aria-label="Próxima página do catálogo"
                className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-[#063b21]/90 hover:bg-amber-400 text-white hover:text-[#022112] border border-amber-400/50 shadow-lg flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {CATALOG_VERTICAL_PAGES.map((p, idx) => (
                <button
                  key={p.src}
                  type="button"
                  onClick={() => setCatalogIdx(idx)}
                  aria-label={`Ir para página ${p.page}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === catalogIdx ? 'w-6 bg-amber-400' : 'w-2 bg-white/25 hover:bg-white/50'
                  }`}
                />
              ))}
            </div>

            {/* Bloco Potencial de Renda / Airbnb posicionado abaixo do flyer para eliminar espaço vazio */}
            <div className="rounded-2xl bg-emerald-950/60 border border-emerald-400/35 p-4 sm:p-5 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5 text-emerald-300" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-emerald-200">
                  Desfrute do seu patrimônio e gere renda
                </h4>
                <p className="text-xs text-emerald-50/85 leading-relaxed">
                  Nos períodos em que não estiver utilizando seu chalé, disponibilize-o para{' '}
                  <strong className="text-white">locação por temporada, inclusive pelo Airbnb</strong>, oferecendo aos seus hóspedes acesso às áreas de lazer incluídas no contrato.
                </p>
              </div>
            </div>
          </div>

          {/* Coluna Direita: Preço, Especificações, Vantagens e CTA */}
          <div className="lg:col-span-7 space-y-5">
            {/* Card Destaque do Preço e Especificações */}
            <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-emerald-500/10 border-2 border-amber-400/50 p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-widest text-amber-300 block">
                    Chalé Harmonia • Suíte para Casal
                  </span>
                  <div className="text-xs text-amber-50/85 leading-snug">
                    <span>Condição especial de lançamento</span>
                    <span className="block text-amber-200/90 font-semibold">(5 primeiras unidades • demais: R$&nbsp;98.000 c/ mobília)</span>
                    <span className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-0.5 rounded-full bg-red-500/25 border border-red-400/55 text-[11px] font-black text-red-200 uppercase tracking-wide">
                      <Flame className="w-3 h-3 text-amber-300" />
                      Pronta entrega • 2 restantes • R$ 82.320
                    </span>
                    <span className="block text-[11px] text-emerald-200/90 font-semibold mt-1">
                      Demais unidades a partir de R$ 98 mil • 1/7 vendidos
                    </span>
                  </div>
                </div>
                <div className="sm:text-right shrink-0">
                  <span className="text-[11px] uppercase font-bold text-amber-200/80 block whitespace-nowrap">
                    5 Primeiros Fundadores
                  </span>
                  <span className="font-display text-3xl sm:text-4xl font-black text-amber-300 tracking-tight whitespace-nowrap block">
                    R$&nbsp;82.320,00
                  </span>
                </div>
              </div>

              {/* 3 selos técnicos */}
              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-amber-400/20">
                <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 text-center">
                  <Home className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                  <div className="text-[11px] font-black text-white">Suíte Casal</div>
                  <div className="text-[10px] text-amber-100/70">Chalé Harmonia</div>
                </div>
                <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 text-center">
                  <Ruler className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                  <div className="text-[11px] font-black text-white">13,5 m²</div>
                  <div className="text-[10px] text-amber-100/70">3,0 m × 4,5 m</div>
                </div>
                <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 text-center">
                  <Sofa className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                  <div className="text-[11px] font-black text-white">Mobiliado</div>
                  <div className="text-[10px] text-amber-100/70">Pronta entrega</div>
                </div>
              </div>
            </div>

            {/* Lista de Vantagens */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 space-y-3.5">
              <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Conheça as Vantagens de Ser Fundador
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ADVANTAGES.map((item, idx) => (
                  <div
                    key={item.title}
                    className={`flex items-start gap-2.5 rounded-xl bg-black/25 border border-white/10 p-3 ${
                      idx === ADVANTAGES.length - 1 && ADVANTAGES.length % 2 === 1
                        ? 'sm:col-span-2'
                        : ''
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="text-xs leading-relaxed">
                      <strong className="text-white block">{item.title}:</strong>
                      <span className="text-amber-50/80">{item.text}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Chamada para Ação (CTA WhatsApp) em largura total das duas colunas */}
          <div className="lg:col-span-12 rounded-2xl bg-gradient-to-r from-amber-400/20 via-amber-500/15 to-amber-400/10 border border-amber-400/45 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <p className="text-sm sm:text-[15px] text-amber-50 font-medium leading-relaxed">
                Venha conhecer o projeto hoje mesmo, assine o contrato, pegue sua chave{' '}
                <br className="hidden lg:inline" />
                e aproveite <strong className="text-amber-300">ainda nesta temporada de férias</strong> o seu próprio refúgio.
              </p>
            </div>

            <Link
              to="/chales"
              className="shrink-0 w-full lg:w-auto"
            >
              <Button
                type="button"
                className="w-full lg:w-auto h-auto min-h-12 py-3 px-6 sm:px-8 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wide rounded-xl shadow-lg shadow-amber-500/25 cursor-pointer whitespace-nowrap text-center leading-snug"
              >
                <span>Saiba Mais</span>
                <ArrowRight className="w-4 h-4 ml-2 shrink-0" />
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Lightbox para Ampliar o Catálogo Vertical */}
      <Dialog open={flyerZoomOpen} onOpenChange={setFlyerZoomOpen}>
        <DialogContent className="max-w-2xl p-2 sm:p-4 bg-slate-950 border-amber-400/40">
          <DialogHeader className="px-2 pt-1">
            <DialogTitle className="text-sm font-black text-amber-300">
              {activeSlide.title}
            </DialogTitle>
          </DialogHeader>
          <div className="relative max-h-[82vh] overflow-y-auto rounded-xl flex items-center justify-center bg-[#022112]">
            <img
              src={activeSlide.src}
              alt={activeSlide.title}
              className="w-full h-auto max-h-[78vh] object-contain rounded-xl"
            />
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <Button type="button" size="sm" variant="outline" onClick={prevSlide} className="border-amber-400/40 text-amber-200 bg-transparent hover:bg-amber-400/20 text-xs font-bold cursor-pointer">
              <ChevronLeft className="w-4 h-4 mr-1" /> Anterior
            </Button>
            <span className="text-xs font-bold text-amber-200/80">
              {activeSlide.page} / {CATALOG_VERTICAL_PAGES.length}
            </span>
            <Button type="button" size="sm" variant="outline" onClick={nextSlide} className="border-amber-400/40 text-amber-200 bg-transparent hover:bg-amber-400/20 text-xs font-bold cursor-pointer">
              Próxima <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
