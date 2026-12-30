"use client";

import * as React from "react";
import Link from "next/link";

import { CaixaInfo, CaixaLinhas, CaixaNota, CaixaTitulo } from "@/components/modulo/caixa-info";
import { COR_DINHEIRO } from "@/lib/emendas/cores-financeiras";
import type { BaseDeExecucao } from "@/lib/emendas/estado-financeiro";
import { brl, brlCurto, pct } from "@/lib/emendas/regras";
import { Valor } from "@/components/modulo/valor-exato";
import { qtd } from "@/lib/plural";

/** O valor a executar (indicado menos as impedidas) dividido pelo que foi de fato pago, empenhado e não pago, e sem empenho (mesmas cores dos gráficos). */
export const SITUACOES_CARTAO = [
  { chave: "din_pago", nome: "Pago", cor: COR_DINHEIRO.pago },
  { chave: "din_apagar", nome: "Falta pagar", cor: COR_DINHEIRO.aPagar },
  { chave: "din_sem", nome: "Falta empenhar", cor: COR_DINHEIRO.semEmpenhar },
] as const;

export type ClasseCartao = { chave: (typeof SITUACOES_CARTAO)[number]["chave"]; n: number; valor: number };

export type DadosCartao = {
  chave: string;
  href: string;
  sobretitulo?: string;
  titulo: string;
  selo?: { texto: string; tom: "ok" | "alerta" | "neutro" };
  /** Base de execução: `valor` é a barra inteira e a referência dos percentuais. */
  base: BaseDeExecucao;
  quantidade: number;
  classes: ClasseCartao[];
  rodapeExtra?: string;
};

const TOM = { ok: "bg-green-100 text-green-800", alerta: "bg-amber-100 text-amber-900", neutro: "bg-slate-100 text-slate-600" } as const;

/** Legenda discreta, uma vez só, acima dos cartões. */
export function LegendaSituacoes() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-slate-500" aria-label="Legenda das cores das barras">
      {SITUACOES_CARTAO.map((s) => (
        <li key={s.chave} className="flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-2 flex-none rounded-[2px]" style={{ backgroundColor: s.cor }} />
          {s.nome}
        </li>
      ))}
    </ul>
  );
}

export function CartaoAgrupado({ d }: { d: DadosCartao }) {
  const b = d.base;
  const base = b.valor || 1;
  return (
    <CaixaInfo
      as="div"
      largura={320}
      className="min-w-0"
      conteudo={
        <>
          <CaixaTitulo rotulo={d.sobretitulo ?? "A executar"} valor={d.titulo} lado={brl(b.valor)} ladoApoio="a executar" />
          {b.impedido > 0 && <CaixaLinhas linhas={[{ rotulo: "Indicado", valor: brl(b.indicado), cor: COR_DINHEIRO.indicado }, { rotulo: "Impedidas (fora da conta)", valor: brl(b.impedido), apoio: `${b.impedidas} emenda${b.impedidas === 1 ? "" : "s"}` }]} />}
          <CaixaLinhas
            linhas={SITUACOES_CARTAO.map((s) => {
              const c = d.classes.find((x) => x.chave === s.chave);
              return { rotulo: s.nome, valor: brl(c?.valor ?? 0), apoio: `${c?.n ?? 0} emenda${(c?.n ?? 0) === 1 ? "" : "s"}`, cor: s.cor };
            })}
          />
          <CaixaLinhas
            linhas={[
              { rotulo: "Empenhado", valor: brl(b.empenhado), apoio: pct(b.pctEmpenhado, 0), cor: COR_DINHEIRO.empenhado },
              { rotulo: "Pago", valor: brl(b.pago), cor: COR_DINHEIRO.pago, apoio: pct(b.pctPago, 0) },
              { rotulo: "Empenhado a pagar", valor: brl(b.aPagar), cor: COR_DINHEIRO.aPagar },
            ]}
          />
          <CaixaNota>Clique para abrir.</CaixaNota>
        </>
      }
    >
      <Link href={d.href} className="group flex h-full flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-[color:var(--modulo)]">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {d.sobretitulo && <span className="font-mono text-xs text-slate-500">{d.sobretitulo}</span>}
            <h2 className="break-words text-[0.9375rem] font-semibold text-cataguases-marinho group-hover:text-[#4C3494]">{d.titulo}</h2>
          </div>
          {d.selo && <span className={`flex-none rounded-full px-2 py-0.5 text-[0.75rem] ${TOM[d.selo.tom]}`}>{d.selo.texto}</span>}
        </div>
        <div className="flex h-3 overflow-hidden rounded bg-slate-100" role="img" aria-label={SITUACOES_CARTAO.map((s) => `${s.nome}: ${brlCurto(d.classes.find((c) => c.chave === s.chave)?.valor ?? 0)}`).join("; ")}>
          {SITUACOES_CARTAO.map((s) => {
            const v = d.classes.find((c) => c.chave === s.chave)?.valor ?? 0;
            return v > 0 ? <span key={s.chave} className="emd-preenche" style={{ width: `${(v / base) * 100}%`, backgroundColor: s.cor }} /> : null;
          })}
        </div>
        <div className="mt-auto flex justify-between gap-2 text-xs text-slate-600">
          <span>
            {qtd(d.quantidade, "emenda")} · <Valor v={b.valor} rotulo="Valor a executar" /> a executar
            {d.rodapeExtra ? ` · ${d.rodapeExtra}` : ""}
          </span>
          <span className="flex-none font-semibold text-cataguases-marinho">{pct(b.pctPago, 0)} pago</span>
        </div>
      </Link>
    </CaixaInfo>
  );
}
