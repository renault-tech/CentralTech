import type { Entendimento } from "@/lib/emendas/ciclo/entendimentos";
import { antesDaExecucao } from "@/lib/emendas/ciclo/regras-ano";
import { situacaoEfetivaDoEncerramento, type SituacaoEncerramento } from "@/lib/emendas/encerramento";
/**
 * Junta fases e pendências de várias emendas de uma vez (lista, painel e tela de
 * Pendências). Pura: quem carrega os dados é `calculos.ts`.
 */

import { glosaDaLinha, registroDaLinha, type AcompanhamentoConta } from "@/lib/emendas/conta-irregular";
import { faseAtual, mapaManuais, progresso, situacaoFases, tipoDaEmenda, type FaseCalculada, type ResumoCompras } from "@/lib/emendas/fases";
import { avaliarArt7, contasRepetidas, faltas, relatoriosDeGestao, type DocumentoResumo, type ItemConformidade } from "@/lib/emendas/conformidade";
import { situacaoConciliacao, type Conciliacao } from "@/lib/emendas/conciliacao";
import { cienciaDoVereadorAnexada, type ImpedimentoBase } from "@/lib/emendas/impedimentos";
import { itensHabilitacao, progressoHabilitacao } from "@/lib/emendas/habilitacao";
import { documentosExigidos, ROTULO_DRIVE } from "@/lib/emendas/documentos-drive";
import { emendaSuspensa, maiorGravidade, ORDEM_GRAVIDADE, pendencias, type Gravidade, type Pendencia } from "@/lib/emendas/pendencias";
import { CATALOGO_PADRAO, type CatalogoEtapas } from "@/lib/emendas/regras";
import type { TipoCompra } from "@/lib/emendas/tipos-compra";
import type {
  EmendaResumo,
  ExecucaoEmenda,
  Exercicio,
  FaseEmenda,
  FaseFluxo,
  ItemChecklist,
  ParecerExequibilidade,
  PendenciaJustificada,
} from "@/types/emendas";

export type CalculoEmenda = {
  fases: FaseCalculada[];
  pendencias: Pendencia[];
  /** Itens da IN TCE-MG 05/2025 (art. 7º e art. 5º) avaliados para a emenda. */
  conformidade: ItemConformidade[];
  /** Exercício ainda em preparação e emenda sem empenho: o que falta publicar aparece como "a cumprir", não como pendência. */
  aguardandoInicio: boolean;
  /** Emenda impedida e sem solução: a cobrança comum (documentos, publicidade, vigência…) fica suspensa em TODAS as telas. */
  suspensa: boolean;
  /** Códigos dos itens da IN que a emenda deve e não cumpre. ÚNICA fonte para contar faltas (Conformidade, Painel, pendência de
   *  publicidade): vazio quando a emenda está suspensa. Nunca recalcular a partir de `conformidade` em outra tela. */
  conformidadeEmFalta: string[];
  /** Documentos exigidos por lei ainda não ligados no Drive (relatório de gestão fica de fora: tem prazo próprio). */
  documentosFaltando: { tipo: string; rotulo: string }[];
  /** Emenda cumprida (repasse feito ou execução comprovada): quando e com que situação. O acompanhamento posterior não desfaz isso. */
  cumprida: Cumprida | null;
  /** Em restos a pagar (empenho ainda não pago); nunca junto com `cumprida`. */
  restos: Restos | null;
  /** Tipos dos impedimentos abertos da emenda. */
  impedimentoTipos: string[];
  /** Todos os impedimentos abertos já cumpriram o processo até a ciência do vereador (ofício assinado anexado): nada mais a cobrar neles. */
  impedimentoConcluido: boolean;
  /** Dados de outras áreas da emenda (Parceria e execução, documentos ligados) para a busca por palavra achá-la. */
  textoBusca?: string;
};

export type Cumprida = { em: string; situacao: "cumprida" | "cumprida_economia"; observacao: string | null };

/** Encerrada em restos a pagar e ainda com empenho a pagar: `valor` é o que falta pagar. */
export type Restos = { em: string; valor: number; observacao: string | null };

/** O que a lista precisa por linha (vai para o navegador, então enxuto). */
export type ResumoLinha = {
  concluidas: number;
  total: number;
  faseAtual: string | null;
  abertas: number;
  gravidade: Gravidade | null;
  /** Assuntos (regra sem sufixo) das pendências abertas — para filtrar a lista. */
  regras: string[];
  /** Texto das pendências abertas (título, explicação e causas), para a busca por palavra achar a emenda. */
  busca?: string;
  /** Fases do fluxo da emenda (nome e estado), para o painel de detalhe ao lado da lista. */
  fases?: { nome: string; estado: "feita" | "parcial" | "andamento" | "pendente"; alerta: boolean; alertas?: string[] }[];
  /** Pendências abertas (as 4 mais graves), para o mesmo painel. */
  pendencias?: { titulo: string; gravidade: Gravidade; detalhe?: string }[];
  /** Emenda cumprida: para o destaque verde na lista e no painel. */
  cumprida?: Cumprida | null;
  restos?: Restos | null;
  /** Tipos dos impedimentos abertos (técnico, legal, recusa), para o selo da lista dizer o motivo. */
  impedimentoTipos?: string[];
  impedimentoConcluido?: boolean;
};

export type EntradaResumos = {
  emendas: EmendaResumo[];
  fasesCatalogo: FaseFluxo[];
  manuais: FaseEmenda[];
  movimentos: { emenda_id: string; tipo: string; numero?: string | null; data: string | null; valor?: number | string | null; tipo_compra?: string | null }[];
  /** Catálogo de tipos de compra (licitação, dispensa…): define o que é "a confirmar" nas pendências do empenho. */
  tiposCompra: TipoCompra[];
  /** Resumo do processo do Compras de cada vínculo (processo_id → resumo). */
  compras: Map<string, ResumoCompras>;
  execucoes: ExecucaoEmenda[];
  /** Conciliação com o IPM (saldo, anulação, fonte do excesso); só há linha onde houve o que registrar. */
  conciliacoes: Conciliacao[];
  /** Impedimentos abertos (de todas as emendas do conjunto), para os prazos de regularização e do ofício. */
  impedimentos: (ImpedimentoBase & { id?: string; emenda_id: string; tipo?: string })[];
  /** Situação de encerramento de cada emenda (só há linha onde foi definida). */
  encerramentos: { id: string; situacao: string; definida_em: string; observacao: string | null }[];
  /** Conta irregular (prestação reforçada) e glosa de cada emenda; só há linha onde algo foi registrado. */
  acompanhamentos: AcompanhamentoConta[];
  exercicio: Pick<Exercicio, "data_aprovacao_loa" | "parecer_juridico_data" | "prazo_exequibilidade" | "numero_lei_loa" | "municipio_nome" | "municipio_cnpj" | "unidade_parlamentar" | "regras" | "loa_publicada_em"> | null;
  /** Entendimentos da Procuradoria e do Controle Interno vigentes no exercício. */
  entendimentos: Entendimento[];
  /** Partido por vereador (id → partido). */
  partidos: Map<string, string | null>;
  /** Vereadores fora do exercício (id → saída), para sinalizar emendas que seguem em execução. */
  documentos: (DocumentoResumo & { emenda_id: string })[];
  /** Catálogo do checklist (OSC/ente): define os documentos de habilitação de cada emenda. */
  itensChecklist: ItemChecklist[];
  /** Contas de TODAS as emendas do exercício (não só das calculadas), para "conta repetida" valer igual na lista e na emenda aberta. */
  contasDoExercicio: Pick<ExecucaoEmenda, "id" | "conta_bancaria">[];
  pareceres: ParecerExequibilidade[];
  justificadas: PendenciaJustificada[];
  catalogo: CatalogoEtapas;
  /** AAAA-MM-DD */
  hoje: string;
};

function agrupar<T>(itens: T[], chave: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const i of itens) {
    const k = chave(i);
    const l = m.get(k);
    if (l) l.push(i);
    else m.set(k, [i]);
  }
  return m;
}

/** Pendência (sem as já justificadas) → fase que ela afeta, pela chave da regra. */
const FASE_DA_REGRA: Record<string, { derivacao?: string; chave?: string }> = {
  empenho_maior: { derivacao: "empenho" },
  sem_empenho: { derivacao: "empenho" },
  empenho_parcial: { derivacao: "empenho" },
  empenho_sem_data: { derivacao: "empenho" },
  empenho_sem_numero: { derivacao: "empenho" },
  empenho_sem_tipo_compra: { derivacao: "empenho" },
  compra_direta_a_confirmar: { derivacao: "empenho" },
  liquidacao_sem_data: { derivacao: "liquidacao" },
  pago_maior: { derivacao: "pagamento" },
  pago_sem_empenho: { derivacao: "pagamento" },
  paga_sem_pagamento: { derivacao: "pagamento" },
  termo_sem_extrato: { derivacao: "extrato" },
  sem_conta: { derivacao: "termo" },
  vigencia: { derivacao: "termo" },
  impedimento: { derivacao: "parecer" },
  exequibilidade_vencida: { derivacao: "parecer" },
};

function anexarAlertas(fases: FaseCalculada[], pend: Pendencia[]) {
  for (const p of pend) {
    if (p.justificativa) continue;
    const [regra, chave] = p.regra.split(":");
    const alvo = regra === "data_fora_de_ordem" ? { chave } : FASE_DA_REGRA[regra];
    if (!alvo) continue;
    const f = fases.find((x) => (alvo.chave ? x.fase.chave === alvo.chave : x.fase.derivacao === alvo.derivacao));
    // O motivo completo vai junto: quem passa o mouse na linha do tempo precisa ver o porquê, não só o título.
    const texto = p.detalhe ? `${p.titulo}: ${p.detalhe}` : p.titulo;
    if (f && !f.alertas.includes(texto)) f.alertas.push(texto);
  }
}

export function calcularEmendas(e: EntradaResumos): Map<string, CalculoEmenda> {
  const catalogo = e.catalogo ?? CATALOGO_PADRAO;
  const fasesPorTipo = agrupar(e.fasesCatalogo, (f) => f.tipo);
  const manuais = agrupar(e.manuais, (m) => m.emenda_id);
  const movs = agrupar(e.movimentos, (m) => m.emenda_id);
  const execucoes = new Map(e.execucoes.map((x) => [x.id, x]));
  const conciliacoes = new Map((e.conciliacoes ?? []).map((c) => [c.id, c]));
  const encerramentos = new Map((e.encerramentos ?? []).map((c) => [c.id, c]));
  const acompanhamentos = new Map((e.acompanhamentos ?? []).map((c) => [c.id, c]));
  const pareceres = new Map(e.pareceres.map((p) => [p.secretaria_id, p]));
  const justificadas = agrupar(e.justificadas, (j) => j.emenda_id);
  const docs = agrupar(e.documentos ?? [], (d) => d.emenda_id);
  const repetidas = contasRepetidas(e.contasDoExercicio);
  const impedimentos = agrupar(e.impedimentos ?? [], (i) => i.emenda_id);

  const saida = new Map<string, CalculoEmenda>();
  for (const emenda of e.emendas) {
    const execucao = execucoes.get(emenda.id) ?? null;
    const parecer = pareceres.get(emenda.secretaria_id) ?? null;
    const conciliacao = conciliacoes.get(emenda.id) ?? null;
    const encerrada = leituraDoEncerramento(encerramentos.get(emenda.id), emenda);
    const sit = situacaoConciliacao(emenda, conciliacao);
    // Data em que o termo/convênio anexado foi assinado (lida do próprio PDF): vale mais que o cadastro digitado.
    const termoAssinadoEm = (docs.get(emenda.id) ?? []).find((d) => (d.tipo === "termo" || d.tipo === "convenio") && d.data_documento)?.data_documento ?? null;
    const fases = situacaoFases({
      emenda,
      fases: fasesPorTipo.get(tipoDaEmenda(emenda)) ?? [],
      manuais: mapaManuais(manuais.get(emenda.id) ?? []),
      movimentos: movs.get(emenda.id) ?? [],
      valorEmenda: Number(emenda.valor),
      saldoNaoExecutado: sit.saldoRegistrado ? sit.saldoNaoExecutado : 0,
      compras: execucao?.processo_id ? (e.compras?.get(execucao.processo_id) ?? null) : null,
      execucao,
      exercicio: e.exercicio,
      parecer,
      planoTrabalho: (docs.get(emenda.id) ?? []).some((d) => d.tipo === "plano_trabalho"),
      docsLigados: (docs.get(emenda.id) ?? []).map((d) => d.tipo),
      termoAssinadoEm,
      cumprida: encerrada.cumprida ? { em: encerrada.cumprida.em } : null,
      habilitacao: progressoHabilitacao(itensHabilitacao(tipoDaEmenda(emenda), e.itensChecklist ?? [], { saude: emenda.saude, consorcio: emenda.beneficiario_categoria === "consorcio" }), docs.get(emenda.id) ?? []),
      catalogo,
    });
    const itens = avaliarArt7({
      emenda,
      execucao,
      partido: e.partidos?.get(emenda.vereador_id) ?? null,
      exercicio: e.exercicio,
      documentos: docs.get(emenda.id) ?? [],
      movimentos: movs.get(emenda.id) ?? [],
    });
    const impedimentosDaEmenda = (impedimentos.get(emenda.id) ?? []).map((i) => ({ ...i, ciencia_anexada: !!i.id && cienciaDoVereadorAnexada(i.id, docs.get(emenda.id) ?? []) }));
    const pend = pendencias({
        emenda,
        fases,
        execucao,
        exercicio: e.exercicio,
        temParecer: !!parecer,
        conciliacao: sit,
        movimentos: movs.get(emenda.id) ?? [],
        tiposCompra: e.tiposCompra,
        justificadas: justificadas.get(emenda.id),
        impedimentos: impedimentosDaEmenda,
        docsLigados: (docs.get(emenda.id) ?? []).map((d) => d.tipo),
        termoAssinadoEm,
        contaIrregular: registroDaLinha(acompanhamentos.get(emenda.id)),
        prestacaoSituacao: acompanhamentos.get(emenda.id)?.prestacao_situacao ?? null,
        glosa: glosaDaLinha(acompanhamentos.get(emenda.id)),
        conformidade: {
          itens,
          relatorios: relatoriosDeGestao(movs.get(emenda.id) ?? [], docs.get(emenda.id) ?? [], e.hoje),
          contaRepetida: repetidas.has(emenda.id),
        },
        entendimentos: e.entendimentos,
        hoje: e.hoje,
      });
    anexarAlertas(fases, pend);
    const entregues = new Set((docs.get(emenda.id) ?? []).map((d) => d.tipo));
    const documentosFaltando = documentosExigidos(tipoDaEmenda(emenda), { saude: emenda.saude, anuenciaSus: execucao?.anuencia_sus ?? null, instrumento: execucao?.instrumento ?? null })
      .filter((d) => !emendaSuspensa(emenda) && d.tipo !== "relatorio_gestao" && !entregues.has(d.tipo))
      .map((d) => ({ tipo: d.tipo as string, rotulo: d.rotulo }));
    const suspensa = emendaSuspensa(emenda);
    const aguardandoInicio = antesDaExecucao({ ano: emenda.ano, regras: e.exercicio?.regras, loa_publicada_em: e.exercicio?.loa_publicada_em }, e.hoje) && emenda.empenhado <= 0.005 && emenda.pago <= 0.005;
    const abertosImp = impedimentosDaEmenda.filter((i) => !i.resolvido_em);
    const impedimentoConcluido = abertosImp.length > 0 && abertosImp.every((i) => i.ciencia_anexada);
    saida.set(emenda.id, {
      fases,
      conformidade: itens,
      suspensa,
      aguardandoInicio,
      conformidadeEmFalta: suspensa ? [] : faltas(itens).map((i) => i.codigo),
      pendencias: pend,
      documentosFaltando,
      impedimentoTipos: (impedimentos.get(emenda.id) ?? []).filter((i) => !i.resolvido_em).flatMap((i) => (i.tipo ? [i.tipo] : [])),
      impedimentoConcluido,
      // A busca enxerga a emenda inteira: termo, processo, contrato, conta, gestores, localidade, plano e documentos ligados.
      textoBusca: [
        execucao?.numero_termo ? `termo ${execucao.numero_termo}` : "",
        execucao?.processo_licitatorio ? `processo ${execucao.processo_licitatorio}` : "",
        execucao?.numero_contrato ? `contrato ${execucao.numero_contrato}` : "",
        execucao?.conta_bancaria ?? "",
        execucao?.gestor_osc ?? "",
        execucao?.gestor_pmc ?? "",
        execucao?.localidade ?? "",
        execucao?.plano_metas ?? "",
        execucao?.fonte_recurso ?? "",
        execucao?.identificador_contabil ?? "",
        execucao?.observacao ?? "",
        ...(docs.get(emenda.id) ?? []).map((d) => ROTULO_DRIVE[d.tipo as keyof typeof ROTULO_DRIVE] ?? d.tipo),
      ]
        .filter(Boolean)
        .join(" "),
      cumprida: encerrada.cumprida,
      restos: encerrada.restos,
    });
  }
  return saida;
}

/** O selo da emenda: cumprida ou em restos a pagar, pela situação que vale na leitura. */
function leituraDoEncerramento(
  enc: EntradaResumos["encerramentos"][number] | undefined,
  emenda: { valor: number; empenhado: number; pago: number },
): { cumprida: Cumprida | null; restos: Restos | null } {
  const situacao = situacaoEfetivaDoEncerramento((enc?.situacao as SituacaoEncerramento | undefined) ?? null, emenda);
  if (!enc || !situacao) return { cumprida: null, restos: null };
  if (situacao === "cumprida" || situacao === "cumprida_economia") return { cumprida: { em: enc.definida_em, situacao, observacao: enc.observacao }, restos: null };
  if (situacao !== "restos_a_pagar") return { cumprida: null, restos: null };
  return { cumprida: null, restos: { em: enc.definida_em, valor: Math.max(0, Math.round((emenda.empenhado - emenda.pago) * 100) / 100), observacao: enc.observacao } };
}

export function resumoDaLinha(c: CalculoEmenda): ResumoLinha {
  const p = progresso(c.fases);
  return {
    concluidas: p.concluidas,
    total: p.total,
    faseAtual: faseAtual(c.fases)?.fase.nome ?? null,
    abertas: c.pendencias.filter((x) => !x.justificativa).length,
    gravidade: maiorGravidade(c.pendencias),
    regras: Array.from(new Set(c.pendencias.filter((x) => !x.justificativa).map((x) => x.regra.split(":")[0]))),
    busca: [
      ...c.pendencias.filter((x) => !x.justificativa).map((x) => [x.titulo, x.detalhe, ...(x.motivos ?? []).map((m) => m.rotulo)].join(" ")),
      c.textoBusca ?? "",
    ].join(" "),
    fases: c.fases
      .filter((f) => f.situacao !== "nao_se_aplica")
      .map((f) => ({
        nome: f.fase.nome,
        estado: f.situacao === "concluida" ? (f.parcial ? ("parcial" as const) : ("feita" as const)) : f.situacao === "em_andamento" || f.parcial ? ("andamento" as const) : ("pendente" as const),
        alerta: f.alertas.length > 0,
        alertas: f.alertas,
      })),
    pendencias: c.pendencias
      .filter((x) => !x.justificativa)
      .sort((a, b) => ORDEM_GRAVIDADE[a.gravidade] - ORDEM_GRAVIDADE[b.gravidade])
      .slice(0, 6)
      .map((x) => ({ titulo: x.titulo, gravidade: x.gravidade, detalhe: x.detalhe })),
    cumprida: c.cumprida,
    restos: c.restos,
    impedimentoTipos: c.impedimentoTipos,
    impedimentoConcluido: c.impedimentoConcluido,
  };
}
