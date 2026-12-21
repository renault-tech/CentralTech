"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, FilterX } from "lucide-react";

import { cn } from "@/lib/utils";

type Estado = "" | "cima" | "baixo";
const CHAVE = "ws-grafico-recolhido";
const EVENTO = "ws-grafico-recolhido";

const ler = (): Estado => {
  try {
    const v = localStorage.getItem(CHAVE);
    return v === "cima" || v === "baixo" ? v : "";
  } catch {
    return "";
  }
};
let memoria: Estado | null = null;
const atual = () => (memoria ??= ler());
function assinar(f: () => void) {
  window.addEventListener(EVENTO, f);
  return () => window.removeEventListener(EVENTO, f);
}
function gravar(v: Estado) {
  memoria = v;
  try {
    localStorage.setItem(CHAVE, v);
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
  window.dispatchEvent(new Event(EVENTO));
}

/**
 * Os dois gráficos de filtro, com um controle pequeno na divisa: recolhe o de cima ou o de baixo e o outro ocupa a área toda. A escolha
 * vale para todas as telas e fica neste navegador. O gráfico recolhido continua montado (não perde a dimensão nem o filtro).
 * O mesmo controle traz o "Limpar" quando há filtros valendo (não ocupa linha própria nem empurra nada).
 */
export function DoisGraficos({ cima, baixo, filtros = 0, aoLimpar }: { cima: React.ReactNode; baixo: React.ReactNode; filtros?: number; aoLimpar?: () => void }) {
  const estado = React.useSyncExternalStore(assinar, atual, () => "" as Estado);
  const botao = "flex h-6 items-center justify-center rounded-full px-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-[color:var(--modulo-tinta)]";
  const parte = (recolhido: boolean) => cn("min-h-0 flex-col [&>section]:border-b-0", recolhido ? "hidden" : "flex flex-1");
  return (
    <>
      <div className={parte(estado === "cima")}>{cima}</div>
      <div className={cn("relative z-[3] flex flex-none items-center justify-center print:hidden", estado ? "order-none h-7" : "h-0")}>
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
        <div className="relative flex items-center rounded-full border border-slate-300 bg-white px-0.5 text-xs shadow-sm">
          {estado ? (
            <button type="button" onClick={() => gravar("")} className={cn(botao, "gap-1 px-2.5 font-medium")}>
              {estado === "cima" ? <ChevronDown className="h-3.5 w-3.5" aria-hidden /> : <ChevronUp className="h-3.5 w-3.5" aria-hidden />}
              Mostrar o gráfico de {estado === "cima" ? "cima" : "baixo"}
            </button>
          ) : (
            <>
              <button type="button" onClick={() => gravar("cima")} aria-label="Recolher o gráfico de cima" title="Recolher o gráfico de cima" className={botao}>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden />
              </button>
              <button type="button" onClick={() => gravar("baixo")} aria-label="Recolher o gráfico de baixo" title="Recolher o gráfico de baixo" className={botao}>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden />
              </button>
            </>
          )}
          {aoLimpar && filtros > 0 && (
            <button type="button" onClick={aoLimpar} title="Limpar todos os filtros" className={cn(botao, "gap-1 border-l border-slate-200 px-2 font-medium")}>
              <FilterX className="h-3 w-3" aria-hidden />
              Limpar <span className="tabular-nums text-[color:var(--modulo-tinta)]">{filtros}</span>
            </button>
          )}
        </div>
      </div>
      <div className={parte(estado === "baixo")}>{baixo}</div>
    </>
  );
}
