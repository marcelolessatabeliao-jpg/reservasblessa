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
    <section id="planos-especiais" className="py-12 sm:py-16 bg-transparent">
      <div className="container px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12 sm:mb-16 max-w-3xl mx-auto"
        >
          <h2 className="font-display font-bold text-3xl sm:text-4xl text-foreground mb-4 leading-tight">
            Planos Especiais & <br className="hidden sm:block" /> <span className="text-sun-dark">Parcerias Estratégicas</span>
          </h2>
          <p className="text-muted-foreground text-lg">
            Temos condições exclusivas para diferentes públicos e objetivos sociais. Encontre a que melhor se adapta a você.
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
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {specialPlans.map((plan, i) => (
            <motion.div
              key={plan.title}
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", damping: 20, stiffness: 100 } }
              }}
              whileTap={{ scale: 0.97 }}
              className={`flex flex-col p-6 rounded-2xl border ${plan.color} h-full group hover:shadow-2xl transition-all duration-500 relative overflow-hidden text-left`}
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-150 transition-transform duration-700">
                <plan.icon className="h-24 w-24" />
              </div>
              
              <div className="bg-white/20 w-12 h-12 rounded-xl flex items-center justify-center mb-6 backdrop-blur-sm group-hover:rotate-12 transition-transform">
                <plan.icon className="h-6 w-6 text-current" />
              </div>
              
              <h3 className="font-display font-black text-2xl sm:text-3xl mb-1 text-current leading-tight">{plan.title}</h3>
              {!(plan as any).hideTopPrice && (
                <div className="mb-4 text-left">
                  <p className="text-current font-black text-3xl">R$ {plan.price}</p>
                  <p className="text-[10px] opacity-80 font-bold uppercase tracking-widest">{plan.priceNote}</p>
                </div>
              )}
              
              {(plan as any).hideTopPrice && (
                <div className="mb-4 text-left">
                  <p className="text-[10px] opacity-80 font-bold uppercase tracking-widest mt-2">{plan.priceNote}</p>
                </div>
              )}
              
              <p className="text-sm opacity-90 mb-6 flex-1 italic leading-relaxed font-medium">
                "{plan.description}"
              </p>
              
              <ul className="space-y-3 mb-8">
                {plan.benefits.map((b, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs font-bold opacity-95">
                    <CheckIcon className="h-4 w-4 shrink-0 mt-0.5 text-current" /> {b}
                  </li>
                ))}
              </ul>
              
              <div className="flex flex-col gap-2 w-full mt-auto">
                {plan.buttons.map((btn, bidx) => (
                  <Button key={bidx} asChild className="w-full bg-white text-foreground hover:bg-sun hover:text-foreground border-none font-black text-[10px] uppercase tracking-widest py-6 rounded-xl shadow-lg transition-all relative">
                    <a href={btn.link} target="_blank" rel="noopener noreferrer">
                      {btn.label}
                      {btn.label.includes('ANUAL') && (
                        <>
                          <span className="block text-[8px] opacity-60 mt-0.5">ou R$ {halfAnnualTotalStr} à vista</span>
                          <span className="absolute -top-2 -right-2 bg-emerald-600 text-white text-[9px] px-2 py-0.5 rounded-full shadow-md border border-white">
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
