import { motion } from 'framer-motion';
import { Star, Quote, User } from 'lucide-react';

const testimonials = [
  {
    name: 'Ana Paula Santos',
    role: 'Passeio em Família',
    content: 'Experiência maravilhosa! O lugar é lindo, super bem cuidado e as crianças se divertiram muito nas piscinas e na tirolesa. Com certeza voltaremos mais vezes!',
    rating: 5,
    avatar: <img src="/images/ana-paula.jpg" alt="Ana Paula Santos" className="w-full h-full object-cover rounded-full" />,
  },
  {
    name: 'Carlos Eduardo',
    role: 'Sócio Lessa Gold',
    content: 'Ser sócio foi a melhor decisão. Economizamos muito nas visitas semanais e o atendimento prioritário nos quiosques faz toda a diferença nos domingos.',
    rating: 5,
    avatar: <img src="/images/carlos-eduardo.jpg" alt="Carlos Eduardo" className="w-full h-full object-cover rounded-full" />,
  },
  {
    name: 'Mariana Lima',
    role: 'Day Use de Domingo',
    content: 'O balneário é perfeito para quem busca contato com a natureza sem abrir mão de estrutura. A comida do restaurante é deliciosa e o ambiente é muito familiar.',
    rating: 4,
    avatar: <img src="/images/mariana-lima.jpg" alt="Mariana Lima" className="w-full h-full object-cover rounded-full" />,
  },
  {
    name: 'Ricardo Oliveira',
    role: 'Day Use em Família',
    content: 'O balneário superou nossas expectativas! A natureza é exuberante, as piscinas são ótimas e o espaço acolhe muito bem toda a família. Valeu cada centavo!',
    rating: 5,
    avatar: <img src="/images/ricardo-oliveira.jpg" alt="Ricardo Oliveira" className="w-full h-full object-cover rounded-full" />,
  },
];

export function TestimonialsSection() {
  return (
    <section id="feedbacks" className="py-8 sm:py-12 bg-transparent overflow-hidden">
      <div className="container px-4">
        <motion.div
           initial={{ opacity: 0, y: 20 }}
           whileInView={{ opacity: 1, y: 0 }}
           viewport={{ once: true }}
           className="text-center mb-6 sm:mb-10"
        >
          <span className="inline-block bg-sun/20 text-foreground font-bold text-xs sm:text-sm px-3.5 py-1 rounded-full mb-2.5">
            💬 Histórias Reais
          </span>
          <h2 className="font-display font-bold text-2xl sm:text-4xl text-foreground leading-tight">
            O que nossos visitantes têm a dizer
          </h2>
          <p className="text-[11px] text-muted-foreground mt-1 md:hidden">
            Deslize para o lado para ver mais avaliações →
          </p>
        </motion.div>

        <motion.div 
          variants={{
            hidden: { opacity: 0 },
            show: {
              opacity: 1,
              transition: {
                staggerChildren: 0.05
              }
            }
          }}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-100px" }}
          className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-3 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5 md:overflow-visible"
        >
          {testimonials.map((t, i) => (
            <motion.div
              key={i}
              variants={{
                hidden: { opacity: 0, y: 20 },
                show: { opacity: 1, y: 0 }
              }}
              whileTap={{ scale: 0.98 }}
              className="min-w-[260px] max-w-[280px] sm:min-w-[290px] md:min-w-0 md:max-w-none snap-start shrink-0 bg-muted/30 p-5 sm:p-6 rounded-2xl border border-muted-foreground/10 hover:border-primary/30 transition-all duration-300 relative group text-left flex flex-col"
            >
              <Quote className="absolute top-4 right-4 h-6 w-6 text-primary/10 group-hover:text-primary/20 transition-colors" />
              
              <div className="flex items-center gap-1 mb-3">
                {[...Array(5)].map((_, idx) => (
                  <Star 
                    key={idx} 
                    className={`h-3.5 w-3.5 ${idx < t.rating ? 'fill-sun text-sun' : 'text-muted-foreground'}`} 
                  />
                ))}
              </div>

              <p className="text-foreground/80 text-xs sm:text-sm leading-relaxed italic mb-5 flex-1">
                "{t.content}"
              </p>

              <div className="flex items-center gap-3 mt-auto">
                <div className="bg-white w-10 h-10 rounded-full flex items-center justify-center border-2 border-primary/20 shadow-sm text-primary shrink-0">
                  {t.avatar}
                </div>
                <div>
                  <p className="font-display font-bold text-sm leading-none mb-1">{t.name}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{t.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
