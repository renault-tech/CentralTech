"use client";

import * as React from "react";

import { Secao } from "@/components/emendas/config/editores";
import { Campo, CLASSE_BOTAO, Mensagem } from "@/components/modulo/ui";
import { salvarRegrasDoAno } from "@/lib/emendas/ciclo/actions";
import { inicioDaExecucao, limiteDoEmpenho, regrasDoExercicio, type RegrasAno } from "@/lib/emendas/ciclo/regras-ano";
import { dataBr } from "@/lib/emendas/regras";
import type { Exercicio } from "@/types/emendas";

const CAMPO = "min-h-10 w-full rounded-[0.625rem] border border-slate-300 bg-white px-2.5 text-sm text-cataguases-marinho outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:min-h-9";

/** Regras que mudam de ano para ano. Mudar aqui muda a cobrança e os prazos só deste exercício. */
export function EditorRegrasDoAno({ exercicio }: { exercicio: Exercicio }) {
  const [loa, setLoa] = React.useState(exercicio.loa_publicada_em ?? "");
  const [r, setR] = React.useState<RegrasAno>(() => regrasDoExercicio(exercicio));
  const [ocupado, iniciar] = React.useTransition();
  const [msg, setMsg] = React.useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const muda = <K extends keyof RegrasAno>(k: K, v: RegrasAno[K]) => {
    setR((x) => ({ ...x, [k]: v }));
    setMsg(null);
  };
  const previsto = { ano: exercicio.ano, regras: r, loa_publicada_em: loa || null };

  return (
    <Secao titulo={`Regras de ${exercicio.ano}`} apoio="Valem só para este exercício.">
      <form
        className="flex flex-col gap-5"
        onSubmit={(ev) => {
          ev.preventDefault();
          iniciar(async () => {
            const res = await salvarRegrasDoAno({ ano: exercicio.ano, loaPublicadaEm: loa || null, regras: r });
            setMsg(res.sucesso ? { tipo: "ok", texto: res.aviso ?? "Regras salvas." } : { tipo: "erro", texto: res.erro });
          });
        }}
      >
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-4">
          <Campo rotulo="Publicação da LOA" htmlFor="ra-loa" dica="Dela contam os prazos de análise e de remanejamento.">
            <input id="ra-loa" type="date" className={CAMPO} value={loa} onChange={(e) => { setLoa(e.target.value); setMsg(null); }} />
          </Campo>
          <Campo rotulo="Dias para analisar e comunicar a Câmara" htmlFor="ra-an" dica="Conforme a LDO do ano.">
            <input id="ra-an" type="number" min={1} max={365} required className={CAMPO} value={r.dias_analise} onChange={(e) => muda("dias_analise", Number(e.target.value))} />
          </Campo>
          <Campo rotulo="Dias para a Câmara remanejar" htmlFor="ra-rem" dica="Contam do fim da análise.">
            <input id="ra-rem" type="number" min={1} max={365} required className={CAMPO} value={r.dias_remanejamento} onChange={(e) => muda("dias_remanejamento", Number(e.target.value))} />
          </Campo>
          <Campo rotulo="Início da execução direta" htmlFor="ra-ini" dica={`Em branco: ${dataBr(inicioDaExecucao({ ...previsto, regras: { ...r, inicio_execucao: null } }))}.`}>
            <input id="ra-ini" type="date" className={CAMPO} value={r.inicio_execucao ?? ""} onChange={(e) => muda("inicio_execucao", e.target.value || null)} />
          </Campo>
          <Campo rotulo="Último dia para empenhar" htmlFor="ra-emp" dica={`Em branco: ${dataBr(limiteDoEmpenho({ ano: exercicio.ano }))}. Use a data do decreto de encerramento, se houver.`}>
            <input id="ra-emp" type="date" min={`${exercicio.ano}-01-01`} max={`${exercicio.ano}-12-31`} className={CAMPO} value={r.limite_empenho ?? ""} onChange={(e) => muda("limite_empenho", e.target.value || null)} />
          </Campo>
        </div>
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-1 text-[0.8125rem] font-semibold text-slate-700">Exigências do ano</legend>
          <Exigencia marcada={r.exige_parecer_secretaria} aoMudar={(v) => muda("exige_parecer_secretaria", v)} titulo="Parecer de cada secretaria sobre a execução das emendas dela" apoio="Desligado, vale só o parecer jurídico único do exercício." />
          <Exigencia marcada={r.exige_notas_atesto} aoMudar={(v) => muda("exige_notas_atesto", v)} titulo="Notas fiscais anexadas para gerar o atesto e concluir a emenda" apoio="Desligado, o atesto sai com os lançamentos registrados." />
        </fieldset>
        {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
        <button type="submit" className={`${CLASSE_BOTAO} self-start`} disabled={ocupado}>
          {ocupado ? "Salvando…" : "Salvar regras"}
        </button>
      </form>
    </Secao>
  );
}

function Exigencia({ marcada, aoMudar, titulo, apoio }: { marcada: boolean; aoMudar: (v: boolean) => void; titulo: string; apoio: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm">
      <input type="checkbox" className="mt-0.5 h-4 w-4 flex-none accent-[color:var(--modulo-tinta)]" checked={marcada} onChange={(e) => aoMudar(e.target.checked)} />
      <span>
        <span className="font-medium text-cataguases-marinho">{titulo}</span>
        <span className="block text-xs text-slate-600">{apoio}</span>
      </span>
    </label>
  );
}
