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
import { AdminClubEcosystem } from "@/components/club/AdminClubEcosystem";
import { MetaPixel } from "@/components/MetaPixel";

const queryClient = new QueryClient();

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const isInitialMount = useRef(true);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    const navEntries = typeof performance !== 'undefined' ? performance.getEntriesByType?.('navigation') : [];
    const navType = (navEntries?.[0] as PerformanceNavigationTiming | undefined)?.type;
    const isHomeReload = isInitialMount.current && pathname === '/' && navType === 'reload';
    isInitialMount.current = false;

    if (isHomeReload) {
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      return;
    }

    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } else {
      const targetId = hash.replace('#', '');
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [pathname, hash]);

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
