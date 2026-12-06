/**
 * Texto dos filtros aplicados a uma lista ("Situação financeira: Empenhada, sem pagamento"), para o cabeçalho dos
 * arquivos exportados. Puro e testado: o que o arquivo diz ter filtrado é exatamente o que `filtrarEmendasLista` filtrou.
 */

import { INFO_CATEGORIA } from "@/lib/emendas/categorias";
import { TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { ASSUNTO_DA_REGRA } from "@/lib/emendas/pendencias";
import {
  CLASSES_FINANCEIRAS,
  valoresDoFiltro,
  type FiltrosLista,
} from "@/lib/emendas/painel-lista";

export type NomesFiltro = {
  vereador: (id: string) => string;
  secretaria: (id: string) => string;
  etapa: (chave: string) => string;
};

const NOME_SITUACAO: Record<string, string> = {
  normal: "Normal",
  impedida: "Impedida",
  cancelada: "Cancelada",
};

/** `buscaOriginal` é o texto como foi digitado (o de `f.q` já vem sem acento e em minúsculas). */
export function descreverFiltrosLista(
  f: FiltrosLista,
  buscaOriginal: string,
  n: NomesFiltro,
): string[] {
  const juntar = (valor: string, nome: (x: string) => string) => valoresDoFiltro(valor).map(nome).join(" + ");
  const linhas: (string | false)[] = [
    !!f.t && `Tipo de execução: ${juntar(f.t, (x) => (x === "repasse" ? "Repasse (OSC e ente)" : TIPOS_EXECUCAO[x as keyof typeof TIPOS_EXECUCAO]?.nome ?? x))}`,
    !!f.s && `Secretaria: ${juntar(f.s, n.secretaria)}`,
    !!f.v && `Vereador: ${juntar(f.v, n.vereador)}`,
    !!f.etapa && `Etapa: ${juntar(f.etapa, n.etapa)}`,
    !!f.fin && `Situação financeira: ${juntar(f.fin, (x) => CLASSES_FINANCEIRAS.find(([k]) => k === x)?.[1] ?? "Paga, sem data de pagamento")}`,
    !!f.cat && `Beneficiário: ${juntar(f.cat, (x) => INFO_CATEGORIA[x as keyof typeof INFO_CATEGORIA]?.nome ?? x)}`,
    !!f.sd && juntar(f.sd, (x) => (x === "1" ? "Somente Saúde" : "Fora da Saúde")),
    !!f.pe && `Pendência: ${ASSUNTO_DA_REGRA[f.pe]?.nome ?? f.pe}`,
    !!f.p && "Somente emendas com pendência aberta",
    !!f.situacao && `Situação: ${juntar(f.situacao, (x) => NOME_SITUACAO[x] ?? x)}`,
    !!f.rem && juntar(f.rem, (x) => (x === "1" ? "Somente remanejadas" : "Não remanejadas")),
    f.numeros.length > 0 && `Emendas escolhidas: ${f.numeros.length}`,
    buscaOriginal.trim() !== "" && `Busca: "${buscaOriginal.trim()}"`,
  ];
  return linhas.filter((x): x is string => !!x);
}
