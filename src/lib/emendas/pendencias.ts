/**
 * Pendências por emenda — o que merece atenção do gestor. Regras puras (testadas em
 * `pendencias.test.ts`); o banco guarda só as justificativas (`pendencias_justificadas`).
 * A `assinatura` de cada pendência muda quando os dados que a dispararam mudam: uma
 * justificativa só vale enquanto a assinatura é a mesma.
 */

import { faseDeAcompanhamento, type SituacaoPrestacao } from "@/lib/emendas/acompanhamento";
import { glosaAguardaDevolucao, type GlosaDaPrestacao, type RegistroContaIrregular } from "@/lib/emendas/conta-irregular";
import { baseDaPendencia } from "@/lib/emendas/base-legal";
import { conflitoInstrumento, INFO_CATEGORIA } from "@/lib/emendas/categorias";
import { bancoOficial, faltas, type ItemConformidade, type SituacaoRelatorio } from "@/lib/emendas/conformidade";
import { estadoFinanceiro } from "@/lib/emendas/estado-financeiro";
import { datasForaDeOrdem, tipoDaEmenda, type FaseCalculada } from "@/lib/emendas/fases";
import { aplicarEntendimentos, type Entendimento, type NotaEntendimento } from "@/lib/emendas/ciclo/entendimentos";
import { antesDaExecucao, inicioDaExecucao, limiteDoEmpenho, regrasDoExercicio } from "@/lib/emendas/ciclo/regras-ano";
import { brl, dataBr, diasAteFimDoAno, quitadaDentroDaVigencia, situacaoVigencia, ultimoPagamento } from "@/lib/emendas/regras";
import type { SituacaoConciliacao } from "@/lib/emendas/conciliacao";
import { estadoDoImpedimento, faseDoImpedimento, type ImpedimentoBase } from "@/lib/emendas/impedimentos";
import { objetoDaDescricao } from "@/lib/emendas/objeto-da-descricao";
import { TIPOS_COMPRA_PADRAO, situacaoDaCompra, type TipoCompra } from "@/lib/emendas/tipos-compra";
import type { EmendaResumo, ExecucaoEmenda, Exercicio, PendenciaJustificada } from "@/types/emendas";
import { qtd } from "@/lib/plural";

export type Gravidade = "alta" | "media" | "baixa";

/** Motivo específico dentro de um assunto (ex.: "Pagamento antes do extrato" em "Datas fora de ordem"). */
export type Motivo = { chave: string; rotulo: string };

export type Pendencia = {
  regra: string;
  gravidade: Gravidade;
  titulo: string;
  detalhe: string;
  /** Muda quando os dados mudam; justificativa só vale para a mesma assinatura. */
  assinatura: string;
  /** Aba do detalhe onde se resolve. */
  aba: "fases" | "documentacao" | "financeiro" | "execucao" | "transparencia" | "documentos";
  /**
   * O que, exatamente, causa a pendência. Um assunto agrupa várias causas (datas fora de ordem: quais datas;
   * publicidade incompleta: quais itens). A chave começa pela da regra, então é única entre assuntos.
   */
  motivos?: Motivo[];
  /** Fundamento legal da regra, quando houver. */
  base?: string;
  /** Entendimentos da Procuradoria ou do Controle Interno, vigentes no exercício, que tratam desta cobrança. */
  entendimentos?: NotaEntendimento[];
  justificativa?: string;
  /** Data (ISO) em que a justificativa foi registrada. */
  justificadaEm?: string;
};

export const ORDEM_GRAVIDADE: Record<Gravidade, number> = { alta: 0, media: 1, baixa: 2 };
export const NOME_GRAVIDADE: Record<Gravidade, string> = { alta: "Alta", media: "Média", baixa: "Baixa" };

/** Assuntos para separar as pendências: área (agrupa) e nome curto (por regra, sem o sufixo). */
export const AREAS_PENDENCIA = ["Financeiro", "Prazos e vigência", "Execução", "Publicidade e conta", "Cadastro"] as const;
export const ASSUNTO_DA_REGRA: Record<string, { area: (typeof AREAS_PENDENCIA)[number]; nome: string }> = {
  empenho_sem_data: { area: "Financeiro", nome: "Empenho sem data" },
  liquidacao_sem_data: { area: "Financeiro", nome: "Liquidação sem data" },
  empenho_sem_numero: { area: "Financeiro", nome: "Empenho sem número" },
  empenho_sem_tipo_compra: { area: "Financeiro", nome: "Empenho sem tipo de compra" },
  compra_direta_a_confirmar: { area: "Financeiro", nome: "Compra direta a confirmar" },
  pago_sem_empenho: { area: "Financeiro", nome: "Pago sem empenho" },
  paga_sem_pagamento: { area: "Financeiro", nome: "Paga sem pagamento lançado" },
  empenho_maior: { area: "Financeiro", nome: "Empenhado acima do valor" },
  sem_empenho: { area: "Financeiro", nome: "Sem empenho" },
  empenho_parcial: { area: "Financeiro", nome: "Empenho parcial" },
  pago_maior: { area: "Financeiro", nome: "Pago acima do empenhado" },
  vigencia: { area: "Prazos e vigência", nome: "Vigência (terminando ou encerrada)" },
  cronograma_fora_do_exercicio: { area: "Prazos e vigência", nome: "Cronograma fora do período" },
  exequibilidade_vencida: { area: "Prazos e vigência", nome: "Exequibilidade vencida sem parecer" },
  data_fora_de_ordem: { area: "Prazos e vigência", nome: "Datas fora de ordem" },
  relatorio_gestao: { area: "Prazos e vigência", nome: "Relatório de gestão" },
  nao_iniciada: { area: "Execução", nome: "Sem andamento" },
  pago_antes_empenho: { area: "Financeiro", nome: "Pagamento antes do empenho" },
  pagamento_antes_termo: { area: "Prazos e vigência", nome: "Pagamento antes do início do termo" },
  cadastro_diverge_termo: { area: "Cadastro", nome: "Cadastro diverge do termo assinado" },
  instrumento_incompativel: { area: "Cadastro", nome: "Instrumento incompatível com o beneficiário" },
  impedimento: { area: "Execução", nome: "Impedimento em aberto" },
  impedimento_regularizacao: { area: "Prazos e vigência", nome: "Regularização do impedimento com prazo vencido" },
  impedimento_oficio: { area: "Execução", nome: "Impedimento sem ofício à Câmara" },
  impedimento_vereador: { area: "Prazos e vigência", nome: "Vereador sem resposta ao ofício" },
  termo_sem_extrato: { area: "Publicidade e conta", nome: "Termo sem extrato publicado" },
  publicidade_incompleta: { area: "Publicidade e conta", nome: "Publicidade incompleta" },
  sem_conta: { area: "Publicidade e conta", nome: "Parceria sem conta" },
  conta_repetida: { area: "Publicidade e conta", nome: "Conta repetida" },
  conta_banco_nao_oficial: { area: "Publicidade e conta", nome: "Conta em banco não oficial" },
  conta_irregular_extratos: { area: "Publicidade e conta", nome: "Conta irregular sem extratos integrais" },
  glosa_a_devolver: { area: "Financeiro", nome: "Valor glosado a devolver" },
  tipo_incoerente: { area: "Cadastro", nome: "Tipo incoerente com a natureza" },
  objeto_generico: { area: "Cadastro", nome: "Objeto pouco descritivo" },
  saldo_nao_executado: { area: "Execução", nome: "Saldo não executado a registrar" },
  anular_saldo_empenho: { area: "Execução", nome: "Saldo do empenho a anular" },
  excesso_sem_fonte: { area: "Execução", nome: "Excesso sem fonte de recurso" },
  sem_beneficiario: { area: "Cadastro", nome: "Sem beneficiário" },
};

/** Objeto que só nomeia o órgão/entidade ou é curto demais. Usado também para decidir quando buscar a descrição. */
export function objetoGenerico(objeto: string): boolean {
  const o = objeto.trim();
  const soNomeDoOrgao = /^(a|o)\s+(secretaria|fundo|departamento|prefeitura|casa|associa[cç][aã]o)\b/i.test(o) && o.split(/\s+/).length <= 8;
  return o.length < 25 || soNomeDoOrgao;
}

export type EntradaPendencias = {
  emenda: EmendaResumo;
  fases: FaseCalculada[];
  execucao: Pick<
    ExecucaoEmenda,
    "numero_termo" | "vigencia_fim" | "data_publicacao_extrato" | "conta_bancaria"
  > & { data_extrato_saneador?: string | null; vigencia_inicio?: string | null; inicio_previsto?: string | null; termino_previsto?: string | null } & { processo_licitatorio?: string | null; processo_id?: string | null } & { instrumento?: ExecucaoEmenda["instrumento"] } | null;
  exercicio: Pick<Exercicio, "prazo_exequibilidade" | "regras" | "loa_publicada_em"> | null;
  temParecer: boolean;
  /** Conciliação com o IPM (saldo não executado, anulação do saldo do empenho, fonte do excesso). */
  conciliacao?: SituacaoConciliacao;
  /** Autor da emenda fora do exercício (cassado, licenciado, substituído): a emenda segue com ele. */
  justificadas?: PendenciaJustificada[];
  /** Movimentos financeiros da emenda (para achar lançamentos sem data ou sem número). */
  movimentos?: { emenda_id: string; tipo: string; numero?: string | null; data: string | null; tipo_compra?: string | null }[];
  /** Catálogo de tipos de compra (define o que é "a confirmar"); sem ele vale a lista padrão. */
  tiposCompra?: TipoCompra[];
  /** IN TCE-MG 05/2025: itens do art. 7º já avaliados, relatórios de gestão e conta repetida. */
  conformidade?: { itens: ItemConformidade[]; relatorios: SituacaoRelatorio[]; contaRepetida: boolean };
  /** Tipos de documento ligados à emenda: distingue "extrato não publicado" de "PDF anexado, falta a data". */
  docsLigados?: string[];
  /** Data de assinatura do termo/convênio lida do documento anexado. */
  termoAssinadoEm?: string | null;
  /** Impedimentos abertos da emenda (para os prazos de regularização e do ofício). */
  impedimentos?: ImpedimentoBase[];
  /** Saída B da conta em banco não oficial: repasse já pago, prestação de contas reforçada (sem termo novo). */
  contaIrregular?: RegistroContaIrregular | null;
  /** Situação da prestação de contas (pendente, entregue, em_analise, aprovada, rejeitada). */
  prestacaoSituacao?: string | null;
  /** Glosa apurada na prestação de contas (valor sem nexo comprovado) e sua devolução. */
  glosa?: GlosaDaPrestacao;
  /** Entendimentos do exercício (só os vigentes produzem efeito). */
  entendimentos?: Entendimento[];
  /** AAAA-MM-DD */
  hoje: string;
};

const DIA = 86_400_000;
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / DIA);

/** Cobranças que só existem depois que a execução pode começar (ver `antesDaExecucao`). */
export const REGRAS_DA_EXECUCAO: ReadonlySet<string> = new Set(["sem_empenho", "empenho_parcial", "nao_iniciada", "publicidade_incompleta"]);

/** Impedida e sem solução: pendências comuns (documentos, vigência…) suspensas. */
export function emendaSuspensa(emenda: { situacao: string }): boolean {
  return emenda.situacao === "impedida";
}

/** Pendências que dependem da prestação de contas só valem quando a emenda está nesse período (entregar, atrasada, entregue ou em análise). */
export function noPeriodoDaPrestacao(e: Pick<EntradaPendencias, "execucao" | "prestacaoSituacao" | "hoje">): boolean {
  const prestacao = (e.prestacaoSituacao ?? "pendente") as SituacaoPrestacao;
  if (prestacao === "aprovada" || prestacao === "rejeitada") return false;
  const x = e.execucao;
  const fase = faseDeAcompanhamento({
    hoje: e.hoje,
    inicio: x?.vigencia_inicio ?? x?.inicio_previsto ?? null,
    fim: x?.vigencia_fim ?? x?.termino_previsto ?? null,
    prestacao,
  });
  return fase === "prestacao_a_entregar" || fase === "prestacao_atrasada" || fase === "prestacao_entregue" || fase === "em_analise";
}

export function pendencias(e: EntradaPendencias): Pendencia[] {
  const { emenda, execucao } = e;
  const tipo = tipoDaEmenda(emenda);
  // Regras do ANO da emenda (configuráveis por exercício): prazos e exigências não são constantes do código.
  const doAno = { ano: emenda.ano, regras: e.exercicio?.regras, loa_publicada_em: e.exercicio?.loa_publicada_em };
  const regras = regrasDoExercicio(doAno);
  // Convênio (contrato de rateio): não é parceria do MROSC, então os fundamentos da Lei 13.019 não se aplicam.
  const convenio = execucao?.instrumento === "convenio";
  const out: Pendencia[] = [];
  const add = (p: Omit<Pendencia, "assinatura"> & { assinatura?: string }) =>
    out.push({ ...p, assinatura: p.assinatura ?? p.detalhe });

  if (emenda.situacao === "cancelada") return [];

  // Impedimento cujo processo já foi cumprido até a ciência do vereador (ofício assinado anexado) não gera mais cobrança.
  const abertos = (e.impedimentos ?? []).filter((i) => !i.resolvido_em && i.situacao !== "regularizado");
  const semCiencia = abertos.filter((i) => !i.ciencia_anexada);
  const tudoCumprido = abertos.length > 0 && semCiencia.length === 0;
  if ((emenda.situacao === "impedida" || emenda.impedimentos_abertos > 0) && !tudoCumprido) {
    // A pendência de fato é a fase em que o impedimento está (regularização, ofício, ciência do vereador), não um genérico.
    const fase = semCiencia.length ? faseDoImpedimento(semCiencia[0], e.hoje) : null;
    add({
      regra: "impedimento",
      gravidade: "alta",
      titulo: fase?.titulo ?? "Impedimento em aberto",
      detalhe: fase?.detalhe ?? "Há impedimento sem resolução: registre a solução ou siga o processo na aba Documentação.",
      aba: "fases",
    });
  }

  for (const imp of e.impedimentos ?? []) {
    const estado = estadoDoImpedimento(imp, e.hoje);
    if (estado === "regularizacao_vencida") {
      add({ regra: "impedimento_regularizacao", gravidade: "alta", titulo: "Prazo de regularização do impedimento vencido", detalhe: `O prazo para regularizar terminou em ${dataBr(imp.prazo_regularizacao!)}: regularize ou marque como não regularizado para emitir o ofício à Câmara.`, aba: "fases" });
    } else if (estado === "aguardando_oficio") {
      add({ regra: "impedimento_oficio", gravidade: "alta", titulo: "Impedimento não regularizado: falta o ofício à Câmara", detalhe: "O impedimento não foi regularizado. Siga o processo na aba Documentação: parecer da Procuradoria, ofício à Câmara e ofício assinado, com a ciência do vereador.", aba: "fases" });
    } else if (estado === "oficio_vencido") {
      add({ regra: "impedimento_vereador", gravidade: "media", titulo: "Falta a ciência do vereador no ofício", detalhe: `O prazo previsto terminou em ${dataBr(imp.oficio_prazo_resposta!)}: colha a ciência do vereador e anexe o ofício assinado, com o protocolo da Câmara.`, aba: "fases" });
    }
  }

  if (e.glosa && glosaAguardaDevolucao(e.glosa)) {
    add({
      regra: "glosa_a_devolver",
      gravidade: "alta",
      titulo: "Valor glosado a devolver ao erário",
      detalhe: `A prestação de contas glosou ${brl(e.glosa.valor ?? 0)} (sem nexo comprovado). Cobre a devolução e registre a data na prestação de contas (aba Parceria).`,
      assinatura: `glosa|${e.glosa.valor}`,
      aba: "execucao",
    });
  }

  if (emenda.empenhado > emenda.valor + 0.005 && !e.conciliacao?.fonteExcessoInformada) {
    add({
      regra: "empenho_maior",
      gravidade: "alta",
      titulo: "Empenhado acima do valor da emenda",
      detalhe: `Empenhado ${emenda.empenhado.toFixed(2)} para valor ${emenda.valor.toFixed(2)}. Informe em Financeiro > Conciliação com o IPM a fonte de recurso que cobriu o excesso.`,
      aba: "financeiro",
    });
  }
  const conc = e.conciliacao;
  if (conc && conc.saldoNaoExecutado > 0 && !conc.saldoRegistrado) {
    add({
      regra: "saldo_nao_executado",
      gravidade: "media",
      titulo: "Saldo da emenda não executado: registrar",
      detalhe: `Valor da emenda ${brl(emenda.valor)}, empenhado ${brl(emenda.empenhado)}: ${brl(conc.saldoNaoExecutado)} não executados. Conferir no IPM e registrar o saldo (Financeiro > Conciliação com o IPM). O valor contábil não é arredondado.`,
      assinatura: `saldo|${conc.saldoNaoExecutado.toFixed(2)}`,
      aba: "financeiro",
    });
  }
  if (conc && conc.saldoEmpenho > 0) {
    add({
      regra: "anular_saldo_empenho",
      gravidade: "media",
      titulo: "Anular no IPM o saldo do empenho",
      detalhe: `Empenhado ${brl(emenda.empenhado)} e pago ${brl(emenda.pago)}: sobram ${brl(conc.saldoEmpenho)} no empenho. ${conc.anulacaoSolicitada ? "Anulação já solicitada; lance a Anulação de empenho depois de feita no IPM." : "A Contabilidade deve anular o saldo; registre a solicitação em Financeiro > Conciliação com o IPM."}`,
      assinatura: `anulacao|${conc.saldoEmpenho.toFixed(2)}|${conc.anulacaoSolicitada ? "s" : "n"}`,
      aba: "financeiro",
    });
  }
  if (conc && conc.excesso > 0 && !conc.fonteExcessoInformada) {
    add({
      regra: "excesso_sem_fonte",
      gravidade: "alta",
      titulo: "Excesso sobre o valor da emenda sem fonte de recurso",
      detalhe: `O empenhado passa o valor da emenda em ${brl(conc.excesso)}. Registrar em Financeiro > Conciliação com o IPM a fonte de recurso que cobriu o excesso.`,
      assinatura: `excesso|${conc.excesso.toFixed(2)}`,
      aba: "financeiro",
    });
  }
  // A emenda precisa estar empenhada até o limite do exercício (31/12, salvo regra do ano): o que falta empenhar é pendência desde já
  // (a gravidade sobe com a proximidade do prazo; passado o prazo é alta). Saldo registrado e encerramento descontam.
  const falta = estadoFinanceiro(emenda).faltaEmpenhar;
  if (falta > 0.005) {
    const fimExercicio = limiteDoEmpenho(doAno);
    const vencido = e.hoje > fimExercicio;
    const dias = vencido ? 0 : diasEntre(e.hoje, fimExercicio);
    const nada = emenda.empenhado <= 0.005;
    add({
      regra: nada ? "sem_empenho" : "empenho_parcial",
      gravidade: vencido ? "alta" : "media",
      titulo: nada ? "Sem empenho" : "Empenho parcial",
      detalhe: `${nada ? "Nenhum valor empenhado" : `Empenhado ${brl(emenda.empenhado)} de ${brl(emenda.valor)}`}: faltam ${brl(falta)}. O empenho deve ser feito até ${dataBr(fimExercicio)}${vencido ? " (prazo vencido)" : dias === 1 ? " (falta 1 dia)" : ` (faltam ${dias} dias)`}. Se o saldo não será executado, registre-o em Financeiro.`,
      assinatura: `${nada ? "sem_empenho" : "empenho_parcial"}|${falta.toFixed(2)}`,
      aba: "financeiro",
    });
  }
  if (emenda.pago > emenda.empenhado + 0.005) {
    add({
      regra: "pago_maior",
      gravidade: "alta",
      titulo: "Pago acima do empenhado",
      detalhe: `Pago ${emenda.pago.toFixed(2)} para empenhado ${emenda.empenhado.toFixed(2)}.`,
      aba: "financeiro",
    });
  }

  const incoerente =
    (tipo === "direta" && emenda.modalidade === "repasse") || (tipo === "osc" && emenda.modalidade === "direta");
  if (incoerente) {
    add({
      regra: "tipo_incoerente",
      gravidade: "media",
      titulo: "Tipo de execução incoerente com a natureza da despesa",
      detalhe:
        tipo === "direta"
          ? "Marcada como execução direta, mas a natureza é de transferência (grupo 50): confirmar o tipo ou a dotação."
          : "Marcada como repasse a OSC, mas a natureza é de aplicação direta (grupo 90): confirmar o tipo ou a dotação.",
      motivos: [
        tipo === "direta"
          ? { chave: "tipo_incoerente:direta_com_repasse", rotulo: "Direta, mas a natureza é de repasse (50)" }
          : { chave: "tipo_incoerente:osc_com_direta", rotulo: "Repasse a OSC, mas a natureza é de aplicação direta (90)" },
      ],
      aba: "fases",
    });
  }

  // Categoria do beneficiário × instrumento: só sinaliza (ex.: consórcio com termo de fomento do MROSC).
  const conflito = tipo !== "direta" ? conflitoInstrumento(emenda.beneficiario_categoria, execucao?.instrumento) : null;
  if (conflito) {
    add({
      regra: "instrumento_incompativel",
      gravidade: "media",
      titulo: "Instrumento incompatível com o beneficiário",
      detalhe: conflito,
      assinatura: `instrumento|${emenda.beneficiario_categoria}|${execucao?.instrumento ?? "termo_fomento"}`,
      motivos: [
        {
          chave: `instrumento_incompativel:${emenda.beneficiario_categoria ?? "sem_categoria"}:${convenio ? "convenio" : "termo_fomento"}`,
          rotulo: `${(emenda.beneficiario_categoria ? INFO_CATEGORIA[emenda.beneficiario_categoria]?.nome : null) ?? "Beneficiário"} com ${convenio ? "convênio" : "termo de fomento"}`,
        },
      ],
      aba: "execucao",
    });
  }

  // Parceria cumprida (encerrada como cumprida/cumprida com economia) não gera mais aviso de vigência.
  const concluiuTudo = emenda.etapa === "concluida" || emenda.situacao_encerramento === "cumprida" || emenda.situacao_encerramento === "cumprida_economia";
  // "Iniciada" vem do que de fato existe (lançamentos, fases com andamento, termo, processo), não só da etapa
  // guardada: um empenho parcial já é andamento, e a pendência some sozinha quando algo é lançado.
  const movsDaEmenda = (e.movimentos ?? []).filter((m) => m.emenda_id === emenda.id);
  const temAtividade =
    movsDaEmenda.length > 0 ||
    emenda.empenhado > 0 ||
    emenda.pago > 0 ||
    // Termo assinado ou processo de compra já aberto/ligado ao Compras também é andamento (o dado já está cadastrado).
    !!execucao?.numero_termo?.trim() ||
    !!execucao?.processo_licitatorio?.trim() ||
    !!execucao?.processo_id ||
    e.fases.some(
      (f) =>
        f.fase.chave !== "indicada" &&
        f.fase.chave !== "analise" &&
        // LOA e parecer são do exercício/da secretaria, não são andamento da emenda
        f.fase.derivacao !== "loa" &&
        f.fase.derivacao !== "parecer" &&
        f.origem !== "presumida" &&
        (f.situacao === "concluida" || f.parcial === true || f.situacao === "em_andamento")
    );
  // Andamento = qualquer fase depois da indicação e da análise (plano, processo, termo, empenho…). Análise sozinha não conta.
  const jaIniciou = (emenda.etapa !== "indicada" && emenda.etapa !== "analise") || temAtividade;

  // O PDF do extrato anexado na plataforma já comprova a publicação: só falta o dado (data) quando NÃO há documento.
  const pdfAnexado = !!e.docsLigados?.includes("extrato");
  if (tipo !== "direta" && execucao?.numero_termo && !execucao.data_publicacao_extrato && !pdfAnexado) {
    add({
      regra: "termo_sem_extrato",
      gravidade: "media",
      titulo: pdfAnexado ? (convenio ? "Publicação do convênio anexada sem data" : "Extrato anexado sem data de publicação") : convenio ? "Convênio assinado sem publicação" : "Termo assinado sem extrato publicado",
      detalhe: pdfAnexado
        ? `O PDF do ${convenio ? "convênio publicado" : "extrato"} do termo ${execucao.numero_termo} está anexado, mas falta informar a data de publicação (aba Parceria).`
        : convenio
          ? `Convênio ${execucao.numero_termo} sem data de publicação (publicidade do instrumento, IN TCE-MG 05/2025, art. 7º, VIII).`
          : `Termo ${execucao.numero_termo} sem data de publicação do extrato (Lei 13.019, art. 38).`,
      aba: "execucao",
    });
  }

  if (tipo !== "direta" && execucao?.numero_termo && !execucao.conta_bancaria) {
    add({
      regra: "sem_conta",
      gravidade: "media",
      titulo: "Parceria sem conta bancária específica",
      detalhe: convenio ? "Informar a conta específica da transferência (IN TCE-MG 05/2025, art. 6º)." : "Informar a conta específica da parceria (Lei 13.019, art. 51; IN TCE-MG 05/2025, art. 6º).",
      aba: "execucao",
    });
  }

  // Despesa sem prévio empenho (Lei 4.320/1964, art. 60): o primeiro pagamento não pode ser anterior ao primeiro empenho.
  const menorData = (t: string) => movsDaEmenda.filter((m) => m.tipo === t && m.data).map((m) => m.data as string).sort()[0] ?? null;
  const primeiroEmpenho = menorData("empenho");
  const primeiroPagamento = menorData("pagamento");
  if (primeiroEmpenho && primeiroPagamento && primeiroPagamento < primeiroEmpenho) {
    add({
      regra: "pago_antes_empenho",
      gravidade: "alta",
      titulo: "Pagamento anterior ao empenho",
      detalhe: `O primeiro pagamento (${dataBr(primeiroPagamento)}) é anterior ao primeiro empenho (${dataBr(primeiroEmpenho)}). Confira as datas no IPM: se estiverem certas, registre nota técnica e peça a prestação de contas da execução.`,
      assinatura: `pago_antes_empenho|${primeiroPagamento}|${primeiroEmpenho}`,
      aba: "financeiro",
    });
  }
  // Empenho antes do início do termo NÃO é pendência (o empenho só reserva a despesa). O que o termo veda (cl. 7.1, III) é
  // PAGAR despesa anterior à vigência: pagamento antes do início da vigência é pendência.
  // O que vale é o DOCUMENTO assinado; o cadastro só serve quando o termo ainda não foi lido.
  const inicioVigencia = (e.termoAssinadoEm ?? execucao?.vigencia_inicio ?? "").slice(0, 10) || null;
  if (tipo !== "direta" && inicioVigencia && primeiroPagamento && primeiroPagamento < inicioVigencia) {
    add({
      regra: "pagamento_antes_termo",
      gravidade: "media",
      titulo: "Pagamento anterior ao início da vigência do termo",
      detalhe: `O primeiro pagamento (${dataBr(primeiroPagamento)}) é anterior ao início da vigência do termo (${dataBr(inicioVigencia)}). Confira as datas de pagamento, assinatura e vigência e justifique no processo.`,
      assinatura: `pagamento_antes_termo|${primeiroPagamento}|${inicioVigencia}`,
      aba: "execucao",
    });
  }

  // O documento prevalece: se o cadastro (início da vigência) diverge da assinatura lida no termo, o cadastro é que está errado.
  if (tipo !== "direta" && e.termoAssinadoEm && execucao?.vigencia_inicio && execucao.vigencia_inicio.slice(0, 10) !== e.termoAssinadoEm) {
    add({
      regra: "cadastro_diverge_termo",
      gravidade: "baixa",
      titulo: "Cadastro diverge do termo assinado",
      detalhe: `O termo anexado foi assinado em ${dataBr(e.termoAssinadoEm)}, mas o cadastro diz que a vigência começa em ${dataBr(execucao.vigencia_inicio)}. Vale o documento: atualize o cadastro (aba Parceria › Atualizar pela assinatura do termo).`,
      assinatura: `cadastro_diverge_termo|${e.termoAssinadoEm}|${execucao.vigencia_inicio.slice(0, 10)}`,
      aba: "execucao",
    });
  }

  // Execução direta: o início fica entre o fim da análise (em 2026, 26/02; ver `inicioDaExecucao`) e 31/12 do exercício. O término é livre (uma obra pode
  // atravessar o ano): o que precisa ocorrer até 31/12 é o EMPENHO, conferido na vigência logo abaixo.
  const fimDaDireta = `${emenda.ano}-12-31`;
  if (tipo === "direta" && execucao?.inicio_previsto && execucao?.termino_previsto) {
    const minimo = inicioDaExecucao(doAno);
    const ini = execucao.inicio_previsto.slice(0, 10);
    const fim = execucao.termino_previsto.slice(0, 10);
    if (ini < minimo || ini > fimDaDireta || ini > fim) {
      add({
        regra: "cronograma_fora_do_exercicio",
        gravidade: "media",
        titulo: "Cronograma fora do período permitido",
        detalhe: `Cronograma ${dataBr(ini)} a ${dataBr(fim)}. Na execução direta o início fica entre ${dataBr(minimo)} e ${dataBr(fimDaDireta)} e não pode ser posterior ao término; o término pode passar para o ano seguinte. Corrija na aba Parceria e execução.`,
        assinatura: `cronograma|${ini}|${fim}`,
        motivos: [{ chave: "cronograma_fora_do_exercicio:periodo", rotulo: `Início fora de ${dataBr(minimo).slice(0, 5)} a 31/12 ou depois do término` }],
        aba: "execucao",
      });
    }
  }

  // Vigência da direta = 31/12 do exercício, e ela está cumprida quando o valor foi empenhado até essa data (não importa o pagamento).
  const vigFim = tipo === "direta" ? fimDaDireta : execucao?.vigencia_fim;
  const vig = situacaoVigencia(vigFim, e.hoje);
  const ultimoEmpenho = movsDaEmenda.filter((m) => m.tipo === "empenho" && m.data).map((m) => m.data as string).sort().pop() ?? null;
  const quitada =
    tipo === "direta"
      ? !!vigFim && emenda.valor > 0 && emenda.empenhado + 0.005 >= emenda.valor && (!ultimoEmpenho || ultimoEmpenho.slice(0, 10) <= vigFim)
      : quitadaDentroDaVigencia(vigFim, e.hoje, { empenhado: emenda.empenhado, pago: emenda.pago, ultimoPagamento: ultimoPagamento(movsDaEmenda) });
  // Só a vigência já encerrada é pendência. Prazo que está acabando é aviso (aparece na aba Parceria), não pendência.
  if (vig?.alerta && !concluiuTudo && !quitada && (vigFim ?? "") < e.hoje) {
    const venceu = (vigFim ?? "") < e.hoje;
    const depoisDeVencer = venceu && vigFim ? diasEntre(vigFim, e.hoje) : 0;
    const prestacao = tipo !== "direta" && !convenio && venceu && emenda.etapa !== "prestacao_contas";
    add({
      regra: "vigencia",
      gravidade: venceu ? (prestacao && depoisDeVencer > 90 ? "alta" : "media") : "baixa",
      titulo: venceu ? "Vigência encerrada" : "Vigência terminando",
      detalhe: prestacao
        ? `${vig.texto}. Prestação de contas em até 90 dias do término (Lei 13.019, art. 69): ${depoisDeVencer} ${depoisDeVencer === 1 ? "dia decorrido" : "dias decorridos"}.`
        : vig.texto,
      motivos: [
        !venceu
          ? { chave: "vigencia:terminando", rotulo: "Vigência terminando" }
          : prestacao && depoisDeVencer > 90
            ? { chave: "vigencia:prestacao_atrasada", rotulo: "Encerrada há mais de 90 dias, sem prestação de contas" }
            : prestacao
              ? { chave: "vigencia:prestacao_no_prazo", rotulo: "Encerrada, prestação de contas no prazo de 90 dias" }
              : { chave: "vigencia:encerrada", rotulo: "Vigência encerrada" },
      ],
      aba: "execucao",
    });
  }

  // "Sem empenho" já cobre a emenda parada sem nenhum empenho: não repetir como "Sem andamento".
  if (!jaIniciou && !concluiuTudo && !out.some((p) => p.regra === "sem_empenho")) {
    const dias = diasAteFimDoAno(new Date(`${e.hoje}T00:00:00`), emenda.ano);
    add({
      regra: "nao_iniciada",
      gravidade: dias <= 60 ? "alta" : dias <= 120 ? "media" : "baixa",
      titulo: "Sem andamento",
      detalhe: `Nenhuma fase iniciada. ${dias === 1 ? "Falta 1 dia" : `Faltam ${dias} dias`} para o fim do exercício.`,
      assinatura: "nao_iniciada",
      aba: "fases",
    });
  }

  // O parecer de cada secretaria só é cobrado nos exercícios em que a regra do ano pede (em 2026 vale o parecer único).
  if (
    regras.exige_parecer_secretaria &&
    e.exercicio?.prazo_exequibilidade &&
    e.exercicio.prazo_exequibilidade < e.hoje &&
    !e.temParecer &&
    !jaIniciou &&
    emenda.impedimentos_abertos === 0
  ) {
    add({
      regra: "exequibilidade_vencida",
      gravidade: "alta",
      titulo: "Prazo de exequibilidade vencido sem parecer",
      detalhe: `A secretaria ${emenda.secretaria_nome} não enviou o parecer até ${dataBr(e.exercicio.prazo_exequibilidade)}.`,
      assinatura: `exequibilidade|${emenda.secretaria_id}`,
      aba: "fases",
    });
  }

  for (const [antes, depois] of datasForaDeOrdem(e.fases, execucao?.data_extrato_saneador || (e.docsLigados?.includes("extrato_saneador") ? "documento" : null))) {
    add({
      regra: `data_fora_de_ordem:${depois.fase.chave}`,
      gravidade: "media",
      titulo: "Datas fora de ordem",
      detalhe: `${depois.fase.nome} (${dataBr(depois.data || depois.primeiraData || null)}) é anterior a ${antes.fase.nome} (${dataBr(antes.data)}).${
        antes.fase.derivacao === "extrato" ? " O termo só produz efeitos depois da publicação do extrato (Lei 13.019/2014, art. 38): confira a data do pagamento ou a da publicação. Se as datas estão corretas, a saída indicada pelo Controle Interno é o despacho saneador: anexe o PDF assinado na linha do extrato, em Documentação (não precisa ser publicado)." : ""
      }`,
      motivos: [{ chave: `data_fora_de_ordem:${antes.fase.chave}>${depois.fase.chave}`, rotulo: `${depois.fase.nome} antes de ${antes.fase.nome}` }],
      aba: "fases",
    });
  }

  // Lançamentos financeiros incompletos: cada tipo vira um assunto próprio para filtrar. A data do PAGAMENTO não é
  // cobrada (decisão do dono, 10/12/2026): o pagamento se localiza no IPM (ou outro sistema) pelo próprio empenho.
  const movs = (e.movimentos ?? []).filter((m) => m.emenda_id === emenda.id);
  const semData = (tipo: string) => movs.filter((m) => m.tipo === tipo && !m.data).length;
  const nomes: [string, string, string][] = [
    ["empenho", "empenho_sem_data", "Empenho sem data"],
    ["liquidacao", "liquidacao_sem_data", "Liquidação sem data"],
  ];
  for (const [tipoMov, regra, titulo] of nomes) {
    const n = semData(tipoMov);
    if (n > 0) {
      add({
        regra,
        gravidade: "media",
        titulo,
        detalhe: `${qtd(n, "lançamento")} de ${tipoMov === "liquidacao" ? "liquidação" : tipoMov} sem data. Sem a data não dá para calcular prazos nem publicar a execução; informe em Financeiro.`,
        assinatura: `${regra}|${n}`,
        aba: "financeiro",
      });
    }
  }
  const empSemNumero = movs.filter((m) => m.tipo === "empenho" && !(m.numero ?? "").trim()).length;
  if (empSemNumero > 0) {
    add({
      regra: "empenho_sem_numero",
      gravidade: "baixa",
      titulo: "Empenho sem número",
      detalhe: `${qtd(empSemNumero, "empenho lançado", "empenhos lançados")} sem o número do empenho.`,
      assinatura: `empenho_sem_numero|${empSemNumero}`,
      aba: "financeiro",
    });
  }
  // Tipo de compra do empenho (só execução direta): a lei pede que a forma de contratação conste do processo
  // (Lei 14.133, art. 72) e seja divulgada; aqui se confere que o empenho diz qual foi.
  if (tipo === "direta") {
    const compra = situacaoDaCompra(movs, e.tiposCompra ?? TIPOS_COMPRA_PADRAO);
    if (compra.semTipo > 0) {
      add({
        regra: "empenho_sem_tipo_compra",
        gravidade: "alta",
        titulo: "Empenho sem tipo de compra",
        detalhe: `${qtd(compra.semTipo, "empenho")} sem o tipo de compra (licitação, dispensa, inexigibilidade…). Informe em Financeiro, no lápis do empenho.`,
        assinatura: `empenho_sem_tipo_compra|${compra.semTipo}`,
        aba: "financeiro",
      });
    }
    if (compra.aConfirmar > 0) {
      add({
        regra: "compra_direta_a_confirmar",
        gravidade: "media",
        titulo: "Compra direta a confirmar",
        detalhe: `${qtd(compra.aConfirmar, "empenho")} como "Compra direta (a confirmar)": o IPM não informa o fundamento. Troque pelo tipo certo (dispensa, inexigibilidade…) conforme consta no processo.`,
        assinatura: `compra_direta_a_confirmar|${compra.aConfirmar}`,
        aba: "financeiro",
      });
    }
  }
  if (emenda.pago > 0 && emenda.empenhado <= 0) {
    add({
      regra: "pago_sem_empenho",
      gravidade: "alta",
      titulo: "Pago sem empenho registrado",
      detalhe: `Há ${emenda.pago.toFixed(2)} pagos, mas nenhum empenho lançado. Registre o empenho em Financeiro.`,
      assinatura: `pago_sem_empenho|${emenda.pago}`,
      aba: "financeiro",
    });
  }
  if (["paga", "concluida"].includes(emenda.etapa) && emenda.pago <= 0) {
    add({
      regra: "paga_sem_pagamento",
      gravidade: "media",
      titulo: "Marcada como paga, sem pagamento lançado",
      detalhe: "A fase indica pagamento, mas não há nenhum pagamento em Financeiro. Lance o pagamento (valor e data) ou corrija a fase.",
      assinatura: `paga_sem_pagamento|${emenda.etapa}`,
      aba: "financeiro",
    });
  }
  if (tipo !== "direta" && !emenda.beneficiario_id && !concluiuTudo) {
    add({
      regra: "sem_beneficiario",
      gravidade: "media",
      titulo: "Sem beneficiário",
      detalhe: "Repasse sem entidade beneficiária cadastrada.",
      assinatura: "sem_beneficiario",
      aba: "fases",
    });
  }

  const conf = e.conformidade;
  if (conf) {
    const faltando = faltas(conf.itens);
    if (faltando.length) {
      const iniciou = emenda.empenhado > 0 || emenda.pago > 0;
      add({
        regra: "publicidade_incompleta",
        gravidade: iniciou ? "alta" : "baixa",
        titulo: iniciou ? "Execução sem publicidade completa (IN TCE-MG 05/2025)" : "Publicidade incompleta (IN TCE-MG 05/2025)",
        detalhe: `Faltam para a divulgação obrigatória: ${faltando.map((f) => `${f.codigo === "art5" ? "art. 5º" : `item ${f.codigo}`} — ${f.nome}`).join("; ")}.${iniciou ? " As informações devem ser divulgadas antes da execução (art. 7º, § 2º)." : ""}`,
        assinatura: `publicidade|${faltando.map((f) => f.codigo).join(",")}|${iniciou ? "exec" : "pre"}`,
        motivos: faltando.map((f) => ({ chave: `publicidade_incompleta:${f.codigo}`, rotulo: `${f.codigo === "art5" ? "Art. 5º" : `Art. 7º, ${f.codigo}`} · ${f.nome}` })),
        aba: "transparencia",
      });
    }
    const oficial = bancoOficial(execucao?.conta_bancaria);
    if (conf.contaRepetida) {
      add({
        regra: "conta_repetida",
        gravidade: "alta",
        titulo: "Mesma conta bancária em mais de uma emenda",
        detalhe: "A IN exige conta específica para cada transferência e veda contas de passagem (art. 6º). Abra conta própria para esta emenda ou corrija o cadastro.",
        assinatura: `conta_repetida|${execucao?.conta_bancaria ?? ""}`,
        aba: "execucao",
      });
    }
    if (e.contaIrregular) {
      // Tratada pela prestação de contas reforçada: não pede termo novo nem conta nova. O que falta é a prova (extratos integrais).
      // Só conta como pendência no período da prestação de contas (depois do fim da vigência). Antes disso a marca já aparece no
      // Acompanhamento e na aba Documentos, mas não é pendência: a prestação ainda não está aberta para a entidade.
      if (!e.docsLigados?.includes("extratos_integrais") && noPeriodoDaPrestacao(e)) {
        add({
          regra: "conta_irregular_extratos",
          gravidade: "media",
          titulo: "Conta irregular: faltam os extratos bancários integrais",
          detalhe: "O repasse já foi todo pago em conta fora de banco público, então a entidade presta contas do valor recebido. Anexe os extratos integrais da conta (do primeiro crédito até zerar) na aba Documentos; sem eles a prestação não pode ser decidida.",
          assinatura: `conta_irregular|${e.contaIrregular.em}`,
          aba: "documentos",
        });
      }
    } else if (oficial === false) {
      add({
        regra: "conta_banco_nao_oficial",
        gravidade: "media",
        titulo: "Conta fora de instituição financeira oficial",
        detalhe: `A conta informada (“${execucao?.conta_bancaria}”) não parece ser do Banco do Brasil ou da Caixa. O art. 6º da IN pede instituição financeira oficial, onde houver: confirmar com o jurídico.`,
        assinatura: `banco|${execucao?.conta_bancaria ?? ""}`,
        aba: "execucao",
      });
    }
    for (const r of conf.relatorios) {
      add({
        regra: `relatorio_gestao:${r.competencia}`,
        gravidade: r.situacao === "vencido" ? "alta" : "media",
        titulo: r.situacao === "vencido" ? `Relatório de gestão ${r.competencia} em atraso` : `Relatório de gestão ${r.competencia} vence em breve`,
        detalhe: `O relatório de gestão dos recursos de ${r.competencia} deve estar disponível até ${dataBr(r.prazo)} (IN TCE-MG 05/2025, art. 7º, X e § 1º). Anexe-o em Anexos, tipo “Relatório de gestão”, informando o ano.`,
        assinatura: `relatorio|${r.competencia}|${r.situacao}`,
        motivos: [{ chave: `relatorio_gestao:${r.situacao}`, rotulo: r.situacao === "vencido" ? "Relatório em atraso" : "Relatório vence em breve" }],
        aba: "documentos",
      });
    }
  }

  const objeto = emenda.objeto.trim();
  // A finalidade pode já estar na descrição da planilha: então a informação existe e não é pendência.
  if (objetoGenerico(objeto) && !objetoDaDescricao(emenda.descricao)) {
    add({
      regra: "objeto_generico",
      gravidade: "baixa",
      titulo: "Objeto pouco descritivo",
      detalhe: `O objeto “${objeto}” só nomeia o órgão ou a entidade. Descreva o que será feito (ex.: “Repasse ao Hospital para custeio de…”): é o texto que aparece no portal público.`,
      assinatura: `objeto|${objeto}`,
      aba: "fases",
    });
  }

  const justificadas = new Map((e.justificadas ?? []).filter((j) => j.emenda_id === emenda.id).map((j) => [j.regra, j]));
  // Emenda impedida e sem solução: as pendências de documentos, vigência etc. ficam suspensas;
  // só as ligadas ao impedimento continuam. Resolvido o impedimento, tudo volta a valer.
  if (emendaSuspensa(emenda)) return out.filter((p) => p.regra.startsWith("impedimento"));
  // Exercício em preparação: enquanto a execução não pode começar, o que só faz sentido depois do início não é cobrado. Emenda que já
  // tem empenho é cobrada normalmente.
  const cobradas = antesDaExecucao(doAno, e.hoje) && emenda.empenhado <= 0.005 && emenda.pago <= 0.005 ? out.filter((p) => !REGRAS_DA_EXECUCAO.has(p.regra)) : out;
  // Entendimento vigente com efeito: dispensa a cobrança, muda a gravidade ou só acompanha a pendência com a orientação.
  return aplicarEntendimentos(cobradas, e.entendimentos ?? [], tipo).cobrancas
    .map((p) => {
      const j = justificadas.get(p.regra);
      const comBase = { ...p, base: baseDaPendencia(p.regra, execucao?.instrumento) };
      return j && j.assinatura === p.assinatura ? { ...comBase, justificativa: j.justificativa, justificadaEm: j.em } : comBase;
    })
    .sort((a, b) => ORDEM_GRAVIDADE[a.gravidade] - ORDEM_GRAVIDADE[b.gravidade]);
}

/** Pendências que ainda pedem ação (as justificadas ficam registradas, mas não contam). */
export function abertas(ps: Pendencia[]): Pendencia[] {
  return ps.filter((p) => !p.justificativa);
}

export function maiorGravidade(ps: Pendencia[]): Gravidade | null {
  const a = abertas(ps);
  if (!a.length) return null;
  return a.reduce((m, p) => (ORDEM_GRAVIDADE[p.gravidade] < ORDEM_GRAVIDADE[m] ? p.gravidade : m), a[0].gravidade);
}
