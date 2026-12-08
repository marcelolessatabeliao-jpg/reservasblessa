import { useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);

    const previousTitle = document.title;
    document.title = "Página não encontrada | Balneário Lessa";

    let robotsMeta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const createdMeta = !robotsMeta;
    const previousContent = robotsMeta?.getAttribute("content") ?? null;

    if (!robotsMeta) {
      robotsMeta = document.createElement("meta");
      robotsMeta.name = "robots";
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute("content", "noindex, nofollow");

    return () => {
      document.title = previousTitle;
      if (createdMeta && robotsMeta) {
        robotsMeta.remove();
      } else if (robotsMeta && previousContent !== null) {
        robotsMeta.setAttribute("content", previousContent);
      }
    };
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted px-4">
      <div className="text-center max-w-md">
        <h1 className="mb-3 text-5xl font-black text-emerald-950">404</h1>
        <p className="mb-6 text-lg text-muted-foreground">
          Ops! Esta página não existe no Balneário Lessa.
        </p>
        <a
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-950 transition-colors"
        >
          Voltar para o início
        </a>
      </div>
    </div>
  );
};

export default NotFound;
