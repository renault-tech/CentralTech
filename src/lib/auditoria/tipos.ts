/** Tipos e nomes do histórico de alterações (sem acesso ao banco: serve ao servidor e aos testes). */

/** Uma linha de auditoria, de qualquer módulo. */
export type RegistroAuditoria = {
  chave: string;
  modulo: ModuloAuditoria;
  tabela: string;
  registroId: string | null;
  acao: string;
  usuarioId: string | null;
  usuarioNome: string | null;
  origem: string | null;
  motivo: string | null;
  em: string;
  antes: Record<string, unknown> | null;
  depois: Record<string, unknown> | null;
};

export type ModuloAuditoria =
  | "central"
  | "compras"
  | "requerimentos"
  | "emendas"
  | "frotas"
  | "imoveis";

export const NOME_MODULO_AUDITORIA: Record<ModuloAuditoria, string> = {
  central: "Central",
  compras: "Compras",
  requerimentos: "Requerimentos",
  emendas: "Emendas",
  frotas: "Frotas",
  imoveis: "Imóveis",
};

export type FiltrosAuditoria = {
  modulo?: ModuloAuditoria;
  acao?: string;
  usuario?: string;
  origem?: string;
  de?: string;
  ate?: string;
  tabela?: string;
  registro?: string;
};
