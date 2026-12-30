import { somarDias } from "@/lib/emendas/acompanhamento";
import type { Exercicio } from "@/types/emendas";

/**
 * Regras que mudam de um ano para o outro (LDO, decisões da gestão). Puro e testado. Cada exercício guarda as suas em
 * `emendas.exercicios.regras`; chave ausente = padrão da plataforma PARA AQUELE ANO. Os padrões repetem o que já valia em
 * 2026, então nada muda para um exercício em que ninguém mexeu nas regras.
 */
export type RegrasAno = {
  /** Parecer de exequibilidade por secretaria é cobrado (em 2026 valeu o parecer único do exercício). */
  exige_parecer_secretaria: boolean;
  /** O atesto da execução direta só sai com as notas fiscais anexadas e conferidas. */
  exige_notas_atesto: boolean;
  /** Dias, a partir da publicação da LOA, para o Executivo comunicar os impedimentos à Câmara. */
  dias_analise: number;
  /** Dias seguintes para a Câmara devolver as indicações de remanejamento. */
  dias_remanejamento: number;
  /** Primeiro dia em que a execução direta pode começar; nulo = calculado (LOA + dias de análise). */
  inicio_execucao: string | null;
  /** Último dia para empenhar; nulo = 31/12 do exercício. */
  limite_empenho: string | null;
};

export type ChaveRegra = keyof RegrasAno;

/** Primeiro exercício em que as duas exigências passam a valer por padrão (decisões do dono, 04 e 11/12/2026). */
const PRIMEIRO_ANO_COMPLETO = 2027;
const INICIO_PADRAO = "02-26";

export type ExercicioComRegras = Pick<Exercicio, "ano"> & { regras?: Partial<RegrasAno> | null; loa_publicada_em?: string | null; data_aprovacao_loa?: string | null };

export function regrasPadrao(ano: number): RegrasAno {
  return {
    exige_parecer_secretaria: ano >= PRIMEIRO_ANO_COMPLETO,
    exige_notas_atesto: ano >= PRIMEIRO_ANO_COMPLETO,
    dias_analise: 60,
    dias_remanejamento: 30,
    inicio_execucao: null,
    limite_empenho: null,
  };
}

const inteiro = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);
const dataIso = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const logico = (v: unknown) => (typeof v === "boolean" ? v : null);

/** Regras em vigor no exercício: o que foi configurado, por cima do padrão do ano. Valor fora da faixa é ignorado. */
export function regrasDoExercicio(ex: ExercicioComRegras): RegrasAno {
  const p = regrasPadrao(ex.ano);
  const r = (ex.regras ?? {}) as Record<string, unknown>;
  return {
    exige_parecer_secretaria: logico(r.exige_parecer_secretaria) ?? p.exige_parecer_secretaria,
    exige_notas_atesto: logico(r.exige_notas_atesto) ?? p.exige_notas_atesto,
    dias_analise: inteiro(r.dias_analise, 1, 365) ?? p.dias_analise,
    dias_remanejamento: inteiro(r.dias_remanejamento, 1, 365) ?? p.dias_remanejamento,
    inicio_execucao: dataIso(r.inicio_execucao),
    limite_empenho: dataIso(r.limite_empenho),
  };
}

/**
 * Data da LOA para montar os prazos antes de ela sair: a da aprovação, se já houver; senão a que leva ao início padrão da execução
 * (28/12 do ano anterior). Os prazos nascem com ela e são refeitos quando a data verdadeira chega.
 */
export const estimativaDaLoa = (ex: ExercicioComRegras): string => ex.data_aprovacao_loa ?? `${ex.ano - 1}-12-28`;

/** Primeiro dia da execução direta: o configurado; senão LOA publicada + prazo de análise; senão 26/02 do exercício. */
export function inicioDaExecucao(ex: ExercicioComRegras): string {
  const r = regrasDoExercicio(ex);
  if (r.inicio_execucao) return r.inicio_execucao;
  return ex.loa_publicada_em ? somarDias(ex.loa_publicada_em, r.dias_analise) : `${ex.ano}-${INICIO_PADRAO}`;
}

/**
 * Exercício que abre quando a pessoa não escolheu nenhum: o do ano corrente. Abrir 2027 em dezembro para preparar as emendas não tira
 * ninguém da execução de 2026; em 1º de janeiro o padrão muda sozinho. Sem o ano corrente, o aberto mais recente.
 */
export function exercicioPadrao<T extends { ano: number; situacao: string }>(exercicios: T[], hoje: string): T | null {
  const ordenados = [...exercicios].sort((a, b) => b.ano - a.ano);
  return ordenados.find((e) => e.ano === Number(hoje.slice(0, 4))) ?? ordenados.find((e) => e.situacao === "aberto") ?? ordenados[0] ?? null;
}

/**
 * O ano ainda não começou para a execução: antes desta data nenhuma emenda pode ser empenhada (a análise e o remanejamento estão em
 * curso), então não empenhar e não ter publicado ainda não é pendência de ninguém.
 */
export const antesDaExecucao = (ex: ExercicioComRegras, hoje: string): boolean => hoje < inicioDaExecucao(ex);

export const limiteDoEmpenho = (ex: ExercicioComRegras): string => regrasDoExercicio(ex).limite_empenho ?? `${ex.ano}-12-31`;

/** Só o que difere do padrão do ano vai para o banco: assim uma mudança futura de padrão não fica presa em valor antigo. */
export function regrasParaGravar(ano: number, novas: RegrasAno): Partial<RegrasAno> {
  const p = regrasPadrao(ano);
  return Object.fromEntries((Object.keys(p) as ChaveRegra[]).filter((k) => novas[k] !== p[k]).map((k) => [k, novas[k]])) as Partial<RegrasAno>;
}
