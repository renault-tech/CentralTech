import { estadoFinanceiro, type EntradaEstadoFinanceiro } from "@/lib/emendas/estado-financeiro";
import { brl } from "@/lib/emendas/regras";
import { faseDoImpedimento, type ImpedimentoBase } from "@/lib/emendas/impedimentos";

/**
 * Leitura rápida do andamento: as fases do fluxo (8 a 12, com nomes que variam por tipo e pelo catálogo editável) viram no
 * máximo seis macro-etapas fixas — Planejamento, Formalização, Empenho, Pagamento, Execução e prestação e Encerramento —,
 * que cabem numa linha da lista, do painel e da caixa de andamento. O detalhe de cada fase continua na aba Fases.
 * Puro: classifica pelo NOME da fase (sem acento), então uma fase nova do catálogo cai em "Formalização" se não for reconhecida.
 */
export type EstadoFase = "feita" | "parcial" | "andamento" | "pendente";
export type FaseLinha = { nome: string; estado: EstadoFase; alerta: boolean; /** Textos dos alertas da fase (o que está errado), para as caixas de informação. */ alertas?: string[] };
export type ChaveMacro = "planejamento" | "formalizacao" | "empenho" | "pagamento" | "prestacao" | "encerramento";
export type MacroEtapa = { chave: ChaveMacro; nome: string; estado: EstadoFase; alerta: boolean; fases: FaseLinha[] };

const ORDEM: ChaveMacro[] = ["planejamento", "formalizacao", "empenho", "pagamento", "prestacao", "encerramento"];
/** Nome curto para caber numa coluna do fluxo (o nome completo aparece na caixa de informações). */
export const NOME_CURTO_MACRO: Record<ChaveMacro, string> = {
  planejamento: "Planejamento",
  formalizacao: "Formalização",
  empenho: "Empenho",
  pagamento: "Pagamento",
  prestacao: "Execução",
  encerramento: "Encerramento",
};

/** Os alertas (o que está errado) das fases de uma macro-etapa, com o nome da fase na frente. */
export function alertasDaMacro(m: Pick<MacroEtapa, "fases">): string[] {
  return m.fases.flatMap((f) => (f.alertas ?? []).map((a) => `${f.nome}: ${a}`));
}

export const NOME_MACRO: Record<ChaveMacro, string> = {
  planejamento: "Planejamento",
  formalizacao: "Formalização",
  empenho: "Empenho",
  pagamento: "Pagamento",
  prestacao: "Execução e prestação",
  encerramento: "Encerramento",
};

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function macroDaFase(nome: string): ChaveMacro {
  const n = semAcento(nome);
  if (/encerr|conclu/.test(n)) return "encerramento";
  if (/presta|execu|monitor|relatorio/.test(n)) return "prestacao";
  if (/empenh/.test(n)) return "empenho";
  if (/pagament|liquida|repasse/.test(n)) return "pagamento";
  if (/\bloa\b|indicad|analis|viabil|exequib|parecer|demanda/.test(n)) return "planejamento";
  return "formalizacao";
}

function estadoDoGrupo(fases: FaseLinha[]): EstadoFase {
  if (fases.every((f) => f.estado === "feita")) return "feita";
  if (fases.every((f) => f.estado === "pendente")) return "pendente";
  return "andamento";
}

export function consolidarFases(fases: FaseLinha[]): MacroEtapa[] {
  const grupos = new Map<ChaveMacro, FaseLinha[]>();
  for (const f of fases) {
    const k = macroDaFase(f.nome);
    grupos.set(k, [...(grupos.get(k) ?? []), f]);
  }
  return ORDEM.filter((k) => grupos.has(k)).map((k) => {
    const lista = grupos.get(k)!;
    return { chave: k, nome: NOME_MACRO[k], estado: estadoDoGrupo(lista), alerta: lista.some((f) => f.alerta), fases: lista };
  });
}

/** Índice da primeira macro-etapa ainda não concluída (−1 se todas estão feitas). */
export function indiceDaProxima(macros: MacroEtapa[]): number {
  return macros.findIndex((m) => m.estado !== "feita");
}

export type AcaoPasso = "andamento" | "empenho" | "pagamento" | null;
export type PassoSeguinte = {
  titulo: string;
  texto: string;
  acao: AcaoPasso;
  rotuloAcao?: string;
  /** Atalho para uma aba do painel (ex.: ver o financeiro, ver os documentos). */
  atalho?: { rotulo: string; aba: "financeiro" | "documentacao" | "fases" | "pendencias" };
};

const CENTAVO = 0.005;

/** O que fazer agora com a emenda, a partir do dinheiro e das macro-etapas. Só orienta; quem decide é a pessoa. */
export function proximoPasso(
  e: EntradaEstadoFinanceiro & { situacao: string; impedimentos_abertos: number; tipo_execucao?: string | null },
  macros: MacroEtapa[],
  impedimentos?: ImpedimentoBase[],
  hoje?: string
): PassoSeguinte {
  // Mesma regra de todas as telas (estado-financeiro.ts): saldo registrado e situação de encerramento já valem aqui.
  const f = estadoFinanceiro(e);
  if (e.situacao === "cancelada") return { titulo: "Emenda cancelada", texto: "Não há próximo passo.", acao: null };
  if (e.impedimentos_abertos > 0) {
    const abertos = (impedimentos ?? []).filter((i) => !i.resolvido_em && i.situacao !== "regularizado");
    const aberto = abertos.find((i) => !i.ciencia_anexada);
    if (!aberto && abertos.length > 0) {
      return { titulo: "Emenda concluída: impedimento cumprido", texto: "O processo foi cumprido até a ciência do vereador. Não há mais providência a tomar nesta emenda.", acao: null, atalho: { rotulo: "Abrir documentos", aba: "documentacao" } };
    }
    if (aberto) {
      const f = faseDoImpedimento(aberto, hoje ?? new Date().toISOString().slice(0, 10));
      return { titulo: f.titulo, texto: f.detalhe, acao: null, atalho: { rotulo: "Abrir documentos", aba: "documentacao" } };
    }
    return { titulo: "Emenda impedida", texto: "Há impedimento aberto. Siga o processo na aba Documentação.", acao: null };
  }
  if (f.situacao === "nao_cumprida") return { titulo: "Emenda não cumprida", texto: "A situação de encerramento foi registrada como não cumprida.", acao: null, atalho: { rotulo: "Ver financeiro", aba: "financeiro" } };
  if (e.empenhado > e.valor + CENTAVO) {
    return { titulo: `Empenho acima do valor da emenda: ${brl(e.empenhado - e.valor)}`, texto: "Informe a fonte de recurso que cobriu o excesso, na aba Financeiro.", acao: null, atalho: { rotulo: "Ver financeiro", aba: "financeiro" } };
  }
  if (e.empenhado > 0 && f.faltaEmpenhar > CENTAVO) {
    return {
      titulo: `Fechar o empenho: faltam ${brl(f.faltaEmpenhar)}`,
      texto: `Empenhado ${brl(e.empenhado)} de ${brl(e.valor)}. Se a diferença for saldo, registre-o no Financeiro; se for empenho, lance o complemento.`,
      acao: "empenho",
      rotuloAcao: "Lançar empenho",
      atalho: { rotulo: "Registrar saldo", aba: "financeiro" },
    };
  }
  if (f.emRestos) {
    return {
      titulo: `Pagar restos a pagar: ${brl(f.aPagar)}`,
      texto: `Empenho inscrito em restos a pagar${f.saldoRegistrado > CENTAVO ? `; saldo de ${brl(f.saldoRegistrado)} registrado como economia` : ""}. Lance os pagamentos quando forem feitos.`,
      acao: "pagamento",
      rotuloAcao: "Lançar pagamento",
    };
  }
  if (e.empenhado > 0 && f.aPagar > CENTAVO && !f.encerrada) {
    return {
      titulo: `Pagar: faltam ${brl(e.empenhado - e.pago)}`,
      texto: `Empenhado ${brl(e.empenhado)}, pago ${brl(e.pago)}.`,
      acao: "pagamento",
      rotuloAcao: "Lançar pagamento",
    };
  }
  if (f.encerrada && e.tipo_execucao === "direta") {
    return { titulo: "Emenda cumprida", texto: f.saldoRegistrado > CENTAVO ? `Execução encerrada; saldo de ${brl(f.saldoRegistrado)} registrado como economia.` : "Execução encerrada.", acao: null };
  }
  const i = indiceDaProxima(macros);
  if (i < 0) return { titulo: macros.length ? "Todas as etapas concluídas" : "Sem fluxo de fases", texto: macros.length ? "Nada pendente no fluxo desta emenda." : "Esta emenda ainda não tem fases calculadas.", acao: null };
  const m = macros[i];
  const falta = m.fases.filter((f) => f.estado !== "feita").map((f) => f.nome);
  const doc = m.chave === "formalizacao";
  return {
    titulo: `Próximo: ${m.nome}`,
    texto: falta.length ? `Falta: ${falta.join(", ")}.` : "Registre o andamento quando concluir.",
    acao: m.chave === "empenho" ? "empenho" : "andamento",
    rotuloAcao: m.chave === "empenho" ? "Lançar empenho" : "Registrar andamento",
    atalho: doc ? { rotulo: "Ver documentos", aba: "documentacao" } : undefined,
  };
}
