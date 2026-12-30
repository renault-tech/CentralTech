"use client";

import * as React from "react";

import { paraNumero, Secao } from "@/components/emendas/config/editores";
import { Campo, CLASSE_BOTAO, CLASSE_BOTAO_COMPACTO, Mensagem } from "@/components/modulo/ui";
import { salvarExercicio } from "@/lib/emendas/actions-config";
import { brl } from "@/lib/emendas/regras";
import type { Exercicio } from "@/types/emendas";

const CAMPO = "min-h-10 w-full rounded-[0.625rem] border border-slate-300 bg-white px-2.5 text-sm tabular-nums text-cataguases-marinho outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:min-h-9";
const emTexto = (v: number) => v.toFixed(2).replace(".", ",");

/** Cota por vereador e mínimo da saúde do ano, com a conta sugerida a partir do teto e de quantos vereadores há. */
export function EditorCotaESaude({ exercicio, vereadoresAtivos, teto }: { exercicio: Exercicio; vereadoresAtivos: number; teto: number | null }) {
  const [cota, setCota] = React.useState(emTexto(Number(exercicio.cota_por_vereador)));
  const [saude, setSaude] = React.useState(String(exercicio.percentual_saude_min));
  const [ocupado, iniciar] = React.useTransition();
  const [msg, setMsg] = React.useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const sugerida = teto && vereadoresAtivos ? Math.floor((teto / vereadoresAtivos) * 100) / 100 : null;
  return (
    <Secao titulo="Cota por vereador e saúde">
      <form
        className="flex flex-col gap-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          iniciar(async () => {
            const r = await salvarExercicio({ ano: exercicio.ano, cota: paraNumero(cota) ?? 0, saudeMin: paraNumero(saude) ?? 50, rcl: exercicio.rcl, percentualRcl: exercicio.percentual_rcl, situacao: exercicio.situacao });
            setMsg(r.sucesso ? { tipo: "ok", texto: "Cota e mínimo da saúde salvos." } : { tipo: "erro", texto: r.erro });
          });
        }}
      >
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-4">
          <Campo rotulo="Cota por vereador (R$)" htmlFor="ex-cota" dica="O cadastro não aceita emendas acima dela.">
            <input id="ex-cota" inputMode="decimal" required className={CAMPO} value={cota} onChange={(e) => { setCota(e.target.value); setMsg(null); }} />
          </Campo>
          <Campo rotulo="Mínimo na saúde (%)" htmlFor="ex-saude" dica="Abaixo dele a plataforma avisa, sem bloquear.">
            <input id="ex-saude" inputMode="decimal" required className={CAMPO} value={saude} onChange={(e) => { setSaude(e.target.value); setMsg(null); }} />
          </Campo>
        </div>
        {sugerida !== null && Math.abs(sugerida - (paraNumero(cota) ?? 0)) > 0.01 && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            Limite de {brl(teto as number)} dividido por {vereadoresAtivos} vereadores ativos: {brl(sugerida)}.
            <button type="button" className={CLASSE_BOTAO_COMPACTO} onClick={() => { setCota(emTexto(sugerida)); setMsg(null); }}>Usar este valor</button>
          </p>
        )}
        {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
        <button type="submit" className={`${CLASSE_BOTAO} self-start`} disabled={ocupado}>{ocupado ? "Salvando…" : "Salvar"}</button>
      </form>
    </Secao>
  );
}
