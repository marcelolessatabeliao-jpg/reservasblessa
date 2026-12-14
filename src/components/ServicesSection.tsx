import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';

const services = [
  {
    title: 'Quiosques',
    description: 'Grelha, churrasqueira, mesas e cadeiras. Opções com tomada e pia, ou na área privilegiada da cachoeira.',
    price: 'A partir de R$ 75,00',
    image: '/images/IMG_2226.jpg',
    badge: 'SOB RESERVA',
  },
  {
    title: 'Passeio de Quadriciclo',
    description: 'Aventura e adrenalina em trilhas ecológicas na natureza com passeios guiados de 40 minutos. Opções individual e dupla.',
    price: 'A partir de R$ 135,00',
    image: '/images/quadriciclo.jpg',
    badge: 'SOB RESERVA',
  },
  {
    title: 'Chalés',
    description: 'Hospedagem em chalés cercados pela natureza com entradas no balneário e café da manhã inclusos!',
    price: 'A partir de R$ 200,00',
    image: '/images/chale-novo.jpg',
    badge: 'NOVIDADE',
  },
  {
    title: 'Balde Maluco',
    description: 'Ducha gigante e refrescante para a criançada e adultos se divertirem na piscina infantil.',
    price: 'Incluso no Day Use',
    image: '/images/IMG_2068.mov_snapshot_00.01.342.jpg',
    badge: 'NOVIDADE',
    noButton: true,
  },
  {
    title: 'Piscinas',
    description: 'Piscinas para adultos e crianças em ambiente seguro e refrescante.',
    price: 'Incluso no Day Use',
    image: '/images/service-3.webp',
    noButton: true,
  },
  {
    title: 'Novo Toboágua',
    description: 'Muita adrenalina e diversão com o nosso novo toboágua em espiral para toda a família!',
    price: 'Incluso no Day Use',
    image: '/images/IMG_2228.jpg',
    badge: 'NOVIDADE',
    noButton: true,
  },
  {
    title: 'Cachoeiras',
    description: 'Cachoeiras com bio-piscinas naturais para um contato direto com a natureza.',
    price: 'Incluso no Day Use',
    image: '/images/cachoeira-nova-larga.jpg',
    noButton: true,
  },
  {
    title: 'Futebol de Sabão',
    description: 'Diversão garantida para grupos por 30 minutos! Mínimo de 6 pessoas por partida.',
    price: 'R$ 10,00/pessoa (30 min)',
    image: '/images/futebol-sabao-novo.jpg',
    noButton: true,
  },
  {
    title: 'Pesca Esportiva',
    description: 'Pesca no lago do balneário. Diversão para todas as idades.',
    price: 'R$ 20,00 por pessoa',
    image: '/images/pesca.jpg',
  },
  {
    title: 'Eventos & Grupos',
    description: 'Espaço amplo junto à natureza ideal para encontros, confraternizações, eventos familiares e excursões.',
    price: 'Consulte condições',
    image: '/images/cachoeira-nova.jpg',
  },
  {
    title: 'Tirolesa',
    description: 'Aventura radical sobre as águas! Disponível para maiores de 12 anos.',
    price: 'Incluso no Day Use',
    image: '/images/tirolesa.jpg',
    noButton: true,
  },
  {
    title: 'Restaurante',
    description: 'Pratos caseiros e lanches para toda a família. Sabor da roça com qualidade.',
    price: 'Consumo à parte',
    image: '/images/restaurante.jpg',
    noButton: true,
  },
];

export function ServicesSection() {
  return (
    <section id="servicos" className="py-8 sm:py-12 bg-transparent">
      <div className="container px-3 sm:px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-5 sm:mb-8"
        >
          <h2 className="font-display font-bold text-2xl sm:text-3xl md:text-4xl text-foreground">
            Experiências para toda a família
          </h2>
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
          className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-5 max-w-6xl mx-auto"
        >
          {services.map((service) => (
            <motion.div
              key={service.title}
              variants={{
                hidden: { opacity: 0, y: 20 },
                show: { opacity: 1, y: 0, transition: { type: "spring", damping: 20, stiffness: 100 } }
              }}
              whileTap={{ scale: 0.97 }}
              className="bg-card rounded-xl border shadow-card hover:shadow-elevated transition-shadow group overflow-hidden flex flex-col h-full"
            >
              <div className="h-28 sm:h-44 overflow-hidden relative shrink-0">
                {service.badge && (
                  <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10">
                    <div className="bg-sun text-foreground font-black text-[8px] sm:text-[9px] px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg shadow-lg transform rotate-2 border border-white/40 whitespace-nowrap uppercase tracking-tight">
                      {service.badge}
                    </div>
                  </div>
                )}
                <img
                  src={service.image}
                  alt={service.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
              </div>
              <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display font-bold text-xs sm:text-base mb-1 leading-tight">{service.title}</h3>
                  <p className="text-[11px] sm:text-sm text-muted-foreground mb-2.5 sm:mb-3 leading-snug line-clamp-3">{service.description}</p>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mt-auto pt-2 border-t border-border/30">
                  <span className="text-primary font-black text-[11px] sm:text-sm leading-tight">{service.price}</span>
                  {!(service as any).noButton && (
                    <Button 
                      asChild={(service as any).link ? true : false}
                      size="sm" 
                      className="bg-primary hover:bg-primary/90 text-primary-foreground font-display font-bold text-[11px] sm:text-xs h-7 sm:h-8 px-2.5 sm:px-3 w-full sm:w-auto shrink-0 cursor-pointer shadow-sm"
                      onClick={() => {
                        if (!(service as any).link) {
                          let tab = 'entrada';
                          if (service.title === 'Quiosques') tab = 'quiosques';
                          if (service.title.toLowerCase().includes('quadriciclo')) tab = 'quads';
                          if (service.title === 'Chalés') tab = 'hospedagem';
                          if (service.title === 'Pesca Esportiva') tab = 'pesca';
                          
                          window.dispatchEvent(new CustomEvent('changeBookingTab', { detail: tab }));
                        }
                      }}
                    >
                      {(service as any).link ? (
                        <a href={(service as any).link} target="_blank" rel="noopener noreferrer">
                          Pré-reservar
                        </a>
                      ) : (
                        <span>Reservar</span>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
