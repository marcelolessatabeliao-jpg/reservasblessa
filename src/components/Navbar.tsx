import { useEffect, useState } from 'react';
import { Menu, X, Calculator, Ticket, Settings, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import logo from '@/assets/logo.png';

const SECTION_LABELS: Array<{ id: string; label: string }> = [
  { id: 'inicio', label: 'Início' },
  { id: 'reservas', label: 'Reservas' },
  { id: 'especiais', label: 'Lessa Club' },
  { id: 'comparativo', label: 'Planos' },
  { id: 'chales-fundadores', label: 'Chalés à Venda' },
  { id: 'sobre', label: 'Sobre' },
  { id: 'day-use-pricing', label: 'Day Use' },
  { id: 'day-use-rules', label: 'Day Use' },
  { id: 'planos-especiais', label: 'Planos Especiais' },
  { id: 'servicos', label: 'Experiências' },
  { id: 'feedbacks', label: 'Avaliações' },
  { id: 'faq', label: 'Dúvidas' },
  { id: 'contato', label: 'Contato' },
  { id: 'localizacao', label: 'Localização' },
];

const links = [
  { label: 'Início', href: '/#inicio' },
  { label: 'Chalés', href: '/chales-fundadores' },
  { label: 'Sobre', href: '/#sobre' },
  { label: 'Serviços', href: '/#servicos' },
  { label: 'Assinatura', href: '/assinatura' },
  { label: 'Reservas', href: '/#reservas' },
  { label: 'Contato', href: '/#contato' },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const [activeSectionLabel, setActiveSectionLabel] = useState<string>('Início');

  useEffect(() => {
    if (pathname.startsWith('/assinatura') || pathname.startsWith('/clube')) {
      setActiveSectionLabel('Assinatura');
      return;
    }
    if (pathname.startsWith('/consultar')) {
      setActiveSectionLabel('Consultar');
      return;
    }
    if (pathname.startsWith('/planos') || pathname.startsWith('/aderir')) {
      setActiveSectionLabel('Planos');
      return;
    }
    if (pathname.startsWith('/chales-fundadores') || pathname.startsWith('/fundadores')) {
      setActiveSectionLabel('Chalés');
      return;
    }

    const updateActiveSection = () => {
      const scrollY = window.scrollY;
      const offset = 130;
      let current = 'Início';
      for (const sec of SECTION_LABELS) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top + scrollY;
        if (scrollY + offset >= top) {
          current = sec.label;
        }
      }
      setActiveSectionLabel(current);
    };

    updateActiveSection();
    window.addEventListener('scroll', updateActiveSection, { passive: true });
    return () => window.removeEventListener('scroll', updateActiveSection);
  }, [pathname]);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 w-full max-w-full overflow-x-clip bg-primary/95 backdrop-blur-md border-b border-primary-foreground/10">
      <div className="container px-2 sm:px-4 flex items-center justify-between gap-3 h-12 sm:h-16 relative">
        <a href="/#inicio" className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <img src={logo} alt="Balneário Lessa" className="h-7 sm:h-9 xl:h-10 shrink-0" />
          <span className="hidden sm:inline font-sans font-bold text-primary-foreground text-base xl:text-lg tracking-wide uppercase whitespace-nowrap">
            Balneário Lessa
          </span>
        </a>

        {/* Center label for mobile — atualiza dinamicamente conforme o setor visível */}
        <span className="absolute left-1/2 -translate-x-1/2 sm:hidden font-display font-extrabold text-primary-foreground text-sm tracking-wide uppercase whitespace-nowrap pointer-events-none opacity-90 transition-all">
          {activeSectionLabel}
        </span>

        {/* Desktop Nav */}
        <div className="hidden lg:flex items-center gap-3 xl:gap-5 min-w-0">
          <div className="flex items-center gap-3 xl:gap-5">
            {links.map(l => (
              l.href.includes('#') ? (
                <a key={l.href} href={l.href} className="text-xs xl:text-sm font-bold text-primary-foreground/85 hover:text-sun transition-all hover:scale-105 active:scale-95 whitespace-nowrap">
                  {l.label}
                </a>
              ) : (
                <Link key={l.href} to={l.href} className="text-xs xl:text-sm font-bold text-primary-foreground/85 hover:text-sun transition-all hover:scale-105 active:scale-95 whitespace-nowrap">
                  {l.label}
                </Link>
              )
            ))}
          </div>
          
          <div className="flex items-center gap-2 xl:gap-3 shrink-0">
            <Button asChild variant="outline" className="hidden xl:flex bg-white/5 text-primary-foreground hover:bg-white/10 hover:text-white border-white/20 font-bold px-4 h-10 rounded-xl transition-all">
              <Link to="/consultar" className="flex items-center gap-2">
                <Search className="h-4 w-4" /> Consultar Reserva
              </Link>
            </Button>

            <Button asChild size="icon" className="bg-gradient-to-br from-emerald-500 to-emerald-700 hover:from-emerald-400 hover:to-emerald-600 text-white shadow-xl shadow-emerald-500/30 shrink-0 transition-all hover:scale-110 rounded-2xl border-2 border-emerald-400/50">
              <a href="/admin" target="_blank" rel="noopener noreferrer" title="Painel de Administração">
                <Settings className="h-5 w-5 animate-[spin_4s_linear_infinite]" />
              </a>
            </Button>
            
            <motion.div
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >
              <Button asChild variant="outline" className="bg-sun text-foreground hover:bg-sun-light border-none font-black shadow-lg shadow-sun/20">
                <a href={window.location.pathname === '/' ? '#especiais' : '/#especiais'} className="flex items-center gap-2">
                  <Calculator className="h-4 w-4" /> Simular Plano
                </a>
              </Button>
            </motion.div>
            
            <Button asChild className="bg-sun hover:bg-sun-light text-foreground font-sans font-bold px-6 shadow-lg shadow-sun/20">
              <a href={window.location.pathname === '/' ? '#reservas' : '/#reservas'} className="flex items-center gap-2">
                <Ticket className="h-4 w-4" /> Reservar
              </a>
            </Button>
          </div>
        </div>

        {/* Mobile Toggle */}
        <Button variant="ghost" size="icon" className="lg:hidden text-primary-foreground shrink-0 hover:bg-white/10 hover:text-white" onClick={() => setOpen(!open)}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </Button>
      </div>

      {/* Mobile Menu */}
      {open && (
        <div className="lg:hidden bg-primary border-b border-primary-foreground/10 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="container px-4 py-6 flex flex-col gap-4">
            {links.map(l => (
              l.href.includes('#') ? (
                <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="text-base font-bold py-2 text-primary-foreground/90 border-b border-white/5 hover:text-sun transition-colors">
                  {l.label}
                </a>
              ) : (
                <Link key={l.href} to={l.href} onClick={() => setOpen(false)} className="text-base font-bold py-2 text-primary-foreground/90 border-b border-white/5 hover:text-sun transition-colors">
                  {l.label}
                </Link>
              )
            ))}
            
            <div className="flex flex-col gap-3 pt-2">
              <Button asChild variant="outline" className="bg-white/10 text-primary-foreground hover:bg-white/20 hover:text-white border-white/20 h-12 font-black w-full rounded-2xl transition-all" onClick={() => setOpen(false)}>
                <Link to="/consultar" className="flex items-center justify-center gap-2">
                  <Search className="h-5 w-5" /> Consultar Reserva
                </Link>
              </Button>

              <Button asChild className="bg-gradient-to-r from-emerald-600 to-emerald-800 hover:from-emerald-500 hover:to-emerald-700 text-white h-12 font-black w-full rounded-2xl shadow-xl border-2 border-emerald-400/30">
                <a href="/admin" target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2">
                  <Settings className="h-5 w-5" /> Painel Admin
                </a>
              </Button>
              <motion.div
                animate={{ scale: [1, 1.02, 1] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              >
                <Button asChild variant="outline" className="w-full bg-sun/20 text-sun border-sun/40 hover:bg-sun hover:text-foreground h-12 font-black transition-all" onClick={() => setOpen(false)}>
                  <a href={window.location.pathname === '/' ? '#especiais' : '/#especiais'} className="flex items-center justify-center gap-2">
                    <Calculator className="h-5 w-5" /> Simule seu plano
                  </a>
                </Button>
              </motion.div>
              
              <Button asChild className="bg-sun hover:bg-sun-light text-foreground h-12 font-display font-black shadow-lg" onClick={() => setOpen(false)}>
                <a href={window.location.pathname === '/' ? '#reservas' : '/#reservas'} className="flex items-center justify-center gap-2">
                  <Ticket className="h-5 w-5" /> Reservar Agora
                </a>
              </Button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
