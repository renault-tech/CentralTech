// Tipo de compra do empenho (licitação, dispensa, inexigibilidade…). Regras puras, sem acesso a banco.
// O catálogo mora em `emendas.tipos_compra` (editável pelo gestor); `TIPOS_COMPRA_PADRAO` é a reserva
// para a tela não quebrar se a leitura falhar e é o que a carga da planilha do IPM usa como referência.

export type GrupoCompra = "licitacao" | "direta" | "outro" | "pendente";

export type TipoCompra = {
  chave: string;
  nome: string;
  grupo: GrupoCompra;
  fundamento: string | null;
  ordem: number;
  ativo: boolean;
};

export const TIPOS_COMPRA_PADRAO: TipoCompra[] = [
  { chave: "pregao_eletronico", nome: "Pregão eletrônico", grupo: "licitacao", fundamento: null, ordem: 10, ativo: true },
  { chave: "concorrencia_eletronica", nome: "Concorrência eletrônica", grupo: "licitacao", fundamento: null, ordem: 20, ativo: true },
  { chave: "dispensa", nome: "Dispensa de licitação", grupo: "direta", fundamento: "Lei 14.133, art. 75", ordem: 30, ativo: true },
  { chave: "inexigibilidade", nome: "Inexigibilidade", grupo: "direta", fundamento: "Lei 14.133, art. 74", ordem: 40, ativo: true },
  { chave: "pronto_pagamento", nome: "Pequena compra de pronto pagamento", grupo: "direta", fundamento: "Lei 14.133, art. 95, § 2º", ordem: 50, ativo: true },
  { chave: "compra_direta_a_confirmar", nome: "Compra direta (a confirmar)", grupo: "pendente", fundamento: null, ordem: 60, ativo: true },
  { chave: "ata_registro_precos", nome: "Ata de registro de preços (adesão)", grupo: "outro", fundamento: null, ordem: 70, ativo: true },
];

export const NOME_GRUPO_COMPRA: Record<GrupoCompra, string> = {
  licitacao: "Licitação",
  direta: "Contratação direta",
  outro: "Outro",
  pendente: "A confirmar",
};

/** Classes do chip por grupo (mesma linguagem de cor dos selos da plataforma). */
export const COR_GRUPO_COMPRA: Record<GrupoCompra | "sem", string> = {
  licitacao: "border-emerald-200 bg-emerald-50 text-emerald-800",
  direta: "border-violet-200 bg-violet-50 text-violet-800",
  outro: "border-slate-200 bg-slate-50 text-slate-700",
  pendente: "border-amber-200 bg-amber-50 text-amber-800",
  sem: "border-red-200 bg-red-50 text-red-700",
};

/** Cor da barra "Empenhado por tipo de compra" (mesmas famílias dos chips). */
export const COR_BARRA_COMPRA: Record<GrupoCompra | "sem", string> = {
  licitacao: "#059669",
  direta: "#6B4FBB",
  outro: "#64748B",
  pendente: "#D97706",
  sem: "#DC2626",
};

/** O tipo de compra só existe no EMPENHO de emenda de EXECUÇÃO DIRETA (repasse é termo de fomento; pagamento e anulação herdam do empenho). */
export function exigeTipoCompra(tipoEmenda: string | null | undefined, tipoMovimento: string): boolean {
  return tipoEmenda === "direta" && tipoMovimento === "empenho";
}

/** Número do documento é obrigatório em todo lançamento, menos no pagamento (o IPM nem sempre informa a OP). */
export function exigeNumeroDocumento(tipoMovimento: string): boolean {
  return tipoMovimento !== "pagamento";
}

export function tipoDaChave(chave: string | null | undefined, catalogo: TipoCompra[]): TipoCompra | null {
  if (!chave) return null;
  return catalogo.find((t) => t.chave === chave) ?? null;
}

/** Catálogo em ordem, só o que está ativo (mais o tipo já gravado no lançamento, mesmo que desativado depois). */
export function opcoesDeCompra(catalogo: TipoCompra[], atual?: string | null): TipoCompra[] {
  return [...catalogo].filter((t) => t.ativo || t.chave === atual).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));
}

export function agruparPorGrupo(tipos: TipoCompra[]): { grupo: GrupoCompra; nome: string; tipos: TipoCompra[] }[] {
  const ordem: GrupoCompra[] = ["licitacao", "direta", "pendente", "outro"];
  return ordem
    .map((g) => ({ grupo: g, nome: NOME_GRUPO_COMPRA[g], tipos: tipos.filter((t) => t.grupo === g) }))
    .filter((g) => g.tipos.length > 0);
}

export type FatiaCompra = { grupo: GrupoCompra | "sem"; nome: string; valor: number; percentual: number };

/**
 * Empenhado líquido por tipo de compra. A anulação não tem tipo próprio: abate do empenho de mesmo número
 * (quando há um), senão fica fora da conta. Empenho sem tipo vira o grupo "sem" (a pendência pede para informar).
 */
export function resumoPorCompra(
  movimentos: { tipo: string; numero?: string | null; valor: number | string; tipo_compra?: string | null }[],
  catalogo: TipoCompra[],
): FatiaCompra[] {
  const base = (n: string | null | undefined) => (n ?? "").split("/")[0].trim();
  const empenhos = movimentos.filter((m) => m.tipo === "empenho");
  const grupoDe = (chave: string | null | undefined): GrupoCompra | "sem" => tipoDaChave(chave, catalogo)?.grupo ?? "sem";
  const soma = new Map<GrupoCompra | "sem", number>();
  for (const m of empenhos) soma.set(grupoDe(m.tipo_compra), (soma.get(grupoDe(m.tipo_compra)) ?? 0) + Number(m.valor));
  for (const a of movimentos.filter((m) => m.tipo === "anulacao")) {
    const num = base(a.numero);
    const alvo = num ? empenhos.find((e) => base(e.numero) === num) : undefined;
    if (!alvo) continue;
    const g = grupoDe(alvo.tipo_compra);
    soma.set(g, (soma.get(g) ?? 0) - Number(a.valor));
  }
  const total = [...soma.values()].reduce((s, v) => s + Math.max(0, v), 0);
  const ordem: (GrupoCompra | "sem")[] = ["licitacao", "direta", "outro", "pendente", "sem"];
  return ordem
    .filter((g) => (soma.get(g) ?? 0) > 0.004)
    .map((g) => ({
      grupo: g,
      nome: g === "sem" ? "Sem tipo informado" : NOME_GRUPO_COMPRA[g],
      valor: Math.round((soma.get(g) ?? 0) * 100) / 100,
      percentual: total > 0 ? Math.round(((soma.get(g) ?? 0) / total) * 1000) / 10 : 0,
    }));
}

/** Empenhos de execução direta que pedem atenção quanto ao tipo de compra (usado nas pendências). */
export function situacaoDaCompra(
  movimentos: { tipo: string; tipo_compra?: string | null }[],
  catalogo: TipoCompra[],
): { semTipo: number; aConfirmar: number } {
  let semTipo = 0;
  let aConfirmar = 0;
  for (const m of movimentos) {
    if (m.tipo !== "empenho") continue;
    const t = tipoDaChave(m.tipo_compra, catalogo);
    if (!m.tipo_compra || !t) semTipo += 1;
    else if (t.grupo === "pendente") aConfirmar += 1;
  }
  return { semTipo, aConfirmar };
}
