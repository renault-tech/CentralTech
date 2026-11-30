"use client";

import * as React from "react";

import { DicaAjuda } from "@/components/emendas/dica-ajuda";
import { BOTAO_PRIMARIO, CAMPO } from "@/components/emendas/detalhe-emenda";
import { obterPrestacao, salvarPrestacao, type PrestacaoDaEmenda } from "@/lib/emendas/actions-acompanhamento";
import { ROTULO_FASE, ROTULO_PRESTACAO, SITUACOES_PRESTACAO, faseDeAcompanhamento, prazoDaPrestacao, type SituacaoPrestacao } from "@/lib/emendas/acompanhamento";
import { dataBr } from "@/lib/emendas/regras";

const TEXTO_PRAZO = (
  <>
    A entidade apresenta a prestação de contas final em até 90 dias depois do fim da vigência, prorrogável por até 30 dias com justificativa
    (Lei 13.019, art. 69). A Prefeitura analisa e decide: aprovada ou rejeitada, com devolução e providências. Conferir com o Jurídico.
  </>
);

/** Prestação de contas e execução de uma parceria de repasse: continua aberta depois do encerramento financeiro. */
export function PainelPrestacao({ emendaId }: { emendaId: string }) {
  const [dados, setDados] = React.useState<PrestacaoDaEmenda | null | undefined>(undefined);
  const [situacao, setSituacao] = React.useState<SituacaoPrestacao>("pendente");
  const [entregueEm, setEntregueEm] = React.useState("");
  const [decisaoEm, setDecisaoEm] = React.useState("");
  const [observacao, setObservacao] = React.useState("");
  const [erro, setErro] = React.useState<string | null>(null);
  const [ok, setOk] = React.useState(false);
  const [salvando, setSalvando] = React.useState(false);

  const aplicar = React.useCallback((d: PrestacaoDaEmenda | null) => {
    setDados(d);
    if (d) {
      setSituacao(d.situacao);
      setEntregueEm(d.entregueEm ?? "");
      setDecisaoEm(d.decisaoEm ?? "");
      setObservacao(d.observacao ?? "");
    }
  }, []);
  React.useEffect(() => {
    let vivo = true;
    obterPrestacao(emendaId).then((d) => vivo && aplicar(d));
    return () => {
      vivo = false;
    };
  }, [emendaId, aplicar]);

  if (dados === undefined) return <p className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">Carregando a prestação de contas…</p>;
  if (dados === null) return null;

  const hoje = new Date().toISOString().slice(0, 10);
  const fase = faseDeAcompanhamento({ hoje, inicio: dados.inicio, fim: dados.fim, prestacao: dados.situacao });
  const prazo = prazoDaPrestacao(dados.fim);

  async function gravar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setOk(false);
    const r = await salvarPrestacao({ emendaId, situacao, entregueEm: entregueEm || null, decisaoEm: decisaoEm || null, observacao });
    setSalvando(false);
    if (!r.sucesso) setErro(r.erro);
    else {
      setOk(true);
      aplicar(await obterPrestacao(emendaId));
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold text-cataguases-marinho">
        Execução, monitoramento e prestação de contas
        <DicaAjuda texto={TEXTO_PRAZO} rotulo="Prazos da lei" alinhar="inicio" />
      </h2>
      {!dados.encerrada ? (
        <p className="mt-2 text-xs text-slate-600">Estas fases seguem abertas depois do repasse. Encerre o repasse na aba Financeiro para acompanhá-las aqui e na aba Acompanhamento.</p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3 text-[0.8125rem]">
            <div>
              <dt className="text-xs text-slate-500">Momento atual</dt>
              <dd className="mt-0.5 font-medium text-cataguases-marinho">{dados.situacao === "aprovada" || dados.situacao === "rejeitada" ? ROTULO_PRESTACAO[dados.situacao] : ROTULO_FASE[fase]}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Vigência</dt>
              <dd className="mt-0.5 font-medium text-cataguases-marinho">{dados.inicio || dados.fim ? `${dataBr(dados.inicio)} a ${dataBr(dados.fim)}` : "Sem datas (ligue o termo e o plano)"}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Prazo da prestação (90 dias)</dt>
              <dd className="mt-0.5 font-medium text-cataguases-marinho">{prazo ? dataBr(prazo) : "—"}</dd>
            </div>
          </dl>
          {dados.podeDecidir ? (
            <form onSubmit={gravar} className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3 border-t border-slate-100 pt-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                Situação da prestação
                <select className={CAMPO} value={situacao} onChange={(e) => setSituacao(e.target.value as SituacaoPrestacao)}>
                  {SITUACOES_PRESTACAO.map((s) => (
                    <option key={s} value={s}>
                      {ROTULO_PRESTACAO[s]}
                    </option>
                  ))}
                </select>
              </label>
              {situacao !== "pendente" && (
                <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                  Entregue em
                  <input type="date" className={CAMPO} value={entregueEm} onChange={(e) => setEntregueEm(e.target.value)} />
                </label>
              )}
              {(situacao === "aprovada" || situacao === "rejeitada") && (
                <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                  Decisão em
                  <input type="date" className={CAMPO} value={decisaoEm} onChange={(e) => setDecisaoEm(e.target.value)} />
                </label>
              )}
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 sm:col-span-full">
                {situacao === "rejeitada" ? "Devolução e providências" : "Observação"}
                <textarea className={CAMPO} rows={2} maxLength={2000} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
              </label>
              {erro && (
                <p className="text-xs text-red-700 sm:col-span-full" role="alert">
                  {erro}
                </p>
              )}
              {ok && (
                <p className="text-xs text-emerald-700 sm:col-span-full" role="status">
                  Prestação de contas registrada.
                </p>
              )}
              <div className="flex justify-end sm:col-span-full">
                <button type="submit" className={BOTAO_PRIMARIO} disabled={salvando}>
                  {salvando ? "Salvando…" : "Registrar"}
                </button>
              </div>
            </form>
          ) : (
            dados.observacao && <p className="mt-3 whitespace-pre-line text-xs text-slate-700">{dados.observacao}</p>
          )}
        </>
      )}
    </section>
  );
}
