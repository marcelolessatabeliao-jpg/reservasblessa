import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Ticket, ChevronRight, ChevronLeft, Search, UserPlus, CreditCard, PlayCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

interface HeroSlide {
  src: string;
  mobileSrc?: string;
  mobileOnly?: boolean;
  alt: string;
  position: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    src: '/images/cachoeira-nova-larga.jpg',
    alt: 'Cachoeira e piscinas naturais do Balneário Lessa',
    position: 'center 35%',
  },
  {
    src: '/images/hero/hero-quadriciclo.jpg',
    alt: 'Passeio de Quadriciclo na natureza do Balneário Lessa',
    position: 'center 28%',
  },
  {
    src: '/images/hero/hero-restaurante-noite.jpg',
    alt: 'Restaurante e área de eventos iluminada no Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero/hero-piscina-natural.jpg',
    alt: 'Piscinas naturais e área de banho do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/hero-chale-suite.jpg',
    mobileSrc: '/images/hero/mobile-chale-suite.jpg',
    alt: 'Suíte dos Chalés do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/mobile-cachoeira-1.jpg',
    mobileOnly: true,
    alt: 'Cachoeira e banho natural no Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero/mobile-piscina-kids.jpg',
    mobileOnly: true,
    alt: 'Piscina infantil e área kids do Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero/mobile-toboagua.jpg',
    mobileOnly: true,
    alt: 'Toboágua e piscinas do Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero/mobile-restaurante-prato.jpg',
    mobileOnly: true,
    alt: 'Restaurante e gastronomia do Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero/mobile-pesca.jpg',
    mobileOnly: true,
    alt: 'Pesca esportiva no Balneário Lessa',
    position: 'center 40%',
  },
  {
    src: '/images/hero/mobile-quadriciclo-rio.jpg',
    mobileOnly: true,
    alt: 'Trilha de quadriciclo próxima à cachoeira do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/mobile-chale-colagem.jpg',
    mobileOnly: true,
    alt: 'Detalhes internos dos Chalés do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/hero-cachoeira-familia.jpg',
    alt: 'Famílias aproveitando a cachoeira do Balneário Lessa',
    position: 'center 35%',
  },
  {
    src: '/images/hero/hero-0528.jpg',
    alt: 'Eventos e celebrações especiais no Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero/hero-foto-1992.jpg',
    alt: 'Cachoeira e momentos especiais no Balneário Lessa',
    position: 'center 40%',
  },
  {
    src: '/images/hero/hero-foto-2227.jpg',
    alt: 'Toboágua e piscinas do Balneário Lessa',
    position: 'center 45%',
  },
  {
    src: '/images/hero/hero-4297.jpg',
    alt: 'Atrações e lazer no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/hero-4308.jpg',
    alt: 'Natureza e áreas de lazer no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/hero-4560.jpg',
    alt: 'Estrutura completa do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/hero-4568.jpg',
    alt: 'Lazer em família no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/34e17e66-e0b7-4d71-8de6-e49e6bc62174.jpg',
    alt: 'Momentos de lazer no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/5871811234347289757.jpg',
    alt: 'Redário, palmeiras e área verde do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/5871957289005157650.jpg',
    alt: 'Chafariz nas pedras e jardins do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/5872061678185287060.jpg',
    alt: 'Cachoeira natural nas pedras do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/5872094036468895098.jpg',
    alt: 'Riacho, natureza e trilha no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/DJI_0020.JPG',
    alt: 'Vista aérea de drone do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/dji_fly_20250724_120300_14_1753373380283_photo_optimized.jpg',
    alt: 'Panorama aéreo do Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/dji_fly_20250724_120958_21_1753373444912_photo_optimized.jpg',
    alt: 'Vista aérea completa do Balneário Lessa',
    position: 'center 50%',
  },
];

const SLIDE_INTERVAL_MS = 4500;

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

const MotionButton = motion(Button);

export function HeroSection() {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const visibleSlides = HERO_SLIDES.filter((s) => isMobile || !s.mobileOnly);
  const safeIdx = currentSlide % visibleSlides.length;

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % visibleSlides.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [visibleSlides.length]);

  const goPrev = () => {
    setCurrentSlide((prev) => (prev - 1 + visibleSlides.length) % visibleSlides.length);
  };

  const goNext = () => {
    setCurrentSlide((prev) => (prev + 1) % visibleSlides.length);
  };

  const activeSlide = visibleSlides[safeIdx];
  const activeSrc = isMobile && activeSlide.mobileSrc ? activeSlide.mobileSrc : activeSlide.src;

  return (
    <section id="inicio" className="relative min-h-[70vh] sm:min-h-[85vh] flex items-center justify-center overflow-hidden bg-slate-950">
      {/* Carrossel de Imagens de Fundo com Crossfade + Ken Burns suave */}
      <AnimatePresence mode="sync">
        <motion.div
          key={activeSrc}
          initial={{ opacity: 0, scale: 1.07 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            opacity: { duration: 1.1, ease: 'easeInOut' },
            scale: { duration: 6.5, ease: 'easeOut' },
          }}
          className="absolute inset-0 bg-cover z-0"
          style={{
            backgroundImage: `url(${activeSrc})`,
            backgroundPosition: activeSlide.position,
          }}
          role="img"
          aria-label={activeSlide.alt}
        />
      </AnimatePresence>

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
            <MotionButton 
              asChild 
              variants={itemVariants}
              animate={{ backdropFilter: "blur(12px)" }}
              className="bg-blue-800/75 hover:bg-blue-700/85 text-white border-2 border-blue-400/35 text-xs sm:text-base h-10 sm:h-12 px-3 sm:px-5 font-display font-bold rounded-xl sm:rounded-2xl shadow-xl transition-all hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
            >
              <Link to="/consultar" className="flex items-center justify-center gap-1.5 sm:gap-2">
                <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span>Consultar Reserva</span>
              </Link>
            </MotionButton>

            {/* Linha 2 - Esquerda: Se torne Associado (abaixo de Fazer Reserva) */}
            <MotionButton 
              asChild 
              variants={itemVariants}
              animate={{ backdropFilter: "blur(12px)" }}
              className="bg-emerald-800/75 hover:bg-emerald-700/85 text-white border-2 border-emerald-400/35 text-xs sm:text-base h-10 sm:h-12 px-3 sm:px-5 font-display font-bold rounded-xl sm:rounded-2xl shadow-xl transition-all hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
            >
              <a href="#especiais" className="flex items-center justify-center gap-1.5 sm:gap-2">
                <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-emerald-300" />
                <span>Se torne Associado</span>
              </a>
            </MotionButton>

            {/* Linha 2 - Direita: Portal do Sócio (abaixo de Consultar Reserva) */}
            <MotionButton 
              asChild 
              variants={itemVariants}
              animate={{ backdropFilter: "blur(12px)" }}
              className="bg-teal-800/80 hover:bg-teal-700/90 text-white border-2 border-teal-400/40 text-xs sm:text-base h-10 sm:h-12 px-3 sm:px-5 font-display font-bold rounded-xl sm:rounded-2xl shadow-xl transition-all hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
            >
              <Link to="/socio" className="flex items-center justify-center gap-1.5 sm:gap-2">
                <CreditCard className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-teal-300" />
                <span>Portal do Sócio</span>
              </Link>
            </MotionButton>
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
            onClick={() => setCurrentSlide(idx)}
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
      <div className="absolute bottom-0 left-0 w-full overflow-hidden leading-none z-10 pointer-events-none">
        <svg 
          className="relative block w-full h-[26px] sm:h-[46px]" 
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
