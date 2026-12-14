import { motion } from 'framer-motion';
import { Briefcase, GraduationCap, Users, Info, Handshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getClubPlanPrices } from '@/lib/pricing-schedule';

const clubPrices = getClubPlanPrices();
const halfMonthlyStr = clubPrices.halfMonthly.toFixed(2).replace('.', ',');
const halfAnnualInstStr = clubPrices.halfAnnualInstallment.toFixed(2).replace('.', ',');
const halfAnnualTotalStr = clubPrices.halfAnnualTotal.toFixed(2).replace('.', ',');

const specialPlans = [
  {
    title: 'Lessa Parceiro',
    icon: Handshake,
    description: 'Parcerias que fortalecem! Benefícios exclusivos para empresas parceiras e seus colaboradores.',
    benefits: ['Acesso com desconto especial', '5% Cashback em serviços', 'Sem taxa de adesão', 'Carteirinha digital/física'],
    buttons: [{ label: 'CONSULTAR', link: 'https://wa.me/5569999144358?text=Olá!%20Gostaria%20de%20saber%20mais%20sobre%20o%20Plano%20Lessa%20Parceiro.' }],
    price: halfMonthlyStr,
    priceNote: '/POR COLABORADOR',
    color: 'bg-[#1d63ed] text-white border-blue-400/30 shadow-blue-500/20',
  },
  {
    title: 'Lessa Professor Pass',
    icon: GraduationCap,
    description: 'Valorizando quem educa! Acesso ilimitado e lazer garantido.',
    benefits: ['Acesso livre em dias de funcionamento', '5% Cashback em serviços', 'Sem taxa de adesão', 'Carteira digital/física'],
    buttons: [
      { label: `MENSAL - R$ ${halfMonthlyStr}`, link: '/assinatura' }, 
      { label: `ANUAL - 12x ${halfAnnualInstStr}/mês`, link: '/assinatura' }
    ],
    price: halfMonthlyStr,
    priceNote: 'Plano anual, mensal ou meia-entrada no Day Use',
    color: 'bg-green-600 text-white border-green-400 shadow-green-200/50',
    hideTopPrice: true
  },
  {
    title: 'Lessa Student Pass',
    icon: GraduationCap,
    description: 'Estudantes têm lugar garantido com o melhor custo-benefício.',
    benefits: ['Acesso livre em dias de funcionamento', '5% Cashback em serviços', 'Sem taxa de adesão', 'Carteira digital/física'],
    buttons: [
      { label: `MENSAL - R$ ${halfMonthlyStr}`, link: '/assinatura' }, 
      { label: `ANUAL - 12x ${halfAnnualInstStr}/mês`, link: '/assinatura' }
    ],
    price: halfMonthlyStr,
    priceNote: 'Plano anual, mensal ou meia-entrada no Day Use',
    color: 'bg-sun text-foreground border-sun-dark/20 shadow-sun/30',
    hideTopPrice: true
  },
  {
    title: 'Lessa Servidor Pass',
    icon: Users,
    description: 'Reconhecimento àqueles que servem à sociedade.',
    benefits: ['Acesso livre em dias de funcionamento', '5% Cashback em serviços', 'Sem taxa de adesão', 'Carteira digital/física'],
    buttons: [
      { label: `MENSAL - R$ ${halfMonthlyStr}`, link: '/assinatura' }, 
      { label: `ANUAL - 12x ${halfAnnualInstStr}/mês`, link: '/assinatura' }
    ],
    price: halfMonthlyStr,
    priceNote: 'Plano anual, mensal ou meia-entrada no Day Use',
    color: 'bg-primary text-white border-primary-light shadow-primary/20',
    hideTopPrice: true
  },
];

export function SpecialPlansCards() {
  return (
    <section id="planos-especiais" className="py-8 sm:py-12 bg-transparent">
      <div className="container px-3 sm:px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-6 sm:mb-10 max-w-3xl mx-auto"
        >
          <h2 className="font-display font-bold text-2xl sm:text-4xl text-foreground mb-2 leading-tight">
            Planos Especiais & <span className="text-sun-dark">Parcerias Estratégicas</span>
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base">
            Condições exclusivas para diferentes públicos e objetivos sociais.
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
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
        >
          {specialPlans.map((plan) => (
            <motion.div
              key={plan.title}
              variants={{
                hidden: { opacity: 0, y: 20 },
                show: { opacity: 1, y: 0, transition: { type: "spring", damping: 20, stiffness: 100 } }
              }}
              whileTap={{ scale: 0.98 }}
              className={`flex flex-col p-4 rounded-2xl border ${plan.color} h-full group hover:shadow-xl transition-all duration-300 relative overflow-hidden text-left`}
            >
              <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:scale-125 transition-transform duration-500">
                <plan.icon className="h-16 w-16" />
              </div>

              <div className="flex items-center gap-2.5 mb-2.5">
                <div className="bg-white/20 w-9 h-9 rounded-lg flex items-center justify-center shrink-0 backdrop-blur-sm">
                  <plan.icon className="h-4 w-4 text-current" />
                </div>
                <h3 className="font-display font-black text-lg sm:text-xl text-current leading-tight">{plan.title}</h3>
              </div>

              {!(plan as any).hideTopPrice ? (
                <div className="mb-2 text-left flex items-baseline gap-1.5">
                  <p className="text-current font-black text-2xl">R$ {plan.price}</p>
                  <p className="text-[9px] opacity-85 font-bold uppercase tracking-wider">{plan.priceNote}</p>
                </div>
              ) : (
                <p className="text-[9px] opacity-85 font-bold uppercase tracking-wider mb-2">{plan.priceNote}</p>
              )}

              <p className="text-xs opacity-90 mb-3 italic leading-snug font-medium">
                "{plan.description}"
              </p>

              <ul className="space-y-1.5 mb-4">
                {plan.benefits.map((b, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 text-[11px] font-bold opacity-95 leading-snug">
                    <CheckIcon className="h-3.5 w-3.5 shrink-0 mt-0.5 text-current" /> {b}
                  </li>
                ))}
              </ul>

              <div className="flex flex-col gap-1.5 w-full mt-auto">
                {plan.buttons.map((btn, bidx) => (
                  <Button key={bidx} asChild className="w-full bg-white text-foreground hover:bg-sun hover:text-foreground border-none font-black text-[10px] uppercase tracking-wider h-auto py-2.5 px-3 rounded-xl shadow-md transition-all relative">
                    <a href={btn.link} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center leading-tight">
                      <span>{btn.label}</span>
                      {btn.label.includes('ANUAL') && (
                        <>
                          <span className="block text-[8px] opacity-65 mt-0.5">ou R$ {halfAnnualTotalStr} à vista</span>
                          <span className="absolute -top-2 -right-1.5 bg-emerald-600 text-white text-[8px] px-1.5 py-0.5 rounded-full shadow-md border border-white">
                            -10% OFF
                          </span>
                        </>
                      )}
                    </a>
                  </Button>
                ))}
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function CheckIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
    </svg>
  );
}
