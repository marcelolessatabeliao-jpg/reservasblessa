import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  Flame,
  Home,
  KeyRound,
  MapPin,
  MessageCircle,
  Ruler,
  Sofa,
  Sparkles,
  TrendingUp,
  ZoomIn,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const ADVANTAGES = [
  {
    title: 'Uso imediato',
    text: 'Fechou o negócio, a chave e o contrato já são seus para começar a desfrutar ainda nesta temporada.',
  },
  {
    title: 'Pronto, mobiliado e a pronta entrega',
    text: 'Sem obra, sem espera e sem burocracia — conheça pessoalmente o seu chalé hoje mesmo.',
  },
  {
    title: 'Refúgio particular com estrutura resort',
    text: 'Acesso às piscinas, cachoeira, áreas de lazer, restaurante, pesca esportiva e entretenimento.',
  },
  {
    title: 'Zero preocupação com manutenção de chácara',
    text: 'Sem precisar comprar terreno, construir piscinas, contratar caseiro ou manter uma grande propriedade sozinho.',
  },
  {
    title: 'Potencial de locação por temporada e Airbnb',
    text: 'Alugue e fature nos períodos em que não estiver usando, oferecendo acesso às áreas de lazer do complexo.',
  },
  {
    title: 'Possibilidade de revenda e transferência',
    text: 'Possibilidade de revender seu chalé e transferir seus direitos de ocupação, conforme contrato.',
  },
  {
    title: 'Potencial de valorização',
    text: 'Prioridade e potencial de valorização com a futura expansão do empreendimento (sem garantia de valorização).',
  },
];

const WHATSAPP_URL = `https://api.whatsapp.com/send?phone=5569992626140&text=${encodeURIComponent(
  '🏡 Olá! Vi no site o lançamento da *Coleção Fundadores — Chalé Harmonia (R$ 82.320,00)* dentro do Balneário Lessa e gostaria de mais informações e agendar uma visita!'
)}`;

export function ChalesFundadoresSection() {
  const [flyerZoomOpen, setFlyerZoomOpen] = useState(false);

  return (
    <section
      id="chales-fundadores"
      className="relative py-10 sm:py-14 px-4 overflow-hidden bg-gradient-to-br from-[#1b120a] via-[#102218] to-[#1d140b] text-white border-y border-amber-400/25"
    >
      {/* Brilhos decorativos sutis */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="container mx-auto max-w-6xl relative z-10 space-y-10">
        {/* Cabeçalho da Seção */}
        <div className="text-center max-w-4xl mx-auto space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 text-slate-950 shadow-md">
              <Sparkles className="w-3.5 h-3.5" />
              Lançamento • Coleção Fundadores
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-white/10 text-amber-200 border border-amber-400/35">
              1º Lote • Apenas 5 Unidades
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-emerald-500/20 text-emerald-200 border border-emerald-400/35">
              <KeyRound className="w-3.5 h-3.5" /> Pronta Entrega
            </span>
          </div>

          <h2 className="font-display text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight text-white">
            Seja Proprietário do Seu Próprio Chalé{' '}
            <span className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-500 bg-clip-text text-transparent">
              Dentro do Balneário Lessa
            </span>
          </h2>

          <p className="text-sm sm:text-base text-amber-50/90 max-w-5xl mx-auto leading-relaxed">
            Um refúgio particular cercado pela natureza para descansar, aproveitar as férias e viver momentos especiais.
            <br className="hidden md:inline" />{' '}
            <strong className="text-amber-300">
              Você conhece o seu chalé mobiliado e já sai com a chave e o contrato em mãos para usar imediatamente.
            </strong>
          </p>

          {/* Alerta de Escassez / Urgência */}
          <div className="pt-1 flex justify-center">
            <div className="inline-flex flex-col sm:flex-row items-center gap-2 sm:gap-3 px-4 sm:px-6 py-3 rounded-2xl bg-gradient-to-r from-red-600/30 via-amber-600/25 to-red-600/30 border border-red-400/60 shadow-lg shadow-red-950/50 backdrop-blur-sm">
              <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-red-200 shrink-0">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-85" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
                </span>
                <Flame className="w-4 h-4 text-amber-300 shrink-0" />
                Últimas 3 unidades
              </span>
              <span className="hidden sm:inline text-red-300/50">•</span>
              <p className="text-xs sm:text-sm font-semibold text-white text-center sm:text-left leading-snug">
                Restam apenas <strong className="text-amber-300 font-black">3 Chalés Harmonia mobiliados para pronta entrega</strong> no 1º lote — garanta o seu antes que esgote!
              </p>
            </div>
          </div>
        </div>

        {/* Grid Principal: Flyer à Esquerda + Oferta e Vantagens à Direita */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Coluna Esquerda: Flyer Oficial Clicável + Parceria + Bloco Airbnb (equilibra a altura com a coluna direita) */}
          <div className="lg:col-span-5 space-y-4">
            <button
              type="button"
              onClick={() => setFlyerZoomOpen(true)}
              className="group relative block w-full rounded-2xl overflow-hidden border-2 border-amber-400/45 shadow-2xl shadow-black/50 bg-black/40 cursor-pointer transition-transform duration-300 hover:scale-[1.01]"
              aria-label="Ampliar imagem oficial do Lançamento Coleção Fundadores"
            >
              <img
                src="/chale-fundadores.jpg"
                alt="Lançamento Coleção Fundadores — 5 Chalés Harmonia no Balneário Lessa"
                className="w-full h-auto object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-80 group-hover:opacity-95 transition-opacity flex items-end justify-center pb-4">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/75 border border-amber-400/60 text-amber-200 text-xs font-bold shadow-lg">
                  <ZoomIn className="w-3.5 h-3.5" /> Clique para ampliar o material oficial
                </span>
              </div>
            </button>

            <div className="rounded-xl bg-white/5 border border-amber-400/20 px-4 py-3 text-center text-xs text-amber-100/80">
              Parceria Oficial <strong className="text-amber-300">Balneário Lessa</strong> ×{' '}
              <strong className="text-amber-300">Grupo Made Ferro Chalés</strong>
            </div>

            {/* Bloco Potencial de Renda / Airbnb posicionado abaixo do flyer para eliminar espaço vazio */}
            <div className="rounded-2xl bg-emerald-950/60 border border-emerald-400/35 p-4 sm:p-5 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5 text-emerald-300" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-emerald-200">
                  Desfrute do seu patrimônio e gere renda
                </h4>
                <p className="text-xs text-emerald-50/85 leading-relaxed">
                  Nos períodos em que não estiver utilizando seu chalé, disponibilize-o para{' '}
                  <strong className="text-white">locação por temporada, inclusive pelo Airbnb</strong>, oferecendo aos seus hóspedes acesso às áreas de lazer incluídas no contrato.
                </p>
              </div>
            </div>
          </div>

          {/* Coluna Direita: Preço, Especificações, Vantagens e CTA */}
          <div className="lg:col-span-7 space-y-5">
            {/* Card Destaque do Preço e Especificações */}
            <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-emerald-500/10 border-2 border-amber-400/50 p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-widest text-amber-300 block">
                    Chalé Harmonia • Suíte para Casal
                  </span>
                  <div className="text-xs text-amber-50/85 leading-snug">
                    <span>Valor exclusivo de lançamento</span>
                    <span className="block text-amber-200/90 font-semibold">(1º lote — 5 unidades)</span>
                    <span className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-0.5 rounded-full bg-red-500/25 border border-red-400/55 text-[11px] font-black text-red-200 uppercase tracking-wide">
                      <Flame className="w-3 h-3 text-amber-300" />
                      Restam apenas 3 para pronta entrega
                    </span>
                  </div>
                </div>
                <div className="sm:text-right shrink-0">
                  <span className="text-[11px] uppercase font-bold text-amber-200/80 block whitespace-nowrap">
                    Valor de Lançamento
                  </span>
                  <span className="font-display text-3xl sm:text-4xl font-black text-amber-300 tracking-tight whitespace-nowrap block">
                    R$&nbsp;82.320,00
                  </span>
                </div>
              </div>

              {/* 3 selos técnicos */}
              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-amber-400/20">
                <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 text-center">
                  <Home className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                  <div className="text-[11px] font-black text-white">Suíte Casal</div>
                  <div className="text-[10px] text-amber-100/70">Chalé Harmonia</div>
                </div>
                <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 text-center">
                  <Ruler className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                  <div className="text-[11px] font-black text-white">13,5 m²</div>
                  <div className="text-[10px] text-amber-100/70">3,0 m × 4,5 m</div>
                </div>
                <div className="rounded-xl bg-black/35 border border-white/10 p-2.5 text-center">
                  <Sofa className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                  <div className="text-[11px] font-black text-white">Mobiliado</div>
                  <div className="text-[10px] text-amber-100/70">Pronta entrega</div>
                </div>
              </div>
            </div>

            {/* Lista de Vantagens */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 space-y-3.5">
              <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Conheça as Vantagens de Ser Fundador
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ADVANTAGES.map((item, idx) => (
                  <div
                    key={item.title}
                    className={`flex items-start gap-2.5 rounded-xl bg-black/25 border border-white/10 p-3 ${
                      idx === ADVANTAGES.length - 1 && ADVANTAGES.length % 2 === 1
                        ? 'sm:col-span-2'
                        : ''
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="text-xs leading-relaxed">
                      <strong className="text-white block">{item.title}:</strong>
                      <span className="text-amber-50/80">{item.text}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Materiais Oficiais para Download (Catálogo + Contrato) */}
          <div className="lg:col-span-12 rounded-2xl bg-white/[0.04] border border-amber-400/30 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                  <Download className="w-4 h-4 text-emerald-400" />
                  Materiais Oficiais para Download
                </h3>
                <p className="text-xs text-amber-100/75 mt-0.5">
                  Consulte todos os detalhes do projeto e a minuta do contrato com total transparência antes da sua visita.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href="/Catalogo_12_Fundadores_V7.pdf"
                download="Catalogo_Colecao_Fundadores_Balneario_Lessa.pdf"
                target="_blank"
                rel="noreferrer"
                className="group flex items-center justify-between gap-3 rounded-xl bg-black/35 hover:bg-amber-400/15 border border-amber-400/35 hover:border-amber-300 p-4 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white group-hover:text-amber-200 transition-colors truncate">
                      Baixar Catálogo Oficial
                    </div>
                    <div className="text-xs text-amber-100/70">
                      Fotos, detalhes e apresentação completa • PDF
                    </div>
                  </div>
                </div>
                <Download className="w-4 h-4 text-amber-300 shrink-0 group-hover:translate-y-0.5 transition-transform" />
              </a>

              <a
                href="/Contrato_V5_Fundadores.docx"
                download="Contrato_Colecao_Fundadores_Balneario_Lessa.docx"
                className="group flex items-center justify-between gap-3 rounded-xl bg-black/35 hover:bg-emerald-500/15 border border-emerald-400/35 hover:border-emerald-300 p-4 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                    <FileCheck2 className="w-5 h-5 text-emerald-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white group-hover:text-emerald-200 transition-colors truncate">
                      Baixar Minuta do Contrato
                    </div>
                    <div className="text-xs text-emerald-100/75">
                      Condições, direitos e regras do fundador • Word (.docx)
                    </div>
                  </div>
                </div>
                <Download className="w-4 h-4 text-emerald-300 shrink-0 group-hover:translate-y-0.5 transition-transform" />
              </a>
            </div>
          </div>

          {/* Chamada para Ação (CTA WhatsApp) em largura total das duas colunas */}
          <div className="lg:col-span-12 rounded-2xl bg-gradient-to-r from-amber-400/20 via-amber-500/15 to-amber-400/10 border border-amber-400/45 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-sm sm:text-base text-amber-50 font-medium leading-relaxed">
                Venha conhecer pessoalmente o projeto hoje mesmo, assine o contrato, pegue a sua chave e aproveite{' '}
                <strong className="text-amber-300">ainda nesta temporada de férias</strong> o seu próprio refúgio.
              </p>
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200/90">
                <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="whitespace-nowrap">Balneário Lessa — Ariquemes/RO</span>
              </div>
            </div>

            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 w-full lg:w-auto"
            >
              <Button
                type="button"
                className="w-full lg:w-auto h-auto min-h-12 py-3 px-4 sm:px-6 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wide rounded-xl shadow-lg shadow-amber-500/25 cursor-pointer whitespace-normal text-center leading-snug"
              >
                <MessageCircle className="w-4 h-4 mr-1.5 shrink-0" />
                <span>Agendar Visita no WhatsApp — (69) 99262-6140</span>
              </Button>
            </a>
          </div>
        </div>

        {/* Nota Contratual / Legal */}
        <p className="text-center text-[11px] text-amber-100/60 max-w-3xl mx-auto italic pt-2 border-t border-white/10">
          Aquisição do chalé sem aquisição do terreno. Utilização, locações e transferência de direitos conforme condições contratuais.
        </p>
      </div>

      {/* Lightbox para Ampliar o Flyer Oficial */}
      <Dialog open={flyerZoomOpen} onOpenChange={setFlyerZoomOpen}>
        <DialogContent className="max-w-3xl p-2 sm:p-4 bg-slate-950 border-amber-400/40">
          <DialogHeader className="px-2 pt-1">
            <DialogTitle className="text-sm font-black text-amber-300">
              Lançamento Coleção Fundadores — 5 Chalés Harmonia
            </DialogTitle>
          </DialogHeader>
          <div className="max-h-[82vh] overflow-y-auto rounded-xl">
            <img
              src="/chale-fundadores.jpg"
              alt="Flyer oficial Lançamento Coleção Fundadores — Chalés Harmonia"
              className="w-full h-auto rounded-xl"
            />
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
