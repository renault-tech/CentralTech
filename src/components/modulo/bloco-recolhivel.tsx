"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Parte secundária de um painel, recolhida numa faixa de uma linha (título + o que tem dentro). Abrir mostra tudo, igual a antes; a
 * escolha fica guardada por navegador. O conteúdo só é montado quando aberto, então as animações de entrada acontecem ao abrir.
 */
export function BlocoRecolhivel({ chave, titulo, resumo, children }: { chave: string; titulo: string; resumo: string; children: React.ReactNode }) {
  const [aberto, setAberto] = React.useState(false);
  const id = React.useId();
  React.useEffect(() => {
    try {
      if (localStorage.getItem(`bloco:${chave}`) === "1") requestAnimationFrame(() => setAberto(true));
    } catch {
      /* sem armazenamento: começa recolhido */
    }
  }, [chave]);
  function alternar() {
    const novo = !aberto;
    setAberto(novo);
    try {
      localStorage.setItem(`bloco:${chave}`, novo ? "1" : "0");
    } catch {
      /* vale só nesta visita */
    }
  }
  return (
    <div className="flex flex-col gap-3.5">
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={alternar}
        className="flex min-h-11 w-full items-center gap-x-3 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-left transition-colors hover:border-[color:var(--modulo)]/50 sm:px-5"
      >
        <span className="min-w-0 flex-1 text-[0.875rem] leading-snug">
          <b className="font-semibold text-cataguases-marinho">{titulo}</b>
          <span className="text-slate-600"> · {resumo}</span>
        </span>
        <span className="flex-none text-[0.8125rem] font-medium text-[color:var(--modulo-tinta)]">{aberto ? "Recolher" : "Ver"}</span>
        <ChevronDown className={cn("h-4 w-4 flex-none text-slate-500 transition-transform duration-200 motion-reduce:transition-none", aberto && "rotate-180")} aria-hidden />
      </button>
      <div id={id} hidden={!aberto} className={aberto ? "flex flex-col gap-3.5" : undefined}>
        {aberto && children}
      </div>
    </div>
  );
}
