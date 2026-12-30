import type { Gravidade } from "@/lib/emendas/pendencias";
import type { TipoExecucao } from "@/types/emendas";

/**
 * Entendimentos da Procuradoria e do Controle Interno, por exercício. Puro e testado. Só o VIGENTE produz efeito, e dispensar uma
 * cobrança só vale para as regras da lista abaixo: o que a lei trata como limite (pago acima do empenhado, pagamento antes do
 * empenho, publicidade do art. 7º…) pode ser comentado, nunca desligado aqui.
 */
export const ORIGENS = ["procuradoria", "controle_interno", "contabilidade", "tce", "outro"] as const;
export type OrigemEntendimento = (typeof ORIGENS)[number];
export const NOME_ORIGEM: Record<OrigemEntendimento, string> = { procuradoria: "Procuradoria", controle_interno: "Controle Interno", contabilidade: "Contabilidade", tce: "Tribunal de Contas", outro: "Outro" };

export type EfeitoEntendimento = "informativo" | "dispensa" | "gravidade";
export const NOME_EFEITO: Record<EfeitoEntendimento, string> = { informativo: "Só orienta (aparece junto da cobrança)", dispensa: "Dispensa a cobrança", gravidade: "Muda a gravidade da cobrança" };

export type Entendimento = {
  id: string;
  ano: number;
  origem: OrigemEntendimento;
  titulo: string;
  texto: string;
  efeito: EfeitoEntendimento;
  regra: string | null;
  escopo_tipo: TipoExecucao | null;
  gravidade: Gravidade | null;
  documento_numero: string | null;
  documento_data: string | null;
  drive_file_id: string | null;
  arquivo_nome: string | null;
  situacao: "rascunho" | "vigente" | "revogado";
  copiado_de: string | null;
  criado_em: string;
};

export const REGRAS_DISPENSAVEIS: readonly string[] = [
  "cronograma_fora_do_exercicio",
  "data_fora_de_ordem",
  "vigencia",
  "exequibilidade_vencida",
  "objeto_generico",
  "conta_banco_nao_oficial",
  "empenho_sem_data",
  "empenho_sem_numero",
  "liquidacao_sem_data",
  "nao_iniciada",
  "instrumento_incompativel",
  "tipo_incoerente",
  "cadastro_diverge_termo",
  // pré-avaliação da planilha
  "entidade_em_aplicacao_direta",
  "saude_fora_do_fundo",
  "objeto_sem_finalidade",
  "obra",
  "fracionamento",
  "historico_entidade",
  "vereador_fora",
];

export const familiaDaRegra = (regra: string) => regra.split(":")[0];

export type NotaEntendimento = { id: string; titulo: string; origem: OrigemEntendimento; texto: string; documento: string | null };

function seAplica(e: Pick<Entendimento, "situacao" | "regra" | "escopo_tipo">, regra: string, tipo: TipoExecucao | null): boolean {
  return e.situacao === "vigente" && e.regra === familiaDaRegra(regra) && (!e.escopo_tipo || e.escopo_tipo === tipo);
}

const documento = (e: Entendimento) => [e.documento_numero, e.documento_data?.split("-").reverse().join("/")].filter(Boolean).join(", de ") || null;

/** Aplica os entendimentos a uma lista de cobranças. O que foi dispensado sai da lista e volta em `dispensadas`, com o motivo. */
export function aplicarEntendimentos<T extends { regra: string; gravidade: Gravidade }>(
  cobrancas: T[],
  entendimentos: Entendimento[],
  tipo: TipoExecucao | null
): { cobrancas: (T & { entendimentos?: NotaEntendimento[] })[]; dispensadas: { cobranca: T; por: NotaEntendimento }[] } {
  if (!entendimentos.length) return { cobrancas, dispensadas: [] };
  const saida: (T & { entendimentos?: NotaEntendimento[] })[] = [];
  const dispensadas: { cobranca: T; por: NotaEntendimento }[] = [];
  for (const c of cobrancas) {
    const meus = entendimentos.filter((e) => seAplica(e, c.regra, tipo));
    if (!meus.length) {
      saida.push(c);
      continue;
    }
    const nota = (e: Entendimento): NotaEntendimento => ({ id: e.id, titulo: e.titulo, origem: e.origem, texto: e.texto, documento: documento(e) });
    const dispensa = REGRAS_DISPENSAVEIS.includes(familiaDaRegra(c.regra)) ? meus.find((e) => e.efeito === "dispensa") : undefined;
    if (dispensa) {
      dispensadas.push({ cobranca: c, por: nota(dispensa) });
      continue;
    }
    const nova = meus.find((e) => e.efeito === "gravidade" && e.gravidade)?.gravidade ?? c.gravidade;
    saida.push({ ...c, gravidade: nova, entendimentos: meus.map(nota) });
  }
  return { cobrancas: saida, dispensadas };
}

/** O que impede um entendimento de entrar em vigor, ou null. A mesma regra vale no banco (CHECK). */
export function impedimentoParaVigorar(e: Pick<Entendimento, "efeito" | "regra" | "gravidade" | "documento_numero" | "drive_file_id">): string | null {
  if (e.efeito === "informativo") return null;
  if (!e.regra) return "Escolha a cobrança em que este entendimento se aplica.";
  if (e.efeito === "gravidade") return e.gravidade ? null : "Escolha a nova gravidade.";
  if (!REGRAS_DISPENSAVEIS.includes(e.regra)) return "Esta cobrança vem direto da lei e não pode ser dispensada por entendimento interno. Use “só orienta” ou “muda a gravidade”.";
  return e.documento_numero || e.drive_file_id ? null : "Para dispensar uma cobrança, informe o número do parecer ou anexe o documento.";
}
