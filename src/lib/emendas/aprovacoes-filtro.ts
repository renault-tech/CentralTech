import { normalizarTexto } from "@/lib/emendas/painel-lista";

/** Filtros da tela de Aprovações: busca por palavra (todas as palavras, sem acento), tipo de item, situação e autor. */
export type FiltroAprovacoes = { q: string; tipo: "" | "documentos" | "propostas"; situacao: "" | "aguardando" | "decididos"; autor: string };

export const FILTRO_VAZIO: FiltroAprovacoes = { q: "", tipo: "", situacao: "", autor: "" };

type Item = { emenda_numero: number | null; emenda_objeto: string | null; autor_nome: string | null; textos: (string | null | undefined)[] };

/** Diz se um item (documento enviado ou proposta) passa na busca e no autor. Tipo e situação são decididos por quem chama. */
export function casaBusca(item: Item, f: FiltroAprovacoes): boolean {
  if (f.autor && (item.autor_nome ?? "") !== f.autor) return false;
  const partes = normalizarTexto(f.q.trim()).split(/\s+/).filter(Boolean);
  if (partes.length === 0) return true;
  const alvo = normalizarTexto([item.emenda_numero != null ? `n ${item.emenda_numero} ${item.emenda_numero}` : "", item.emenda_objeto ?? "", item.autor_nome ?? "", ...item.textos.map((t) => t ?? "")].join(" "));
  return partes.every((p) => alvo.includes(p));
}

export const mostraTipo = (f: FiltroAprovacoes, tipo: "documentos" | "propostas") => !f.tipo || f.tipo === tipo;
export const mostraSituacao = (f: FiltroAprovacoes, s: "aguardando" | "decididos") => !f.situacao || f.situacao === s;
export const temFiltro = (f: FiltroAprovacoes) => !!(f.q.trim() || f.tipo || f.situacao || f.autor);
