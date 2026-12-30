"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";

import { CLASSE_BOTAO_COMPACTO, Mensagem, Selo } from "@/components/modulo/ui";
import { aplicarDefinicao } from "@/lib/emendas/ciclo/actions-definicoes";
import type { Definicao, GrupoDefinicoes } from "@/lib/emendas/ciclo/definicoes";
import { cn } from "@/lib/utils";

const SITUACAO: Record<GrupoDefinicoes["situacao"], { texto: string; tom: "neutro" | "ambar" | "verde" }> = {
  falta: { texto: "Ainda não chegou", tom: "neutro" },
  conferir: { texto: "A conferir", tom: "ambar" },
  ok: { texto: "Conferida", tom: "verde" },
};

type Chave = Parameters<typeof aplicarDefinicao>[0]["chave"];

/** O que cada lei ou parecer ainda pode definir, com o valor que vale enquanto isso. Nada aqui impede de seguir. */
export function ADefinir({ ano, grupos, podeDecidir }: { ano: number; grupos: GrupoDefinicoes[]; podeDecidir: boolean }) {
  const [msg, setMsg] = React.useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = React.useState<string | null>(null);
  const [, iniciar] = React.useTransition();
  const gravar = (chave: string, valor: number | string | null) => {
    setOcupado(chave);
    iniciar(async () => {
      const r = await aplicarDefinicao({ ano, chave: chave as Chave, valor });
      setMsg(r.sucesso ? { tipo: "ok", texto: r.aviso ?? "Salvo." } : { tipo: "erro", texto: r.erro });
      setOcupado(null);
    });
  };
  // O que a lei já diz diferente vem primeiro.
  const ordenados = [...grupos].sort((a, b) => Number(b.itens.some((i) => i.lidos.length)) - Number(a.itens.some((i) => i.lidos.length)));

  return (
    <div className="flex flex-col gap-2.5">
      {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
      <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200">
        {ordenados.map((g) => (
          <li key={g.documento} className="px-3 py-2.5">
            <div className="mb-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h4 className="text-[0.8125rem] font-semibold text-cataguases-marinho">{g.nome}</h4>
              {g.documento !== "contabilidade" && <Selo tom={SITUACAO[g.situacao].tom}>{SITUACAO[g.situacao].texto}</Selo>}
            </div>
            <ul className="flex flex-col gap-1.5">
              {g.itens.map((d) => (
                <Item key={d.chave} d={d} ocupado={ocupado === d.chave} podeDecidir={podeDecidir} aoGravar={(v) => gravar(d.chave, v)} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Item({ d, ocupado, podeDecidir, aoGravar }: { d: Definicao; ocupado: boolean; podeDecidir: boolean; aoGravar: (v: number | string | null) => void }) {
  const diferente = d.lidos.length > 0;
  return (
    <li className={cn("text-[0.8125rem] leading-snug", diferente && "rounded-md bg-amber-50 px-2.5 py-2 text-amber-950")}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="min-w-0 flex-1 basis-56">
          <Link href={d.href} className="font-medium text-cataguases-marinho underline-offset-2 hover:underline">{d.titulo}</Link>
          <span className={diferente ? "" : "text-slate-600"}>: {d.valendo ? `vale ${d.valendo}` : d.semValor}. </span>
          <span className={cn("text-xs", diferente ? "text-amber-900" : "text-slate-500")}>{d.efeito}</span>
        </p>
        {ocupado && <Loader2 className="h-4 w-4 animate-spin" aria-label="Salvando" />}
        {!ocupado && podeDecidir && d.confirmavel && !diferente && (
          <button type="button" className={CLASSE_BOTAO_COMPACTO} aria-label={`${d.valendo ? "Está certo" : "Já conferi"}: ${d.titulo}${d.valendo ? `, ${d.valendo}` : ""}`} onClick={() => aoGravar(null)}>
            {d.valendo ? "Está certo" : "Já conferi"}
          </button>
        )}
        {!podeDecidir || (!d.confirmavel && !diferente) ? <Link href={d.href} aria-label={`Abrir: ${d.titulo}`} className="text-[color:var(--modulo-tinta)]"><ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link> : null}
      </div>
      {d.lidos.map((l) => (
        <div key={`${l.valor}${l.referencia}`} className="mt-1.5">
          <p>
            <b className="font-semibold">{l.norma}, {l.referencia}, diz {l.texto}.</b> <span className="text-xs">“{l.trecho.length > 240 ? `${l.trecho.slice(0, 240)}…` : l.trecho}”</span>
          </p>
        </div>
      ))}
      {diferente && podeDecidir && !ocupado && (
        <p className="mt-1.5 flex flex-wrap gap-2">
          {d.lidos.map((l) => (
            <button key={`${l.valor}${l.referencia}`} type="button" className={CLASSE_BOTAO_COMPACTO} onClick={() => aoGravar(l.valor)}>
              Usar {l.texto}
            </button>
          ))}
          {d.confirmavel && (
            <button type="button" className={CLASSE_BOTAO_COMPACTO} onClick={() => aoGravar(null)}>
              Manter {d.valendo ?? "como está"}
            </button>
          )}
        </p>
      )}
    </li>
  );
}
