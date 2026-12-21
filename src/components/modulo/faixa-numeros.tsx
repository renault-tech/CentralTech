"use client";

import * as React from "react";

import { CaixaInfo } from "@/components/modulo/caixa-info";
import { cn } from "@/lib/utils";

export type NumeroDaFaixa = { rotulo: string; valor: React.ReactNode; apoio?: React.ReactNode; cor?: string; info?: React.ReactNode; /** Parte da largura (padrão 1): mais para quem tem apoio longo. */ peso?: number };

/**
 * Números do alto dos gráficos em duas linhas baixas (rótulo; valor com o apoio ao lado), iguais em todas as áreas de trabalho.
 * `fim` é um elemento extra à direita (ex.: o anel de andamento). Em painel estreito vira 2 por linha (CSS `.emd-kpi`).
 */
export function FaixaNumeros({ itens, fim }: { itens: NumeroDaFaixa[]; fim?: React.ReactNode }) {
  return (
    <div className="emd-cd flex-none">
      <div
        className={cn("emd-kpi grid items-stretch divide-x divide-slate-200 border-b border-slate-200", fim ? "emd-kpi-fim" : "")}
        style={{ gridTemplateColumns: `${itens.map((i) => `minmax(0, ${i.peso ?? 1}fr)`).join(" ")}${fim ? " auto" : ""}` }}
      >
        {itens.map((i) => {
          const miolo = (
            <>
              <p className="truncate text-[0.6875rem] font-medium leading-tight text-slate-600">{i.rotulo}</p>
              <p className="flex min-w-0 items-baseline gap-x-1 leading-tight">
                <span className="whitespace-nowrap text-[0.9375rem] font-semibold tabular-nums text-cataguases-marinho" style={i.cor ? { color: i.cor } : undefined}>{i.valor}</span>
                {i.apoio && <span className="min-w-0 truncate text-[0.6875rem] tabular-nums text-slate-600">{i.apoio}</span>}
              </p>
            </>
          );
          return i.info ? (
            <CaixaInfo key={i.rotulo} as="div" className="min-w-0 px-2.5 py-1" conteudo={i.info}>{miolo}</CaixaInfo>
          ) : (
            <div key={i.rotulo} className="min-w-0 px-2.5 py-1">{miolo}</div>
          );
        })}
        {fim}
      </div>
    </div>
  );
}
