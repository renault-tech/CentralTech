import { COLUNAS_LISTA } from "@/lib/emendas/colunas-lista";

/**
 * Escolhas da exportação da lista guardadas por pessoa (`emendas.preferencias_exportacao`): colunas do PDF da lista e do Excel,
 * gráficos do PDF com gráficos e se esse PDF leva a tabela. `null`/ausente = padrão de cada formato. Puro (serve ao cliente e ao servidor).
 */
export const GRAFICOS_EXECUTIVO = [
  { chave: "situacao", rotulo: "Situação financeira" },
  { chave: "etapa", rotulo: "Por etapa" },
  { chave: "vereador", rotulo: "Por vereador" },
  { chave: "secretaria", rotulo: "Por secretaria" },
  { chave: "tipo", rotulo: "Por tipo de execução" },
  { chave: "categoria", rotulo: "Por categoria do beneficiário" },
] as const;

export type ChaveGrafico = (typeof GRAFICOS_EXECUTIVO)[number]["chave"];

export type PreferenciaExportacao = {
  colunas: string[] | null;
  graficos: string[] | null;
  tabela: boolean;
};

export const PREFERENCIA_PADRAO: PreferenciaExportacao = { colunas: null, graficos: null, tabela: true };

/** Aceita qualquer coisa vinda do banco/navegador e devolve só chaves que existem. */
export function limparPreferencia(bruto: unknown): PreferenciaExportacao {
  const o = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  const lista = (v: unknown, validas: string[]) => {
    if (!Array.isArray(v)) return null;
    const uteis = [...new Set(v.filter((x): x is string => typeof x === "string" && validas.includes(x)))];
    return uteis.length > 0 ? uteis : null;
  };
  return {
    colunas: lista(o.colunas, COLUNAS_LISTA.map((c) => c.chave)),
    graficos: lista(o.graficos, GRAFICOS_EXECUTIVO.map((g) => g.chave)),
    tabela: o.tabela !== false,
  };
}

/** Acrescenta as escolhas do PDF com gráficos à URL (`graficos=` só quando é um subconjunto). */
export function comOpcoesExecutivo(href: string, p: Pick<PreferenciaExportacao, "graficos">, tabela: boolean): string {
  const g = p.graficos && p.graficos.length < GRAFICOS_EXECUTIVO.length ? `&graficos=${encodeURIComponent(p.graficos.join(","))}` : "";
  return `${href}${g}${tabela ? "" : "&tabela=0"}`;
}
