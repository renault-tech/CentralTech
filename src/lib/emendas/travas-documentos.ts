import type { FaseCalculada } from "@/lib/emendas/fases";
import { FASES_QUE_NAO_IMPEDEM } from "@/lib/emendas/habilitacao";
import { documentosComprobatorios, type TipoExecucaoEnc } from "@/lib/emendas/encerramento";
import type { RegraNotas } from "@/lib/emendas/nota-fiscal";

/**
 * Travas que ligam a documentação ao andamento da emenda (regras do dono, 29/11/2026). Puras: o servidor as aplica nas ações
 * e a tela mostra o mesmo motivo, então tela e servidor nunca discordam.
 */

/**
 * A prestação de contas só pode ser anexada depois que TODAS as fases anteriores estiverem cumpridas (a própria prestação e o
 * encerramento ficam de fora: são as últimas). Devolve o motivo do bloqueio ou null quando já pode.
 */
export function motivoPrestacaoAntecipada(fases: FaseCalculada[] | null | undefined): string | null {
  if (!fases) return null;
  const faltam = fases.filter((f) => f.fase.etapa !== "prestacao_contas" && f.fase.etapa !== "concluida" && !FASES_QUE_NAO_IMPEDEM.has(f.fase.chave) && f.situacao !== "nao_se_aplica" && !(f.situacao === "concluida" && !f.parcial));
  if (faltam.length === 0) return null;
  const nomes = faltam.slice(0, 3).map((f) => f.fase.nome).join(", ");
  return `A prestação de contas só pode ser anexada depois que todas as fases anteriores estiverem cumpridas. Faltam: ${nomes}${faltam.length > 3 ? ` e mais ${faltam.length - 3}` : ""}.`;
}

/**
 * Documentos que ainda faltam para a documentação estar em ordem: os exigidos por lei (já sem o relatório de gestão, que só vence
 * depois da execução) mais os que comprovam o cumprimento neste tipo de execução.
 */
export function documentosEmFalta(entrada: { exigidosFaltando: { tipo: string; rotulo: string }[]; tipo: TipoExecucaoEnc; ligados: readonly string[]; regraNotas?: RegraNotas }): string[] {
  const faltam = entrada.exigidosFaltando.map((d) => d.rotulo);
  for (const p of documentosComprobatorios(entrada.tipo, entrada.regraNotas)) if (!entrada.ligados.includes(p.tipo)) faltam.push(p.rotulo);
  return faltam;
}

export function motivoDocumentacaoIncompleta(faltam: string[], acao: "concluir" | "conciliar"): string | null {
  if (faltam.length === 0) return null;
  const o = acao === "concluir" ? "concluir a emenda" : "conciliar os valores";
  return `Para ${o}, a documentação precisa estar em ordem. Faltam: ${faltam.slice(0, 4).join(", ")}${faltam.length > 4 ? ` e mais ${faltam.length - 4}` : ""}.`;
}

/**
 * Pendência de datas fora de ordem (ainda sem justificativa) impede concluir a emenda: as datas precisam ser corrigidas, ou
 * justificadas na própria pendência, antes de fechar (regra do dono, 04/12/2026).
 */
export function motivoDatasForaDeOrdem(pendencias: { regra: string; titulo: string; detalhe: string; justificativa?: string }[] | null | undefined): string | null {
  const abertas = (pendencias ?? []).filter((p) => p.regra.startsWith("data_fora_de_ordem") && !p.justificativa);
  if (abertas.length === 0) return null;
  return `Há pendência de datas fora de ordem: ${abertas[0].detalhe.split(". ")[0].replace(/\.$/, "")}${abertas.length > 1 ? ` (e mais ${abertas.length - 1})` : ""}. Corrija as datas, ou justifique na pendência, antes de concluir a emenda.`;
}
