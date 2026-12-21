import { useEffect, useRef } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
// Version: 1.1.2 - Premium Modal Update
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Admin from "./pages/Admin";
import Voucher from "./pages/Voucher";
import Consultar from "./pages/Consultar";
import Assinatura from "./pages/Assinatura";
import SocioPortal from "./pages/SocioPortal";
import VerificarCarteirinha from "./pages/VerificarCarteirinha";
import PlanosAdesaoPage from "./pages/PlanosAdesao";
import ChalesFundadoresPage from "./pages/ChalesFundadoresPage";
import ProprietarioPortal from "./pages/ProprietarioPortal";
import { AdminClubEcosystem } from "@/components/club/AdminClubEcosystem";
import { MetaPixel } from "@/components/MetaPixel";

const queryClient = new QueryClient();

function ScrollToTop() {
  const { pathname, search, hash } = useLocation();
  const isInitialMount = useRef(true);
  const routeKey = `${pathname}${search}`;

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'auto';
    }
  }, []);

  // Salva continuamente a posição de scroll da rota atual para sobreviver a F5 / Ctrl+F5
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storageKey = `lessa_scroll_pos_${routeKey}`;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const saveScroll = () => {
      try {
        sessionStorage.setItem(storageKey, String(window.scrollY || 0));
      } catch {}
    };

    const onScroll = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(saveScroll, 120);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('beforeunload', saveScroll);
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('beforeunload', saveScroll);
    };
  }, [routeKey]);

  useEffect(() => {
    const navEntries = typeof performance !== 'undefined' ? performance.getEntriesByType?.('navigation') : [];
    const navType = (navEntries?.[0] as PerformanceNavigationTiming | undefined)?.type;
    const isReload = isInitialMount.current && navType === 'reload';
    isInitialMount.current = false;

    if (isReload && !hash) {
      const storageKey = `lessa_scroll_pos_${routeKey}`;
      let savedY = 0;
      try {
        savedY = Number(sessionStorage.getItem(storageKey) || '0');
      } catch {}

      if (savedY > 0) {
        window.scrollTo({ top: savedY, left: 0, behavior: 'instant' as ScrollBehavior });
        const t1 = setTimeout(() => window.scrollTo({ top: savedY, left: 0, behavior: 'instant' as ScrollBehavior }), 150);
        const t2 = setTimeout(() => window.scrollTo({ top: savedY, left: 0, behavior: 'instant' as ScrollBehavior }), 500);
        return () => {
          clearTimeout(t1);
          clearTimeout(t2);
        };
      }
      if (hash) {
        const element = document.getElementById(hash.replace('#', ''));
        if (element) element.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
      }
      return;
    }

    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    } else {
      const targetId = hash.replace('#', '');
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [routeKey, hash]);

  return null;
}

// Detectar se o acesso está vindo de um subdomínio dedicado (assinatura. ou chales.)
const isAssinaturaSubdomain = typeof window !== 'undefined' && (
  window.location.hostname.toLowerCase().startsWith('assinatura.') ||
  window.location.hostname.toLowerCase().startsWith('clube.')
);

const isChalesSubdomain = typeof window !== 'undefined' && (
  window.location.hostname.toLowerCase().startsWith('chales.')
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <MetaPixel />
        <Routes>
          <Route
            path="/"
            element={
              isAssinaturaSubdomain ? (
                <Assinatura />
              ) : isChalesSubdomain ? (
                <ChalesFundadoresPage />
              ) : (
                <Index />
              )
            }
          />
          <Route path="/assinatura" element={<Assinatura />} />
          <Route path="/clube" element={<Assinatura />} />
          <Route path="/planos" element={<PlanosAdesaoPage />} />
          <Route path="/aderir" element={<PlanosAdesaoPage />} />
          <Route path="/socio" element={<SocioPortal />} />
          <Route path="/consultor" element={<SocioPortal />} />
          <Route path="/influencer" element={<SocioPortal />} />
          <Route path="/verificar" element={<VerificarCarteirinha />} />
          <Route path="/verificar/:codigo" element={<VerificarCarteirinha />} />
          <Route path="/clube-admin" element={<AdminClubEcosystem standalone />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/voucher/:code" element={<Voucher />} />
          <Route path="/consultar" element={<Consultar />} />
          <Route path="/chales" element={<ChalesFundadoresPage />} />
          <Route path="/proprietario" element={<ProprietarioPortal />} />
          <Route path="/chale-proprietario" element={<Navigate to="/proprietario" replace />} />
          <Route path="/chales-fundadores" element={<Navigate to="/chales" replace />} />
          <Route path="/fundadores" element={<Navigate to="/chales" replace />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
