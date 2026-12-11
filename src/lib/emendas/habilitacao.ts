import type { ItemChecklist } from "@/types/emendas";

/**
 * Habilitação da parceria: os documentos do checklist da OSC ou do ente (estatuto, certidões, conta específica, pareceres…).
 * O checklist é o catálogo (`checklist_itens`); o ESTADO de cada item vem dos documentos enviados e aprovados
 * (`documentos_drive`, tipo "habilitacao" + `item_chave`). Nada é marcado à mão.
 *
 * Ficam fora os itens que já têm linha própria na lista de documentos ou que se derivam de outro dado
 * (plano, termo, extrato, instrumento, divulgação no portal).
 */
export const CHAVES_FORA_DA_HABILITACAO: ReadonlySet<string> = new Set(["plano", "termo", "extrato", "instrumento", "transparencia", "par_tec", "par_jur"]);
/** Itens que compõem a fase "Pareceres"; os demais compõem a fase "Documentação". */
export const CHAVES_PARECERES: ReadonlySet<string> = new Set(["par_tec", "par_jur"]);

/**
 * Fases que vêm da habilitação. POR ENQUANTO NÃO IMPEDEM nada: aparecem na linha do tempo e no progresso, mas não travam a
 * conclusão da emenda nem a prestação de contas (decisão do dono, 01/12/2026). Plano para o futuro: quando a habilitação passar a
 * ser exigida, é só esvaziar esta lista (ver CLAUDE.md).
 */
export const FASES_QUE_NAO_IMPEDEM: ReadonlySet<string> = new Set(["documentacao", "pareceres"]);

export type GrupoHabilitacao = "documentacao" | "pareceres";
export type ItemHabilitacao = { chave: string; nome: string; base: string | null; grupo: GrupoHabilitacao };
export type ProgressoHabilitacao = Record<GrupoHabilitacao, { feitos: number; total: number }>;

/** Itens de habilitação aplicáveis a uma emenda de repasse (OSC ou ente). Execução direta não tem este checklist. */
export function itensHabilitacao(tipo: string, itens: ItemChecklist[], ctx: { saude: boolean; consorcio: boolean }): ItemHabilitacao[] {
  if (tipo !== "osc" && tipo !== "ente") return [];
  return itens
    .filter((i) => i.tipo === tipo && i.ativo && !CHAVES_FORA_DA_HABILITACAO.has(i.chave))
    .filter((i) => i.condicao === null || (i.condicao === "saude" && ctx.saude) || (i.condicao === "consorcio" && ctx.consorcio))
    .sort((a, b) => a.ordem - b.ordem)
    .map((i) => ({ chave: i.chave, nome: i.nome, base: i.referencia_legal, grupo: CHAVES_PARECERES.has(i.chave) ? "pareceres" : "documentacao" }));
}

/** Quantos itens já têm documento ligado, por grupo. */
export function progressoHabilitacao(itens: ItemHabilitacao[], documentos: { tipo: string; item_chave?: string | null }[]): ProgressoHabilitacao {
  const ligados = new Set(documentos.filter((d) => d.tipo === "habilitacao" && d.item_chave).map((d) => d.item_chave as string));
  const p: ProgressoHabilitacao = { documentacao: { feitos: 0, total: 0 }, pareceres: { feitos: 0, total: 0 } };
  for (const i of itens) {
    p[i.grupo].total += 1;
    if (ligados.has(i.chave)) p[i.grupo].feitos += 1;
  }
  return p;
}
