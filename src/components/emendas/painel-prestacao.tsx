"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";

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
  const [valorGlosado, setValorGlosado] = React.useState("");
  const [glosaObs, setGlosaObs] = React.useState("");
  const [glosaDevolvida, setGlosaDevolvida] = React.useState("");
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
      setValorGlosado(d.glosa.valor === null ? "" : String(d.glosa.valor).replace(".", ","));
      setGlosaObs(d.glosa.observacao ?? "");
      setGlosaDevolvida(d.glosa.devolvidaEm ?? "");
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
    const glosa = dados?.contaIrregular
      ? { valorGlosado: valorGlosado.trim() === "" ? null : Number(valorGlosado.replace(/\./g, "").replace(",", ".")), glosaObservacao: glosaObs, glosaDevolvidaEm: glosaDevolvida || null }
      : {};
    if (dados?.contaIrregular && glosa.valorGlosado !== null && glosa.valorGlosado !== undefined && !Number.isFinite(glosa.valorGlosado)) {
      setSalvando(false);
      setErro("Valor glosado inválido.");
      return;
    }
    const r = await salvarPrestacao({ emendaId, situacao, entregueEm: entregueEm || null, decisaoEm: decisaoEm || null, observacao, ...glosa });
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
          {dados.contaIrregular && (
            <div role="note" className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <p className="flex flex-wrap items-center gap-x-2 font-semibold">
                <AlertTriangle className="h-4 w-4 flex-none text-amber-700" aria-hidden />
                Atenção: conta irregular · prestação de contas reforçada
              </p>
              <p className="mt-1 text-amber-900">
                O repasse foi pago por inteiro em conta fora de banco público{dados.contaIrregular.conta ? ` (${dados.contaIrregular.conta})` : ""}; não há termo novo. Por orientação do Controle Interno, exija os extratos integrais na prestação e glose o que não tiver nexo comprovado. A prestação pode ser acompanhada desde já, sem esperar o fim da vigência.
              </p>
              <p className="mt-1.5">
                <strong>Extratos bancários integrais:</strong>{" "}
                {dados.extratosAnexados ? <span className="font-medium text-emerald-800">anexados</span> : <span className="font-medium text-red-800">faltam (anexe na aba Documentos)</span>}
              </p>
            </div>
          )}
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
              {dados.contaIrregular && (
                <fieldset className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3 sm:col-span-full">
                  <legend className="px-1 text-xs font-semibold text-amber-900">Glosa (gasto sem nexo comprovado)</legend>
                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                    Valor glosado (R$; 0 se tudo teve nexo)
                    <input inputMode="decimal" className={CAMPO} value={valorGlosado} onChange={(e) => setValorGlosado(e.target.value)} placeholder="0,00" />
                  </label>
                  {Number(valorGlosado.replace(/\./g, "").replace(",", ".")) > 0 && (
                    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                      Devolvido ao erário em
                      <input type="date" className={CAMPO} value={glosaDevolvida} onChange={(e) => setGlosaDevolvida(e.target.value)} />
                    </label>
                  )}
                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 sm:col-span-full">
                    O que foi glosado e por quê
                    <textarea className={CAMPO} rows={2} maxLength={2000} value={glosaObs} onChange={(e) => setGlosaObs(e.target.value)} />
                  </label>
                  <p className="text-xs text-amber-900 sm:col-span-full">Glosa sem devolução vira pendência de alta gravidade até a data da devolução ser registrada. Aprovar ou rejeitar exige extratos anexados e o valor glosado informado.</p>
                </fieldset>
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
