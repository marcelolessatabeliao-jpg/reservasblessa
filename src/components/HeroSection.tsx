import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Ticket, ChevronRight, ChevronLeft, Search, UserPlus, CreditCard, PlayCircle, Flame, ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

// Troque para false quando quiser restaurar o carrossel de fotos na capa inicial
const SHOW_CHALES_LAUNCH_HERO = true;

interface HeroSlide {
  src: string;
  mobileSrc?: string;
  mobileOnly?: boolean;
  alt: string;
  position: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    src: '/images/hero-webp/cachoeira-nova-larga.webp',
    mobileSrc: '/images/hero-webp/mobile/cachoeira-nova-larga.webp',
    alt: 'Cachoeira e piscinas naturais do Balneário Lessa',
    position: 'center 35%',
  },
  {
    src: '/images/hero-webp/hero-quadriciclo.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-quadriciclo.webp',
    alt: 'Passeio de Quadriciclo na natureza do Balneário Lessa',
    position: 'center 28%',
  },
  {
    src: '/images/hero-webp/hero-restaurante-noite.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-restaurante-noite.webp',
    alt: 'Restaurante e área de eventos iluminada no Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero-webp/hero-piscina-natural.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-piscina-natural.webp',
    alt: 'Piscinas naturais e área de banho do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/hero-chale-suite.webp',
    mobileSrc: '/images/hero-webp/mobile/mobile-chale-suite.webp',
    alt: 'Suíte dos Chalés do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/mobile/mobile-cachoeira-1.webp',
    mobileOnly: true,
    alt: 'Cachoeira e banho natural no Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero-webp/mobile/mobile-piscina-kids.webp',
    mobileOnly: true,
    alt: 'Piscina infantil e área kids do Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero-webp/mobile/mobile-toboagua.webp',
    mobileOnly: true,
    alt: 'Toboágua e piscinas do Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero-webp/mobile/mobile-restaurante-prato.webp',
    mobileOnly: true,
    alt: 'Restaurante e gastronomia do Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero-webp/mobile/mobile-pesca.webp',
    mobileOnly: true,
    alt: 'Pesca esportiva no Balneário Lessa',
    position: 'center 40%',
  },
  {
    src: '/images/hero-webp/mobile/mobile-quadriciclo-rio.webp',
    mobileOnly: true,
    alt: 'Trilha de quadriciclo próxima à cachoeira do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/mobile/mobile-chale-colagem.webp',
    mobileOnly: true,
    alt: 'Detalhes internos dos Chalés do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/hero-cachoeira-familia.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-cachoeira-familia.webp',
    alt: 'Famílias aproveitando a cachoeira do Balneário Lessa',
    position: 'center 35%',
  },
  {
    src: '/images/hero-webp/hero-0528.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-0528.webp',
    alt: 'Eventos e celebrações especiais no Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero-webp/hero-foto-1992.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-foto-1992.webp',
    alt: 'Cachoeira e momentos especiais no Balneário Lessa',
    position: 'center 40%',
  },
  {
    src: '/images/hero-webp/hero-foto-2227.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-foto-2227.webp',
    alt: 'Toboágua e piscinas do Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero-webp/hero-4297.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-4297.webp',
    alt: 'Atrações e lazer no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/hero-4308.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-4308.webp',
    alt: 'Natureza e áreas de lazer no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/hero-4560.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-4560.webp',
    alt: 'Estrutura completa do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/hero-4568.webp',
    mobileSrc: '/images/hero-webp/mobile/hero-4568.webp',
    alt: 'Lazer em família no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/34e17e66-e0b7-4d71-8de6-e49e6bc62174.webp',
    mobileSrc: '/images/hero-webp/mobile/34e17e66-e0b7-4d71-8de6-e49e6bc62174.webp',
    alt: 'Momentos de lazer no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/5871811234347289757.webp',
    mobileSrc: '/images/hero-webp/mobile/5871811234347289757.webp',
    alt: 'Redário, palmeiras e área verde do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/5871957289005157650.webp',
    mobileSrc: '/images/hero-webp/mobile/5871957289005157650.webp',
    alt: 'Chafariz nas pedras e jardins do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/5872061678185287060.webp',
    mobileSrc: '/images/hero-webp/mobile/5872061678185287060.webp',
    alt: 'Cachoeira natural nas pedras do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/5872094036468895098.webp',
    mobileSrc: '/images/hero-webp/mobile/5872094036468895098.webp',
    alt: 'Riacho, natureza e trilha no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/DJI_0020.webp',
    mobileSrc: '/images/hero-webp/mobile/DJI_0020.webp',
    alt: 'Vista aérea de drone do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/dji_fly_20250724_120300_14_1753373380283_photo_optimized.webp',
    mobileSrc: '/images/hero-webp/mobile/dji_fly_20250724_120300_14_1753373380283_photo_optimized.webp',
    alt: 'Panorama aéreo do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero-webp/dji_fly_20250724_120958_21_1753373444912_photo_optimized.webp',
    mobileSrc: '/images/hero-webp/mobile/dji_fly_20250724_120958_21_1753373444912_photo_optimized.webp',
    alt: 'Vista aérea completa do Balneário Lessa',
    position: 'center 50%',
  },
];

const SLIDE_INTERVAL_MS = 4500;

const preloadedImages = new Map<string, Promise<void>>();

function preloadImage(src: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  const existing = preloadedImages.get(src);
  if (existing) return existing;

  const promise = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    const done = () => resolve();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
    };
    img.onerror = done;
    img.src = src;
  });

  preloadedImages.set(src, promise);
  return promise;
}

function getSlideSrc(slide: HeroSlide, isMobile: boolean): string {
  return isMobile && slide.mobileSrc ? slide.mobileSrc : slide.src;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.01,
      delayChildren: 0,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { type: "spring", stiffness: 100, damping: 15 }
  },
};

export function HeroSection() {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );
  const [currentSlide, setCurrentSlide] = useState(0);
  const [previousSlide, setPreviousSlide] = useState(0);
  const [hasTransitioned, setHasTransitioned] = useState(false);
  const [showLaunchOverlay, setShowLaunchOverlay] = useState(false);
  const [hideLaunchOverlayByUser, setHideLaunchOverlayByUser] = useState(false);
  const transitionRequestRef = useRef(0);
  const currentSlideRef = useRef(0);

  useEffect(() => {
    if (!SHOW_CHALES_LAUNCH_HERO) return;
    const timer = window.setTimeout(() => {
      setShowLaunchOverlay(true);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    currentSlideRef.current = currentSlide;
  }, [currentSlide]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const visibleSlides = useMemo(
    () => HERO_SLIDES.filter((s) => isMobile || !s.mobileOnly),
    [isMobile]
  );
  const safeIdx = currentSlide % visibleSlides.length;
  const safePrevIdx = previousSlide % visibleSlides.length;

  // Pré-carrega os próximos 2 slides (e o anterior) para que a transição nunca espere rede nem pisque preto
  useEffect(() => {
    if (SHOW_CHALES_LAUNCH_HERO) return;
    const len = visibleSlides.length;
    if (len === 0) return;
    const indicesToPreload = [
      safeIdx,
      (safeIdx + 1) % len,
      (safeIdx + 2) % len,
      (safeIdx - 1 + len) % len,
    ];
    indicesToPreload.forEach((idx) => {
      void preloadImage(getSlideSrc(visibleSlides[idx], isMobile));
    });
  }, [safeIdx, isMobile, visibleSlides]);

  const transitionToSlide = useCallback(
    (targetIdx: number) => {
      const len = visibleSlides.length;
      if (len === 0) return;
      const normalized = ((targetIdx % len) + len) % len;
      const current = currentSlideRef.current % len;
      if (normalized === current) return;

      const reqId = ++transitionRequestRef.current;
      const targetSrc = getSlideSrc(visibleSlides[normalized], isMobile);

      void preloadImage(targetSrc).then(() => {
        if (reqId !== transitionRequestRef.current) return;
        setPreviousSlide(currentSlideRef.current % len);
        setHasTransitioned(true);
        setCurrentSlide(normalized);
      });
    },
    [visibleSlides, isMobile]
  );

  useEffect(() => {
    if (SHOW_CHALES_LAUNCH_HERO) return;
    const timer = setInterval(() => {
      transitionToSlide(currentSlideRef.current + 1);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [transitionToSlide]);

  const goPrev = () => {
    transitionToSlide(safeIdx - 1);
  };

  const goNext = () => {
    transitionToSlide(safeIdx + 1);
  };

  const activeSlide = visibleSlides[safeIdx];
  const prevSlide = visibleSlides[safePrevIdx];
  const activeSrc = getSlideSrc(activeSlide, isMobile);
  const prevSrc = getSlideSrc(prevSlide, isMobile);

  if (SHOW_CHALES_LAUNCH_HERO) {
    const isOverlayVisible = showLaunchOverlay && !hideLaunchOverlayByUser;
    const launchImgSrc = isMobile
      ? '/chales-fundadores/chale-exterior-entardecer.webp'
      : '/chales-fundadores/chale-interior-aframe.webp';

    return (
      <section
        id="inicio"
        className="relative min-h-[68vh] sm:min-h-[80vh] flex flex-col justify-between bg-[#022112]"
      >
        {/* Wrapper com overflow-hidden apenas na foto (assim a onda inferior cobre 100% da emenda sem linha preta) */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
          {/* Foto limpa em destaque do Chalé Harmonia em largura total */}
          <motion.div
            initial={{ scale: 1.05 }}
            animate={{ scale: 1 }}
            transition={{ duration: 2.2, ease: [0.2, 0.7, 0.2, 1] }}
            className="absolute inset-0 w-full h-full"
          >
            <img
              src={launchImgSrc}
              alt="Chalé Harmonia mobiliado no Balneário Lessa"
              fetchPriority="high"
              className="w-full h-full object-cover object-center"
            />
            {/* Degradê com contraste alto atrás do texto e limpo à direita da imagem */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isOverlayVisible ? 1 : 0 }}
              transition={{ duration: 0.85, ease: 'easeInOut' }}
              className="absolute inset-0 hidden sm:block"
              style={{
                background:
                  'linear-gradient(90deg, rgba(2,33,18,0.94) 0%, rgba(2,33,18,0.82) 28%, rgba(2,33,18,0.35) 44%, rgba(2,33,18,0) 58%)',
              }}
            />
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isOverlayVisible ? 1 : 0 }}
              transition={{ duration: 0.85, ease: 'easeInOut' }}
              className="absolute inset-0 sm:hidden"
              style={{
                background:
                  'linear-gradient(180deg, rgba(2,33,18,0.82) 0%, rgba(2,33,18,0.68) 55%, rgba(2,33,18,0.85) 100%)',
              }}
            />
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isOverlayVisible ? 1 : 0 }}
              transition={{ duration: 0.85, ease: 'easeInOut' }}
              className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#022112]/75 via-[#022112]/25 to-transparent"
            />
          </motion.div>
        </div>

        {/* Botão discreto de Olho para ver a imagem limpa sem textos/degradê */}
        <button
          type="button"
          onClick={() => {
            if (!showLaunchOverlay) {
              setShowLaunchOverlay(true);
              setHideLaunchOverlayByUser(false);
            } else {
              setHideLaunchOverlayByUser((prev) => !prev);
            }
          }}
          aria-label={isOverlayVisible ? 'Ver foto limpa sem textos' : 'Mostrar informações do lançamento'}
          title={isOverlayVisible ? 'Ver foto limpa' : 'Mostrar informações'}
          className="absolute top-20 right-3 sm:top-24 sm:right-6 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 backdrop-blur-md text-[11px] font-bold shadow-lg transition-all cursor-pointer"
        >
          {isOverlayVisible ? (
            <>
              <Eye className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="hidden sm:inline">Ver foto limpa</span>
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Mostrar texto</span>
            </>
          )}
        </button>

        {/* Conteúdo em fluxo vertical limpo: entra 2s após a foto e some quando usuário ativa foto limpa */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{
            opacity: isOverlayVisible ? 1 : 0,
            y: isOverlayVisible ? 0 : 14,
          }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className={`relative z-10 w-full px-4 sm:px-6 lg:px-8 xl:px-10 pt-20 pb-14 sm:pt-24 sm:pb-20 flex-1 flex flex-col justify-between gap-5 sm:gap-7 ${
            isOverlayVisible ? 'pointer-events-auto' : 'pointer-events-none select-none'
          }`}
        >
          {/* Bloco do Grande Lançamento dos Chalés (bem à lateral esquerda no desktop) */}
          <div className="max-w-[540px] space-y-3 sm:space-y-4 text-left">
            <div className="flex flex-col items-start gap-2">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 rounded-full bg-red-600/35 border border-red-400/60 text-[11px] sm:text-xs font-bold text-white backdrop-blur-sm">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-85" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                </span>
                <Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  2 vendidos • Restam <strong className="text-amber-300">3 Chalés Harmonia</strong>
                  <br className="sm:hidden" />{' '}
                  <span className="whitespace-nowrap">à pronta entrega</span>
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/45 text-[10.5px] sm:text-[11px] font-bold text-amber-100 backdrop-blur-sm">
                <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                <span>
                  Na planta (7 unid.): <strong className="text-white">1 vendido</strong> • Restam <strong className="text-amber-300">6 disponíveis</strong>
                </span>
              </div>
            </div>

            <h1 className="font-display text-[25px] sm:text-4xl lg:text-[42px] xl:text-[46px] font-black tracking-[-0.025em] leading-[1.1] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
              <span className="block whitespace-nowrap">Seu chalé mobiliado,</span>
              <span className="block whitespace-nowrap text-amber-400">pronto para uso e renda,</span>
              <span className="block whitespace-nowrap">dentro do Balneário Lessa.</span>
            </h1>

            {/* Destaque de entrada acessível */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/50 backdrop-blur-sm text-xs sm:text-sm font-bold text-amber-100 whitespace-nowrap">
              <span>Entradas a partir de</span>
              <strong className="text-amber-300 font-black">R$&nbsp;5.000</strong>
            </div>

            {/* Subtítulo exibido apenas no desktop (oculto no mobile para deixar mais limpo) */}
            <p className="hidden sm:block text-base lg:text-lg text-emerald-50/90 leading-relaxed max-w-[540px]">
              As 5 primeiras unidades saem ao preço de lançamento de{' '}
              <strong className="text-amber-300 whitespace-nowrap">R$&nbsp;82.320 à vista</strong> com mobília e condições especiais para os 5 primeiros fundadores; as demais unidades serão{' '}
              <strong className="text-white whitespace-nowrap">R$&nbsp;98.000</strong>, também com mobília — em meio à natureza exuberante e diversas atrações para toda a família.
            </p>

            <div className="pt-1">
              <Link to="/chales" className="inline-block">
                <motion.div
                  animate={{
                    scale: [1, 1.045, 1],
                  }}
                  transition={{
                    duration: 2.6,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="rounded-full"
                >
                  <Button className="bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-[#022112] font-black text-xs sm:text-sm uppercase tracking-wide rounded-full px-4 sm:px-5 h-10 sm:h-11 gap-1.5 shadow-[0_10px_28px_rgba(245,158,11,0.4)]">
                    <span>Saiba Mais</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </Button>
                </motion.div>
              </Link>
            </div>
          </div>

          {/* Barra inferior separada com os botões originais do Balneário (nunca sobrepõe o texto) */}
          <div className="w-full pt-2 flex flex-col items-center gap-2.5 sm:gap-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 w-full max-w-4xl mx-auto">
              <Button
                asChild
                className="relative group bg-sun hover:bg-sun-light text-slate-950 text-xs sm:text-sm h-10 sm:h-11 px-3 sm:px-4 font-display font-black shadow-[0_12px_30px_rgba(234,179,8,0.25)] rounded-xl transition-all duration-300 hover:-translate-y-0.5 active:scale-95 overflow-hidden whitespace-nowrap"
              >
                <a href="#reservas" className="flex items-center justify-center gap-1.5">
                  <Ticket className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span>Fazer Reserva</span>
                  <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </a>
              </Button>

              <Button
                asChild
                className="bg-blue-800/80 hover:bg-blue-700/90 text-white border border-blue-400/40 backdrop-blur-md text-xs sm:text-sm h-10 sm:h-11 px-3 sm:px-4 font-display font-bold rounded-xl shadow-lg transition-all hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
              >
                <Link to="/consultar" className="flex items-center justify-center gap-1.5">
                  <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                  <span>Consultar Reserva</span>
                </Link>
              </Button>

              <Button
                asChild
                className="bg-emerald-800/80 hover:bg-emerald-700/90 text-white border border-emerald-400/40 backdrop-blur-md text-xs sm:text-sm h-10 sm:h-11 px-3 sm:px-4 font-display font-bold rounded-xl shadow-lg transition-all hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
              >
                <a href="#especiais" className="flex items-center justify-center gap-1.5">
                  <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-emerald-300" />
                  <span>Se torne Associado</span>
                </a>
              </Button>

              <Button
                asChild
                className="bg-teal-800/85 hover:bg-teal-700/95 text-white border border-teal-400/45 backdrop-blur-md text-xs sm:text-sm h-10 sm:h-11 px-3 sm:px-4 font-display font-bold rounded-xl shadow-lg transition-all hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
              >
                <Link to="/socio" className="flex items-center justify-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-teal-300" />
                  <span>Portal do Sócio</span>
                </Link>
              </Button>
            </div>

            <div className="flex flex-col lg:flex-row items-center justify-center gap-2 lg:gap-3 max-w-full">
              <a
                href="#video-balneario"
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/20 backdrop-blur-md text-[11px] sm:text-xs font-bold shadow-lg transition-all whitespace-nowrap"
              >
                <PlayCircle className="w-4 h-4 text-sun shrink-0" />
                <span>Conheça o Balneário e todas as atrações em 1 vídeo</span>
              </a>

              <div className="inline-flex items-center gap-1.5 sm:gap-2 bg-black/55 backdrop-blur-md px-3 sm:px-4 py-1.5 rounded-full border border-white/15 shadow-lg max-w-full overflow-hidden">
                <span className="text-xs sm:text-sm shrink-0">📍</span>
                <span className="text-white font-black text-[8px] min-[380px]:text-[9px] sm:text-xs uppercase tracking-normal sm:tracking-wider opacity-95 whitespace-nowrap">
                  Aberto das 9h às 17h • Sextas, Sábados, Domingos e Feriados
                </span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Transição ondulada sem linha preta */}
        <div className="absolute -bottom-[3px] left-0 w-full overflow-hidden leading-none z-20 pointer-events-none">
          <svg
            className="relative block w-full h-[30px] sm:h-[50px]"
            viewBox="0 0 1200 124"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="heroWaveLaunchMatch" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#d7faea" />
                <stop offset="50%" stopColor="#ecfdf5" />
                <stop offset="100%" stopColor="#d4faf3" />
              </linearGradient>
            </defs>
            <path
              d="M321.39,56.44c58-10.79,114.16-30.13,172-41.86,82.39-16.72,168.19-17.73,250.45-.39C823.78,31,906.67,72,985.66,92.83c70.05,18.48,146.53,26.09,214.34,3V124H0V27.35A600.21,600.21,0,0,0,321.39,56.44Z"
              fill="url(#heroWaveLaunchMatch)"
            />
          </svg>
        </div>
      </section>
    );
  }

  return (
    <section id="inicio" className="relative min-h-[70vh] sm:min-h-[85vh] flex items-center justify-center overflow-hidden bg-slate-950">
      {/* Camada base 100% opaca com o slide anterior: elimina qualquer flash preto no meio do crossfade */}
      {hasTransitioned && prevSrc !== activeSrc && (
        <img
          src={prevSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover z-0 select-none pointer-events-none"
          style={{ objectPosition: prevSlide.position }}
        />
      )}

      {/* Slide atual fazendo fade-in suave sobre a camada base já carregada e decodificada */}
      <motion.img
        key={`${safeIdx}-${activeSrc}`}
        src={activeSrc}
        alt={activeSlide.alt}
        draggable={false}
        decoding="async"
        fetchPriority={safeIdx === 0 ? 'high' : 'auto'}
        initial={hasTransitioned ? { opacity: 0, scale: 1.05 } : { opacity: 1, scale: 1.03 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          opacity: { duration: 0.9, ease: 'easeInOut' },
          scale: { duration: 6.0, ease: 'easeOut' },
        }}
        className="absolute inset-0 w-full h-full object-cover z-0 select-none pointer-events-none will-change-transform"
        style={{ objectPosition: activeSlide.position }}
      />

      {/* Multi-layer Gradient Overlay: topo e base escuros para leitura, centro mais limpo para valorizar as fotos */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/15 to-black/70 z-[1]" />
      <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/35 via-transparent to-transparent z-[1]" />

      {/* Setas discretas de navegação do carrossel */}
      <button
        type="button"
        onClick={goPrev}
        aria-label="Foto anterior"
        className="hidden sm:flex items-center justify-center absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white border border-white/20 backdrop-blur-sm transition-all cursor-pointer"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={goNext}
        aria-label="Próxima foto"
        className="hidden sm:flex items-center justify-center absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white border border-white/20 backdrop-blur-sm transition-all cursor-pointer"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="relative z-10 container text-center px-3 sm:px-4 min-h-[76vh] sm:min-h-[86vh] pt-16 pb-16 sm:pt-20 sm:pb-24 flex flex-col justify-between items-center"
      >
        {/* TOPO: Nome Balneário Lessa + Subtítulo (deixando o centro da foto limpo) */}
        <div className="w-full pt-1 sm:pt-2">
          <motion.h1
            variants={itemVariants}
            className="font-display font-black text-[2.6rem] leading-[1] sm:text-6xl md:text-7xl lg:text-8xl text-white mb-2 sm:mb-3 drop-shadow-[0_10px_10px_rgba(0,0,0,0.6)] px-2"
          >
            Balneário <span className="text-sun drop-shadow-none">Lessa</span>
          </motion.h1>

          <motion.p
            variants={itemVariants}
            className="text-white/95 font-bold text-[12.5px] sm:text-lg lg:text-xl max-w-[330px] sm:max-w-2xl lg:max-w-none lg:whitespace-nowrap mx-auto font-body px-1 sm:px-4 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] leading-snug italic"
          >
            Natureza, lazer e aventura para toda a família em um ambiente acolhedor, seguro e tranquilo.
          </motion.p>
        </div>

        {/* BASE: Botões + Vídeo + Horário próximos à barra de bolinhas do carrossel */}
        <div className="w-full flex flex-col items-center gap-2.5 sm:gap-3 mt-auto pt-24 sm:pt-36">
          <motion.div
            variants={itemVariants}
            className="inline-grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 justify-center items-center relative z-10 mx-auto"
          >
            {/* Linha 1 - Esquerda: Fazer Reserva */}
            <Button
              asChild
              className="relative group bg-sun hover:bg-sun-light text-slate-950 text-xs sm:text-base h-10 sm:h-12 px-3 sm:px-5 font-display font-black shadow-[0_12px_30px_rgba(234,179,8,0.3)] rounded-xl sm:rounded-2xl transition-all duration-300 hover:-translate-y-0.5 active:scale-95 overflow-hidden whitespace-nowrap"
            >
              <a href="#reservas" className="flex items-center justify-center gap-1.5">
                <Ticket className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span>Fazer Reserva</span>
                <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 group-hover:translate-x-0.5 transition-transform shrink-0" />
                <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out" />
              </a>
            </Button>

            {/* Linha 1 - Direita: Consultar Reserva */}
            <Button
              asChild
              className="bg-blue-800/75 hover:bg-blue-700/85 text-white border-2 border-blue-400/35 backdrop-blur-md text-xs sm:text-base h-10 sm:h-12 px-3 sm:px-5 font-display font-bold rounded-xl sm:rounded-2xl shadow-xl transition-all hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
            >
              <Link to="/consultar" className="flex items-center justify-center gap-1.5 sm:gap-2">
                <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span>Consultar Reserva</span>
              </Link>
            </Button>

            {/* Linha 2 - Esquerda: Se torne Associado (abaixo de Fazer Reserva) */}
            <Button
              asChild
              className="bg-emerald-800/75 hover:bg-emerald-700/85 text-white border-2 border-emerald-400/35 backdrop-blur-md text-xs sm:text-base h-10 sm:h-12 px-3 sm:px-5 font-display font-bold rounded-xl sm:rounded-2xl shadow-xl transition-all hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
            >
              <a href="#especiais" className="flex items-center justify-center gap-1.5 sm:gap-2">
                <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-emerald-300" />
                <span>Se torne Associado</span>
              </a>
            </Button>

            {/* Linha 2 - Direita: Portal do Sócio (abaixo de Consultar Reserva) */}
            <Button
              asChild
              className="bg-teal-800/80 hover:bg-teal-700/90 text-white border-2 border-teal-400/40 backdrop-blur-md text-xs sm:text-base h-10 sm:h-12 px-3 sm:px-5 font-display font-bold rounded-xl sm:rounded-2xl shadow-xl transition-all hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
            >
              <Link to="/socio" className="flex items-center justify-center gap-1.5 sm:gap-2">
                <CreditCard className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-teal-300" />
                <span>Portal do Sócio</span>
              </Link>
            </Button>
          </motion.div>

          {/* Vídeo + Horário: empilhados no mobile e lado a lado no desktop */}
          <div className="flex flex-col lg:flex-row items-center justify-center gap-2 lg:gap-3 relative z-10 max-w-full px-1">
            <motion.div variants={itemVariants} className="flex justify-center">
              <a
                href="#video-balneario"
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/25 backdrop-blur-md text-[11px] sm:text-xs font-bold shadow-lg transition-all hover:scale-105 active:scale-95 whitespace-nowrap"
              >
                <PlayCircle className="w-4 h-4 text-sun shrink-0" />
                <span>Conheça o Balneário e todas as atrações em 1 vídeo</span>
              </a>
            </motion.div>

            <motion.div variants={itemVariants} className="flex justify-center">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 bg-black/60 backdrop-blur-md px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full border border-white/15 shadow-xl max-w-full overflow-hidden">
                <span className="text-xs sm:text-sm shrink-0">📍</span>
                <span className="text-white font-black text-[8px] min-[380px]:text-[9px] sm:text-xs uppercase tracking-normal sm:tracking-wider opacity-95 whitespace-nowrap">
                  Aberto das 9h às 17h • Sextas, Sábados, Domingos e Feriados
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* Indicadores (apenas bolinhas limpas, sem fundo cinza) */}
      <div className="absolute bottom-8 sm:bottom-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 max-w-[92vw] overflow-hidden">
        {visibleSlides.map((slide, idx) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => transitionToSlide(idx)}
            aria-label={`Ver foto ${idx + 1}: ${slide.alt}`}
            className={`h-1.5 sm:h-2 rounded-full transition-all shrink-0 cursor-pointer drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] ${
              idx === safeIdx
                ? 'w-5 sm:w-6 bg-sun'
                : 'w-1.5 sm:w-2 bg-white/60 hover:bg-white'
            }`}
          />
        ))}
      </div>

      {/* Transição ondulada compacta com o mesmo degradê horizontal do fundo da página */}
      <div className="absolute -bottom-[2px] left-0 w-full overflow-hidden leading-none z-10 pointer-events-none">
        <svg 
          className="relative block w-[calc(100%+2px)] -ml-[1px] h-[28px] sm:h-[48px] translate-y-[1px]" 
          viewBox="0 0 1200 120" 
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="heroWaveMatch" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#d7faea" />
              <stop offset="50%" stopColor="#ecfdf5" />
              <stop offset="100%" stopColor="#d4faf3" />
            </linearGradient>
          </defs>
          <path 
            d="M321.39,56.44c58-10.79,114.16-30.13,172-41.86,82.39-16.72,168.19-17.73,250.45-.39C823.78,31,906.67,72,985.66,92.83c70.05,18.48,146.53,26.09,214.34,3V120H0V27.35A600.21,600.21,0,0,0,321.39,56.44Z" 
            fill="url(#heroWaveMatch)"
          ></path>
        </svg>
      </div>
    </section>
  );
}
