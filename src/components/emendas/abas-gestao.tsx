"use client";

import { NOME_ORIGEM } from "@/lib/emendas/ciclo/entendimentos";
import { BlocoContaIrregular } from "@/components/emendas/bloco-conta-irregular";
import { PainelAtesto } from "@/components/emendas/painel-atesto";
import * as React from "react";
import { CaixaInfo, CaixaNota, CaixaTitulo } from "@/components/modulo/caixa-info";
import { ChevronDown, CircleDashed, Minus } from "lucide-react";
import { cienciaDoVereadorAnexada } from "@/lib/emendas/impedimentos";

import { desfazerFase, justificarPendencia, removerJustificativa, salvarFase, type Resultado } from "@/lib/emendas/actions";
import { motivoBloqueioConclusao, type FaseCalculada } from "@/lib/emendas/fases";
import { NOME_GRAVIDADE, abertas, type Pendencia } from "@/lib/emendas/pendencias";
import { saneamentosDaEmenda } from "@/lib/emendas/saneamento";
import { MarcaEstado } from "@/components/emendas/ui";
import { DicaAjuda } from "@/components/emendas/dica-ajuda";
import { dataBr } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";
import { ROTULO_DRIVE, TIPOS_DRIVE, type ContextoFicha, type DocumentoDrive, type DocumentoExigido, type TipoDrive } from "@/lib/emendas/documentos-drive";
import type { DiligenciaImpedimento, Impedimento, SituacaoFase } from "@/types/emendas";
import { ProcessoImpedimento } from "@/components/emendas/processo-impedimento";
import { useDialogos } from "@/components/ui/dialogos";
import { DocumentosEmenda, HistoricoLinha, type LinhaDocumento } from "@/components/emendas/documentos-emenda";
import { progressoHabilitacao, type ItemHabilitacao } from "@/lib/emendas/habilitacao";
import type { DocumentoEnviadoRow } from "@/types/emendas";
import { CLASSE_BOTAO, CLASSE_BOTAO_SECUNDARIO } from "@/components/modulo/ui";

const CAMPO =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-cataguases-marinho outline-none focus:border-[#6B4FBB] focus:ring-1 focus:ring-[#6B4FBB]";
const BOTAO_PRIMARIO = CLASSE_BOTAO;
const BOTAO_SECUNDARIO = CLASSE_BOTAO_SECUNDARIO;

const NOME_SITUACAO: Record<SituacaoFase, string> = {
  pendente: "Pendente",
  em_andamento: "Em andamento",
  concluida: "Concluída",
  nao_se_aplica: "Não se aplica",
};

const ONDE_EDITAR: Record<string, string> = {
  loa: "Data de aprovação da LOA, em Configurações › Exercício",
  parecer: "Parecer da secretaria, em Configurações › Exequibilidade",
  empenho: "Aba Financeiro",
  liquidacao: "Aba Financeiro",
  pagamento: "Aba Financeiro",
  termo: "Bloco Parceria / execução",
  extrato: "Bloco Parceria / execução",
};

/** Bolinha da fase. Verde com V = concluída; amarela vazada com V = parcial (ainda há saldo);
 * triângulo amarelo vazado com ! = alerta; o resumo aparece ao passar o mouse. */
function Marca({ f }: { f: FaseCalculada }) {
  const resumo = [f.resumo, ...f.alertas.map((a) => `⚠ ${a}`)].join("\n");
  let corpo: React.ReactNode;
  if (f.alertas.length > 0) corpo = <MarcaEstado estado="alerta" />;
  else if (f.situacao === "concluida" && !f.parcial) corpo = <MarcaEstado estado="completo" />;
  else if (f.parcial) corpo = <MarcaEstado estado="parcial" />;
  else if (f.situacao === "em_andamento") corpo = <MarcaEstado estado="parcial" />;
  else if (f.situacao === "nao_se_aplica") corpo = <Minus className="h-5 w-5 text-slate-400" aria-hidden />;
  else corpo = <CircleDashed className="h-5 w-5 text-slate-400" aria-hidden />;
  return (
    <CaixaInfo
      conteudo={
        <>
          <CaixaTitulo rotulo="Fase" valor={f.fase.nome} />
          <CaixaNota>{f.resumo}</CaixaNota>
          {f.alertas.map((a) => (
            <p key={a} className="mt-1.5 text-[0.75rem] leading-snug text-amber-800">⚠ {a}</p>
          ))}
        </>
      }
    >
      <span aria-label={resumo.replace(/\n/g, " — ")} role="img" className="cursor-default">
        {corpo}
      </span>
    </CaixaInfo>
  );
}

/** Cor da linha que sai da fase: verde se concluída, amarela entre fases parciais, cinza no resto. */
function corDaLinha(f: FaseCalculada, proxima: FaseCalculada | undefined, cor: string): string {
  const emAndamento = (x: FaseCalculada) => x.parcial || x.alertas.length > 0 || x.situacao === "em_andamento";
  if (f.situacao === "concluida" && !f.parcial && f.alertas.length === 0) return cor;
  // Amarela enquanto a fase está parcial/com alerta e a seguinte já andou; cinza quando a seguinte nem começou.
  if (emAndamento(f) && proxima && (emAndamento(proxima) || proxima.situacao === "concluida")) return "#F59E0B";
  return "#E2E8F0";
}

function hojeLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ------------------------------------------------------------------ fases

/** Números do processo do Compras ligado à emenda, oferecidos como atalho no campo "Documento". */
export type AtalhosCompras = { processo: string | null; licitacao: string | null; contrato: string | null };

const DICAS_FASE: Record<string, { texto: string; sugere: ("processo" | "licitacao" | "contrato")[] }> = {
  processo: {
    texto:
      "Basta informar se o processo de compra ou licitação foi iniciado e se foi concluído; o andamento detalhado (cotação, edital, sessão…) fica no Compras. Ligando o processo acima, esta fase se preenche sozinha.",
    sugere: ["processo", "licitacao", "contrato"],
  },
  execucao: {
    texto:
      "A Prefeitura acompanha o que a entidade faz durante a vigência do termo e avalia o cumprimento do plano de trabalho (Lei 13.019, art. 59). Começa com a vigência e pode passar para o ano seguinte, por isso segue aberta depois do repasse. Você é avisado antes do início (Configurações do módulo). Conferir os artigos com o Jurídico.",
    sugere: [],
  },
  relatorio_gestao: {
    texto:
      "Depois da execução e do monitoramento, verifica-se se a entidade cumpriu o que estava no plano de trabalho e no termo. O relatório técnico de monitoramento e avaliação é da Prefeitura (Lei 13.019, art. 59); a publicação do relatório de gestão tem prazo próprio na IN TCE-MG 05/2025 (30/06 do ano seguinte ao primeiro pagamento) e é anexada em Documentos. Conferir os artigos com o Jurídico.",
    sugere: [],
  },
  prestacao: {
    texto:
      "A entidade entrega a prestação de contas final em até 90 dias depois do fim da vigência, prorrogável por até 30 dias com justificativa (Lei 13.019, art. 69). A Prefeitura analisa e decide: aprovada ou rejeitada, com devolução e providências. Registre a situação na aba Parceria. Conferir os artigos com o Jurídico.",
    sugere: [],
  },
};

/** Documentos que comprovam cada fase (só as que têm documento próprio). */
function tiposDaFase(f: FaseCalculada): string[] {
  if (f.fase.derivacao === "termo") return ["termo", "convenio", "termo_aditivo"];
  if (f.fase.derivacao === "extrato") return ["extrato", "extrato_saneador"];
  if (f.fase.chave === "plano") return ["plano_trabalho"];
  return [];
}

export function AbaFases({
  emendaId,
  fases,
  podeEditar,
  gestor,
  cor,
  atalhos,
  executar,
  docsVigentes = [],
  docsHistorico = [],
}: {
  /** Documentos vigentes e versões substituídas: o mais recente (que sanou o anterior) é o principal; o resto vira histórico. */
  docsVigentes?: DocumentoDrive[];
  docsHistorico?: DocumentoDrive[];
  emendaId: string;
  fases: FaseCalculada[];
  gestor: boolean;
  podeEditar: boolean;
  cor: string;
  atalhos?: AtalhosCompras;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
}) {
  const [aberta, setAberta] = React.useState<string | null>(null);
  return (
    <ol className="flex flex-col">
      {fases.map((f, i) => {
        const manual = !f.fase.derivacao;
        const rotulo = f.origem === "presumida" ? "presumida pela etapa atual" : f.origem === "derivada" ? (f.fase.derivacao ? "vem do cadastro" : "vem do processo no Compras") : null;
        return (
          <li key={f.fase.chave} className="grid grid-cols-[24px_1fr] gap-3">
            <span className="flex flex-col items-center" aria-hidden>
              <Marca f={f} />
              {i < fases.length - 1 && <span className="min-h-5 w-0.5 flex-1" style={{ backgroundColor: corDaLinha(f, fases[i + 1], cor) }} />}
            </span>
            <div className="pb-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <strong className={cn("text-sm", f.situacao === "nao_se_aplica" ? "text-slate-500 line-through" : "text-cataguases-marinho")}>{f.fase.nome}</strong>
                {DICAS_FASE[f.fase.chave] && <DicaAjuda rotulo={`Como preencher: ${f.fase.nome}`} texto={DICAS_FASE[f.fase.chave].texto} />}
                <span className="text-xs text-slate-600">{f.parcial ? "Parcial" : NOME_SITUACAO[f.situacao]}</span>
                {f.data && <span className="text-xs tabular-nums text-slate-600">{dataBr(f.data)}</span>}
                {f.documento && <span className="font-mono text-xs text-slate-600">{f.documento}</span>}
                {rotulo && <span className="text-xs italic text-slate-500">{rotulo}</span>}
                {manual && podeEditar && (
                  <button
                    type="button"
                    onClick={() => setAberta(aberta === f.fase.chave ? null : f.fase.chave)}
                    aria-expanded={aberta === f.fase.chave}
                    className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-[#5B3FA8] hover:underline"
                  >
                    Atualizar <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", aberta === f.fase.chave && "rotate-180")} aria-hidden />
                  </button>
                )}
              </div>
              {(() => {
                const tipos = tiposDaFase(f);
                if (!tipos.length) return null;
                return <div className="mt-1"><HistoricoLinha vigentes={docsVigentes.filter((d) => tipos.includes(d.tipo as string))} antigos={docsHistorico.filter((d) => tipos.includes(d.tipo as string))} /></div>;
              })()}
              {f.fase.referencia && <p className="text-xs text-slate-500">Base legal: {f.fase.referencia}</p>}
              {f.observacao && <p className="mt-0.5 text-[0.8125rem] text-slate-600">{f.observacao}</p>}
              {!manual && f.fase.derivacao && (
                <p className="mt-0.5 text-xs text-slate-500">
                  Preencha em: <span className="font-medium text-slate-700">{ONDE_EDITAR[f.fase.derivacao]}</span>
                </p>
              )}
              {manual && aberta === f.fase.chave && (
                <EditorFase emendaId={emendaId} fase={f} atalhos={atalhos} gestor={gestor} bloqueioConclusao={f.fase.etapa === "concluida" ? motivoBloqueioConclusao(fases) : null} executar={executar} aoFechar={() => setAberta(null)} />
              )}
            </div>
          </li>
        );
      })}
      {fases.length === 0 && <li className="text-sm text-slate-500">Nenhuma fase cadastrada para este tipo de execução.</li>}
    </ol>
  );
}

const NOME_ATALHO = { processo: "Processo", licitacao: "Licitação", contrato: "Contrato" } as const;

function EditorFase({
  emendaId,
  fase,
  atalhos,
  gestor,
  bloqueioConclusao,
  executar,
  aoFechar,
}: {
  emendaId: string;
  gestor: boolean;
  /** Motivo pelo qual esta fase (Encerramento) ainda não pode ser concluída. */
  bloqueioConclusao: string | null;
  fase: FaseCalculada;
  atalhos?: AtalhosCompras;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
  aoFechar: () => void;
}) {
  const [situacao, setSituacao] = React.useState<SituacaoFase>(fase.origem === "manual" ? fase.situacao : bloqueioConclusao ? "em_andamento" : "concluida");
  const [data, setData] = React.useState(fase.data ?? (fase.situacao === "concluida" ? "" : hojeLocal()));
  const [documento, setDocumento] = React.useState(fase.documento ?? "");
  const [observacao, setObservacao] = React.useState(fase.observacao ?? "");
  const [aproveitado, setAproveitado] = React.useState(!!fase.aproveitado);
  const { confirmar } = useDialogos();
  const [pendente, iniciar] = React.useTransition();
  const [erro, setErro] = React.useState<string | null>(null);
  const informaData = situacao === "concluida" || situacao === "em_andamento";
  const dica = DICAS_FASE[fase.fase.chave];
  const opcoes = dica && atalhos ? dica.sugere.flatMap((k) => (atalhos[k] ? [[k, atalhos[k] as string] as const] : [])) : [];

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const r = await executar(() =>
        salvarFase({ emendaId, chave: fase.fase.chave, situacao, data: informaData && data ? data : null, documento, observacao, aproveitado: fase.fase.chave === "processo" ? aproveitado : undefined })
      );
      if (r.sucesso) aoFechar();
      else setErro(r.erro);
    });
  }

  return (
    <div className="mt-2 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        Situação
        <select className={CAMPO} value={situacao} onChange={(e) => setSituacao(e.target.value as SituacaoFase)}>
          {(Object.keys(NOME_SITUACAO) as SituacaoFase[]).map((s) => (
            <option key={s} value={s} disabled={s === "concluida" && !!bloqueioConclusao}>
              {NOME_SITUACAO[s]}
              {s === "concluida" && bloqueioConclusao ? " — indisponível" : ""}
            </option>
          ))}
        </select>
      </label>
      {bloqueioConclusao && <p className="text-xs text-slate-600 sm:col-span-2">{bloqueioConclusao}</p>}
      {fase.fase.chave === "processo" && (
        <label className="flex items-start gap-2 rounded-md border border-slate-200 bg-white p-2 text-xs text-slate-700 sm:col-span-2">
          <input type="checkbox" className="mt-0.5" checked={aproveitado} onChange={(e) => setAproveitado(e.target.checked)} />
          <span>
            <strong>Processo já existente (aproveitado)</strong>: a emenda foi cumprida com processo licitatório anterior. A data dele pode ser anterior às demais fases e não gera pendência de “datas fora de ordem”. Informe o nº do processo ao lado.
          </span>
        </label>
      )}
      {informaData && (
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Data
          <input type="date" className={CAMPO} value={data} onChange={(e) => setData(e.target.value)} />
        </label>
      )}
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        <span className="flex items-center gap-1.5">
          {dica ? "Nº do processo ou documento" : "Documento (nº, protocolo)"}
          {dica && <DicaAjuda rotulo="Como preencher" texto={dica.texto} />}
        </span>
        <input className={CAMPO} value={documento} maxLength={120} onChange={(e) => setDocumento(e.target.value)} />
        {opcoes.length > 0 && (
          <span className="flex flex-wrap items-center gap-1.5 font-normal">
            <span className="text-slate-500">Do Compras:</span>
            {opcoes.map(([k, v]) => (
              <button key={k} type="button" onClick={() => setDocumento(v)} className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs text-cataguases-marinho hover:border-[#6B4FBB] hover:text-[#5B3FA8]">
                {NOME_ATALHO[k]} {v}
              </button>
            ))}
          </span>
        )}
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 sm:col-span-2">
        Observação
        <textarea className={CAMPO} rows={2} value={observacao} maxLength={2000} onChange={(e) => setObservacao(e.target.value)} />
      </label>
      {gestor && fase.origem !== "nenhuma" && fase.situacao !== "pendente" && (
        <div className="sm:col-span-2">
          <button
            type="button"
            disabled={pendente}
            className="text-xs font-medium text-red-700 hover:underline disabled:opacity-50"
            onClick={async () => {
              if (!(await confirmar({ titulo: `Voltar a fase “${fase.fase.nome}” para pendente?`, mensagem: "A data, o documento e a conclusão dela serão apagados.", rotuloConfirmar: "Voltar para pendente", tom: "perigo" }))) return;
              setErro(null);
              iniciar(async () => {
                const r = await executar(() => desfazerFase({ emendaId, chave: fase.fase.chave }));
                if (r.sucesso) aoFechar();
                else setErro(r.erro);
              });
            }}
          >
            Anular preenchimento e voltar a fase para pendente
          </button>
        </div>
      )}
      {erro && (
        <p className="text-sm text-red-700 sm:col-span-2" role="alert">
          {erro}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button type="button" className={BOTAO_PRIMARIO} onClick={salvar} disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className={BOTAO_SECUNDARIO} onClick={aoFechar} disabled={pendente}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------ documentos (por lei)

/** Tipos que a plataforma recebe por envio (o jornal fica de fora: é referência, não documento da emenda). */
const TIPOS_ENVIO = TIPOS_DRIVE.filter((t) => t !== "jornal_edicao" && t !== "habilitacao" && t !== "impedimento");

/**
 * Documentos da emenda: cada linha é um documento necessário (exigido por lei para a parceria, mais a comprovação do
 * cumprimento) com o estado e o botão "+ Enviar" para AQUELE tipo. O estado vem do Drive e dos envios; nada é marcado à mão,
 * então a lista nunca discorda dos arquivos. Execução direta não tem termo, plano ou extrato.
 */
export function AbaDocumentacao({
  exigidos,
  comprovacao = [],
  bloqueioPrestacao = null,
  docsDrive,
  historico = [],
  pendencias = [],
  contexto,
  tipoRotulo,
  emendaId,
  gestor,
  executar,
  execucao = null,
  envio = null,
  impedimentos = [],
  diligencias = [],
  podeEditar = false,
  hoje = "",
  aoResolver,
  contaIrregular = null,
}: {
  /** Registro da prestação reforçada (conta em banco não oficial com repasse já pago), quando existe. */
  contaIrregular?: { em: string; motivo: string; conta: string | null; valor: number | null; referencia: string | null } | null;
  impedimentos?: Impedimento[];
  diligencias?: DiligenciaImpedimento[];
  podeEditar?: boolean;
  hoje?: string;
  aoResolver?: (id: string, resolucao: string) => Promise<Resultado>;
  envio?: { pronto: boolean; pode: boolean; excluir?: boolean; enviados: DocumentoEnviadoRow[]; contaAtual: string | null; habilitacao?: ItemHabilitacao[] } | null;
  nomes?: Record<string, string>;
  execucao?: { numero_termo?: string | null; data_publicacao_extrato?: string | null; data_extrato_saneador?: string | null } | null;
  exigidos: DocumentoExigido[];
  /** O que comprova o cumprimento: nota fiscal e atesto (execução direta) ou prestação de contas (repasse). */
  comprovacao?: { tipo: TipoDrive; rotulo: string; dica: string; obrigatorio: boolean }[];
  /** Motivo para a prestação de contas ainda não poder ser anexada (fases anteriores incompletas), ou null. */
  bloqueioPrestacao?: string | null;
  docsDrive: DocumentoDrive[];
  /** Versões antigas (substituídas) dos documentos: aparecem riscadas no histórico de cada linha. */
  historico?: DocumentoDrive[];
  pendencias?: Pendencia[];
  contexto: ContextoFicha;
  tipoRotulo: string;
  emendaId: string;
  gestor: boolean;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
}) {
  const linhas: LinhaDocumento[] = [
    ...exigidos.map((e) => ({ tipo: e.tipo, rotulo: e.rotulo, base: e.base })),
    ...comprovacao.map((c) => ({
      tipo: c.tipo,
      rotulo: c.rotulo,
      detalhe: `${c.obrigatorio ? "Exigido para concluir a emenda" : "Opcional para encerrar; entra depois, no acompanhamento"} · ${c.dica}`,
      bloqueio:
        c.tipo === "prestacao_contas"
          ? (bloqueioPrestacao ?? undefined)
          : c.tipo === "atesto" && comprovacao.some((x) => x.tipo === "nota_fiscal") && !docsDrive.some((d) => d.tipo === "nota_fiscal")
            ? "Anexe a nota fiscal primeiro: o atesto só é gerado depois dela, e só então pode ser anexado assinado."
            : undefined,
    })),
  ];
  // Conta irregular registrada: os extratos bancários integrais são a prova da prestação reforçada (documento interno).
  if (contaIrregular) linhas.push({ tipo: "extratos_integrais", rotulo: ROTULO_DRIVE.extratos_integrais, detalhe: "Exigido na prestação de contas reforçada (conta irregular) · do primeiro crédito até zerar a conta" });
  // Termo aditivo e despacho saneador: sem pendência, aparecem como documentos normais (assim que existem); com pendência, os passos ficam no quadro "Para sanear" da própria etapa.
  for (const t of ["termo_aditivo", "extrato_saneador"] as const) {
    if (docsDrive.some((d) => d.tipo === t)) linhas.push({ tipo: t, rotulo: ROTULO_DRIVE[t], base: t === "termo_aditivo" ? "Altera o termo de fomento (ex.: troca da conta bancária)" : "Regulariza o extrato publicado depois do repasse (Lei 13.019/2014, art. 38); não é publicado" });
  }
  const [sub, definirSub] = React.useState<"documentos" | "habilitacao">("documentos");
  const habilitacao = envio?.habilitacao ?? [];
  const nasLinhas = new Set(linhas.map((l) => l.tipo));
  const feitosHab = progressoHabilitacao(habilitacao, docsDrive);
  const totalHab = feitosHab.documentacao.total + feitosHab.pareceres.total;
  const feitosTotal = feitosHab.documentacao.feitos + feitosHab.pareceres.feitos;
  const linhasHab: LinhaDocumento[] = habilitacao.map((i) => ({ tipo: "habilitacao", itemChave: i.chave, rotulo: i.nome, ...(i.base ? { base: i.base } : {}) }));
  const disponiveis = exigidos.filter((e) => docsDrive.some((d) => d.tipo === e.tipo)).length;
  const propsComuns = {
    docsDrive,
    historico,
    enviados: envio?.enviados ?? [],
    contexto,
    execucao,
    emendaId,
    gestor,
    pode: envio?.pode ?? false,
    podeExcluir: envio?.excluir ?? false,
    prontoParaEnviar: envio?.pronto ?? false,
    contaAtual: envio?.contaAtual ?? null,
    executar,
  };
  // Com o processo do impedimento cumprido (ciência do vereador), os documentos comuns começam fechados: o assunto é o impedimento.
  const abertosImp = impedimentos.filter((i) => !i.resolvido_em && i.situacao !== "regularizado");
  const recolher = abertosImp.length > 0 && abertosImp.every((i) => cienciaDoVereadorAnexada(i.id, docsDrive));
  const suspensa = impedimentos.some((i) => !i.resolvido_em && i.situacao !== "regularizado");
  return (
    <div className="flex flex-col gap-3">
      {suspensa && !recolher && (
        <details className="group rounded-lg border border-slate-200 bg-slate-50 text-[0.8125rem] text-slate-700">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-1.5 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1 truncate font-medium">Pendências suspensas enquanto a emenda está impedida</span>
            <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <p className="border-t border-slate-200 px-3 py-2">
            A cobrança de documentos e as demais pendências ficam suspensas. Valem só as do próprio impedimento. Se ele for corrigido, a cobrança volta.
          </p>
        </details>
      )}
      {totalHab > 0 && (
        <div role="tablist" aria-label="Tipo de documento" className="-mt-1 flex gap-0.5 rounded-lg bg-slate-100 p-0.5 text-xs">
          {([["documentos", "Documentos da emenda"], ["habilitacao", `Habilitação (${feitosTotal} de ${totalHab})`]] as const).map(([k, rot]) => (
            <button key={k} type="button" role="tab" aria-selected={sub === k} onClick={() => definirSub(k)} className={`min-h-7 flex-1 rounded-md px-2 py-0.5 font-medium ${sub === k ? "bg-white text-cataguases-marinho shadow-sm" : "text-slate-600 hover:text-cataguases-marinho"}`}>
              {rot}
            </button>
          ))}
        </div>
      )}
      {sub === "habilitacao" && totalHab > 0 ? (
        <>
          <p className="text-sm text-slate-600">
            Documentos que habilitam a entidade à parceria. Cada um só fica ligado depois da conferência da gestão, na tela de Aprovações.
          </p>
          <DocumentosEmenda {...propsComuns} linhas={linhasHab} outrosTipos={[]} modo="habilitacao" />
        </>
      ) : (
      <>
      {impedimentos.map((i, idx) => (
        <ProcessoImpedimento
          key={i.id}
          i={i}
          numero={idx + 1}
          emendaId={emendaId}
          diligencias={diligencias.filter((d) => d.impedimento_id === i.id)}
          docsDrive={docsDrive}
          historico={historico}
          enviados={envio?.enviados ?? []}
          contexto={contexto}
          execucao={execucao}
          gestor={gestor}
          podeEditar={podeEditar}
          pode={envio?.pode ?? false}
          podeExcluir={envio?.excluir ?? false}
          prontoParaEnviar={envio?.pronto ?? false}
          contaAtual={envio?.contaAtual ?? null}
          hoje={hoje}
          aoResolver={aoResolver ?? (async () => ({ sucesso: false as const, erro: "Indisponível." }))}
          executar={executar}
        />
      ))}
      {exigidos.length === 0 ? (
        <p className="text-sm text-slate-600">
          {tipoRotulo}: a lei não exige termo de fomento, plano de trabalho ou extrato para este tipo de execução. Os documentos próprios da compra ficam no processo ligado na aba Fases.
        </p>
      ) : (
        <p className="text-sm text-slate-600">
          <strong className="tabular-nums text-cataguases-marinho">
            {disponiveis}/{exigidos.length}
          </strong>{" "}
          documentos exigidos por lei disponíveis
        </p>
      )}
      <BlocoContaIrregular
        emendaId={emendaId}
        pendenciaAberta={abertas(pendencias).some((p) => p.regra === "conta_banco_nao_oficial")}
        registro={contaIrregular}
        extratosAnexados={docsDrive.some((d) => d.tipo === "extratos_integrais")}
        executar={executar}
      />
      <DocumentosEmenda
        linhas={linhas}
        docsDrive={docsDrive}
        enviados={envio?.enviados ?? []}
        contexto={contexto}
        execucao={execucao}
        emendaId={emendaId}
        gestor={gestor}
        pode={envio?.pode ?? false}
        podeExcluir={envio?.excluir ?? false}
        prontoParaEnviar={envio?.pronto ?? false}
        contaAtual={envio?.contaAtual ?? null}
        outrosTipos={TIPOS_ENVIO.filter((t) => !nasLinhas.has(t))}
        historico={historico}
        recolhido={recolher}
        saneamentos={saneamentosDaEmenda({ emendaId, pendencias: abertas(pendencias), docs: docsDrive, linhas: linhas.map((l) => l.tipo) })}
        executar={executar}
      />
      <PainelAtesto emendaId={emendaId} versao={docsDrive.length} />
      </>
      )}
    </div>
  );
}

// ------------------------------------------------------------- pendências

const COR_GRAVIDADE = { alta: "#B91C1C", media: "#B45309", baixa: "#64748B" } as const;

export function AbaPendencias({
  emendaId,
  pendencias,
  podeEditar,
  executar,
  irParaAba,
}: {
  emendaId: string;
  pendencias: Pendencia[];
  podeEditar: boolean;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
  irParaAba: (aba: Pendencia["aba"]) => void;
}) {
  const [justificando, setJustificando] = React.useState<string | null>(null);
  const [texto, setTexto] = React.useState("");
  const [erro, setErro] = React.useState<string | null>(null);
  const [pendente, iniciar] = React.useTransition();

  if (pendencias.length === 0) return <p className="text-sm text-slate-600">Nenhuma pendência nesta emenda.</p>;

  function justificar(p: Pendencia) {
    setErro(null);
    iniciar(async () => {
      const r = await executar(() => justificarPendencia({ emendaId, regra: p.regra, assinatura: p.assinatura, justificativa: texto }));
      if (r.sucesso) {
        setJustificando(null);
        setTexto("");
      } else setErro(r.erro);
    });
  }

  return (
    <ul className="flex flex-col gap-3">
      {pendencias.map((p) => (
        <li key={p.regra} className={cn("rounded-lg border border-slate-200 p-3.5", p.justificativa && "bg-slate-50")} style={{ borderLeft: `4px solid ${COR_GRAVIDADE[p.gravidade]}` }}>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <strong className="text-sm text-cataguases-marinho">{p.titulo}</strong>
            <span className="text-xs font-medium" style={{ color: COR_GRAVIDADE[p.gravidade] }}>
              {NOME_GRAVIDADE[p.gravidade]}
            </span>
            <button type="button" onClick={() => irParaAba(p.aba)} className="ml-auto text-xs font-medium text-[#5B3FA8] hover:underline">
              Ir resolver
            </button>
          </div>
          {!!p.motivos?.length && (
            <p className="mt-1 flex flex-wrap gap-1.5">
              {p.motivos.map((m) => (
                <span key={m.chave} className="rounded-full border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">
                  {m.rotulo}
                </span>
              ))}
            </p>
          )}
          <p className="mt-1 text-[0.8125rem] text-slate-700">{p.detalhe}</p>
          {p.base && <p className="mt-0.5 text-xs text-slate-500">Base legal: {p.base}</p>}
          {p.entendimentos?.map((n) => (
            <details key={n.id} className="mt-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs text-slate-700">
              <summary className="cursor-pointer font-medium text-cataguases-marinho">
                {NOME_ORIGEM[n.origem]}: {n.titulo}
              </summary>
              <p className="mt-1 whitespace-pre-line leading-relaxed">{n.texto}</p>
              {n.documento && <p className="mt-1 text-slate-500">{n.documento}</p>}
            </details>
          ))}
          {p.justificativa ? (
            <p className="mt-2 text-xs text-slate-600">
              <strong>Justificada:</strong> {p.justificativa}
              {podeEditar && (
                <button
                  type="button"
                  className="ml-2 text-[#5B3FA8] hover:underline"
                  onClick={() => executar(() => removerJustificativa(emendaId, p.regra))}
                >
                  Reabrir
                </button>
              )}
            </p>
          ) : (
            podeEditar &&
            (justificando === p.regra ? (
              <div className="mt-2 flex flex-col gap-2">
                <textarea className={CAMPO} rows={2} maxLength={1000} placeholder="Por que isto não precisa de ação agora?" value={texto} onChange={(e) => setTexto(e.target.value)} />
                {erro && (
                  <p className="text-sm text-red-700" role="alert">
                    {erro}
                  </p>
                )}
                <div className="flex gap-2">
                  <button type="button" className={BOTAO_PRIMARIO} disabled={pendente} onClick={() => justificar(p)}>
                    Justificar
                  </button>
                  <button type="button" className={BOTAO_SECUNDARIO} onClick={() => setJustificando(null)}>
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className={`mt-2 ${BOTAO_SECUNDARIO}`} onClick={() => { setJustificando(p.regra); setTexto(""); setErro(null); }}>
                Justificar esta pendência
              </button>
            ))
          )}
        </li>
      ))}
    </ul>
  );
}
