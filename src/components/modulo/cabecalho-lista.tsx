"use client";

import * as React from "react";
import { Search, X } from "lucide-react";

import { CLASSE_CAMPO } from "@/components/modulo/controles";
import { cn } from "@/lib/utils";

export type ChipFiltro = { chave: string; rotulo: string };

/**
 * Alto da lista nas áreas de trabalho, igual em todas: uma linha com busca, listas suspensas e ações; outra com a contagem e os filtros
 * que estão valendo. Só quebra em mais linhas quando os filtros não cabem.
 */
export function CabecalhoLista({
  busca,
  aoBuscar,
  placeholder,
  controles,
  acoes,
  contagem,
  chips = [],
  aoTirar,
  aoLimpar,
}: {
  busca?: string;
  aoBuscar?: (texto: string) => void;
  placeholder?: string;
  controles?: React.ReactNode;
  acoes?: React.ReactNode;
  contagem: React.ReactNode;
  chips?: ChipFiltro[];
  aoTirar?: (chave: string) => void;
  aoLimpar?: () => void;
}) {
  return (
    <div className="flex-none space-y-1 border-b border-slate-200 px-3 pb-1.5 pt-2 print:hidden">
      <div className="flex flex-wrap items-center gap-1.5">
        {aoBuscar && (
          <label className="relative min-w-[9rem] flex-1 max-sm:basis-full">
            <span className="sr-only">Buscar</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" aria-hidden />
            <input type="search" value={busca} onChange={(e) => aoBuscar(e.target.value)} placeholder={placeholder} title={placeholder} className={cn(CLASSE_CAMPO, "w-full pl-8")} />
          </label>
        )}
        {controles}
        {acoes && <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1.5 sm:[&_:is(a,button):not([role=menuitem])]:!h-auto sm:[&_:is(a,button):not([role=menuitem])]:!min-h-7 sm:[&_:is(a,button):not([role=menuitem])]:!py-0.5 sm:[&_:is(a,button):not([role=menuitem])]:!text-xs">{acoes}</div>}
      </div>
      <div className="flex min-h-6 flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.8125rem] text-slate-600" role="group" aria-label="Resultado e filtros ativos">
        <span className="tabular-nums" aria-live="polite">{contagem}</span>
        {chips.map((c) => (
          <button
            key={c.chave}
            type="button"
            onClick={() => aoTirar?.(c.chave)}
            title={`${c.rotulo}: clique para tirar este filtro`}
            className="emd-chip inline-flex min-h-6 max-w-[16rem] items-center gap-1 rounded-full border border-[color:var(--modulo-tinta)]/30 bg-[color-mix(in_srgb,var(--modulo)_10%,transparent)] py-px pl-2 pr-1.5 text-xs font-medium text-[color:var(--modulo-tinta)] hover:bg-[color-mix(in_srgb,var(--modulo)_18%,transparent)]"
          >
            <span className="truncate">{c.rotulo}</span>
            <X className="h-3 w-3 flex-none" aria-hidden />
            <span className="sr-only">Tirar este filtro</span>
          </button>
        ))}
        {aoLimpar && chips.length > 1 && (
          <button type="button" onClick={aoLimpar} className="rounded-lg px-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-cataguases-marinho">
            Limpar tudo
          </button>
        )}
      </div>
    </div>
  );
}
