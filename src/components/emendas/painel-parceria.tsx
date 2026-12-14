"use client";

import * as React from "react";
import { AlertTriangle, Pencil } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BOTAO_PRIMARIO, BOTAO_SECUNDARIO, CAMPO } from "@/components/emendas/detalhe-emenda";
import { atualizarVigenciaPelaAssinatura, salvarExecucao } from "@/lib/emendas/actions";
import { BaseLegalDica } from "@/components/emendas/base-legal";
import { PainelPrestacao } from "@/components/emendas/painel-prestacao";
import { mascararProcessos } from "@/lib/emendas/processo-licitatorio";
import { dataBr, quitadaDentroDaVigencia, situacaoVigencia } from "@/lib/emendas/regras";
import type { ExecucaoEmenda, Modalidade } from "@/types/emendas";

type Campos = {
  instrumento: "termo_fomento" | "convenio";
  numeroTermo: string;
  processoLicitatorio: string;
  vigenciaInicio: string;
  vigenciaFim: string;
  dataPublicacaoExtrato: string;
  dataExtratoSaneador: string;
  contaBancaria: string;
  gestorOsc: string;
  gestorPmc: string;
  observacao: string;
};

function hojeLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function paraCampos(x: ExecucaoEmenda | null): Campos {
  return {
    instrumento: x?.instrumento ?? "termo_fomento",
    numeroTermo: x?.numero_termo ?? "",
    processoLicitatorio: x?.processo_licitatorio ?? "",
    vigenciaInicio: x?.vigencia_inicio ?? "",
    vigenciaFim: x?.vigencia_fim ?? "",
    dataPublicacaoExtrato: x?.data_publicacao_extrato ?? "",
    dataExtratoSaneador: x?.data_extrato_saneador ?? "",
    contaBancaria: x?.conta_bancaria ?? "",
    gestorOsc: x?.gestor_osc ?? "",
    gestorPmc: x?.gestor_pmc ?? "",
    observacao: x?.observacao ?? "",
  };
}

/**
 * Parceria e execução: termo, vigência (cronograma), extrato, envio para
 * pagamento, conta e gestores — os dados da planilha de cumprimento. Edita quem
 * registra a execução da emenda (a RLS de `emendas.execucao` decide).
 */
export function PainelParceria({
  emendaId,
  modalidade,
  execucao,
  podeEditar,
  permiteConvenio = false,
  pagamentos,
  termoAssinadoEm = null,
}: {
  /** Data de assinatura lida do termo/convênio anexado: o documento vale mais que o cadastro. */
  termoAssinadoEm?: string | null;
  emendaId: string;
  modalidade: Modalidade;
  execucao: ExecucaoEmenda | null;
  podeEditar: boolean;
  /** Emendas de ente/consórcio podem ter convênio (contrato de rateio) no lugar do termo de fomento. */
  permiteConvenio?: boolean;
  /** Valores e data do último pagamento: se o repasse foi todo pago dentro da vigência, o prazo não é alerta (mesma regra da pendência). */
  pagamentos?: { empenhado: number; pago: number; ultimoPagamento: string | null };
}) {
  const [editando, setEditando] = React.useState(false);
  const [aviso, setAviso] = React.useState<string | null>(null);
  const [atualizando, setAtualizando] = React.useState(false);
  const repasse = modalidade === "repasse";
  const vigenciaBruta = situacaoVigencia(execucao?.vigencia_fim, hojeLocal());
  const quitada = !!pagamentos && quitadaDentroDaVigencia(execucao?.vigencia_fim, hojeLocal(), pagamentos);
  const vigencia = vigenciaBruta && quitada ? { texto: `${vigenciaBruta.texto.replace(" — acompanhar a prestação de contas", "")} · repasse pago dentro da vigência`, alerta: false } : vigenciaBruta;
  const convenio = execucao?.instrumento === "convenio";
  const divergeDoTermo = repasse && !!termoAssinadoEm && !!execucao?.vigencia_inicio && execucao.vigencia_inicio.slice(0, 10) !== termoAssinadoEm;
  const semExtrato = repasse && !!execucao?.numero_termo && !execucao.data_publicacao_extrato;

  const linhas: [string, string | null][] = repasse
    ? [
        [convenio ? "Convênio (contrato de rateio)" : "Termo de parceria", execucao?.numero_termo ? `nº ${execucao.numero_termo}` : null],
        [
          "Vigência (cronograma de execução)",
          execucao?.vigencia_inicio || execucao?.vigencia_fim ? `${dataBr(execucao?.vigencia_inicio)} a ${dataBr(execucao?.vigencia_fim)}` : null,
        ],
        [convenio ? "Publicação do convênio" : "Publicação do extrato", execucao?.data_publicacao_extrato ? dataBr(execucao.data_publicacao_extrato) : null],
        ...(execucao?.data_extrato_saneador ? ([["Publicação do despacho saneador", dataBr(execucao.data_extrato_saneador)]] as [string, string][]) : []),
        ["Conta bancária da entidade", execucao?.conta_bancaria ?? null],
        ["Gestor da parceria na entidade", execucao?.gestor_osc ?? null],
        ["Gestor da parceria na Prefeitura", execucao?.gestor_pmc ?? null],
      ]
    : [
        ["Processo licitatório", execucao?.processo_licitatorio ?? null],
        ["Gestor na Prefeitura", execucao?.gestor_pmc ?? null],
      ];

  return (
    <div className="flex flex-col gap-4">
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-cataguases-marinho">
          {repasse ? "Parceria e execução" : "Execução"}
          {repasse && <BaseLegalDica chave={convenio ? "convenio_publicacao" : "termo_extrato"} />}
        </h2>
        {podeEditar && (
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#6B4FBB] hover:underline"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Editar
          </button>
        )}
      </div>

      {(vigencia?.alerta || semExtrato || divergeDoTermo) && (
        <ul className="mb-3 flex flex-col gap-1.5">
          {divergeDoTermo && (
            <li className="flex flex-wrap items-start gap-x-2 gap-y-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden />
              <span className="min-w-0 flex-1">
                O termo anexado foi assinado em <strong>{dataBr(termoAssinadoEm as string)}</strong>, mas o cadastro diz que a vigência começa em {dataBr(execucao?.vigencia_inicio as string)}. Vale o documento.
              </span>
              {podeEditar && (
                <button
                  type="button"
                  disabled={atualizando}
                  onClick={async () => {
                    setAtualizando(true);
                    const r = await atualizarVigenciaPelaAssinatura(emendaId);
                    setAtualizando(false);
                    setAviso(r.sucesso ? "Cadastro atualizado pela assinatura do termo." : r.erro ?? "Não foi possível atualizar.");
                  }}
                  className="min-h-8 rounded-md border border-amber-300 bg-white px-2 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  Atualizar pela assinatura do termo
                </button>
              )}
            </li>
          )}
          {vigencia?.alerta && (
            <li className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden /> {vigencia.texto}
            </li>
          )}
          {semExtrato && (
            <li className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden /> {convenio ? "Convênio ainda sem data de publicação" : "Extrato do termo ainda sem data de publicação"}
            </li>
          )}
        </ul>
      )}

      <dl className="flex flex-col gap-2.5 text-[0.8125rem]">
        {linhas.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-slate-500">{k}</dt>
            <dd className="mt-0.5 break-words font-medium text-cataguases-marinho">{v || "—"}</dd>
          </div>
        ))}
        {vigencia && !vigencia.alerta && <p className="text-xs text-slate-500">{vigencia.texto}</p>}
        {execucao?.observacao && (
          <div>
            <dt className="text-xs text-slate-500">Observação</dt>
            <dd className="mt-0.5 whitespace-pre-line text-slate-700">{execucao.observacao}</dd>
          </div>
        )}
      </dl>

      {aviso && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" role="status">{aviso}</p>}

      {podeEditar && editando && (
        <DialogoParceria
          aberto
          aoFechar={() => setEditando(false)}
          aoAvisar={setAviso}
          emendaId={emendaId}
          repasse={repasse}
          permiteConvenio={permiteConvenio}
          inicial={paraCampos(execucao)}
        />
      )}
    </section>
    {repasse && <PainelPrestacao emendaId={emendaId} />}
    </div>
  );
}

function DialogoParceria({
  aberto,
  aoFechar,
  aoAvisar,
  emendaId,
  repasse,
  permiteConvenio,
  inicial,
}: {
  aberto: boolean;
  aoFechar: () => void;
  aoAvisar: (aviso: string | null) => void;
  emendaId: string;
  repasse: boolean;
  permiteConvenio: boolean;
  inicial: Campos;
}) {
  // Montado só enquanto aberto: reabre sempre com o que está salvo.
  const [c, setC] = React.useState(inicial);
  const [enviando, setEnviando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);

  const campo = (k: keyof Campos) => ({
    value: c[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setC((v) => ({ ...v, [k]: e.target.value })),
  });

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    const r = await salvarExecucao({ emendaId, ...c });
    setEnviando(false);
    if (!r.sucesso) return setErro(r.erro);
    aoAvisar(r.aviso ?? null);
    aoFechar();
  }

  const convenio = c.instrumento === "convenio";
  const rotulo = "flex flex-col gap-1.5 text-[0.8125rem] font-medium text-cataguases-marinho";
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{repasse ? "Parceria e execução" : "Execução"}</DialogTitle>
          <DialogDescription>
            Dados do acompanhamento. As fases (termo, empenho, envio para pagamento, pagamento) continuam sendo registradas como andamento.
          </DialogDescription>
        </DialogHeader>
        <form className="mt-4 flex flex-col gap-3.5" onSubmit={salvar}>
          <div className="grid gap-3.5 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
            {repasse && permiteConvenio && (
              <label className={`${rotulo} sm:col-span-2`}>
                Instrumento da parceria
                <select
                  className={CAMPO}
                  value={c.instrumento}
                  onChange={(e) => setC((v) => ({ ...v, instrumento: e.target.value as Campos["instrumento"] }))}
                >
                  <option value="termo_fomento">Termo de fomento ou de colaboração (MROSC)</option>
                  <option value="convenio">Convênio (contrato de rateio com consórcio público)</option>
                </select>
                {convenio && (
                  <span className="text-xs font-normal text-slate-600">
                    Sem plano de trabalho nem extrato do art. 38 da Lei 13.019. Os documentos exigidos passam a ser o próprio convênio (contrato de rateio) e a sua publicação.
                  </span>
                )}
              </label>
            )}
            {repasse ? (
              <>
                <label className={rotulo}>
                  {convenio ? "Nº do convênio (contrato de rateio)" : "Nº do termo de parceria"}
                  <input className={CAMPO} maxLength={40} placeholder="027/2026" {...campo("numeroTermo")} />
                </label>
                <label className={rotulo}>
                  <span className="flex items-center gap-1.5">{convenio ? "Publicação do convênio" : "Publicação do extrato"} <BaseLegalDica chave={convenio ? "convenio_publicacao" : "termo_extrato"} /></span>
                  <input type="date" className={CAMPO} {...campo("dataPublicacaoExtrato")} />
                </label>
                <label className={rotulo}>
                  Início da vigência
                  <input type="date" className={CAMPO} {...campo("vigenciaInicio")} />
                </label>
                <label className={rotulo}>
                  <span className="flex items-center gap-1.5">Fim da vigência <BaseLegalDica chave={convenio ? "convenio_vigencia" : "prestacao_contas"} /></span>
                  <input type="date" className={CAMPO} {...campo("vigenciaFim")} />
                </label>
              </>
            ) : (
              <label className={`${rotulo} sm:col-span-2`}>
                Processo licitatório (nº do processo no IPM)
                <input
                  className={CAMPO}
                  maxLength={80}
                  inputMode="numeric"
                  placeholder="Ex.: 53  ou  53; 180"
                  {...campo("processoLicitatorio")}
                  onChange={(e) => setC((v) => ({ ...v, processoLicitatorio: mascararProcessos(e.target.value) }))}
                />
                <span className="text-[0.75rem] font-normal text-slate-500">Só o número do processo (não o da licitação). Vários: separe com “;”.</span>
              </label>
            )}
            <label className={rotulo}>
              Gestor na Prefeitura
              <input className={CAMPO} maxLength={200} {...campo("gestorPmc")} />
            </label>
            {repasse && (
              <>
                <label className={rotulo}>
                  Gestor na entidade
                  <input className={CAMPO} maxLength={200} {...campo("gestorOsc")} />
                </label>
                <label className={rotulo}>
                  <span className="flex items-center gap-1.5">Conta bancária da entidade <BaseLegalDica chave={convenio ? "convenio_conta" : "conta_parceria"} /></span>
                  <input className={CAMPO} maxLength={200} {...campo("contaBancaria")} />
                </label>
              </>
            )}
            <label className={`${rotulo} sm:col-span-2`}>
              Observação
              <textarea className={CAMPO} rows={3} maxLength={2000} {...campo("observacao")} />
            </label>
          </div>
          {erro && (
            <p className="text-sm text-red-700" role="alert">
              {erro}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className={BOTAO_SECUNDARIO} onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className={BOTAO_PRIMARIO} disabled={enviando}>
              {enviando ? "Salvando…" : "Salvar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
