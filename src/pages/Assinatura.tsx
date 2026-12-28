import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  ArrowLeft,
  Sparkles, 
  Phone, 
  HelpCircle,
  ChevronDown,
  CreditCard,
  QrCode
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PricingComparisonSection } from '@/components/PricingComparisonSection';
import { PlanosAdesaoSection } from '@/pages/PlanosAdesao';
import logo from '@/assets/logo.png';
import { formatCurrency, WHATSAPP_NUMBER } from '@/lib/booking-types';
import { getClubPlanPrices, isClub2027PricingActiveNow } from '@/lib/pricing-schedule';

export default function Assinatura() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  const toggleFaq = (index: number) => {
    setOpenFaq(prev => prev === index ? null : index);
  };

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Olá! Gostaria de mais informações sobre a Assinatura do Lessa Club (Plano Anual em 12x).')}`;

  const is2027 = isClub2027PricingActiveNow();
  const clubPrices = getClubPlanPrices();

  const faqItems = [
    {
      q: 'Como funciona o parcelamento em até 12x no cartão?',
      a: 'O valor total do Plano Anual pode ser parcelado em até 12 parcelas mensais diretamente no seu cartão de crédito, com débito automático mês a mês. Isso permite que você e sua família desfrutem de acesso livre durante 365 dias pagando uma mensalidade fixa e muito baixa.'
    },
    ...(!is2027 ? [{
      q: 'Por que garantir o preço atual antes de 2027?',
      a: 'O Balneário Lessa está passando por ampliações contínuas de estrutura e novos atrativos. Os novos valores reajustados de mensalidade e Day Use entrarão em vigência a partir de 2027. Assinando agora o Plano Anual, você congela e garante o valor promocional de 2026 durante todo o seu contrato!'
    }] : []),
    {
      q: 'Crianças, Idosos e PCD/TEA precisam pagar assinatura?',
      a: 'Não! No Balneário Lessa, crianças de até 11 anos, idosos com 60 anos ou mais e pessoas com deficiência (PCD & TEA) possuem ACESSO LIVRE e GRATUITO. Eles não precisam de assinatura e entram gratuitamente acompanhando o titular sócio.'
    },
    {
      q: 'Quem tem direito ao Lessa Pass com 10% de desconto?',
      a: `Professores, Servidores Públicos e Estudantes têm direito ao Lessa Pass com 10% de desconto (a partir de apenas ${formatCurrency(clubPrices.halfAnnualInstallment)}/mês no plano anual). Basta comprovar o vínculo na hora do cadastro ou envio da documentação.`
    },
    {
      q: 'Como acesso o balneário após assinar?',
      a: 'Após a contratação online, você recebe sua Carteirinha Digital de Sócio no WhatsApp e por e-mail com QR Code exclusivo. Ao chegar na bilheteria, basta apresentar sua carteirinha digital no celular e seu documento para entrada imediata e prioritária.'
    },
    {
      q: 'Posso levar convidados que não são sócios?',
      a: 'Sim! Como benefício exclusivo do Sócio Lessa Club, seus convidados que forem ao balneário com você pagam apenas MEIA-ENTRADA no Day Use!'
    },
    {
      q: 'O que NÃO faz parte da assinatura (serviços pagos à parte)?',
      a: 'A assinatura do Lessa Club garante acesso livre e ilimitado à entrada do balneário, piscinas naturais, áreas de banho e estrutura geral de lazer. Não estão inclusos e são contratados à parte: consumo no Restaurante e lanchonete (refeições, porções e bebidas), locação/reserva de Quiosques privativos com churrasqueira e atividades opcionais como Futebol de Sabão, Beach Tênis e Pesca Esportiva. Como sócio, você ainda aproveita descontos e cashback exclusivo em consumos!'
    }
  ];

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-clip bg-gradient-to-br from-emerald-100/80 via-emerald-50 to-teal-100/80 md:bg-fixed text-foreground font-body selection:bg-emerald-200">
      {/* 1 & 2. STICKY HEADER COM ANNOUNCEMENT BAR E NAVBAR UNIFICADAS */}
      <div className="sticky top-0 z-40 shadow-md">
        {/* TOP ANNOUNCEMENT BAR (oculto automaticamente em 2027) */}
        {!is2027 && (
          <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-950 text-emerald-100 text-[11px] sm:text-xs py-2 px-3 text-center font-bold border-b border-emerald-800/60">
            <div className="container mx-auto flex items-center justify-center gap-2 flex-wrap">
              <span className="bg-amber-400 text-emerald-950 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                Tabela 2026
              </span>
              <span>
                Garanta agora o <strong>PLANO ANUAL com preço de 2026 por mais 1 ano em até 12x sem juros no Cartão com 10% de desconto</strong>. Novos valores entrarão em vigência a partir de <strong>2027</strong> para os planos mensais.
              </span>
            </div>
          </div>
        )}

        {/* NAVBAR */}
        <header className="bg-primary/95 backdrop-blur-md border-b border-primary-foreground/10">
          <div className="container mx-auto px-3 sm:px-4 h-16 sm:h-20 flex items-center justify-between gap-2">
            <a href="/" className="flex items-center gap-2 sm:gap-3 shrink-0">
              <img src={logo} alt="Balneário Lessa" className="h-8 sm:h-12 w-auto drop-shadow-sm" />
              <div>
                <span className="font-display font-black text-lg sm:text-2xl text-white block leading-none tracking-wide">
                  Lessa Club
                </span>
                <span className="hidden sm:block text-[9px] sm:text-[10px] uppercase font-black tracking-widest text-amber-300 mt-1">
                  Clube de Vantagens & Sócios
                </span>
              </div>
            </a>

            <div className="flex items-center gap-2">
              <Link to="/">
                <Button
                  size="sm"
                  variant="ghost"
                  className="bg-white/15 hover:bg-white/25 text-white hover:text-white border border-white/25 font-bold text-xs sm:text-sm rounded-xl h-9 px-2.5 sm:px-3.5"
                >
                  <ArrowLeft className="w-4 h-4 mr-1 sm:mr-1.5 shrink-0" />
                  <span>Voltar</span>
                </Button>
              </Link>
              <Link to="/socio">
                <Button
                  size="sm"
                  className="bg-amber-400 hover:bg-amber-300 text-emerald-950 font-black text-xs sm:text-sm rounded-xl shadow h-9 px-3 sm:px-4"
                >
                  <CreditCard className="w-4 h-4 mr-1 sm:mr-1.5 shrink-0" />
                  <span className="hidden sm:inline">Área do Sócio / Carteirinha</span>
                  <span className="sm:hidden">Área do Sócio</span>
                </Button>
              </Link>
            </div>
          </div>
        </header>
      </div>

      {/* 3. VITRINE DE CARDS DE PLANOS COM FLUXO (PLANO -> CADASTRO -> TERMOS -> PAGAMENTO) */}
      <div id="vitrine-planos" className="pt-4">
        <PlanosAdesaoSection embedded />
      </div>

      {/* 5. VANTAGENS EXCLUSIVAS DO ASSINANTE (O QUE VOCÊ GANHA SENDO SÓCIO LESSA) */}
      <section className="py-14 sm:py-20 bg-white/80 backdrop-blur-sm border-t border-emerald-900/10">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center mb-12 space-y-3">
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              Vantagens do Clube
            </span>
            <h2 className="font-display font-black text-2xl sm:text-4xl text-emerald-950">
              O que você ganha sendo Sócio Lessa?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
            {[
              {
                icon: '🏊‍♂️',
                title: 'Acesso Ilimitado o Ano Todo',
                desc: 'Venha quando quiser nas sextas, sábados, domingos e feriados sem pagar ingressos avulsos.'
              },
              {
                icon: '🎟️',
                title: 'Convidado paga Meia-Entrada',
                desc: 'Traga um amigo ou parente com você: o convidado do sócio tem direito a meia-entrada no Day Use.'
              },
              {
                icon: '💳',
                title: 'Parcelamento em até 12x',
                desc: 'Contrate o Plano Anual no cartão de crédito em até 12 parcelas que cabem com folga no orçamento.'
              },
              {
                icon: '🍽️',
                title: 'Cashback e Descontos',
                desc: 'Tenha 5% a 10% de cashback e benefícios exclusivos de consumação em nosso restaurante caseiro.'
              },
              {
                icon: '📱',
                title: 'Carteirinha Digital Instantânea',
                desc: 'Acesse direto pelo seu smartphone com QR Code de entrada rápida e prioritária na portaria.'
              },
              {
                icon: is2027 ? '💳' : '🔒',
                title: is2027 ? '10% OFF no Plano Anual' : 'Preço Congelado até 2027',
                desc: is2027
                  ? 'Assine o Plano Anual com 10% de desconto e parcele em até 12x sem juros no cartão de crédito.'
                  : 'Fique protegido de todos os reajustes de tarifa que entrarão em vigor no próximo ano.'
              },
            ].map((v, i) => (
              <div key={i} className="p-6 rounded-3xl bg-[#f7faf8] border border-emerald-900/10 hover:border-emerald-600/30 transition-all hover:shadow-md">
                <span className="text-3xl block mb-3">{v.icon}</span>
                <h3 className="font-display font-black text-lg text-emerald-950 mb-1.5">{v.title}</h3>
                <p className="text-xs sm:text-sm text-muted-foreground font-medium leading-relaxed">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. POR QUE SER SÓCIO LESSA (EXATAMENTE COMO NO SITE DE RESERVAS) */}
      <PricingComparisonSection />

      {/* 9. FAQ / DÚVIDAS FREQUENTES */}
      <section id="faq" className="py-14 sm:py-20 bg-[#f7faf8]">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="text-center mb-10 space-y-3">
            <HelpCircle className="w-8 h-8 text-emerald-700 mx-auto" />
            <h2 className="font-display font-black text-2xl sm:text-4xl text-emerald-950">
              Perguntas Frequentes sobre a Assinatura
            </h2>
            <p className="text-muted-foreground text-sm font-medium">
              Tudo o que você precisa saber antes de assinar.
            </p>
          </div>

          <div className="space-y-3">
            {faqItems.map((item, i) => (
              <div 
                key={i} 
                className="bg-white rounded-2xl border border-emerald-900/10 overflow-hidden shadow-sm transition-all"
              >
                <button
                  onClick={() => toggleFaq(i)}
                  className="w-full p-4 sm:p-5 text-left font-bold text-sm sm:text-base text-emerald-950 flex items-center justify-between gap-4"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-emerald-700 shrink-0 transition-transform duration-200 ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && (
                  <div className="px-4 pb-5 sm:px-5 sm:pb-6 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed border-t border-emerald-900/5 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. FINAL CTA SECTION */}
      <section className="py-12 sm:py-16 bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white relative overflow-hidden">
        <div className="container mx-auto px-4 text-center max-w-2xl space-y-4 relative z-10">
          {!isClub2027PricingActiveNow() ? (
            <>
              <span className="bg-amber-400 text-emerald-950 text-[11px] font-black uppercase px-3 py-1 rounded-full tracking-wider inline-block shadow-xs">
                Não Perca o Prazo
              </span>
              <h2 className="font-display font-black text-2xl sm:text-3xl text-white leading-snug">
                Garanta agora o Preço de 2026 em até 12x no Cartão
              </h2>
              <p className="text-emerald-100/90 text-xs sm:text-sm font-medium max-w-lg mx-auto leading-relaxed">
                Novos valores entrarão em vigência a partir de 2027. Assine hoje mesmo e tenha o melhor balneário de Rondônia à disposição da sua família o ano todo.
              </p>
            </>
          ) : (
            <>
              <span className="bg-amber-400 text-emerald-950 text-[11px] font-black uppercase px-3 py-1 rounded-full tracking-wider inline-block shadow-xs">
                Clube de Vantagens
              </span>
              <h2 className="font-display font-black text-2xl sm:text-3xl text-white leading-snug">
                Assine o Plano Anual com 10% OFF em até 12x sem juros
              </h2>
              <p className="text-emerald-100/90 text-xs sm:text-sm font-medium max-w-lg mx-auto leading-relaxed">
                Assine hoje mesmo e tenha o melhor balneário de Rondônia à disposição da sua família o ano todo com 5% de Cashback.
              </p>
            </>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              size="lg"
              onClick={() => {
                const el = document.getElementById('simulador') || document.getElementById('vitrine-planos');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                } else {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="w-full sm:w-auto bg-amber-400 hover:bg-amber-300 text-emerald-950 font-black text-base h-14 px-8 rounded-2xl shadow-xl transition-all cursor-pointer"
            >
              SIMULAR MINHA FAMÍLIA AGORA
            </Button>
            <Button
              asChild
              size="lg"
              className="w-full sm:w-auto bg-[#25D366] hover:bg-[#20ba5a] text-emerald-950 font-black text-base h-14 px-8 rounded-2xl shadow-xl border-none transition-all"
            >
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                <Phone className="w-5 h-5 fill-emerald-950 text-emerald-950" /> Atendimento no WhatsApp
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* 11. FOOTER */}
      <footer className="bg-emerald-950 text-emerald-100/60 py-8 border-t border-emerald-900 text-xs">
        <div className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <img src={logo} alt="Balneário Lessa" className="h-8 w-auto opacity-80" />
            <span className="font-bold text-white">Balneário Família Lessa</span>
          </div>
          <p>
            Via Araras, Setor 09 – Ariquemes/RO • Aberto Sex a Dom e Feriados das 9h às 17h
          </p>
          <div className="flex items-center gap-4">
            <a href="https://balneariolessa.com.br/" className="hover:text-white transition-colors underline">
              Site de Reservas
            </a>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors underline">
              Fale Conosco
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
