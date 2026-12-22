import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Star, ArrowRight, PlayCircle } from 'lucide-react';

export function AboutSection() {
  return (
    <section id="sobre" className="py-8 sm:py-14 bg-transparent relative overflow-hidden">
      {/* Decorative background element */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full -mr-48 -mt-48 blur-3xl opacity-50" />
      
      <div className="container px-4 relative z-10">
        <div className="max-w-6xl mx-auto space-y-8 sm:space-y-10">
          {/* Top Full-Width Header & Intro */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="space-y-4 text-center lg:text-left"
          >
            <div className="flex justify-center lg:justify-start">
              <span className="inline-flex items-center gap-2 bg-primary/10 text-primary font-black text-[10px] uppercase tracking-[0.2em] px-4 py-1.5 rounded-full">
                <Star className="h-3 w-3 fill-primary" /> Conheça o Balneário
              </span>
            </div>
            <h2 className="font-display font-black text-3xl sm:text-4xl md:text-5xl text-foreground leading-[1.1]">
              Sobre o <span className="text-primary-dark italic">Balneário Lessa</span>
            </h2>
            <p className="text-muted-foreground text-base sm:text-lg leading-relaxed font-medium">
              Um parque aquático e balneário familiar completo em Ariquemes–RO.
              Descubra um lugar para descansar o corpo, renovar as energias e criar memórias inesquecíveis com quem você ama.
            </p>
            <div className="bg-muted/30 p-5 rounded-2xl border-l-4 border-primary/30 relative overflow-hidden text-left">
              <div className="absolute top-0 right-0 w-2 h-full bg-primary/5" />
              <p className="text-muted-foreground text-sm sm:text-base leading-relaxed italic relative z-10">
                No Balneário Lessa, cada canto é pensado para acolher. Aqui, a natureza encontra a tranquilidade, a diversão encontra o descanso e as famílias se reconectam em meio às águas, árvores, trilhas e encontros.
              </p>
            </div>
          </motion.div>

          {/* Balanced 2-Column Content: Video (Left) + Feature Cards & CTA (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Side: Vídeo Oficial "Conheça o Balneário em 1 Vídeo" */}
            <motion.div
              id="video-balneario"
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="scroll-mt-24 flex flex-col items-center lg:col-span-5"
            >
              <div className="w-full max-w-[340px] mx-auto space-y-3">
                <div className="flex items-center justify-center">
                  <span className="inline-flex items-center gap-2 bg-emerald-900 text-amber-300 font-black text-[11px] uppercase tracking-wider px-4 py-1.5 rounded-full shadow-md border border-amber-400/30">
                    <PlayCircle className="w-4 h-4 text-amber-300" /> Conheça o Balneário e Atrações em 1 Vídeo
                  </span>
                </div>

                <div className="rounded-[28px] overflow-hidden shadow-2xl border-4 border-emerald-900/20 bg-slate-950 relative w-full aspect-[9/16]">
                  <iframe
                    src="https://www.youtube.com/embed/SkGEQ1UL8Vk?rel=0&modestbranding=1&playsinline=1"
                    title="Conheça o Balneário Lessa e Atrações em 1 Vídeo"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    loading="lazy"
                    className="w-full h-full border-0"
                  />
                </div>

                <p className="text-center text-xs text-muted-foreground font-medium px-2">
                  Dê o play para fazer um tour completo pelas piscinas, cachoeiras, tirolesa, restaurante, quiosques, chalés e área kids!
                </p>
              </div>
            </motion.div>

            {/* Right Side: Feature Grid + CTA */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="flex flex-col space-y-6 lg:col-span-7"
            >

            {/* Harmonized Feature Grid - Perfectly Balanced Heights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 items-stretch">
              <div className="bg-primary/5 border border-primary/20 rounded-[28px] p-6 sm:p-7 shadow-sm flex flex-col h-full hover:shadow-md transition-all group border-b-4 border-b-primary/20">
                <h4 className="font-black text-primary flex items-center gap-2 text-xs sm:text-sm uppercase tracking-widest mb-6 group-hover:translate-x-1 transition-transform">
                  <span className="bg-primary text-white p-1.5 rounded-lg shadow-sm">✨</span> Inclusos no Day Use
                </h4>
                <motion.ul 
                  variants={{
                    hidden: { opacity: 0 },
                    show: {
                      opacity: 1,
                      transition: {
                        staggerChildren: 0.08
                      }
                    }
                  }}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true }}
                  className="space-y-3.5 flex-1"
                >
                  {[
                    { emoji: '💦', text: 'Piscinas Adulto e Infantil' },
                    { emoji: '🌊', text: 'Cachoeiras com bio-piscinas' },
                    { emoji: '🛶', text: 'Lago Natural e Área de Eventos' },
                    { emoji: '🎢', text: 'Tirolesa (acima de 12 anos)' },
                    { emoji: '⚽', text: 'Campo de Futebol e Vôlei' },
                    { emoji: '🛖', text: 'Cabanas com Redes' },
                    { emoji: '👶', text: 'Área Kids (até 5 anos)' },
                  ].map((item, idx) => (
                    <motion.li 
                      key={idx} 
                      variants={{
                        hidden: { opacity: 0, x: -10 },
                        show: { opacity: 1, x: 0 }
                      }}
                      className="flex items-start gap-3 text-sm font-bold text-primary-dark/80 group/item"
                    >
                      <span className="text-lg shrink-0 leading-none transition-all">{item.emoji}</span>
                      <span className="leading-tight pt-0.5">{item.text}</span>
                    </motion.li>
                  ))}
                </motion.ul>
              </div>

              <div className="bg-sun/10 border border-sun/20 rounded-[28px] p-6 sm:p-7 shadow-sm flex flex-col h-full hover:shadow-md transition-all group border-b-4 border-b-sun/20">
                <h4 className="font-black text-sun-dark flex items-center gap-2 text-xs sm:text-sm uppercase tracking-widest mb-6 group-hover:translate-x-1 transition-transform">
                   <span className="bg-sun text-sun-dark p-1.5 rounded-lg shadow-sm">✨</span> Pagos à Parte
                </h4>
                <motion.ul 
                  variants={{
                    hidden: { opacity: 0 },
                    show: {
                      opacity: 1,
                      transition: {
                        staggerChildren: 0.08
                      }
                    }
                  }}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true }}
                  className="space-y-3.5 flex-1"
                >
                  {[
                    { emoji: '🛖', text: 'Reserva de Quiosques' },
                    { emoji: '🍽️', text: 'Restaurante Completo' },
                    { emoji: '🫧', text: 'Futebol de Sabão' },
                    { emoji: '🏸', text: 'Beach Tênis' },
                    { emoji: '🎣', text: 'Pesca Esportiva' },
                    { emoji: '🏎️', text: 'Passeio de Quadriciclo' },
                    { emoji: '🏡', text: 'Hospedagem' },
                    { emoji: '⛺', text: 'Camping' },
                  ].map((item, idx) => (
                    <motion.li 
                      key={idx} 
                      variants={{
                        hidden: { opacity: 0, x: 10 },
                        show: { opacity: 1, x: 0 }
                      }}
                      className="flex items-start gap-3 text-sm font-bold text-sun-dark/80 group/item"
                    >
                      <span className="text-lg shrink-0 leading-none transition-all">{item.emoji}</span>
                      <span className="leading-tight pt-0.5">{item.text}</span>
                    </motion.li>
                  ))}
                </motion.ul>
              </div>
            </div>

            <div className="pt-2">
              <Button asChild size="lg" className="bg-primary hover:bg-primary-dark text-white font-display font-black text-lg h-15 rounded-2xl shadow-xl hover:shadow-2xl transition-all w-full sm:w-auto px-12 group py-4">
                <motion.a 
                  href="#reservas" 
                  whileTap={{ scale: 0.96 }}
                  className="flex items-center gap-2"
                >
                   QUERO FAZER MINHA RESERVA <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" strokeWidth={3} />
                </motion.a>
              </Button>
            </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
