import { ASSUNTO_DA_REGRA } from "@/lib/emendas/pendencias";
import { REGRAS_PRE } from "@/lib/emendas/ciclo/pre-avaliacao";

export type RegraDoCatalogo = { chave: string; nome: string; grupo: string };

/** Toda cobrança da plataforma, com nome legível: as pendências da execução e os apontamentos da pré-avaliação da planilha. */
export const CATALOGO_REGRAS: RegraDoCatalogo[] = [
  ...Object.entries(REGRAS_PRE).map(([chave, nome]) => ({ chave, nome, grupo: "Pré-avaliação da planilha" })),
  ...Object.entries(ASSUNTO_DA_REGRA).map(([chave, a]) => ({ chave, nome: a.nome, grupo: a.area })),
];
export const NOME_DA_REGRA: Record<string, string> = Object.fromEntries(CATALOGO_REGRAS.map((r) => [r.chave, r.nome]));
export const GRUPOS_DE_REGRA = [...new Set(CATALOGO_REGRAS.map((r) => r.grupo))];
