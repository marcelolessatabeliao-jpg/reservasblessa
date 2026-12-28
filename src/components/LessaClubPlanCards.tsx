import { Check, Star, Shield, Zap, Info, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog';
import { getClubPlanPrices, isClub2027PricingActiveNow } from '@/lib/pricing-schedule';

const clubPrices = getClubPlanPrices();
const fmtPt = (n: number) => n.toFixed(2).replace('.', ',');

const plans = [
  {
    name: 'Lessa Club (individual)',
    price: fmtPt(clubPrices.adultMonthly),
    description: 'Acesso individual completo ao balneário com todos os benefícios de sócio.',
    features: ['Sem taxa de adesão', 'Acesso ilimitado Sex a Seg', 'Carteira Digital e Física', '5% Cashback em consumação'],
    color: 'border-primary/40 bg-primary/5',
    icon: Shield,
    popular: false,
    link: '/assinatura',
  },
  {
    name: 'Lessa Club (2 pessoas)',
    price: fmtPt(clubPrices.adultMonthly * 2),
    description: 'O plano perfeito para casais ou duplas de amigos.',
    features: ['Sem taxa de adesão', 'Tudo do plano individual', 'Benefícios para 2 pessoas', 'Descontos exclusivos'],
    color: 'border-sun bg-sun/5 shadow-xl scale-105 z-10',
    icon: Star,
    popular: true,
    link: '/assinatura',
  },
  {
    name: 'Lessa Club (3 pessoas)',
    price: fmtPt(clubPrices.adultMonthly * 3),
    description: 'Ideal para pequenas famílias ou grupos.',
    features: ['Sem taxa de adesão', 'Tudo do plano individual', 'Benefícios para 3 pessoas', 'Acesso VIP em eventos'],
    color: 'border-primary bg-primary/5 shadow-lg',
    icon: Zap,
    popular: false,
    link: '/assinatura',
  },
];

const extraPlans = [
  { name: 'Lessa Duo Club', price: fmtPt(clubPrices.adultMonthly + clubPrices.halfMonthly), desc: '1 Meia + 1 Inteira', link: '/assinatura', color: 'border-primary/20 bg-primary/5' },
  { name: 'Lessa Club (4 pessoas)', price: fmtPt(clubPrices.adultMonthly * 4), desc: 'Ideal para famílias', link: '/assinatura', color: 'border-primary/20 bg-primary/5' },
  { name: 'Lessa Club (5 pessoas)', price: fmtPt(clubPrices.adultMonthly * 5), desc: 'Grupo completo', link: '/assinatura', color: 'border-primary/20 bg-primary/5' },
];

export function LessaClubPlanCards() {
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [selectedPlanInfo, setSelectedPlanInfo] = useState<any>(null);

  const handleAssinarClick = (planName: string) => {
    const planMapping: Record<string, any> = {
      'Lessa Club (individual)': {
        type: 'Individual',
        mLink: '/assinatura',
        aLink: '/assinatura',
        mPrice: clubPrices.adultMonthly,
        aInstal: clubPrices.adultAnnualInstallment,
        aTotal: clubPrices.adultAnnualTotal
      },
      'Lessa Club (2 pessoas)': {
        type: '2 Pessoas',
        mLink: '/assinatura',
        aLink: '/assinatura',
        mPrice: Number((clubPrices.adultMonthly * 2).toFixed(2)),
        aInstal: Number((clubPrices.adultAnnualInstallment * 2).toFixed(2)),
        aTotal: Number((clubPrices.adultAnnualTotal * 2).toFixed(2))
      },
      'Lessa Club (3 pessoas)': {
        type: '3 Pessoas',
        mLink: '/assinatura',
        aLink: '/assinatura',
        mPrice: Number((clubPrices.adultMonthly * 3).toFixed(2)),
        aInstal: Number((clubPrices.adultAnnualInstallment * 3).toFixed(2)),
        aTotal: Number((clubPrices.adultAnnualTotal * 3).toFixed(2))
      },
      'Lessa Club (4 pessoas)': {
        type: '4 Pessoas',
        mLink: '/assinatura',
        aLink: '/assinatura',
        mPrice: Number((clubPrices.adultMonthly * 4).toFixed(2)),
        aInstal: Number((clubPrices.adultAnnualInstallment * 4).toFixed(2)),
        aTotal: Number((clubPrices.adultAnnualTotal * 4).toFixed(2))
      },
      'Lessa Club (5 pessoas)': {
        type: '5 Pessoas',
        mLink: '/assinatura',
        aLink: '/assinatura',
        mPrice: Number((clubPrices.adultMonthly * 5).toFixed(2)),
        aInstal: Number((clubPrices.adultAnnualInstallment * 5).toFixed(2)),
        aTotal: Number((clubPrices.adultAnnualTotal * 5).toFixed(2))
      }
    };

    const planData = planMapping[planName];
    if (planData) {
      setSelectedPlanInfo(planData);
      setIsOptionsOpen(true);
    } else {
      // Fallback for Duo or others
      const allPlans = [...plans, ...extraPlans];
      const fallback = allPlans.find(p => p.name === planName);
      if (fallback) window.open(fallback.link, '_blank');
    }
  };

  return (
    <section id="planos" className="py-12 sm:py-24 bg-transparent">
      <div className="container px-4">
        <motion.div
           initial={{ opacity: 0, y: 20 }}
           whileInView={{ opacity: 1, y: 0 }}
           viewport={{ once: true }}
           className="text-center mb-12 sm:mb-16"
        >
          <span className="inline-block bg-primary/10 text-primary font-bold text-sm px-4 py-1.5 rounded-full mb-4 uppercase tracking-wider">
            💎 Escolha seu Plano
          </span>
          <h2 className="font-display font-bold text-3xl sm:text-4xl md:text-5xl text-foreground mb-4 leading-tight text-emerald-950">
            Club Lessa: Onde sua <br className="hidden sm:block" /> felicidade acontece
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto font-medium">
            Planos pensados para todos os perfis, com benefícios exclusivos que fazem cada visita ser única.
          </p>
        </motion.div>

        <motion.div 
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
          viewport={{ once: true, margin: "-100px" }}
          className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto"
        >
          {plans.map((plan, i) => (
            <motion.div
              key={plan.name}
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", damping: 25, stiffness: 100 } }
              }}
              whileHover={{ y: -10 }}
              whileTap={{ scale: 0.96 }}
              className={`bg-card rounded-3xl border-4 p-8 flex flex-col relative transition-all duration-300 hover:shadow-2xl ${plan.color}`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-sun text-foreground font-bold text-xs px-6 py-1.5 rounded-full shadow-lg whitespace-nowrap z-20 border-2 border-sun-dark/20 uppercase tracking-tighter">
                  MAIS ESCOLHIDO ⭐
                </div>
              )}
              
              <div className="mb-6">
                <div className="bg-primary/10 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 border border-primary/20">
                  <plan.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-display font-bold text-2xl mb-2 text-emerald-950">{plan.name}</h3>
                <p className="text-muted-foreground text-sm font-medium leading-relaxed">{plan.description}</p>
              </div>

              <div className="mb-8">
                <div className="flex items-baseline gap-1">
                  <span className="text-sm font-bold text-muted-foreground">R$</span>
                  <span className="text-5xl font-display font-black text-primary">{plan.price}</span>
                  <span className="text-muted-foreground text-sm font-bold">/mês</span>
                </div>
              </div>

              <div className="space-y-4 mb-10 flex-1">
                {plan.features.map((feature, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <div className="bg-whatsapp/10 p-1 rounded-full mt-0.5 border border-whatsapp/20">
                       <Check className="h-3 w-3 text-whatsapp shrink-0" />
                    </div>
                    <span className="text-sm text-foreground/80 font-medium">{feature}</span>
                  </div>
                ))}
              </div>

              <Button 
                className={`w-full py-7 rounded-xl font-display font-black text-base transition-all shadow-lg group ${plan.popular ? 'bg-sun hover:bg-sun-dark text-foreground' : 'bg-primary hover:bg-primary-dark text-white'}`}
                onClick={() => handleAssinarClick(plan.name)}
              >
                 ASSINAR AGORA <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </Button>
            </motion.div>
          ))}
        </motion.div>

        <div className="mt-16 bg-white/30 backdrop-blur-sm p-8 sm:p-12 rounded-[40px] border-2 border-primary/10 shadow-sm">
          <h3 className="text-center font-display font-bold text-3xl mb-12 text-emerald-950">Outras Opções de Planos</h3>
          <div className="flex flex-wrap justify-center gap-6">
            {extraPlans.map((plan, i) => (
              <motion.div 
                key={plan.name}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                whileHover={{ y: -5, scale: 1.02, boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)' }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className={`w-full sm:w-[240px] rounded-2xl border-2 p-6 flex flex-col items-center text-center transition-all duration-300 hover:border-primary/50 shadow-sm ${plan.color}`}
              >
                <div className="bg-primary/10 w-12 h-12 rounded-xl flex items-center justify-center mb-4 border border-primary/10">
                  <Star className="h-5 w-5 text-primary" />
                </div>
                <h4 className="font-bold text-lg mb-1 text-emerald-950">{plan.name}</h4>
                <div className="text-primary font-black text-2xl mb-2">
                   R$ {plan.price}
                   <span className="text-xs text-muted-foreground font-bold ml-1">/mês</span>
                </div>
                <p className="text-xs text-muted-foreground mb-6 min-h-[32px] flex items-center justify-center italic font-medium">{plan.desc}</p>
                <Button 
                  variant="outline" 
                  size="lg" 
                  className="w-full rounded-xl font-black border-primary text-primary hover:bg-primary hover:text-white transition-all uppercase text-xs tracking-tight shadow-sm"
                  onClick={() => handleAssinarClick(plan.name)}
                >
                  Assinar
                </Button>
              </motion.div>
            ))}
          </div>
        </div>

      </div>

      <Dialog open={isOptionsOpen} onOpenChange={setIsOptionsOpen}>
        <DialogContent className="w-[calc(100vw-32px)] max-w-md rounded-[2.5rem] p-6 border-sun/20 shadow-2xl bg-white outline-none">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-primary text-center mb-2 uppercase tracking-tighter">
              Escolha sua modalidade
            </DialogTitle>
            <p className="text-center text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-4">Plano {selectedPlanInfo?.type}</p>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Anual */}
            <div 
              className="bg-gradient-to-br from-[#bf953f]/10 via-[#fcf6ba]/20 to-[#aa771c]/10 border-2 border-[#bf953f]/30 p-6 rounded-3xl relative overflow-hidden shadow-sm"
            >
               <div className="absolute top-0 right-0 bg-[#bf953f] text-[#332200] text-[9px] font-black px-4 py-1.5 rounded-bl-2xl uppercase tracking-widest shadow-md">
                 10% OFF
               </div>
               <h4 className="text-[#5c3c00] font-black text-xs uppercase mb-3 flex items-center gap-2">
                 👑 PLANO ANUAL PREMIUM
               </h4>
               <div className="mb-4">
                 <p className="text-[#332200] font-black text-3xl mb-1">
                   12x de R$ {selectedPlanInfo?.aInstal?.toFixed(2).replace('.', ',')}
                 </p>
                 <p className="text-[10px] text-[#5c3c00] font-bold opacity-70">
                   (ou R$ {selectedPlanInfo?.aTotal?.toFixed(2).replace('.', ',')} no cartão)
                 </p>
               </div>
               {!isClub2027PricingActiveNow() && (
                 <div className="bg-amber-100/90 border border-amber-300/80 rounded-xl p-2.5 mb-4 text-[10px] font-bold text-amber-950 leading-relaxed">
                   🔒 <strong>Garanta o preço atual:</strong> Assinando o Plano Anual parcelado em até 12x no cartão, você assegura a tarifa de 2026. Novos valores entrarão em vigência a partir de 2027!
                 </div>
               )}
               <Button asChild className="w-full bg-gradient-to-r from-[#bf953f] to-[#aa771c] hover:from-[#aa771c] hover:to-[#bf953f] text-[#332200] font-black rounded-2xl h-12 shadow-lg shadow-gold/20 uppercase text-xs tracking-wider border border-white/20">
                 <a href={selectedPlanInfo?.aLink} target="_blank" rel="noopener noreferrer">ADERIR ANUAL</a>
               </Button>
            </div>

            {/* Mensal */}
            <div 
              className="bg-emerald-50/50 border-2 border-emerald-500/20 p-6 rounded-3xl shadow-sm"
            >
               <h4 className="text-emerald-900 font-black text-xs uppercase mb-3 flex items-center gap-2">
                 📅 PLANO MENSAL
               </h4>
               <div className="mb-5">
                 <p className="text-emerald-700 font-black text-3xl mb-1">
                   R$ {selectedPlanInfo?.mPrice?.toFixed(2).replace('.', ',')} / mês
                 </p>
                 <p className="text-[10px] text-emerald-600 font-bold opacity-70">
                   Assinatura recorrente mensal
                 </p>
               </div>
               <Button asChild className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl h-12 uppercase text-xs tracking-wider shadow-md">
                 <a href={selectedPlanInfo?.mLink} target="_blank" rel="noopener noreferrer">ADERIR MENSAL</a>
               </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
