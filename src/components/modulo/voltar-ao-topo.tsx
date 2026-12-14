"use client";

import * as React from "react";
import { ArrowUp } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Botão discreto "voltar ao topo": vidro translúcido com uma seta, aparece depois de rolar um pouco e leva ao início, suavemente.
 * Com `alvoRef` serve a uma lista que rola por dentro (canto de baixo do contêiner `relative` que a envolve); sem ele serve à página
 * inteira (canto da janela). Telas que travam a rolagem da página (áreas de trabalho) nunca o mostram por esse caminho.
 */
export function VoltarAoTopo({ alvoRef, depois = 240 }: { alvoRef?: React.RefObject<HTMLElement | null>; depois?: number }) {
  const [visivel, setVisivel] = React.useState(false);
  React.useEffect(() => {
    const el = alvoRef?.current ?? null;
    if (alvoRef && !el) return;
    const alvo: HTMLElement | Window = el ?? window;
    const posicao = () => (el ? el.scrollTop : window.scrollY);
    const aoRolar = () => setVisivel(posicao() > depois);
    alvo.addEventListener("scroll", aoRolar, { passive: true });
    aoRolar();
    return () => alvo.removeEventListener("scroll", aoRolar);
  }, [alvoRef, depois]);
  const suave = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  return (
    <button
      type="button"
      onClick={() => (alvoRef ? alvoRef.current?.scrollTo({ top: 0, behavior: suave() }) : window.scrollTo({ top: 0, behavior: suave() }))}
      aria-label="Voltar ao topo"
      title="Voltar ao topo"
      tabIndex={visivel ? 0 : -1}
      aria-hidden={!visivel}
      className={cn(
        // Fundo pelo token --surface (o modo escuro remapeia); translúcido em repouso e mais firme ao passar o mouse ou focar.
        "z-10 flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/60 bg-[rgb(var(--surface)/0.5)] text-slate-500 opacity-70 shadow-sm backdrop-blur-sm transition-all duration-200 hover:bg-[rgb(var(--surface)/0.9)] hover:text-cataguases-marinho hover:opacity-100 focus-visible:opacity-100 motion-reduce:transition-none print:hidden",
        alvoRef ? "absolute bottom-[var(--folga-bolha,0.75rem)] right-3" : "fixed bottom-4 right-4",
        visivel ? "translate-y-0" : "pointer-events-none translate-y-2 !opacity-0"
      )}
    >
      <ArrowUp className="h-4 w-4" aria-hidden />
    </button>
  );
}
