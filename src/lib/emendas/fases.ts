/**
 * Fases por tipo de execução (direta · OSC · ente) — funções puras, testadas em
 * `fases.test.ts`. Cada dado tem UMA fonte: a fase ligada a um dado que já existe
 * (LOA, parecer, empenho, liquidação, pagamento, termo, extrato) é DERIVADA dele e
 * nunca digitada de novo; as demais são manuais (`emenda_fases`). Sem dado próprio,
 * uma fase anterior à etapa atual da emenda é "presumida" — não deixa a emenda
 * parecer ter regredido enquanto a conferência não é feita.
 */

import { FASES_QUE_NAO_IMPEDEM, type ProgressoHabilitacao } from "@/lib/emendas/habilitacao";
import { CATALOGO_PADRAO, brl, posicaoNaTrilha, type CatalogoEtapas } from "@/lib/emendas/regras";
import type {
  EmendaResumo,
  ExecucaoEmenda,
  Exercicio,
  FaseEmenda,
  FaseFluxo,
  SituacaoFase,
  TipoExecucao,
} from "@/types/emendas";
import { qtd } from "@/lib/plural";

export const ORDEM_TIPOS: TipoExecucao[] = ["direta", "osc", "ente"];

/** Cores discretas (faixa de 4px na linha, selo, régua). Fundo/borda, nunca texto sobre cor. */
export const TIPOS_EXECUCAO: Record<TipoExecucao, { nome: string; curto: string; cor: string; descricao: string }> = {
  direta: {
    nome: "Execução direta",
    curto: "Direta",
    cor: "#1D6A8A",
    descricao: "Compra de bens, serviços ou obras pela própria Prefeitura (Lei 14.133/2021).",
  },
  osc: {
    nome: "Repasse a OSC",
    curto: "OSC",
    cor: "#9A5A0E",
    descricao: "Transferência a entidade sem fins lucrativos por termo de fomento ou colaboração (Lei 13.019/2014).",
  },
  ente: {
    nome: "Entes e conveniadas",
    curto: "Ente",
    cor: "#962A52",
    descricao: "Hospitais e instituições conveniadas ao SUS, consórcios públicos e outros entes.",
  },
};

/** Emendas ainda sem tipo (importadas depois da carga): direta se a natureza é de aplicação direta, senão OSC. */
export function tipoDaEmenda(e: Pick<EmendaResumo, "tipo_execucao" | "modalidade">): TipoExecucao {
  return e.tipo_execucao ?? (e.modalidade === "direta" ? "direta" : "osc");
}

export type OrigemFase = "manual" | "derivada" | "presumida" | "nenhuma";

export type FaseCalculada = {
  fase: FaseFluxo;
  situacao: SituacaoFase;
  origem: OrigemFase;
  data: string | null;
  documento: string | null;
  observacao: string | null;
  /** Fase manual marcada como aproveitada de processo anterior: a data dela não entra na regra de datas fora de ordem. */
  aproveitado?: boolean;
  /** Fase em andamento com saldo ainda por fazer (ex.: empenho menor que o valor disponível). */
  parcial?: boolean;
  /** Data do 1º lançamento financeiro da fase (mesmo com a fase ainda parcial): usada para saber se o repasse veio antes do extrato. */
  primeiraData?: string | null;
  /** Frase para o balão ao passar o mouse: o que está feito e o que falta. */
  resumo: string;
  /** Avisos ligados à fase (pendências); qualquer um troca a bolinha por "!". */
  alertas: string[];
};

/** O que a emenda sabe do processo do Compras ligado a ela (só o necessário para a linha do tempo). */
export type ResumoCompras = {
  numero: string;
  numero_licitacao: string | null;
  status: string;
  criado_em: string | null;
  contratos: number;
  contrato_numero: string | null;
};

/** `arredEmpenho`/`arredPago`: centavos arredondados (valor real fica em `empenhado`/`pago`); só entram no "cobre o total". */
export type TotaisFinanceiros = { empenhado: number; liquidado: number; pago: number; arredEmpenho: number; arredPago: number };

/** Empenhado já líquido de anulações; liquidado e pago somam os lançamentos. */
export function totaisFinanceiros(movs: { tipo: string; valor?: number | string | null }[]): TotaisFinanceiros {
  const t = { empenhado: 0, liquidado: 0, pago: 0, arredEmpenho: 0, arredPago: 0 };
  for (const m of movs) {
    const v = Number(m.valor ?? 0);
    if (!Number.isFinite(v)) continue;
    if (m.tipo === "empenho") t.empenhado += v;
    else if (m.tipo === "anulacao") t.empenhado -= v;
    else if (m.tipo === "liquidacao") t.liquidado += v;
    else if (m.tipo === "pagamento") t.pago += v;
    else if (m.tipo === "arredondamento_empenho") t.arredEmpenho += v;
    else if (m.tipo === "arredondamento_pagamento") t.arredPago += v;
  }
  return t;
}

export type EntradaFases = {
  emenda: Pick<EmendaResumo, "tipo_execucao" | "modalidade" | "etapa" | "impedimentos_abertos">;
  /** Fases do tipo da emenda (catálogo `fluxo_fases`). */
  fases: FaseFluxo[];
  manuais: Map<string, FaseEmenda>;
  movimentos: { tipo: string; data: string | null; valor?: number | string | null }[];
  /** Valor da emenda: sem ele (ou sem valores nos lançamentos) qualquer lançamento fecha a fase financeira. */
  valorEmenda?: number | null;
  /** Saldo não executado JÁ REGISTRADO na conciliação com o IPM: o empenho fecha com (valor da emenda − saldo). */
  saldoNaoExecutado?: number;
  /** Processo do Compras ligado à emenda (execução direta). */
  compras?: ResumoCompras | null;
  execucao: (Pick<ExecucaoEmenda, "numero_termo" | "vigencia_inicio" | "data_publicacao_extrato"> & { instrumento?: ExecucaoEmenda["instrumento"] }) | null;
  exercicio: Pick<Exercicio, "data_aprovacao_loa"> & Partial<Pick<Exercicio, "parecer_juridico_data">> | null;
  parecer: { data: string } | null;
  /** Emenda marcada como cumprida (Financeiro › encerramento): na execução direta isso É o encerramento da emenda. No repasse a prestação de contas segue em acompanhamento e a fase só fecha por ela. */
  cumprida?: { em: string } | null;
  /** Tipos de documento já ligados à emenda (Drive): o termo e o extrato têm dois sinais — o dado (nº, data) e o PDF — e a fase diz quando um falta. */
  docsLigados?: string[];
  /** Data de assinatura lida do termo/convênio anexado. O DOCUMENTO vale mais que o cadastro: quando existe, é a data da fase do termo. */
  termoAssinadoEm?: string | null;
  /** Há plano de trabalho anexado: se está anexado, a Prefeitura já o aprovou, então a fase do plano fecha sozinha. */
  planoTrabalho?: boolean;
  /** Quantos documentos de habilitação (checklist da OSC/ente) já estão ligados, por grupo: alimenta as fases Documentação e Pareceres. */
  habilitacao?: ProgressoHabilitacao;
  catalogo?: CatalogoEtapas;
};

const MOV_POR_DERIVACAO: Record<string, string> = { empenho: "empenho", liquidacao: "liquidacao", pagamento: "pagamento" };

function menorData(movs: { tipo: string; data: string | null }[], tipo: string): string | null {
  let achou = false;
  let menor: string | null = null;
  for (const m of movs) {
    if (m.tipo !== tipo) continue;
    achou = true;
    if (m.data && (!menor || m.data < menor)) menor = m.data;
  }
  return achou ? (menor ?? "") : null; // "" = existe movimento, sem data informada
}

type Dado =
  | { data: string | null; documento?: string | null; resumo?: string }
  | { aberta: true; parcial?: boolean; primeiraData?: string | null; observacao?: string; resumo?: string }
  | null;

const pct = (feito: number, meta: number) => `${Math.min(100, Math.round((feito / meta) * 100))}%`;

/** Fase única "processo de compra ou licitação" da execução direta: iniciado ou concluído, conforme o Compras. */
function dadoCompras(f: FaseFluxo, c: ResumoCompras): Dado {
  if (f.chave !== "processo") return null;
  const numero = c.numero_licitacao ?? c.numero;
  if (c.status === "concluido" || c.contratos > 0) {
    return { data: null, documento: numero, resumo: `Processo ${numero} concluído no Compras${c.contrato_numero ? ` · contrato ${c.contrato_numero}` : ""}.` };
  }
  return { aberta: true, observacao: `Processo ${numero} iniciado no Compras`, resumo: `Processo ${numero} iniciado no Compras; ainda não concluído.` };
}

const NOME_FIN: Record<string, string> = { empenho: "empenhado", liquidacao: "liquidado", pagamento: "pago" };

/** Dado real que fecha a fase derivada; `null` = não há dado. */
function dadoDerivado(f: FaseFluxo, e: EntradaFases): Dado {
  if (!f.derivacao && e.compras) return dadoCompras(f, e.compras);
  // Parecer jurídico ÚNICO do exercício (Configurações › Exequibilidade): vale para todas as emendas e dá a data da fase.
  if (!f.derivacao && f.chave === "pareceres" && e.exercicio?.parecer_juridico_data) {
    return { data: e.exercicio.parecer_juridico_data, resumo: "Parecer jurídico único do exercício, anexado em Configurações › Exequibilidade." };
  }
  if (!f.derivacao && e.habilitacao && (f.chave === "documentacao" || f.chave === "pareceres")) {
    const g = e.habilitacao[f.chave];
    if (g.total > 0 && g.feitos >= g.total) return { data: null, resumo: `Todos os ${g.total} documentos ligados e conferidos pela gestão.` };
    if (g.feitos > 0) return { aberta: true, parcial: true, observacao: `${g.feitos} de ${g.total} documentos`, resumo: `${g.feitos} de ${g.total} documentos ligados; faltam ${g.total - g.feitos}.` };
  }
  if (f.chave === "conclusao" && !f.derivacao && e.cumprida && tipoDaEmenda(e.emenda) === "direta") return { data: e.cumprida.em.slice(0, 10), resumo: "Execução comprovada: emenda marcada como cumprida em Financeiro." };
  if (f.chave === "plano" && !f.derivacao && e.planoTrabalho) return { data: null, resumo: "Plano de trabalho anexado à emenda: já aprovado pela Prefeitura." };
  switch (f.derivacao) {
    case "loa":
      return { data: e.exercicio?.data_aprovacao_loa ?? null };
    case "parecer":
      if (e.parecer) return { data: e.parecer.data };
      return e.emenda.impedimentos_abertos > 0 ? { aberta: true, resumo: "Há impedimento aberto na análise de viabilidade." } : null;
    case "empenho":
    case "liquidacao":
    case "pagamento": {
      const tipoMov = MOV_POR_DERIVACAO[f.derivacao];
      const d = menorData(e.movimentos, tipoMov);
      if (d === null) return null;
      // Só fecha a fase quando o total lançado cobre o valor disponível da emenda; antes disso é parcial.
      const semValores = e.valorEmenda == null || !e.movimentos.every((m) => m.valor !== undefined && m.valor !== null);
      if (semValores) return { data: d || null };
      const t = totaisFinanceiros(e.movimentos);
      const feito = f.derivacao === "empenho" ? t.empenhado : f.derivacao === "liquidacao" ? t.liquidado : t.pago;
      if (feito <= 0) return null;
      const arred = f.derivacao === "empenho" ? t.arredEmpenho : f.derivacao === "pagamento" ? t.arredPago : 0;
      // Empenho fecha com o valor da emenda; liquidação e pagamento fecham com o que foi EMPENHADO (paga-se o empenho,
      // não a dotação): empenho parcial com tudo pago é pagamento completo.
      const saldoReg = e.saldoNaoExecutado ?? 0;
      const meta = f.derivacao === "empenho" ? (e.valorEmenda as number) - saldoReg : t.empenhado;
      if (meta <= 0.005) return { aberta: true, parcial: true, observacao: "Sem empenho", resumo: `Há ${NOME_FIN[f.derivacao]} sem empenho registrado.` };
      const lancamentos = e.movimentos.filter((m) => m.tipo === tipoMov).length;
      const nome = NOME_FIN[f.derivacao];
      if (feito + arred + 0.005 >= meta) return { data: d || null, resumo: `Total ${nome}: ${brl(feito)} de ${brl(meta)} em ${qtd(lancamentos, "lançamento")}${arred > 0 ? `, com arredondamento de ${brl(arred)}` : f.derivacao === "empenho" && saldoReg > 0 ? `; saldo não executado registrado: ${brl(saldoReg)} (valor da emenda: ${brl(e.valorEmenda as number)})` : " (100%)"}.` };
      return {
        aberta: true,
        parcial: true,
        primeiraData: d || null,
        observacao: `Parcial: ${brl(feito)} de ${brl(meta)}`,
        resumo: `Parcial: ${nome} ${brl(feito)} de ${brl(meta)} (${pct(feito, meta)}). Saldo a ${f.derivacao === "pagamento" ? "pagar do empenhado" : f.derivacao === "liquidacao" ? "liquidar do empenhado" : "empenhar"}: ${brl(meta - feito)}.`,
      };
    }
    case "termo": {
      if (e.execucao?.numero_termo) return { data: e.termoAssinadoEm ?? e.execucao.vigencia_inicio };
      const doc = e.execucao?.instrumento === "convenio" ? "convenio" : "termo";
      return e.docsLigados?.includes(doc) ? { aberta: true, observacao: "PDF anexado, falta o nº", resumo: "O PDF do instrumento está anexado, mas o número do termo ainda não foi informado (aba Parceria)." } : null;
    }
    case "extrato": {
      if (e.execucao?.data_publicacao_extrato) return { data: e.execucao.data_publicacao_extrato };
      return e.docsLigados?.includes("extrato") ? { aberta: true, observacao: "PDF anexado, falta a data", resumo: "O PDF do extrato está anexado, mas a data de publicação ainda não foi informada (aba Parceria)." } : null;
    }
    default:
      return null;
  }
}

const dataCurta = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").reverse().join("/") : null);

function resumoPadrao(situacao: SituacaoFase, origem: OrigemFase, data: string | null, documento: string | null, obs: string | null): string {
  if (situacao === "nao_se_aplica") return "Não se aplica a esta emenda.";
  if (situacao === "pendente") return "Ainda não iniciada.";
  const d = dataCurta(data);
  if (situacao === "concluida") {
    const base = origem === "presumida" ? "Concluída (presumida pela etapa atual da emenda)" : `Concluída${d ? ` em ${d}` : ""}`;
    return `${base}${documento ? ` · ${documento}` : ""}.`;
  }
  return `Em andamento${d ? ` desde ${d}` : ""}${documento ? ` · ${documento}` : ""}${obs ? ` — ${obs}` : ""}.`;
}

export function situacaoFases(entrada: EntradaFases): FaseCalculada[] {
  const cat = entrada.catalogo ?? CATALOGO_PADRAO;
  const { emenda } = entrada;
  const posAtual = posicaoNaTrilha(emenda.modalidade, emenda.etapa, cat);

  // Convênio (ex.: contrato de rateio com consórcio): não é parceria do MROSC. A fase do plano de trabalho não se aplica
  // e o instrumento assinado leva o nome certo.
  const convenio = entrada.execucao?.instrumento === "convenio";
  return entrada.fases
    .filter((f) => f.ativa)
    .sort((a, b) => a.ordem - b.ordem)
    .map((f) => (convenio && f.chave === "termo" ? { ...f, nome: "Convênio (contrato de rateio) assinado" } : f))
    .map((fase): FaseCalculada => {
      const manual = entrada.manuais.get(fase.chave);
      const base = { fase, data: null, documento: null, observacao: null, alertas: [] as string[] };
      if (convenio && fase.chave === "plano") {
        return { ...base, situacao: "nao_se_aplica", origem: "derivada", resumo: "Não se aplica: convênio (contrato de rateio) não tem plano de trabalho do MROSC; vale o próprio instrumento." };
      }
      const real = dadoDerivado(fase, entrada);

      if (real && "data" in real) {
        const documento = real.documento ?? manual?.documento ?? null;
        // Dado informado, mas o PDF não está anexado: a fase fica concluída (o fato aconteceu) e avisa o que falta, igual à aba Documentos.
        const docFalta = entrada.docsLigados && (fase.derivacao === "extrato" ? !entrada.docsLigados.includes("extrato") : fase.derivacao === "termo" ? !entrada.docsLigados.includes(convenio ? "convenio" : "termo") : false);
        return {
          ...base,
          alertas: docFalta ? [fase.derivacao === "extrato" ? "PDF do extrato publicado não anexado: envie na aba Documentos." : `PDF do ${convenio ? "convênio" : "termo"} não anexado: envie na aba Documentos.`] : [],
          situacao: "concluida",
          origem: "derivada",
          // Parecer jurídico ÚNICO do exercício é um ato geral, anterior às documentações de cada entidade: a data dele
          // nunca entra na regra de datas fora de ordem desta emenda.
          aproveitado: fase.chave === "pareceres" && !fase.derivacao && !!entrada.exercicio?.parecer_juridico_data,
          data: real.data,
          documento,
          observacao: manual?.observacao ?? null,
          resumo: real.resumo ?? resumoPadrao("concluida", "derivada", real.data, documento, null),
        };
      }
      if (manual) {
        return {
          ...base,
          situacao: manual.situacao,
          origem: "manual",
          aproveitado: manual.origem === "aproveitado",
          data: manual.data,
          documento: manual.documento,
          observacao: manual.observacao,
          resumo: resumoPadrao(manual.situacao, "manual", manual.data, manual.documento, manual.observacao),
        };
      }
      if (real && "aberta" in real) {
        return {
          ...base,
          situacao: "em_andamento",
          origem: "derivada",
          observacao: real.observacao ?? null,
          parcial: real.parcial,
          primeiraData: real.primeiraData ?? null,
          resumo: real.resumo ?? resumoPadrao("em_andamento", "derivada", null, null, real.observacao ?? null),
        };
      }

      // Sem dado próprio: a etapa atual da emenda já passou por aqui?
      const posFase = posicaoNaTrilha(emenda.modalidade, fase.etapa, cat);
      const financeira = fase.derivacao === "empenho" || fase.derivacao === "liquidacao" || fase.derivacao === "pagamento";
      if (posFase >= 0 && posAtual >= 0 && (posFase < posAtual || (financeira && posFase === posAtual))) {
        return { ...base, situacao: "concluida", origem: "presumida", resumo: resumoPadrao("concluida", "presumida", null, null, null) };
      }
      return { ...base, situacao: "pendente", origem: "nenhuma", resumo: resumoPadrao("pendente", "nenhuma", null, null, null) };
    });
}

/** "Concluída" só vale quando todas as outras fases aplicáveis estão completas (nem parciais, nem em andamento, nem pendentes).
 * Devolve o motivo do bloqueio ou null quando pode concluir. */
export function motivoBloqueioConclusao(fases: FaseCalculada[]): string | null {
  const faltam = fases.filter((f) => f.fase.etapa !== "concluida" && !FASES_QUE_NAO_IMPEDEM.has(f.fase.chave) && f.situacao !== "nao_se_aplica" && !(f.situacao === "concluida" && !f.parcial));
  if (faltam.length === 0) return null;
  const nomes = faltam.slice(0, 3).map((f) => f.fase.nome).join(", ");
  return `Só dá para concluir quando todas as outras fases estiverem completas. Faltam: ${nomes}${faltam.length > 3 ? ` e mais ${faltam.length - 3}` : ""}.`;
}

export function progresso(fases: FaseCalculada[]): { concluidas: number; total: number } {
  const aplicaveis = fases.filter((f) => f.situacao !== "nao_se_aplica");
  return { concluidas: aplicaveis.filter((f) => f.situacao === "concluida").length, total: aplicaveis.length };
}

/** Primeira fase aplicável ainda não concluída (a próxima a fazer). */
export function faseAtual(fases: FaseCalculada[]): FaseCalculada | null {
  return fases.find((f) => f.situacao !== "nao_se_aplica" && f.situacao !== "concluida") ?? null;
}

/**
 * Datas informadas que andam para trás em relação à ordem do fluxo.
 * Exceção deliberada: o empenho pode anteceder a publicação do extrato (empenha-se na assinatura). O que a lei
 * proíbe é o REPASSE antes do extrato (Lei 13.019/2014, art. 38: o termo só produz efeitos depois de publicado),
 * então o extrato sai da sequência e é comparado só com o repasse.
 */
const FASES_REFEITAS_NO_SANEAMENTO = ["documentacao", "plano", "pareceres"];

export function datasForaDeOrdem(fases: FaseCalculada[], extratoSaneadorEm?: string | null): [FaseCalculada, FaseCalculada][] {
  const comData = fases.filter((f) => f.situacao === "concluida" && f.data && f.origem !== "presumida");
  const out: [FaseCalculada, FaseCalculada][] = [];
  // Fase aproveitada de processo anterior (ex.: licitação já existente) tem data legitimamente anterior às demais.
  // A análise de exequibilidade (parecer da secretaria e parecer único do exercício) é feita dentro do prazo legal, antes e
  // à parte da documentação da entidade: nunca entra na comparação de datas.
  const sequencia = comData.filter((f) => f.fase.derivacao !== "extrato" && f.fase.derivacao !== "parecer" && f.fase.chave !== "pareceres" && f.fase.chave !== "analise" && !f.aproveitado);
  for (let i = 1; i < sequencia.length; i++) {
    const anterior = sequencia[i - 1];
    if ((sequencia[i].data as string) < (anterior.data as string)) {
      // Documentação, plano e pareceres da entidade são refeitos quando o termo é saneado: a data do documento NOVO nunca vale como
      // data nova da fase se o trâmite já havia começado (o termo original é anterior). Não é pendência.
      if (FASES_REFEITAS_NO_SANEAMENTO.includes(anterior.fase.chave) && sequencia[i].fase.derivacao === "termo") continue;
      // Empenho antes da assinatura do termo não é irregularidade (decisão do dono, 10/12/2026): o que o termo veda é PAGAR antes da
      // vigência, cobrado à parte pela regra `pagamento_antes_termo`. Mesma decisão vale aqui, senão uma aba cobra e a outra não.
      if (anterior.fase.derivacao === "termo" && sequencia[i].fase.derivacao === "empenho") continue;
      out.push([anterior, sequencia[i]]);
    }
  }
  const extrato = comData.find((f) => f.fase.derivacao === "extrato");
  // Vale também o repasse PARCIAL: pagou antes do extrato, o termo precisa ser saneado, mesmo que ainda falte pagar.
  const repasse = fases.find((f) => f.fase.derivacao === "pagamento" && f.origem !== "presumida" && (f.data || f.primeiraData));
  const dataRepasse = repasse ? (repasse.data || repasse.primeiraData) : null;
  // Despacho saneador publicado (decisão do Controle Interno): o repasse anterior ao extrato fica regularizado e deixa de ser pendência.
  if (extrato && repasse && dataRepasse && !extratoSaneadorEm && dataRepasse < (extrato.data as string) && !out.some(([, d]) => d === repasse)) out.push([extrato, repasse]);
  return out;
}

/** Mapa chave → fase manual, a partir das linhas de `emenda_fases` de UMA emenda. */
export function mapaManuais(linhas: FaseEmenda[]): Map<string, FaseEmenda> {
  return new Map(linhas.map((l) => [l.chave, l]));
}

/** Etapa (cache `emendas.etapa`) que a emenda deve ter ao concluir esta fase, se avançar. */
export function etapaAoConcluir(fase: FaseFluxo, etapaAtual: string, modalidade: EmendaResumo["modalidade"], cat: CatalogoEtapas): string | null {
  const posFase = posicaoNaTrilha(modalidade, fase.etapa, cat);
  const posAtual = posicaoNaTrilha(modalidade, etapaAtual, cat);
  return posFase > posAtual ? fase.etapa : null;
}
