"use client";

import * as React from "react";
import Link from "next/link";
import { Clock } from "lucide-react";

import { textoDosDias, usePrazoEmpenho } from "@/components/emendas/prazo-contexto";
import { ORDEM_TIPOS, TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { cn } from "@/lib/utils";

/**
 * Linha do alto das telas de Emendas: filtros à esquerda e, na metade direita (sobre a lista), a faixa do prazo de empenho — a MESMA
 * linha e a mesma altura, então o aviso não gasta espaço nem cobre nada. A cor da faixa se dissolve por trás dos filtros até a esquerda.
 * Fora da reta final do ano a faixa não existe e a linha é só dos filtros.
 */
export function TopoDaArea({ children }: { children?: React.ReactNode }) {
  return (
    <div className="relative z-[6] flex flex-col gap-1 [container-type:inline-size] print:hidden sm:grid sm:min-h-7 sm:grid-cols-[minmax(46.5%,max-content)_minmax(0,1fr)] sm:items-stretch sm:gap-0">
      <React.Suspense fallback={null}>
        <FaixaPrazo />
      </React.Suspense>
      <div className="relative order-first flex min-w-0 flex-wrap items-center gap-1.5 sm:flex-nowrap sm:pr-3">{children}</div>
    </div>
  );
}

function FaixaPrazo() {
  const p = usePrazoEmpenho();
  if (!p) return null;
  const { resumo: r, ano } = p;
  const urgente = r.nivel === "urgente";
  const cor = urgente ? "#C81E1E" : "#B45309";
  const link = "rounded-sm underline decoration-white/60 underline-offset-2 hover:decoration-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";
  return (
    <>
      <aside aria-label="Prazo de empenho" className="group/prazo relative h-7 min-w-0">
        {/* a mesma cor se dissolve por trás dos filtros até a esquerda (100cqw = largura da linha; 100% = largura desta faixa) */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-full hidden w-[calc(100cqw-100%)] rounded-l-[0.625rem] sm:block"
          style={{ background: `linear-gradient(90deg, color-mix(in srgb, ${cor} 4%, transparent), color-mix(in srgb, ${cor} 14%, transparent) 78%, color-mix(in srgb, ${cor} 34%, transparent))` }}
        />
        <div
          className="absolute inset-x-0 top-0 z-30 overflow-hidden rounded-[0.625rem] px-3 text-white transition-shadow duration-200 group-focus-within/prazo:shadow-lg group-hover/prazo:shadow-lg sm:rounded-l-none sm:pl-12"
          style={{ background: `linear-gradient(90deg, color-mix(in srgb, ${cor} 34%, transparent), ${cor} 3rem)` }}
        >
          <p className="flex h-7 items-center gap-1.5 whitespace-nowrap text-[0.8125rem]">
            <Clock className="h-3.5 w-3.5 flex-none" aria-hidden />
            <strong className="flex-none font-semibold">{textoDosDias(r.dias)} para empenhar</strong>
            <span className="min-w-0 truncate">
              {r.semEmpenho > 0 && (
                <>
                  {" · "}
                  <Link href="/emendas/pendencias?r=sem_empenho" className={link}>{r.semEmpenho} sem empenho</Link>
                </>
              )}
              {r.parcial > 0 && (
                <>
                  {" · "}
                  <Link href="/emendas/pendencias?r=empenho_parcial" className={link}>{r.parcial} com empenho parcial</Link>
                </>
              )}
            </span>
          </p>
          <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 group-focus-within/prazo:grid-rows-[1fr] group-hover/prazo:grid-rows-[1fr] motion-reduce:transition-none">
            <DetalheDoPrazo className="min-h-0 overflow-hidden text-[0.8125rem] leading-snug" fim="pb-2" ano={ano} />
          </div>
        </div>
      </aside>
    </>
  );
}

const brl0 = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/** O que aparece quando a faixa se abre (também usado pela faixa do Painel). */
export function DetalheDoPrazo({ className, fim, ano }: { className?: string; fim?: string; ano: number }) {
  const p = usePrazoEmpenho();
  if (!p) return null;
  return (
    <div className={className}>
      <p className={fim}>
        O prazo é 31/12/{ano}. Ainda falta empenhar <strong>{brl0(p.resumo.valorFalta)}</strong> nas emendas que podem ser empenhadas: as impedidas, as canceladas e os saldos já registrados ficam fora desta conta.
      </p>
    </div>
  );
}

const NOME_CURTO: Record<string, string> = { direta: "Direta", osc: "OSC", ente: "Entes" };

/** Abas Consolidado · Direta · OSC · Entes: o mesmo filtro, no mesmo lugar, em todas as telas de lista. */
export function AbasDeTipo({ valor, contagens, aoMudar }: { valor: string; contagens: Record<string, number>; aoMudar: (t: string) => void }) {
  const opcoes = [{ chave: "", nome: "Consolidado", cor: "" }, ...ORDEM_TIPOS.map((t) => ({ chave: t as string, nome: TIPOS_EXECUCAO[t].nome, cor: TIPOS_EXECUCAO[t].cor }))];
  return (
    <div role="tablist" aria-label="Tipo de execução" className="emd-segmento flex min-w-0 items-center gap-0.5 rounded-[0.625rem] bg-slate-200/60 p-0.5 max-sm:w-full">
      {opcoes.map((t) => (
        <button
          key={t.chave || "todos"}
          type="button"
          role="tab"
          aria-selected={valor === t.chave}
          title={t.nome}
          onClick={() => aoMudar(t.chave)}
          className={cn(
            "inline-flex min-h-9 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs transition-all duration-200 max-sm:flex-1 sm:min-h-6",
            valor === t.chave ? "bg-white font-semibold text-cataguases-marinho shadow-sm" : "font-medium text-slate-700 hover:text-cataguases-marinho"
          )}
        >
          {t.cor && <span className="h-1.5 w-1.5 flex-none rounded-full" style={{ backgroundColor: t.cor }} aria-hidden />}
          <span className={t.chave ? "hidden 2xl:inline" : "max-sm:hidden"}>{t.nome}</span>
          {t.chave ? <span className="2xl:hidden">{NOME_CURTO[t.chave] ?? t.nome}</span> : <span className="sm:hidden">Todas</span>}
          <span className="tabular-nums text-slate-600">{contagens[t.chave] ?? 0}</span>
        </button>
      ))}
    </div>
  );
}
