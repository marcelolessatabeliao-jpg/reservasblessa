import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Sparkles, Ticket, ChevronRight, ChevronLeft, Search, UserPlus, CreditCard, PlayCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

const HERO_SLIDES = [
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
    alt: 'Suíte dos Chalés do Balneário Lessa',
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
    src: '/images/hero/5872061678185287060.jpg',
    alt: 'Experiência no Balneário Lessa',
    position: 'center 50%',
  },
  {
    src: '/images/hero/5872094036468895098.jpg',
    alt: 'Paisagem e diversão no Balneário Lessa',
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
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

  const goPrev = () => {
    setCurrentSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const goNext = () => {
    setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const activeSlide = HERO_SLIDES[currentSlide];

  return (
    <section id="inicio" className="relative min-h-[70vh] sm:min-h-[85vh] flex items-center justify-center overflow-hidden bg-slate-950">
      {/* Carrossel de Imagens de Fundo com Crossfade + Ken Burns suave */}
      <AnimatePresence mode="sync">
        <motion.div
          key={activeSlide.src}
          initial={{ opacity: 0, scale: 1.07 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            opacity: { duration: 1.1, ease: 'easeInOut' },
            scale: { duration: 6.5, ease: 'easeOut' },
          }}
          className="absolute inset-0 bg-cover z-0"
          style={{
            backgroundImage: `url(${activeSlide.src})`,
            backgroundPosition: activeSlide.position,
          }}
          role="img"
          aria-label={activeSlide.alt}
        />
      </AnimatePresence>

      {/* Multi-layer Gradient Overlay para leitura nítida em todas as fotos */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/45 to-black/40 z-[1]" />
      <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/50 via-transparent to-transparent z-[1]" />
      <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/25 via-transparent to-emerald-950/25 z-[1]" />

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
        className="relative z-10 container text-center px-3 sm:px-4 py-20 sm:py-32"
      >
        <motion.h1
          variants={itemVariants}
          className="font-display font-black text-[2.6rem] leading-[1] sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl text-white mb-4 sm:mb-6 drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)] px-2"
        >
          Balneário <span className="text-sun drop-shadow-none">Lessa</span>
        </motion.h1>

        <motion.div
          variants={itemVariants}
          className="inline-flex items-center gap-2 bg-sun text-slate-900 font-display font-black text-[10px] sm:text-xs px-5 sm:px-7 py-2 sm:py-2.5 rounded-full mb-5 sm:mb-7 shadow-2xl uppercase tracking-widest border border-white/20"
        >
          <Sparkles className="h-3 w-3 animate-pulse" /> 🌿 Parque Aquático e Lazer em Ariquemes
        </motion.div>

        <motion.p
          variants={itemVariants}
          className="text-white/95 font-bold text-[13px] sm:text-xl md:text-2xl max-w-[330px] sm:max-w-3xl mx-auto mb-6 sm:mb-10 font-body px-1 sm:px-4 drop-shadow-md leading-snug sm:leading-relaxed italic"
        >
          Natureza, lazer e aventura para toda a família em um ambiente acolhedor, seguro e tranquilo.
        </motion.p>

        <motion.div
          variants={itemVariants}
          className="flex justify-center mb-7 sm:mb-12"
        >
          <div className="inline-flex items-center gap-2 sm:gap-3 bg-black/60 backdrop-blur-md px-3.5 sm:px-6 py-2 rounded-2xl border border-white/10 shadow-2xl">
            <span className="text-base sm:text-xl shrink-0">📍</span>
            <span className="text-white font-black text-[9.5px] sm:text-xs uppercase tracking-wider sm:tracking-[0.2em] opacity-90">
              Aberto das 9h às 17h • Sextas, Sábados, Domingos e Feriados
            </span>
          </div>
        </motion.div>

        <motion.div
          variants={itemVariants}
          className="grid grid-cols-2 gap-2 sm:gap-4 justify-center items-center px-1 sm:px-0 relative z-10 max-w-sm sm:max-w-2xl mx-auto"
        >
          {/* Linha 1 - Esquerda: Fazer Reserva */}
          <Button
            asChild
            size="lg"
            className="relative group bg-sun hover:bg-sun-light text-slate-950 text-xs sm:text-lg px-2 sm:px-6 py-4 sm:py-7 font-display font-black shadow-[0_20px_50px_rgba(234,179,8,0.3)] w-full rounded-2xl sm:rounded-3xl transition-all duration-300 hover:-translate-y-1 active:scale-95 overflow-hidden whitespace-nowrap"
          >
            <a href="#reservas" className="flex items-center justify-center gap-1 sm:gap-2">
              <Ticket className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span>Fazer Reserva</span>
              <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 group-hover:translate-x-1 transition-transform shrink-0" />
              <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out" />
            </a>
          </Button>

          {/* Linha 1 - Direita: Consultar Reserva */}
          <MotionButton 
            asChild 
            size="lg" 
            variants={itemVariants}
            animate={{ backdropFilter: "blur(12px)" }}
            className="bg-blue-800/70 hover:bg-blue-700/80 text-white border-2 border-blue-400/30 text-xs sm:text-lg px-2 sm:px-6 py-4 sm:py-7 font-display font-bold w-full rounded-2xl sm:rounded-3xl shadow-xl transition-all hover:-translate-y-1 active:scale-95 whitespace-nowrap"
          >
            <Link to="/consultar" className="flex items-center justify-center gap-1.5 sm:gap-2.5">
              <Search className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span>Consultar Reserva</span>
            </Link>
          </MotionButton>

          {/* Linha 2 - Esquerda: Se torne Associado (abaixo de Fazer Reserva) */}
          <MotionButton 
            asChild 
            size="lg" 
            variants={itemVariants}
            animate={{ backdropFilter: "blur(12px)" }}
            className="bg-emerald-800/70 hover:bg-emerald-700/80 text-white border-2 border-emerald-400/30 text-xs sm:text-lg px-2 sm:px-6 py-4 sm:py-7 font-display font-bold w-full rounded-2xl sm:rounded-3xl shadow-xl transition-all hover:-translate-y-1 active:scale-95 whitespace-nowrap"
          >
            <a href="#especiais" className="flex items-center justify-center gap-1.5 sm:gap-2.5">
              <UserPlus className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-emerald-300" />
              <span>Se torne Associado</span>
            </a>
          </MotionButton>

          {/* Linha 2 - Direita: Portal do Sócio (abaixo de Consultar Reserva) */}
          <MotionButton 
            asChild 
            size="lg" 
            variants={itemVariants}
            animate={{ backdropFilter: "blur(12px)" }}
            className="bg-teal-800/80 hover:bg-teal-700/90 text-white border-2 border-teal-400/40 text-xs sm:text-lg px-2 sm:px-6 py-4 sm:py-7 font-display font-bold w-full rounded-2xl sm:rounded-3xl shadow-xl transition-all hover:-translate-y-1 active:scale-95 whitespace-nowrap"
          >
            <Link to="/socio" className="flex items-center justify-center gap-1.5 sm:gap-2.5">
              <CreditCard className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-teal-300" />
              <span>Portal do Sócio</span>
            </Link>
          </MotionButton>
        </motion.div>

        {/* Botão rápido para o vídeo tour completo do Balneário */}
        <motion.div variants={itemVariants} className="mt-4 sm:mt-6 flex justify-center relative z-10">
          <a
            href="#video-balneario"
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/25 backdrop-blur-md text-xs sm:text-sm font-bold shadow-lg transition-all hover:scale-105 active:scale-95"
          >
            <PlayCircle className="w-4 h-4 sm:w-5 sm:h-5 text-sun shrink-0" />
            <span>Conheça o Balneário e todas as atrações em 1 vídeo</span>
          </a>
        </motion.div>
      </motion.div>

      {/* Indicadores (bolinhas) do carrossel */}
      <div className="absolute bottom-14 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-black/35 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/15">
        {HERO_SLIDES.map((slide, idx) => (
          <button
            key={slide.src}
            type="button"
            onClick={() => setCurrentSlide(idx)}
            aria-label={`Ver foto ${idx + 1}: ${slide.alt}`}
            className={`h-2 rounded-full transition-all cursor-pointer ${
              idx === currentSlide
                ? 'w-6 bg-sun shadow-sm'
                : 'w-2 bg-white/50 hover:bg-white/80'
            }`}
          />
        ))}
      </div>

      {/* Transitional Wave with improved color matching and smoothness */}
      <div className="absolute bottom-0 left-0 w-full overflow-hidden leading-none z-10">
        <svg 
          className="relative block w-[calc(150%+1.3px)] h-[70px] sm:h-[120px]" 
          viewBox="0 0 1200 120" 
          preserveAspectRatio="none"
        >
          {/* Layer 1: Soft Blur Shadow Wave */}
          <path 
            d="M321.39,56.44c58-10.79,114.16-30.13,172-41.86,82.39-16.72,168.19-17.73,250.45-.39C823.78,31,906.67,72,985.66,92.83c70.05,18.48,146.53,26.09,214.34,3V120H0V27.35A600.21,600.21,0,0,0,321.39,56.44Z" 
            className="fill-emerald-900/10 blur-xl"
          ></path>
          {/* Layer 2: Solid Base Wave */}
          <path 
            d="M321.39,56.44c58-10.79,114.16-30.13,172-41.86,82.39-16.72,168.19-17.73,250.45-.39C823.78,31,906.67,72,985.66,92.83c70.05,18.48,146.53,26.09,214.34,3V120H0V27.35A600.21,600.21,0,0,0,321.39,56.44Z" 
            className="fill-emerald-50"
          ></path>
        </svg>
      </div>
    </section>
  );
}
