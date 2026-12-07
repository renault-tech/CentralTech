"use client";

import * as React from "react";

import { BOTAO_PRIMARIO, CAMPO } from "@/components/emendas/detalhe-emenda";
import { salvarConfigAvisos } from "@/lib/emendas/actions-avisos";
import { AvisoOk } from "@/components/ui/toaster";

/** Aviso antecipado do início da execução e do prazo da prestação de contas das parcerias de repasse. */
export function EditorAvisos({ inicial }: { inicial: { dias: number; inicio: boolean; prestacao: boolean } }) {
  const [dias, setDias] = React.useState(String(inicial.dias));
  const [inicio, setInicio] = React.useState(inicial.inicio);
  const [prestacao, setPrestacao] = React.useState(inicial.prestacao);
  const [erro, setErro] = React.useState<string | null>(null);
  const [ok, setOk] = React.useState(false);
  const [salvando, setSalvando] = React.useState(false);

  async function gravar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setOk(false);
    const r = await salvarConfigAvisos({ diasAntecedencia: Number(dias), avisarInicio: inicio, avisarPrestacao: prestacao });
    setSalvando(false);
    if (r.sucesso) setOk(true);
    else setErro(r.erro);
  }

  return (
    <form onSubmit={gravar} className="flex max-w-xl flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div>
        <h2 className="text-[0.9375rem] font-semibold text-cataguases-marinho">Avisos dos prazos das parcerias de repasse</h2>
        <p className="mt-1 text-xs text-slate-600">
          Todo dia, às 8h, a plataforma confere o cronograma de cada parceria e avisa os gestores no sino da Central. Cada prazo é avisado uma vez.
        </p>
      </div>
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        Avisar quantos dias antes
        <input type="number" min={1} max={180} inputMode="numeric" className={`${CAMPO} max-w-32`} value={dias} onChange={(e) => setDias(e.target.value)} />
      </label>
      <label className="flex items-start gap-2 text-sm text-slate-800">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={inicio} onChange={(e) => setInicio(e.target.checked)} />
        <span>
          Início da execução e monitoramento
          <span className="block text-xs text-slate-600">Usa a data de início da vigência (ou o início previsto do cronograma).</span>
        </span>
      </label>
      <label className="flex items-start gap-2 text-sm text-slate-800">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={prestacao} onChange={(e) => setPrestacao(e.target.checked)} />
        <span>
          Prazo da prestação de contas
          <span className="block text-xs text-slate-600">Fim da vigência mais 90 dias. Só avisa enquanto a prestação não foi entregue.</span>
        </span>
      </label>
      {erro && <p className="text-xs text-red-700" role="alert">{erro}</p>}
      {ok && <AvisoOk>Configuração salva.</AvisoOk>}
      <div>
        <button type="submit" className={BOTAO_PRIMARIO} disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}
