"use client";

import { TabelaAdaptavel } from "@/components/modulo/tabela-adaptavel";
import { registroDaLinha } from "@/lib/emendas/conta-irregular";
import { DicaImpedimentos } from "@/components/emendas/dica-impedimentos";
import { enviarParaGoogle } from "@/lib/documentos/enviar-navegador";
import { concluirEnvioDocumento, iniciarEnvioDocumento } from "@/lib/emendas/actions-envio";
import { lerDataDoArquivo } from "@/lib/documentos/data-documento-cliente";
import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Download, FileUp, Paperclip, Pencil, Trash2, X } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  desfazerArredondamento,
  corrigirMovimento,
  definirCancelamento,
  excluirEmenda,
  excluirAndamento,
  excluirMovimento,
  linkDocumento,
  registrarAndamento,
  registrarDocumento,
  registrarImpedimento,
  registrarMovimento,
  remanejarEmenda,
  removerDocumento,
  resolverImpedimento,
  type Resultado,
} from "@/lib/emendas/actions";
import { AbaDocumentacao, AbaFases, AbaPendencias, type AtalhosCompras } from "@/components/emendas/abas-gestao";
import { BaseLegalLinha } from "@/components/emendas/base-legal";
import { PainelImpedimentos } from "@/components/emendas/impedimentos-emenda";
import { ROTULO_IMPEDIMENTO, cienciaDoVereadorAnexada, TIPOS_IMPEDIMENTO, DESCRICAO_IMPEDIMENTO, DOCUMENTO_IMPEDIMENTO } from "@/lib/emendas/impedimentos";
import { CartoesFinanceiros } from "@/components/emendas/painel-conciliacao";
import { useCatalogo } from "@/components/emendas/catalogo-etapas";
import { ROTULO_DRIVE, documentosExigidos } from "@/lib/emendas/documentos-drive";
import { PROVA_PRESTACAO, documentosComprobatorios } from "@/lib/emendas/encerramento";
import { motivoPrestacaoAntecipada } from "@/lib/emendas/travas-documentos";
import { TIPOS_EXECUCAO, motivoBloqueioConclusao, tipoDaEmenda, totaisFinanceiros, type FaseCalculada } from "@/lib/emendas/fases";
import { abertas, type Pendencia } from "@/lib/emendas/pendencias";
import { NOME_MODALIDADE, brl, dataBr, infoEtapa, modalidadePorNatureza, proximasEtapas, trilha } from "@/lib/emendas/regras";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { CATEGORIAS, INFO_CATEGORIA, tipoDaCategoria, type CategoriaBeneficiario } from "@/lib/emendas/categorias";
import { cn } from "@/lib/utils";
import type { DetalheEmenda } from "@/lib/emendas/dados";
import type { Beneficiario, EtapaEmenda, TipoDocumento, UnidadeOrcamentaria } from "@/types/emendas";
import type { DetalheCompleto } from "@/lib/emendas/detalhe-completo";
import { useDialogos } from "@/components/ui/dialogos";
import { BarraPorCompra, ChipTipoCompra, SeletorTipoCompra } from "@/components/emendas/tipo-compra-ui";
import { exigeNumeroDocumento, exigeTipoCompra, tipoDaChave, type TipoCompra } from "@/lib/emendas/tipos-compra";

export const CAMPO =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-cataguases-marinho outline-none focus:border-[#6B4FBB] focus:ring-1 focus:ring-[#6B4FBB]";
export const BOTAO_PRIMARIO =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#6B4FBB] px-4 py-1.5 text-center text-sm leading-snug font-medium text-white hover:bg-[#5B3FA8] disabled:opacity-50";
const BOTAO_COMPACTO = "min-h-8 px-3 py-1 text-[0.8125rem]";
export const BOTAO_SECUNDARIO =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-center text-sm leading-snug text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";

const TIPOS_DOC: { valor: TipoDocumento; rotulo: string; modalidade?: "repasse" | "direta" }[] = [
  { valor: "plano_trabalho", rotulo: "Plano de trabalho (IN 05/2025, art. 7º, IX)" },
  { valor: "certidoes", rotulo: "Certidões e regularidade da entidade", modalidade: "repasse" },
  { valor: "termo", rotulo: "Termo de fomento / colaboração", modalidade: "repasse" },
  { valor: "pedido", rotulo: "Pedido / termo de referência", modalidade: "direta" },
  { valor: "processo_compra", rotulo: "Processo de compra", modalidade: "direta" },
  { valor: "nota_empenho", rotulo: "Nota de empenho" },
  { valor: "nota_fiscal", rotulo: "Nota fiscal / liquidação" },
  { valor: "comprovante_pagamento", rotulo: "Comprovante de pagamento" },
  { valor: "prestacao_contas", rotulo: "Prestação de contas da entidade", modalidade: "repasse" },
  { valor: "relatorio_gestao", rotulo: "Relatório de gestão dos recursos (IN 05/2025, art. 7º, X)" },
  { valor: "anuencia_sus", rotulo: "Anuência / aprovação do SUS (emendas de saúde)" },
  { valor: "outro", rotulo: "Outro documento" },
];

const ROTULO_CAMPO: Record<string, string> = {
  objeto: "Objeto",
  descricao: "Descrição",
  valor: "Valor",
  beneficiario: "Beneficiário",
  beneficiario_id: "Beneficiário",
  unidade: "Unidade orçamentária",
  unidade_id: "Unidade orçamentária",
  saude: "Saúde",
  funcional_programatica: "Funcional programática",
  natureza_despesa: "Natureza da despesa",
  dotacao_texto: "Dotação",
  ficha: "Nova dotação (ficha)",
  etapa: "Etapa",
  situacao: "Situação",
  modalidade: "Modalidade",
  vereador_id: "Vereador",
  numero: "Número",
  numero_vereador: "ID do vereador",
  numero_termo: "Termo de parceria",
  processo_licitatorio: "Processo licitatório",
  data_envio_pagamento: "Envio para pagamento",
  vigencia_inicio: "Início da vigência",
  vigencia_fim: "Fim da vigência",
  data_publicacao_extrato: "Publicação do extrato",
  data_extrato_saneador: "Publicação do despacho saneador",
  conta_bancaria: "Conta bancária",
  gestor_osc: "Gestor na entidade",
  gestor_pmc: "Gestor na Prefeitura",
  observacao: "Observação",
  tipo: "Tipo",
  data: "Data",
  numero_documento: "Nº do documento",
  documento: "Documento",
  motivo: "Motivo",
};

const NOME_TABELA_LOG: Record<string, string> = {
  movimentos_financeiros: "Lançamento",
  andamentos: "Andamento",
  impedimentos: "Impedimento",
  documentos: "Anexo",
  remanejamentos: "Remanejamento",
  documentos_enviados: "Envio de documento",
  documentos_drive: "Documento",
  emenda_fases: "Fase",
  pendencias_justificadas: "Justificativa de pendência",
  impedimento_diligencias: "Diligência de impedimento",
  propostas: "Proposta",
};

type EventoAuditoria = { acao: string; tabela: string; antes: Record<string, unknown> | null; depois: Record<string, unknown> | null };
const txt = (v: unknown) => (v == null ? "" : String(v));

/** Frase própria para os movimentos de documentos, fases, justificativas e propostas (o resto usa o diff de campos). */
function descreverEvento(a: EventoAuditoria): string | null {
  const d = a.depois ?? {};
  const x = a.antes ?? {};
  const nomeTipo = (r: Record<string, unknown>) => ROTULO_DRIVE[txt(r.tipo) as keyof typeof ROTULO_DRIVE] ?? txt(r.tipo);
  if (a.tabela === "documentos_enviados") {
    if (a.acao === "INSERT") return `Documento enviado (${nomeTipo(d)}): ${txt(d.nome)}`;
    if (a.acao === "DELETE") return `Envio de documento excluído: ${txt(x.nome)}`;
    if (txt(d.status) !== txt(x.status)) {
      if (d.status === "devolvido") return `Documento devolvido (${nomeTipo(d)}): ${txt(d.nome)} — motivo: ${txt(d.motivo) || "não informado"}`;
      if (d.status === "aprovado") return `Documento aprovado (${nomeTipo(d)}): ${txt(d.nome)}`;
      return `Documento (${nomeTipo(d)}) ${txt(d.status)}: ${txt(d.nome)}`;
    }
    if (d.publicado_em && !x.publicado_em) return `Versão pública publicada (${nomeTipo(d)}): ${txt(d.nome)}`;
    return null;
  }
  if (a.tabela === "documentos_drive") {
    if (a.acao === "INSERT") return `Documento ligado à emenda (${nomeTipo(d)}): ${txt(d.titulo)}`;
    if (a.acao === "DELETE") return `Vínculo do documento removido (${nomeTipo(x)}): ${txt(x.titulo)}`;
    return null;
  }
  if (a.tabela === "pendencias_justificadas") {
    if (a.acao === "DELETE") return `Justificativa de pendência removida (${txt(x.regra)})`;
    return `Pendência justificada (${txt(d.regra)}): ${txt(d.justificativa)}`;
  }
  if (a.tabela === "emenda_fases") {
    if (a.acao === "DELETE") return `Fase “${txt(x.chave)}” desfeita`;
    return `Fase “${txt(d.chave)}” ${txt(d.situacao).replace("_", " ")}${d.data ? ` (${dataBr(txt(d.data))})` : ""}${d.documento ? ` — ${txt(d.documento)}` : ""}`;
  }
  if (a.tabela === "propostas") {
    if (a.acao === "INSERT") return "Proposta de alteração enviada para aprovação";
    if (txt(d.status) !== txt(x.status)) return `Proposta ${txt(d.status)}`;
    return null;
  }
  return null;
}

// Frase curta para uma linha criada ou excluída, a partir do que o registro guardava.
function descreverRegistro(tabela: string, r: Record<string, unknown> | null, verbo: "registrado" | "excluído"): string {
  const v = r ?? {};
  const valor = v.valor != null && v.valor !== "" ? ` de ${brl(Number(v.valor))}` : "";
  const data = typeof v.data === "string" && v.data ? ` (${dataBr(v.data)})` : "";
  if (tabela === "execucao") return `Dados de parceria/execução ${verbo === "registrado" ? "registrados" : "apagados"}`;
  if (tabela === "emendas") return verbo === "registrado" ? "Emenda cadastrada" : "Emenda apagada";
  if (tabela === "movimentos_financeiros") {
    const nome = NOME_TIPO_MOV[v.tipo as keyof typeof NOME_TIPO_MOV] ?? "Lançamento";
    const doc = v.numero_documento ? ` nº ${String(v.numero_documento)}` : "";
    return `${nome}${doc}${valor}${data} ${verbo}`;
  }
  if (tabela === "andamentos") return `Etapa “${String(v.etapa ?? "—")}”${data} ${verbo}`;
  return `${NOME_TABELA_LOG[tabela] ?? tabela} ${verbo}`;
}

/** Cor de cada tipo de lançamento: empenho azul, pagamento verde, anulação âmbar (liquidação, só histórico, cinza). */
const COR_TIPO_MOV: Record<string, string> = {
  empenho: "bg-blue-50 text-blue-800",
  pagamento: "bg-emerald-50 text-emerald-800",
  anulacao: "bg-amber-50 text-amber-900",
  liquidacao: "bg-slate-100 text-slate-700",
};

const NOME_TIPO_MOV = { empenho: "Empenho", liquidacao: "Liquidação", pagamento: "Pagamento", anulacao: "Anulação de empenho", arredondamento_empenho: "Arredondamento (empenho)", arredondamento_pagamento: "Arredondamento (pagamento)" } as const;
const NOME_IMPEDIMENTO = ROTULO_IMPEDIMENTO;

function hojeLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function paraNumero(t: string): number | null {
  const limpo = t.replace(/[R$\s.]/g, "").replace(",", ".");
  const n = Number(limpo);
  return limpo && Number.isFinite(n) ? n : null;
}

/** Comandos que o painel ao lado da lista dá ao detalhe (abrir os diálogos de gravação sem repetir a barra de botões). */
export type ControleDetalhe = { abrir: (dialogo: "andamento" | "movimento" | "impedimento" | "remanejar", opcoes?: { tipoMovimento?: "empenho" | "pagamento" }) => void };

export type AbaEmenda = "fases" | "andamentos" | "financeiro" | "documentacao" | "documentos" | "pendencias" | "historico";
const ABAS_VALIDAS: AbaEmenda[] = ["fases", "andamentos", "financeiro", "documentacao", "documentos", "pendencias", "historico"];

export function DetalheEmendaCliente({
  detalhe,
  podeEditar,
  gestor,
  beneficiarios,
  unidades,
  auditoria,
  exclusoes,
  podeCorrigirLancamento,
  vinculo,
  nomesUsuarios,
  envio,
  fases,
  pendencias,
  corTipo,
  atalhos,
  abaInicial,
  abaControlada,
  aoMudarAba,
  modoPainel,
  aoSucesso,
  controleRef,
}: {
  fases: FaseCalculada[];
  pendencias: Pendencia[];
  corTipo: string;
  atalhos?: AtalhosCompras;
  abaInicial?: string;
  /** Painel ao lado da lista: a aba vem de fora (`null` = nenhuma aba daqui, só as ações e avisos), sem barra de abas nem moldura. */
  abaControlada?: AbaEmenda | null;
  aoMudarAba?: (destino: string) => void;
  modoPainel?: boolean;
  /** Chamado depois de uma gravação bem-sucedida (o painel recarrega os próprios dados). */
  aoSucesso?: () => void;
  controleRef?: React.Ref<ControleDetalhe>;
  detalhe: DetalheEmenda;
  podeEditar: boolean;
  gestor: boolean;
  beneficiarios: Beneficiario[];
  unidades: UnidadeOrcamentaria[];
  auditoria: { id: number; tabela: string; acao: string; em: string; usuario_id: string | null; antes: Record<string, unknown> | null; depois: Record<string, unknown> | null }[];
  podeCorrigirLancamento: boolean;
  /** Vínculo com o processo do Compras (execução direta), mostrado junto das fases. */
  vinculo?: React.ReactNode;
  exclusoes: { em: string; usuario_id: string; justificativa: string; tipo: string }[];
  nomesUsuarios: Record<string, string>;
  /** Envio de documentos pela plataforma (Drive). */
  envio?: DetalheCompleto["envio"];
}) {
  const catalogo = useCatalogo();
  const router = useRouter();
  const { confirmar, pedirTexto } = useDialogos();
  const { emenda, andamentos, movimentos, impedimentos, remanejamentos, documentos } = detalhe;
  const [abaLocal, setAbaLocal] = React.useState<AbaEmenda>(ABAS_VALIDAS.includes(abaInicial as AbaEmenda) ? (abaInicial as AbaEmenda) : "fases");
  const controlada = abaControlada !== undefined;
  const aba: AbaEmenda | null = controlada ? abaControlada : abaLocal;
  const setAba = (destino: AbaEmenda) => (controlada && aoMudarAba ? aoMudarAba(destino) : setAbaLocal(destino));
  const [dialogo, setDialogo] = React.useState<null | "andamento" | "impedimento" | "remanejar" | "movimento">(null);
  const [tipoMov, setTipoMov] = React.useState<"empenho" | "pagamento">("pagamento");
  React.useImperativeHandle(controleRef, () => ({
    abrir: (d, opcoes) => {
      if (d === "movimento") setTipoMov(opcoes?.tipoMovimento ?? "pagamento");
      setDialogo(d);
    },
  }));
  const [erroGeral, setErroGeral] = React.useState<string | null>(null);
  const [avisoGeral, setAvisoGeral] = React.useState<string | null>(null);

  const abertos = impedimentos.filter((i) => !i.resolvido_em);
  const nomeBenef = (id: unknown) => beneficiarios.find((b) => b.id === id)?.nome ?? String(id ?? "—");
  const nomeUnidade = (id: unknown) => {
    const u = unidades.find((x) => x.id === id);
    return u ? `${u.codigo} - ${u.nome}` : String(id ?? "—");
  };
  const exibir = (campo: string, v: unknown): string => {
    if (v === null || v === undefined || v === "") return "—";
    if (campo === "beneficiario_id") return nomeBenef(v);
    if (campo === "unidade_id") return nomeUnidade(v);
    if (campo === "valor") return brl(Number(v));
    if (campo === "saude") return v ? "Sim" : "Não";
    if (campo === "etapa") return infoEtapa(String(v), catalogo).nome;
    return String(v);
  };

  async function executar(acao: () => Promise<Resultado>) {
    setErroGeral(null);
    setAvisoGeral(null);
    const r = await acao();
    // Em caso de sucesso a própria action revalida a página (sem router.refresh).
    if (!r.sucesso) setErroGeral(r.erro);
    else {
      if (r.aviso) setAvisoGeral(r.aviso);
      aoSucesso?.();
    }
    return r;
  }

  return (
    <>
      {!modoPainel && (podeEditar || gestor) && (
        <div className={cn("flex flex-wrap justify-end gap-2 print:hidden", modoPainel && "gap-1.5")} data-tour="acoes-emenda">
          {podeEditar && emenda.situacao !== "cancelada" && (
            <>
              <button type="button" className={cn(BOTAO_SECUNDARIO, "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100", modoPainel && BOTAO_COMPACTO)} onClick={() => setDialogo("impedimento")}>
                <AlertTriangle className="h-4 w-4" aria-hidden /> Registrar impedimento
              </button>
              <button type="button" className={cn(BOTAO_PRIMARIO, modoPainel && BOTAO_COMPACTO)} onClick={() => setDialogo("andamento")}>
                + Registrar andamento
              </button>
            </>
          )}
          {gestor && emenda.situacao !== "cancelada" && (
            <button type="button" className={cn(BOTAO_SECUNDARIO, modoPainel && BOTAO_COMPACTO)} onClick={() => setDialogo("remanejar")}>
              Remanejar
            </button>
          )}
          {gestor && (
            <a href={`/emendas/${emenda.id}/editar`} className={cn(BOTAO_SECUNDARIO, modoPainel && BOTAO_COMPACTO)}>
              <Pencil className="h-4 w-4" aria-hidden /> Corrigir cadastro
            </a>
          )}
        </div>
      )}

      {erroGeral && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{erroGeral}</p>}

      {avisoGeral && !(abertos.length > 0 && abertos.every((i) => cienciaDoVereadorAnexada(i.id, detalhe.docsDrive))) && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">{avisoGeral}</p>}

      <PainelImpedimentos
        impedimentos={abertos}
        docsDrive={detalhe.docsDrive}
        enviados={envio?.enviados ?? []}
        irParaDocumentos={() => setAba("documentacao")}
      />

      {aba !== null && (
      <section className={cn(!modoPainel && "rounded-xl border border-slate-200 bg-white print:border-0")}>
        {!modoPainel && <div role="tablist" aria-label="Seções da emenda" className="flex flex-wrap gap-1 border-b border-slate-200 px-3 print:hidden">
          {(
            [
              ["fases", `Fases (${fases.filter((f) => f.situacao === "concluida").length}/${fases.filter((f) => f.situacao !== "nao_se_aplica").length})`],
              ["documentacao", "Documentação"],
              ["pendencias", `Pendências${abertas(pendencias).length ? ` (${abertas(pendencias).length})` : ""}`],
              ["financeiro", "Financeiro"],
              ["andamentos", `Andamentos (${andamentos.length})`],
              // Anexos desativados por ora (nada de arquivo no banco): documentos ficam no Drive, na aba Documentação.
              ["historico", `Histórico${remanejamentos.length ? ` (${remanejamentos.length})` : ""}`],
            ] as [AbaEmenda, string][]
          ).map(([chave, rotulo]) => (
            <button
              key={chave}
              type="button"
              role="tab"
              aria-selected={aba === chave}
              onClick={() => setAba(chave)}
              className={cn(
                "border-b-2 px-3 py-3.5 text-sm transition-colors",
                aba === chave ? "border-[#6B4FBB] font-semibold text-cataguases-marinho" : "border-transparent text-slate-600 hover:text-cataguases-marinho"
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>}

        <div className={modoPainel ? "pt-1" : "p-5"}>
          {aba === "fases" && vinculo && <div className="mb-4">{vinculo}</div>}
          {aba === "fases" && <AbaFases docsVigentes={detalhe.docsDrive} docsHistorico={detalhe.docsHistorico} emendaId={emenda.id} fases={fases} podeEditar={podeEditar} gestor={gestor} cor={corTipo} atalhos={atalhos} executar={executar} />}

          {aba === "documentacao" && (
            <AbaDocumentacao
              exigidos={documentosExigidos(tipoDaEmenda(emenda), { saude: emenda.saude, anuenciaSus: detalhe.execucao?.anuencia_sus ?? null, instrumento: detalhe.execucao?.instrumento ?? null })}
              comprovacao={[...documentosComprobatorios(tipoDaEmenda(emenda), emenda.ano).map((c) => ({ ...c, obrigatorio: true })), ...(tipoDaEmenda(emenda) === "direta" ? [] : [{ ...PROVA_PRESTACAO, obrigatorio: false }])]}
              bloqueioPrestacao={motivoPrestacaoAntecipada(fases)}
              contaIrregular={registroDaLinha(detalhe.acompanhamento)}
              docsDrive={detalhe.docsDrive}
              historico={detalhe.docsHistorico}
              pendencias={pendencias}
              envio={envio ?? null}
              impedimentos={impedimentos}
              diligencias={detalhe.diligencias ?? []}
              podeEditar={podeEditar}
              hoje={hojeLocal()}
              aoResolver={(id, resolucao) => executar(() => resolverImpedimento({ id, emendaId: emenda.id, resolucao }))}
              nomes={nomesUsuarios}
              execucao={detalhe.execucao}
              emendaId={emenda.id}
              gestor={gestor}
              executar={executar}
              contexto={{
                numero: emenda.numero,
                valor: emenda.valor,
                vereador: emenda.vereador_nome,
                beneficiario: emenda.beneficiario_nome,
                objeto: emenda.objeto,
                termo: detalhe.execucao?.numero_termo ?? null,
                instrumento: detalhe.execucao?.instrumento ?? null,
                vigenciaInicio: detalhe.execucao?.vigencia_inicio ?? null,
                vigenciaFim: detalhe.execucao?.vigencia_fim ?? null,
                extratoPublicadoEm: detalhe.execucao?.data_publicacao_extrato ?? null,
                extratoSaneadorEm: detalhe.execucao?.data_extrato_saneador ?? null,
                gestorPrefeitura: detalhe.execucao?.gestor_pmc ?? null,
                conta: detalhe.execucao?.conta_bancaria ?? null,
                anuenciaSus: detalhe.execucao?.anuencia_sus ?? null,
                anuenciaSusData: detalhe.execucao?.anuencia_sus_data ?? null,
                planoMetas: detalhe.execucao?.plano_metas ?? null,
                inicioPrevisto: detalhe.execucao?.inicio_previsto ?? null,
                terminoPrevisto: detalhe.execucao?.termino_previsto ?? null,
                planoOutrasFontes: detalhe.execucao?.plano_outras_fontes ?? null,
              }}
              tipoRotulo={TIPOS_EXECUCAO[tipoDaEmenda(emenda)].nome}
            />
          )}

          {aba === "pendencias" && (
            <AbaPendencias
              emendaId={emenda.id}
              pendencias={pendencias}
              podeEditar={podeEditar}
              executar={executar}
              irParaAba={(destino) => {
                if (modoPainel && (destino === "execucao" || destino === "transparencia")) aoMudarAba?.("parceria");
                else if (destino === "execucao") document.getElementById("bloco-parceria")?.scrollIntoView({ behavior: "smooth" });
                else if (destino === "transparencia") document.getElementById("bloco-transparencia")?.scrollIntoView({ behavior: "smooth" });
                else setAba(destino);
              }}
            />
          )}

          {aba === "andamentos" && (
            <ol className="flex flex-col">
              {andamentos.length === 0 && <li className="text-sm text-slate-500">Nenhum andamento registrado ainda — a emenda está como indicada na LOA.</li>}
              {andamentos.map((a, i) => (
                <li key={a.id} className="grid grid-cols-[92px_20px_1fr] gap-3">
                  <span className="pt-0.5 text-xs tabular-nums text-slate-600">{dataBr(a.data)}</span>
                  <span className="flex flex-col items-center" aria-hidden>
                    <span className="mt-1 h-3 w-3 rounded-full" style={{ backgroundColor: infoEtapa(a.etapa, catalogo).cor === "#CBD5E1" ? "#94A3B8" : infoEtapa(a.etapa, catalogo).cor }} />
                    {i < andamentos.length - 1 && <span className="min-h-7 w-0.5 flex-1 bg-slate-200" />}
                  </span>
                  <div className="pb-5">
                    <strong className="text-sm text-cataguases-marinho">{infoEtapa(a.etapa, catalogo).nome}</strong>
                    {a.documento && <span className="ml-2 font-mono text-xs text-slate-600">{a.documento}</span>}
                    {a.observacao && <p className="mt-0.5 text-[0.8125rem] text-slate-600">{a.observacao}</p>}
                    <p className="mt-0.5 text-xs text-slate-500">
                      {a.usuario_nome ? `Registrado por ${a.usuario_nome}` : "Registro do sistema"} em {new Date(a.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                      {gestor && (
                        <button
                          type="button"
                          className="ml-3 text-red-700 hover:underline"
                          onClick={async () => {
                            const motivo = await pedirTexto({
                              titulo: `Desfazer o andamento “${infoEtapa(a.etapa, catalogo).nome}” de ${dataBr(a.data)}?`,
                              mensagem: "A etapa da emenda volta ao andamento anterior.",
                              rotulo: "Justificativa",
                              minimo: 10,
                              multilinha: true,
                              rotuloConfirmar: "Desfazer andamento",
                              tom: "perigo",
                            });
                            if (motivo === null) return;
                            void executar(() => excluirAndamento({ id: a.id, emendaId: emenda.id, justificativa: motivo }));
                          }}
                        >
                          Desfazer
                        </button>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}

          {aba === "financeiro" && (
            <div className="flex flex-col gap-4">
              <CartoesFinanceiros emendaId={emenda.id} valor={emenda.valor} empenhado={emenda.empenhado} pago={emenda.pago} etapa={emenda.etapa} conciliacao={detalhe.conciliacao} encerramento={detalhe.encerramento} tipo={tipoDaEmenda(emenda)} ano={emenda.ano} provasLigadas={detalhe.docsDrive.map((d) => d.tipo as string)} gestor={gestor} executar={executar} />
              {tipoDaEmenda(emenda) === "direta" && <BarraPorCompra movimentos={movimentos} catalogo={detalhe.tiposCompra} />}
              <TabelaAdaptavel ate="estreita">
                <table className="w-full border-collapse text-[0.8125rem]">
                  <thead>
                    <tr className="bg-slate-50 text-left text-slate-600">
                      <th scope="col" className="px-3 py-2 font-medium">Movimento</th>
                      <th scope="col" className="px-3 py-2 font-medium">Documento</th>
                      <th scope="col" className="px-3 py-2 font-medium">Data</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Valor</th>
                      {(gestor || podeCorrigirLancamento) && <th scope="col" className="w-28 px-3 py-2"><span className="sr-only">Corrigir</span></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {movimentos.map((m) => m.tipo.startsWith("arredondamento") ? (
                      <tr key={m.id} className="border-t border-slate-100 text-slate-500">
                        <td className="px-3 py-1.5 text-xs italic">{NOME_TIPO_MOV[m.tipo]}</td>
                        <td className="px-3 py-1.5 text-xs" colSpan={2} title={m.observacao ?? undefined}>{m.observacao ?? "Arredondamento de centavos"}</td>
                        <td className="px-3 py-1.5 text-right text-xs tabular-nums">{brl(m.valor)}</td>
                        {(gestor || podeCorrigirLancamento) && (
                          <td className="px-3 py-1.5 text-right">
                            {gestor && <button type="button" className="text-xs underline hover:text-slate-800" onClick={() => executar(() => desfazerArredondamento({ id: m.id, emendaId: emenda.id }))}>Desfazer</button>}
                          </td>
                        )}
                      </tr>
                    ) : (
                      <LinhaMovimento
                        key={m.id}
                        movimento={m}
                        gestor={gestor}
                        podeCorrigir={gestor || podeCorrigirLancamento}
                        nome={NOME_TIPO_MOV[m.tipo]}
                        ehDireta={tipoDaEmenda(emenda) === "direta"}
                        tiposCompra={detalhe.tiposCompra}
                        aoCorrigir={(numero, data, valor, tipoCompra) => executar(() => corrigirMovimento({ id: m.id, emendaId: emenda.id, numero, data, valor, ...(tipoCompra !== undefined ? { tipoCompra } : {}) }))}
                        aoExcluir={(justificativa) => executar(() => excluirMovimento({ id: m.id, emendaId: emenda.id, justificativa }))}
                      />
                    ))}
                  </tbody>
                </table>
                {movimentos.length === 0 && <p className="py-4 text-sm text-slate-500">Nenhum empenho, liquidação ou pagamento registrado ainda.</p>}
              </TabelaAdaptavel>
              {podeEditar && !modoPainel && (
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className={BOTAO_SECUNDARIO} onClick={() => setDialogo("movimento")}>
                    + Lançar movimento (parcial, anulação…)
                  </button>
                </div>
              )}
            </div>
          )}

          {aba === "documentos" && (
            <Documentos emendaId={emenda.id} modalidade={tipoDaEmenda(emenda) === "direta" ? "direta" : "repasse"} documentos={documentos} podeEditar={podeEditar} gestor={gestor} executar={executar} />
          )}

          {aba === "historico" && (
            <div className="flex flex-col gap-3">
              {remanejamentos.map((r) => (
                <div key={r.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong className="text-sm text-cataguases-marinho">Remanejamento</strong>
                    <span className="text-xs text-slate-600">
                      {dataBr(r.data)}
                      {r.ato ? ` · ${r.ato}` : ""}
                    </span>
                  </div>
                  {r.motivo && <p className="mt-1 text-[0.8125rem] text-slate-600">{r.motivo}</p>}
                  {Object.keys(r.antes).map((campo) => (
                    <div key={campo} className="mt-2.5 grid gap-2 text-[0.8125rem] grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))]">
                      <span className="text-slate-600">{ROTULO_CAMPO[campo] ?? campo}</span>
                      <span className="rounded-md bg-red-50 px-2 py-1.5 text-red-900 line-through decoration-red-300">{exibir(campo, r.antes[campo])}</span>
                      <span className="rounded-md bg-green-50 px-2 py-1.5 text-green-900">{exibir(campo, r.depois[campo])}</span>
                    </div>
                  ))}
                </div>
              ))}
              {impedimentos.filter((i) => i.resolvido_em).map((i) => (
                <div key={i.id} className="rounded-lg border border-slate-200 p-4 text-[0.8125rem]">
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong className="text-sm text-cataguases-marinho">{NOME_IMPEDIMENTO[i.tipo]} (resolvido)</strong>
                    <span className="text-xs text-slate-600">
                      {dataBr(i.data)} → {dataBr(i.resolvido_em)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">{i.justificativa}</p>
                  {i.resolucao && <p className="mt-1 text-green-800">Resolução: {i.resolucao}</p>}
                </div>
              ))}
              {gestor && auditoria.length > 0 && (
                <div className="rounded-lg border border-slate-200 p-4">
                  <strong className="text-sm text-cataguases-marinho">Registro de alterações (quem, quando e o quê)</strong>
                  <ul className="mt-2 flex flex-col gap-2 text-[0.8125rem]">
                    {auditoria.map((a) => {
                      const mudou = a.acao === "UPDATE" && a.antes && a.depois
                        ? Object.keys(a.depois).filter(
                            (k) => !["atualizado_em", "atualizado_por", "etapa_atualizada_em"].includes(k) && JSON.stringify(a.antes?.[k]) !== JSON.stringify(a.depois?.[k])
                          )
                        : [];
                      const especial = descreverEvento(a);
                      if (!especial && a.acao === "UPDATE" && mudou.length === 0) return null;
                      return (
                        <li key={a.id} className="border-t border-slate-100 pt-2 first:border-0 first:pt-0">
                          <span className="text-xs text-slate-500">
                            {new Date(a.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" })} ·{" "}
                            <strong className="font-medium text-slate-700">{(a.usuario_id && nomesUsuarios[a.usuario_id]) || "sistema"}</strong>
                          </span>
                          <div>
                            {especial ? (
                              especial
                            ) : a.acao !== "UPDATE" || a.tabela === "emendas" || a.tabela === "execucao" ? null : (
                              <span className="mr-2 font-medium">{NOME_TABELA_LOG[a.tabela] ?? a.tabela}:</span>
                            )}
                            {!especial &&
                              (a.acao === "INSERT"
                                ? descreverRegistro(a.tabela, a.depois, "registrado")
                                : a.acao === "DELETE"
                                  ? descreverRegistro(a.tabela, a.antes, "excluído")
                                  : mudou.map((k) => (
                                      <span key={k} className="mr-3 inline-block">
                                        {ROTULO_CAMPO[k] ?? k}: <span className="text-slate-500 line-through">{exibir(k, a.antes?.[k])}</span> →{" "}
                                        <span className="font-medium">{exibir(k, a.depois?.[k])}</span>
                                      </span>
                                    )))}
                          </div>
                          {a.acao === "DELETE" &&
                            exclusoes
                              .filter((e) => e.usuario_id === a.usuario_id && Math.abs(new Date(e.em).getTime() - new Date(a.em).getTime()) < 10000)
                              .slice(0, 1)
                              .map((e) => (
                                <p key={e.em} className="mt-0.5 text-slate-600">
                                  Justificativa: {e.justificativa}
                                </p>
                              ))}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {remanejamentos.length === 0 && impedimentos.every((i) => !i.resolvido_em) && (!gestor || auditoria.length === 0) && (
                <p className="text-sm text-slate-500">Sem remanejamentos ou impedimentos resolvidos.</p>
              )}
            </div>
          )}
        </div>
      </section>
      )}

      {gestor && (
        <div className="flex justify-end print:hidden">
          <button
            type="button"
            className="text-xs text-slate-500 hover:text-red-700 hover:underline"
            onClick={async () => {
              const cancelar = emenda.situacao !== "cancelada";
              if (cancelar && !(await confirmar({ titulo: "Cancelar esta emenda?", mensagem: "O valor deixa de contar na cota do vereador.", rotuloConfirmar: "Cancelar emenda", rotuloCancelar: "Voltar", tom: "perigo" }))) return;
              void executar(() => definirCancelamento(emenda.id, cancelar));
            }}
          >
            {emenda.situacao === "cancelada" ? "Reativar emenda" : "Cancelar emenda"}
          </button>
          <span className="mx-2 text-xs text-slate-300" aria-hidden>·</span>
          <button
            type="button"
            className="text-xs text-slate-500 hover:text-red-700 hover:underline"
            onClick={async () => {
              const motivo = await pedirTexto({
                titulo: `Excluir DEFINITIVAMENTE a emenda nº ${emenda.numero}?`,
                mensagem: "Vão junto todos os lançamentos, fases e anexos. Se só quer tirar a emenda da cota, use “Cancelar emenda”.",
                rotulo: "Justificativa da exclusão",
                minimo: 10,
                multilinha: true,
                rotuloConfirmar: "Continuar",
                tom: "perigo",
              });
              if (motivo === null) return;
              const digitado = await pedirTexto({
                titulo: "Confirme o número da emenda",
                mensagem: `Para excluir, digite o número da emenda (${emenda.numero}).`,
                rotulo: "Número da emenda",
                igualA: String(emenda.numero),
                rotuloConfirmar: "Excluir emenda",
                tom: "perigo",
              });
              if (digitado === null) return;
              const r = await executar(() => excluirEmenda({ emendaId: emenda.id, numeroConfirmado: Number(digitado), justificativa: motivo }));
              if (r.sucesso) router.push("/emendas/lista");
            }}
          >
            Excluir emenda
          </button>
        </div>
      )}

      {dialogo === "andamento" && (
      <DialogoAndamento
        bloqueioConclusao={motivoBloqueioConclusao(fases)}
        aberto
        aoFechar={() => setDialogo(null)}
        emenda={emenda}
        aoSalvar={(d) => executar(() => registrarAndamento({ emendaId: emenda.id, ...d }))}
      />
      )}
      <DialogoImpedimento
        aberto={dialogo === "impedimento"}
        aoFechar={() => setDialogo(null)}
        emendaId={emenda.id}
        aoSalvar={(d) => executar(() => registrarImpedimento({ emendaId: emenda.id, ...d }))}
      />
      <DialogoMovimento
        key={tipoMov}
        tipoInicial={tipoMov}
        aberto={dialogo === "movimento"}
        gestor={gestor}
        ehDireta={tipoDaEmenda(emenda) === "direta"}
        tiposCompra={detalhe.tiposCompra}
        fonteExistente={!!(detalhe.conciliacao?.excesso_fonte ?? "").trim()}
        saldos={(() => {
          const t = totaisFinanceiros(movimentos);
          return { empenhar: Math.max(0, emenda.valor - t.empenhado), liquidar: Math.max(0, t.empenhado - t.liquidado), pagar: Math.max(0, t.empenhado - t.pago) };
        })()}
        aoFechar={() => setDialogo(null)}
        aoSalvar={(d) => executar(() => registrarMovimento({ emendaId: emenda.id, ...d }))}
      />
      {gestor && (
        <DialogoRemanejar
          aberto={dialogo === "remanejar"}
          aoFechar={() => setDialogo(null)}
          emenda={emenda}
          beneficiarios={beneficiarios}
          unidades={unidades}
          aoSalvar={(d) => executar(() => remanejarEmenda({ emendaId: emenda.id, ...d }))}
        />
      )}
    </>
  );
}

// -------------------------------------------------------------- peças

function useEnvio() {
  const [enviando, setEnviando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  async function enviar(fn: () => Promise<Resultado>, aoTerminar: () => void) {
    setEnviando(true);
    setErro(null);
    const r = await fn();
    setEnviando(false);
    if (r.sucesso) aoTerminar();
    else setErro(r.erro);
  }
  return { enviando, erro, setErro, enviar };
}

function Campo({ rotulo, children, dica }: { rotulo: string; children: React.ReactNode; dica?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium text-cataguases-marinho">
      {rotulo}
      {children}
      {dica && <span className="text-xs font-normal text-slate-500">{dica}</span>}
    </label>
  );
}

function DialogoAndamento({
  aberto,
  aoFechar,
  emenda,
  bloqueioConclusao,
  aoSalvar,
}: {
  aberto: boolean;
  /** Motivo pelo qual "Concluída" ainda não pode ser marcada (null = pode). */
  bloqueioConclusao: string | null;
  aoFechar: () => void;
  emenda: DetalheEmenda["emenda"];
  aoSalvar: (d: { etapa: EtapaEmenda & Exclude<EtapaEmenda, "indicada">; data: string; documento?: string; observacao?: string; valor?: number | null }) => Promise<Resultado>;
}) {
  const catalogo = useCatalogo();
  const t = trilha(emenda.modalidade, catalogo).filter((e) => e !== "indicada") as Exclude<EtapaEmenda, "indicada">[];
  const sugerida = proximasEtapas(emenda.modalidade, emenda.etapa, catalogo)[0] ?? t[t.length - 1] ?? t[0];
  const valorSugerido = (k: string) => {
    const base = k === "empenhada" ? emenda.empenhado : k === "liquidada" ? emenda.liquidado : emenda.pago;
    const restante = Math.max(0, (k === "empenhada" ? emenda.valor : emenda.empenhado || emenda.valor) - base);
    return restante ? restante.toFixed(2).replace(".", ",") : "";
  };
  // Estado inicial a cada abertura: o pai só monta este diálogo quando ele
  // abre (sem efeitos para "resetar" o formulário).
  const [etapa, setEtapa] = React.useState<Exclude<EtapaEmenda, "indicada">>(sugerida);
  const [data, setData] = React.useState(hojeLocal());
  const [documento, setDocumento] = React.useState("");
  const [valor, setValor] = React.useState(valorSugerido(sugerida));
  const [observacao, setObservacao] = React.useState("");
  const { enviando, erro, enviar } = useEnvio();

  const financeira = etapa === "empenhada" || etapa === "paga";
  const bloqueada = etapa === "concluida" && !!bloqueioConclusao;

  const rotuloDoc =
    etapa === "empenhada" ? "Nº do empenho" : etapa === "liquidada" ? "Nº da liquidação / nota fiscal" : etapa === "paga" ? "Nº da ordem de pagamento" : etapa === "plano_trabalho" ? "Termo / protocolo" : etapa === "processo_compra" ? "Nº do processo (Compras)" : "Documento de referência";

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar andamento</DialogTitle>
          <DialogDescription>Emenda nº {emenda.numero} · {emenda.objeto}</DialogDescription>
        </DialogHeader>
        <form
          className="mt-4 flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar(
              () => {
                if (bloqueada) return Promise.resolve({ sucesso: false as const, erro: bloqueioConclusao as string });
                return aoSalvar({ etapa, data, documento, observacao, valor: financeira ? paraNumero(valor) : null });
              },
              aoFechar
            );
          }}
        >
          <Campo rotulo="Nova etapa">
            <select
              className={CAMPO}
              value={etapa}
              onChange={(e) => {
                setEtapa(e.target.value as typeof etapa);
                setValor(valorSugerido(e.target.value));
              }}
            >
              {t.map((k) => (
                <option key={k} value={k} disabled={k === "concluida" && !!bloqueioConclusao}>
                  {infoEtapa(k, catalogo).nome}
                  {k === emenda.etapa ? " (atual)" : ""}
                  {k === "concluida" && bloqueioConclusao ? " — indisponível" : ""}
                </option>
              ))}
            </select>
          </Campo>
          {bloqueioConclusao && <p className="-mt-1 text-xs text-slate-600">{bloqueioConclusao}</p>}
          <div className="grid gap-3.5 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
            <Campo rotulo="Data">
              <input type="date" required className={CAMPO} value={data} onChange={(e) => setData(e.target.value)} />
            </Campo>
            <Campo rotulo={rotuloDoc}>
              <input className={CAMPO} value={documento} onChange={(e) => setDocumento(e.target.value)} maxLength={100} />
            </Campo>
          </div>
          {financeira && (
            <Campo rotulo={etapa === "paga" ? "Valor pago (R$)" : "Valor empenhado (R$)"} dica="Obrigatório: é lançado na aba Financeiro, não pode passar do disponível, e a etapa só avança quando o total fecha.">
              <input inputMode="decimal" required className={CAMPO} value={valor} onChange={(e) => setValor(e.target.value)} />
            </Campo>
          )}
          <Campo rotulo="Observação">
            <textarea rows={3} className={CAMPO} value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={4000} />
          </Campo>
          {erro && <p className="text-sm text-red-700" role="alert">{erro}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={BOTAO_SECUNDARIO} onClick={aoFechar}>Cancelar</button>
            <button type="submit" className={BOTAO_PRIMARIO} disabled={enviando}>{enviando ? "Salvando…" : "Salvar andamento"}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DialogoImpedimento({ aberto, aoFechar, aoSalvar, emendaId }: { aberto: boolean; aoFechar: () => void; emendaId: string; aoSalvar: (d: { id: string; tipo: "tecnico" | "legal" | "recusa"; justificativa: string; data: string }) => Promise<Resultado> }) {
  const [idImpedimento, setIdImpedimento] = React.useState(() => crypto.randomUUID());
  const [arquivo, setArquivo] = React.useState<File | null>(null);
  const [anexado, setAnexado] = React.useState(false); // já subiu: uma nova tentativa não envia o arquivo de novo
  const [progresso, setProgresso] = React.useState<number | null>(null);
  const [tipo, setTipo] = React.useState<"tecnico" | "legal" | "recusa">("tecnico");
  const [data, setData] = React.useState("");
  const [justificativa, setJustificativa] = React.useState("");
  const [lendo, setLendo] = React.useState(false);
  const [leitura, setLeitura] = React.useState<string | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">Registrar impedimento <DicaImpedimentos /></DialogTitle>
          <DialogDescription>A emenda fica marcada como impedida. Antes do ofício à Câmara há uma fase de regularização, com prazo.</DialogDescription>
          <BaseLegalLinha chave="impedimento" className="mt-1" />
        </DialogHeader>
        <form
          className="mt-4 flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar(async () => {
              if (!arquivo && !anexado) return { sucesso: false, erro: "Anexe o documento que justifica o impedimento." };
              if (!anexado && arquivo) {
                if (arquivo.type !== "application/pdf" && !arquivo.name.toLowerCase().endsWith(".pdf")) return { sucesso: false, erro: "O documento precisa ser um PDF." };
                try {
                  const chave = `imp_${idImpedimento.replace(/-/g, "")}`;
                  setProgresso(0);
                  const ini = await iniciarEnvioDocumento({ emendaId, tipo: "impedimento", itemChave: chave, mime: "application/pdf", tamanho: arquivo.size });
                  if (!ini.sucesso) return { sucesso: false, erro: ini.erro };
                  const driveFileId = await enviarParaGoogle(ini.urlEnvio, arquivo, (pct) => setProgresso(pct));
                  const fim = await concluirEnvioDocumento({ emendaId, tipo: "impedimento", itemChave: chave, driveFileId, nome: ini.nome, dataDocumento: data || undefined });
                  if (!fim.sucesso) return fim;
                  setAnexado(true);
                } catch (err) {
                  return { sucesso: false, erro: err instanceof Error ? err.message : "Não foi possível enviar o documento." };
                } finally {
                  setProgresso(null);
                }
              }
              return aoSalvar({ id: idImpedimento, tipo, justificativa, data });
            }, () => {
              setJustificativa("");
              setArquivo(null);
              setAnexado(false);
              setIdImpedimento(crypto.randomUUID());
              aoFechar();
            });
          }}
        >
          <div className="grid gap-3.5 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
            <Campo rotulo="Tipo">
              <select className={CAMPO} value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
                {TIPOS_IMPEDIMENTO.map((t) => (
                  <option key={t} value={t}>{ROTULO_IMPEDIMENTO[t]}</option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-slate-600">{DESCRICAO_IMPEDIMENTO[tipo]}</span>
            </Campo>
            <Campo rotulo="Data do documento" dica="A data em que o documento foi feito (não a de hoje). Vale como a data do impedimento.">
              <input type="date" required max={hojeLocal()} className={CAMPO} value={data} onChange={(e) => setData(e.target.value)} />
            </Campo>
          </div>
          <Campo rotulo="Justificativa (obrigatória)">
            <textarea rows={4} required minLength={10} className={CAMPO} value={justificativa} onChange={(e) => setJustificativa(e.target.value)} />
          </Campo>
          <Campo rotulo={`${DOCUMENTO_IMPEDIMENTO[tipo]} (PDF, obrigatório)`} dica="Fica guardado na aba Documentos da emenda (uso interno) e serve de base para o ofício à Câmara.">
            <input
              type="file"
              accept="application/pdf,.pdf"
              required={!anexado}
              disabled={anexado}
              className={CAMPO}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setArquivo(f);
                setLeitura(null);
                if (!f) return;
                setLendo(true);
                void lerDataDoArquivo(f)
                  .then((r) => {
                    if (r.data) {
                      setData(r.data);
                      setLeitura(r.confianca === "alta" ? "Data lida do documento: confira." : "Há mais de uma data no documento; escolhi a mais provável: confira.");
                    } else setLeitura("Não achei a data no documento: informe a data em que ele foi feito.");
                  })
                  .finally(() => setLendo(false));
              }}
            />
            {lendo && <span className="mt-1 block text-xs text-slate-600">Lendo a data do documento…</span>}
            {leitura && <span className="mt-1 block text-xs text-slate-600">{leitura}</span>}
          </Campo>
          {anexado && <p className="text-sm text-emerald-700">Documento enviado. Falta só concluir o registro.</p>}
          {progresso !== null && <p className="text-sm text-slate-600" aria-live="polite">Enviando documento… {Math.round(progresso)}%</p>}
          {erro && <p className="text-sm text-red-700" role="alert">{erro}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={BOTAO_SECUNDARIO} onClick={aoFechar}>Cancelar</button>
            <button type="submit" className={cn(BOTAO_PRIMARIO, "bg-amber-700 hover:bg-amber-800")} disabled={enviando}>{enviando ? "Salvando…" : "Registrar impedimento"}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DialogoMovimento({
  aberto,
  tipoInicial,
  saldos,
  gestor,
  ehDireta,
  tiposCompra,
  fonteExistente,
  aoFechar,
  aoSalvar,
}: {
  aberto: boolean;
  tipoInicial: "empenho" | "pagamento";
  saldos: { empenhar: number; liquidar: number; pagar: number };
  gestor: boolean;
  /** Emenda de execução direta: o empenho pede o tipo de compra. */
  ehDireta: boolean;
  tiposCompra: TipoCompra[];
  fonteExistente: boolean;
  aoFechar: () => void;
  aoSalvar: (d: { tipo: "empenho" | "liquidacao" | "pagamento" | "anulacao"; numero?: string; data: string | null; valor: number; tipoCompra?: string; excessoFonte?: string; excessoDocumento?: string }) => Promise<Resultado>;
}) {
  const [tipo, setTipo] = React.useState<"empenho" | "liquidacao" | "pagamento" | "anulacao">(tipoInicial);
  const [numero, setNumero] = React.useState("");
  const [data, setData] = React.useState(hojeLocal());
  const [valor, setValor] = React.useState("");
  const [fonte, setFonte] = React.useState("");
  const [docFonte, setDocFonte] = React.useState("");
  const [compra, setCompra] = React.useState("");
  const { enviando, erro, setErro, enviar } = useEnvio();
  const valorNum = paraNumero(valor) ?? 0;
  const pedeCompra = exigeTipoCompra(ehDireta ? "direta" : "osc", tipo);
  // Empenho que passa do valor da emenda: precisa da fonte de recurso que cobre o excesso (já registrada ou informada aqui).
  const passaDoValor = tipo === "empenho" && valorNum > saldos.empenhar + 0.005;
  const pedeFonte = passaDoValor && !fonteExistente;
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Lançar movimento financeiro</DialogTitle>
          <DialogDescription>Para pagamentos parciais, anulações ou complementos. O sistema não deixa o pago passar do empenhado.</DialogDescription>
          <p className="mt-1 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700">
            Disponível: <strong>{brl(saldos.empenhar)}</strong> para empenhar · <strong>{brl(saldos.liquidar)}</strong> para liquidar · <strong>{brl(saldos.pagar)}</strong> para pagar.
            {gestor ? "Para empenhar acima do valor da emenda, informe a fonte de recurso que cobre o excesso." : "Valor acima disso é bloqueado."}
          </p>
          <BaseLegalLinha chave="empenho" className="mt-1" />
          <BaseLegalLinha chave="liquidacao" />
          <BaseLegalLinha chave="pagamento" />
        </DialogHeader>
        <form
          className="mt-4 flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            const v = paraNumero(valor);
            if (!v) return setErro("Informe o valor.");
            if (exigeNumeroDocumento(tipo) && !numero.trim()) return setErro("Informe o nº do documento.");
            if (pedeCompra && !compra) return setErro("Informe o tipo de compra do empenho.");
            if (pedeFonte && !fonte.trim()) return setErro("Informe a fonte de recurso que cobre o excesso do empenho.");
            void enviar(() => aoSalvar({ tipo, numero, data, valor: v, ...(pedeCompra ? { tipoCompra: compra } : {}), ...(pedeFonte ? { excessoFonte: fonte, excessoDocumento: docFonte } : {}) }), () => {
              setValor("");
              setNumero("");
              setCompra("");
              setFonte("");
              setDocFonte("");
              aoFechar();
            });
          }}
        >
          <div className="grid gap-3.5 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
            <Campo rotulo="Tipo">
              <select className={CAMPO} value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
                {Object.entries(NOME_TIPO_MOV).filter(([k]) => k !== "liquidacao" && !k.startsWith("arredondamento")).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </Campo>
            <Campo rotulo={exigeNumeroDocumento(tipo) ? "Nº do documento *" : "Nº do documento (opcional)"}>
              <input className={CAMPO} value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={40} required={exigeNumeroDocumento(tipo)} />
            </Campo>
            {pedeCompra && (
              <div className="col-span-full">
                <Campo rotulo="Tipo de compra *">
                  <SeletorTipoCompra valor={compra} aoMudar={setCompra} catalogo={tiposCompra} className={cn(CAMPO, "w-full min-w-0")} />
                </Campo>
                <p className="mt-1 text-xs text-slate-500">&ldquo;Compra direta (a confirmar)&rdquo; vale quando o IPM não informa o fundamento: fica como pendência até alguém trocar pelo tipo certo.</p>
              </div>
            )}
            <Campo rotulo="Data">
              <input type="date" required className={CAMPO} value={data ?? ""} onChange={(e) => setData(e.target.value)} />
            </Campo>
            <Campo rotulo="Valor (R$)">
              <input inputMode="decimal" required className={CAMPO} value={valor} onChange={(e) => setValor(e.target.value)} />
            </Campo>
          </div>
          {passaDoValor && !gestor && <p className="text-sm text-amber-800" role="status">Este empenho passa do valor da emenda. Só o gestor pode empenhar acima do valor, informando a fonte de recurso do excesso.</p>}
          {pedeFonte && gestor && (
            <div className="grid gap-3.5 rounded-lg border border-amber-300 bg-amber-50 p-3 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
              <p className="col-span-full text-xs text-amber-900">Este empenho passa o valor da emenda em {brl(valorNum - saldos.empenhar)}. Informe a fonte de recurso que cobre o excesso (como consta no IPM).</p>
              <Campo rotulo="Fonte de recurso do excesso">
                <input className={CAMPO} value={fonte} onChange={(e) => setFonte(e.target.value)} maxLength={300} />
              </Campo>
              <Campo rotulo="Documento (opcional)">
                <input className={CAMPO} value={docFonte} onChange={(e) => setDocFonte(e.target.value)} maxLength={200} />
              </Campo>
            </div>
          )}
          {erro && <p className="text-sm text-red-700" role="alert">{erro}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={BOTAO_SECUNDARIO} onClick={aoFechar}>Cancelar</button>
            <button type="submit" className={BOTAO_PRIMARIO} disabled={enviando}>{enviando ? "Salvando…" : "Lançar"}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DialogoRemanejar({
  aberto,
  aoFechar,
  emenda,
  beneficiarios,
  unidades,
  aoSalvar,
}: {
  aberto: boolean;
  aoFechar: () => void;
  emenda: DetalheEmenda["emenda"];
  beneficiarios: Beneficiario[];
  unidades: UnidadeOrcamentaria[];
  aoSalvar: (d: { ato?: string; motivo: string; novo: Record<string, unknown> }) => Promise<Resultado>;
}) {
  const [benef, setBenef] = React.useState(emenda.beneficiario_id ?? "");
  const [benefNovo, setBenefNovo] = React.useState("");
  const [benefCategoria, setBenefCategoria] = React.useState<CategoriaBeneficiario>("osc");
  const benefTipo = tipoDaCategoria(benefCategoria);
  const [benefDoc, setBenefDoc] = React.useState("");
  const [unidade, setUnidade] = React.useState(emenda.unidade_id);
  const [natureza, setNatureza] = React.useState(emenda.natureza_despesa ?? "");
  const [funcional, setFuncional] = React.useState(emenda.funcional_programatica ?? "");
  const [ficha, setFicha] = React.useState(emenda.ficha ?? "");
  const [objeto, setObjeto] = React.useState(emenda.objeto);
  const [valor, setValor] = React.useState(emenda.valor.toFixed(2).replace(".", ","));
  const [saude, setSaude] = React.useState(emenda.saude);
  const [ato, setAto] = React.useState("");
  const [motivo, setMotivo] = React.useState("");
  const { enviando, erro, enviar } = useEnvio();
  const novaModalidade = modalidadePorNatureza(natureza);

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Remanejar emenda nº {emenda.numero}</DialogTitle>
          <DialogDescription>
            Muda destinação, dotação ou valor mantendo o vereador. O valor não pode ficar abaixo do já empenhado nem fazer o vereador passar da cota. O antes e depois ficam no histórico; impedimentos abertos são resolvidos.
          </DialogDescription>
        </DialogHeader>
        <form
          className="mt-4 flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            const novo: Record<string, unknown> = {};
            if (benef === "__novo") Object.assign(novo, { beneficiarioNovo: benefNovo, beneficiarioTipo: benefTipo, beneficiarioCategoria: benefCategoria, beneficiarioDoc: benefDoc });
            else if (benef !== (emenda.beneficiario_id ?? "")) novo.beneficiario_id = benef || null;
            if (unidade !== emenda.unidade_id) novo.unidade_id = unidade;
            if (natureza && natureza !== emenda.natureza_despesa) novo.natureza_despesa = natureza;
            if (funcional && funcional !== emenda.funcional_programatica) novo.funcional_programatica = funcional;
            if (ficha && ficha !== emenda.ficha) novo.ficha = ficha;
            if (objeto !== emenda.objeto) novo.objeto = objeto;
            const novoValor = Number(valor.replace(/\./g, "").replace(",", "."));
            if (!Number.isFinite(novoValor) || novoValor <= 0) return void enviar(async () => ({ sucesso: false, erro: "Informe um valor maior que zero." }), aoFechar);
            if (Math.abs(novoValor - emenda.valor) > 0.004) novo.valor = Math.round(novoValor * 100) / 100;
            if (saude !== emenda.saude) novo.saude = saude;
            void enviar(() => aoSalvar({ ato, motivo, novo }), aoFechar);
          }}
        >
          <div className="grid gap-3.5 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
            <Campo rotulo="Beneficiário / destinação">
              <select className={CAMPO} value={benef} onChange={(e) => setBenef(e.target.value)}>
                <option value="">— sem beneficiário —</option>
                {beneficiarios.map((b) => (
                  <option key={b.id} value={b.id}>{b.nome}</option>
                ))}
                <option value="__novo">+ Novo beneficiário…</option>
              </select>
            </Campo>
            {benef === "__novo" ? (
              <Campo rotulo="Novo beneficiário (nome, categoria e CNPJ/CPF obrigatórios)">
                <input className={CAMPO} required value={benefNovo} onChange={(e) => setBenefNovo(e.target.value)} placeholder="Nome" />
                <div className="mt-1 flex gap-2">
                  <select className={CAMPO} value={benefCategoria} onChange={(e) => setBenefCategoria(e.target.value as CategoriaBeneficiario)} aria-label="Categoria">
                    {CATEGORIAS.map((c) => (
                      <option key={c} value={c}>
                        {INFO_CATEGORIA[c].nome}
                      </option>
                    ))}
                  </select>
                  <input className={CAMPO} required value={benefDoc} onChange={(e) => setBenefDoc(e.target.value)} placeholder={benefTipo === "pessoa_fisica" ? "CPF" : "CNPJ"} />
                </div>
              </Campo>
            ) : (
              <Campo rotulo="Unidade orçamentária">
                <select className={CAMPO} value={unidade} onChange={(e) => setUnidade(e.target.value)}>
                  {unidades.map((u) => (
                    <option key={u.id} value={u.id}>{u.codigo} - {u.nome}</option>
                  ))}
                </select>
              </Campo>
            )}
            {benef === "__novo" && (
              <Campo rotulo="Unidade orçamentária">
                <select className={CAMPO} value={unidade} onChange={(e) => setUnidade(e.target.value)}>
                  {unidades.map((u) => (
                    <option key={u.id} value={u.id}>{u.codigo} - {u.nome}</option>
                  ))}
                </select>
              </Campo>
            )}
            <Campo rotulo="Funcional programática">
              <input className={CAMPO} value={funcional} onChange={(e) => setFuncional(e.target.value)} placeholder="10.122.0010.2073" />
            </Campo>
            <Campo rotulo="Natureza da despesa" dica={novaModalidade ? `Modalidade: ${NOME_MODALIDADE[novaModalidade]}` : undefined}>
              <input className={CAMPO} value={natureza} onChange={(e) => setNatureza(e.target.value)} placeholder="3.3.90.30" />
            </Campo>
          </div>
          <Campo rotulo="Nova dotação (ficha)">
            <input className={CAMPO} value={ficha} onChange={(e) => setFicha(e.target.value)} />
          </Campo>
          <div className="grid gap-3.5 grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))]">
            <Campo rotulo="Objeto (resumo)">
              <input className={CAMPO} value={objeto} onChange={(e) => setObjeto(e.target.value)} />
            </Campo>
            <Campo rotulo="Valor (R$)" dica={`Atual: ${brl(emenda.valor)}`}>
              <input required inputMode="decimal" className={CAMPO} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
            </Campo>
          </div>
          <label className="flex items-center gap-2 text-[0.8125rem] text-cataguases-marinho">
            <input type="checkbox" checked={saude} onChange={(e) => setSaude(e.target.checked)} className="h-4 w-4 accent-[#6B4FBB]" /> Conta para a Saúde
          </label>
          <div className="grid gap-3.5 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
            <Campo rotulo="Ato / ofício">
              <input className={CAMPO} value={ato} onChange={(e) => setAto(e.target.value)} placeholder="Ofício nº…" />
            </Campo>
            <Campo rotulo="Motivo (obrigatório)">
              <input className={CAMPO} required minLength={5} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </Campo>
          </div>
          {erro && <p className="text-sm text-red-700" role="alert">{erro}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className={BOTAO_SECUNDARIO} onClick={aoFechar}>Cancelar</button>
            <button type="submit" className={BOTAO_PRIMARIO} disabled={enviando}>{enviando ? "Salvando…" : "Remanejar"}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LinhaMovimento({
  movimento,
  gestor,
  podeCorrigir,
  nome,
  ehDireta,
  tiposCompra,
  aoCorrigir,
  aoExcluir,
}: {
  aoExcluir: (justificativa: string) => Promise<Resultado>;
  movimento: DetalheEmenda["movimentos"][number];
  gestor: boolean;
  podeCorrigir: boolean;
  nome: string;
  ehDireta: boolean;
  tiposCompra: TipoCompra[];
  aoCorrigir: (numero: string, data: string | null, valor: number, tipoCompra?: string) => Promise<Resultado>;
}) {
  const { pedirTexto } = useDialogos();
  const [editando, setEditando] = React.useState(false);
  const [valorTexto, setValorTexto] = React.useState(movimento.valor.toFixed(2).replace(".", ","));
  const [numero, setNumero] = React.useState(movimento.numero ?? "");
  const [data, setData] = React.useState(movimento.data ?? "");
  const [compra, setCompra] = React.useState(movimento.tipo_compra ?? "");
  const [salvando, setSalvando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  // Pagamento não exige número (o IPM nem sempre o informa); os demais tipos continuam pedindo.
  const exigeNumero = exigeNumeroDocumento(movimento.tipo);
  // Tipo de compra: só o empenho de execução direta.
  const pedeCompra = exigeTipoCompra(ehDireta ? "direta" : "osc", movimento.tipo);
  // A data só é cobrada no empenho e na liquidação; anulação e pagamento se rastreiam pelo empenho.
  const exigeData = movimento.tipo === "empenho" || movimento.tipo === "liquidacao";
  const faltando = (exigeNumero && !movimento.numero) || (exigeData && !movimento.data) || (pedeCompra && (!movimento.tipo_compra || tipoDaChave(movimento.tipo_compra, tiposCompra)?.grupo === "pendente"));

  function abrir() {
    // Sempre parte do que está gravado agora (a linha pode ter sido atualizada depois da última edição).
    setNumero(movimento.numero ?? "");
    setData(movimento.data ?? "");
    setValorTexto(Number(movimento.valor).toFixed(2).replace(".", ","));
    setCompra(movimento.tipo_compra ?? "");
    setErro(null);
    setEditando(true);
  }
  async function salvar() {
    setSalvando(true);
    setErro(null);
    const v = Number(valorTexto.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) {
      setSalvando(false);
      return setErro("Informe um valor maior que zero.");
    }
    if (pedeCompra && !compra) {
      setSalvando(false);
      return setErro("Escolha o tipo de compra do empenho.");
    }
    const r = await aoCorrigir(numero, data || null, Math.round(v * 100) / 100, pedeCompra && compra !== (movimento.tipo_compra ?? "") ? compra : undefined);
    setSalvando(false);
    if (r.sucesso) setEditando(false);
    else setErro(r.erro);
  }

  if (editando) {
    return (
      <tr className="border-t border-slate-100 bg-violet-50/40">
        <td className="px-3 py-2 align-top">{nome}</td>
        <td className="px-3 py-2 align-top">
          <input className={CAMPO} value={numero} onChange={(e) => setNumero(e.target.value)} aria-label="Número do documento" placeholder="Nº do documento" disabled={salvando} />
          {pedeCompra && <SeletorTipoCompra valor={compra} aoMudar={setCompra} catalogo={tiposCompra} className={cn(CAMPO, "mt-1.5 w-full min-w-0")} desativado={salvando} />}
        </td>
        <td className="px-3 py-2 align-top"><input type="date" className={CAMPO} value={data} onChange={(e) => setData(e.target.value)} aria-label="Data" disabled={salvando} /></td>
        <td className="px-3 py-2 text-right align-top"><input inputMode="decimal" className={cn(CAMPO, "w-32 text-right tabular-nums")} value={valorTexto} onChange={(e) => setValorTexto(e.target.value)} aria-label="Valor" placeholder="0,00" disabled={salvando} /></td>
        <td className="px-3 py-2 align-top">
          <div className="flex items-center justify-end gap-1.5">
            <button type="button" aria-label="Salvar correção" title="Salvar" className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#6B4FBB] text-white shadow-sm hover:bg-[#5B3FA8] disabled:opacity-50" onClick={salvar} disabled={salvando}>
              <Check className={cn("h-4 w-4", salvando && "animate-pulse")} aria-hidden />
            </button>
            <button type="button" aria-label="Cancelar" title="Cancelar" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50" onClick={() => setEditando(false)} disabled={salvando}>
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          {erro && <p role="alert" className="mt-1.5 text-right text-xs text-red-700">{erro}</p>}
        </td>
      </tr>
    );
  }
  return (
    <tr className={cn("border-t border-slate-100", pedeCompra && (!movimento.tipo_compra || tipoDaChave(movimento.tipo_compra, tiposCompra)?.grupo === "pendente") && "bg-amber-50/70 shadow-[inset_3px_0_0_0_#D97706]")}>
      <td className="px-3 py-2.5">
        <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", COR_TIPO_MOV[movimento.tipo] ?? "bg-slate-100 text-slate-700")}>{nome}</span>
      </td>
      <td className="px-3 py-2.5">
        <span className="font-mono">{movimento.numero ?? (exigeNumero ? <span className="font-sans text-amber-800">sem nº</span> : <span className="font-sans text-slate-400">—</span>)}</span>
        {pedeCompra && <div className="mt-1"><ChipTipoCompra chave={movimento.tipo_compra} catalogo={tiposCompra} /></div>}
      </td>
      <td className="px-3 py-2.5">{movimento.data ? dataBr(movimento.data) : exigeData ? <span className="text-amber-800">sem data</span> : <span className="text-slate-400">—</span>}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{brl(movimento.valor)}</td>
      {podeCorrigir && (
        <td className="whitespace-nowrap px-3 py-2.5 text-right">
          <button type="button" aria-label="Corrigir número, data ou valor" title={faltando ? "Completar número, data ou tipo de compra (ou corrigir o valor)" : "Corrigir número, data, valor ou tipo de compra"} className={cn("rounded p-1.5 hover:bg-slate-100", faltando ? "text-amber-700" : "text-slate-500")} onClick={abrir}>
            <Pencil className="h-4 w-4" aria-hidden />
          </button>
          {gestor && <button
            type="button"
            aria-label="Excluir lançamento"
            title="Excluir lançamento"
            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
            onClick={async () => {
              const motivo = await pedirTexto({
                titulo: `Excluir este lançamento de ${nome.toLowerCase()} (${brl(movimento.valor)})?`,
                mensagem: "Não pode ser desfeito.",
                rotulo: "Justificativa da exclusão",
                minimo: 10,
                multilinha: true,
                rotuloConfirmar: "Excluir lançamento",
                tom: "perigo",
              });
              if (motivo === null) return;
              void aoExcluir(motivo);
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>}
        </td>
      )}
    </tr>
  );
}

function Documentos({
  emendaId,
  modalidade,
  documentos,
  podeEditar,
  gestor,
  executar,
}: {
  emendaId: string;
  modalidade: "repasse" | "direta";
  documentos: DetalheEmenda["documentos"];
  podeEditar: boolean;
  gestor: boolean;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
}) {
  const tipos = TIPOS_DOC.filter((t) => !t.modalidade || t.modalidade === modalidade);
  const [tipo, setTipo] = React.useState<TipoDocumento>(tipos[0].valor);
  const [competencia, setCompetencia] = React.useState(String(new Date().getFullYear() - 1));
  const [enviando, setEnviando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  const entrada = React.useRef<HTMLInputElement>(null);

  async function enviar(arquivo: File) {
    setErro(null);
    if (arquivo.size > 25 * 1024 * 1024) return setErro("Arquivo maior que 25 MB.");
    setEnviando(true);
    const nomeSeguro = arquivo.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "_").slice(-120);
    const caminho = `${emendaId}/${crypto.randomUUID()}-${nomeSeguro}`;
    const { error } = await criarClienteNavegador().storage.from("emendas-documentos").upload(caminho, arquivo, { contentType: arquivo.type || undefined });
    if (error) {
      setEnviando(false);
      return setErro("Não foi possível enviar o arquivo (sem permissão nesta secretaria?).");
    }
    const r = await executar(() => registrarDocumento({ emendaId, tipo, nomeArquivo: arquivo.name, caminho, tamanho: arquivo.size, competencia: tipo === "relatorio_gestao" ? Number(competencia) : null }));
    setEnviando(false);
    if (!r.sucesso) setErro(r.erro);
    if (entrada.current) entrada.current.value = "";
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[0.8125rem] text-slate-600">
        Checklist de {modalidade === "repasse" ? "repasse a entidade (parceria)" : "aplicação direta (compra pela Prefeitura)"}. Arquivos ficam no próprio sistema, com acesso controlado pela secretaria. <strong>Plano de trabalho, relatório de gestão e anuência do SUS são divulgados no portal público</strong> (IN TCE-MG 05/2025, art. 7º): anexe apenas versões que possam ser publicadas.
      </p>
      <ul className="flex flex-col gap-2">
        {tipos.filter((t) => t.valor !== "outro").map((t) => {
          const anexos = documentos.filter((d) => d.tipo === t.valor);
          return (
            <li key={t.valor} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3.5 py-3">
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-cataguases-marinho">{t.rotulo}</span>
                <span className={cn("text-xs", anexos.length ? "text-green-800" : "text-amber-800")}>{anexos.length ? `${anexos.length} anexo(s)` : "Não anexado"}</span>
              </span>
              {anexos.length > 0 && <ListaAnexos anexos={anexos} podeRemover={podeEditar || gestor} executar={executar} emendaId={emendaId} />}
            </li>
          );
        })}
        {documentos.some((d) => d.tipo === "outro") && (
          <li className="rounded-lg border border-slate-200 px-3.5 py-3">
            <span className="text-sm font-medium text-cataguases-marinho">Outros documentos</span>
            <ListaAnexos anexos={documentos.filter((d) => d.tipo === "outro")} podeRemover={podeEditar || gestor} executar={executar} emendaId={emendaId} />
          </li>
        )}
      </ul>
      {podeEditar && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
            Tipo do documento
            <select className={cn(CAMPO, "min-w-0 max-w-full")} value={tipo} onChange={(e) => setTipo(e.target.value as TipoDocumento)}>
              {tipos.map((t) => (
                <option key={t.valor} value={t.valor}>{t.rotulo}</option>
              ))}
            </select>
          </label>
          {tipo === "relatorio_gestao" && (
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
              Ano a que se refere
              <input className={cn(CAMPO, "w-24")} inputMode="numeric" maxLength={4} value={competencia} onChange={(e) => setCompetencia(e.target.value.replace(/\D/g, ""))} />
            </label>
          )}
          <input ref={entrada} type="file" className="sr-only" id={`arquivo-${emendaId}`} onChange={(e) => e.target.files?.[0] && void enviar(e.target.files[0])} />
          <label htmlFor={`arquivo-${emendaId}`} className={cn(BOTAO_PRIMARIO, "cursor-pointer", enviando && "pointer-events-none opacity-50")}>
            <FileUp className="h-4 w-4" aria-hidden /> {enviando ? "Enviando…" : "Anexar arquivo"}
          </label>
          {erro && <p className="w-full text-xs text-red-700" role="alert">{erro}</p>}
        </div>
      )}
    </div>
  );
}

function ListaAnexos({
  anexos,
  podeRemover,
  executar,
  emendaId,
}: {
  anexos: DetalheEmenda["documentos"];
  podeRemover: boolean;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
  emendaId: string;
}) {
  const { confirmar } = useDialogos();
  return (
    <ul className="flex w-full flex-col gap-1 sm:w-auto">
      {anexos.map((d) => (
        <li key={d.id} className="flex items-center gap-2 text-[0.8125rem]">
          <Paperclip className="h-3.5 w-3.5 text-slate-500" aria-hidden />
          <button
            type="button"
            className="max-w-[260px] truncate text-cataguases-azul hover:underline"
            onClick={async () => {
              const { url } = await linkDocumento(d.caminho);
              if (url) window.open(url, "_blank", "noopener");
            }}
          >
            {d.nome_arquivo}
          </button>
          <Download className="h-3.5 w-3.5 text-slate-400" aria-hidden />
          {podeRemover && (
            <button
              type="button"
              aria-label={`Remover ${d.nome_arquivo}`}
              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
              onClick={async () => (await confirmar({ titulo: "Remover este arquivo?", mensagem: d.nome_arquivo, rotuloConfirmar: "Remover", tom: "perigo" })) && void executar(() => removerDocumento(d.id, emendaId))}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

