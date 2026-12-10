import "server-only";

import { exigirAdminHub } from "@/lib/auth/exigir-admin";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";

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

const LIMITE = 300;
const ESQUEMA_HUB: Record<string, ModuloAuditoria> = {
  hub: "central",
  public: "compras",
  requerimentos: "requerimentos",
};
const MODULO_ESQUEMA: Partial<Record<ModuloAuditoria, string>> = {
  central: "hub",
  compras: "public",
  requerimentos: "requerimentos",
};

type Linha = {
  id: number;
  esquema?: string;
  tabela: string;
  registro_id: string | null;
  acao: string;
  usuario_id: string | null;
  origem: string | null;
  motivo: string | null;
  em: string;
  antes: Record<string, unknown> | null;
  depois: Record<string, unknown> | null;
};

/**
 * Histórico de alterações de toda a plataforma, mais recentes primeiro. Lido com a chave de serviço (as tabelas de
 * auditoria são de cada módulo e o administrador da Central precisa ver todas), por isso só para admin.
 */
export async function listarAuditoria(
  f: FiltrosAuditoria,
): Promise<{
  registros: RegistroAuditoria[];
  limite: number;
  tabelas: string[];
}> {
  await exigirAdminHub();
  const db = criarClienteAdminBruto();
  const todas: { esquema: string; modulo?: ModuloAuditoria }[] = [
    { esquema: "hub" },
    { esquema: "emendas", modulo: "emendas" },
    { esquema: "frotas", modulo: "frotas" },
    { esquema: "imoveis", modulo: "imoveis" },
  ];
  const fontes = todas.filter(
    (x) =>
      !f.modulo ||
      (x.modulo ? x.modulo === f.modulo : !!MODULO_ESQUEMA[f.modulo]),
  );

  const respostas = await Promise.all(
    fontes.map((fonte) => lerFonte(db.schema(fonte.esquema), fonte, f)),
  );
  return montar(respostas.flat());
}

type ClienteLeitura = { from: (t: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function lerFonte(
  cliente: ClienteLeitura,
  fonte: { esquema: string; modulo?: ModuloAuditoria },
  f: FiltrosAuditoria,
): Promise<RegistroAuditoria[]> {
  let q = cliente
    .from("auditoria")
    .select("*")
    .order("em", { ascending: false })
    .limit(LIMITE);
  if (fonte.esquema === "hub" && f.modulo)
    q = q.eq("esquema", MODULO_ESQUEMA[f.modulo] as string);
  if (f.acao) q = q.eq("acao", f.acao);
  if (f.usuario) q = q.eq("usuario_id", f.usuario);
  if (f.origem)
    q = f.origem === "sem" ? q.is("origem", null) : q.eq("origem", f.origem);
  if (f.de) q = q.gte("em", `${f.de}T00:00:00-03:00`);
  if (f.ate) q = q.lte("em", `${f.ate}T23:59:59-03:00`);
  if (f.tabela) q = q.eq("tabela", f.tabela);
  if (f.registro) q = q.eq("registro_id", f.registro);
  const { data, error } = await q;
  if (error) {
    console.error(`[listarAuditoria] ${fonte.esquema}:`, error.message);
    return [] as RegistroAuditoria[];
  }
  return ((data ?? []) as Linha[]).map(
    (l): RegistroAuditoria => ({
      chave: `${fonte.esquema}:${l.id}`,
      modulo: fonte.modulo ?? ESQUEMA_HUB[l.esquema ?? "hub"] ?? "central",
      tabela: l.tabela,
      registroId: l.registro_id,
      acao: l.acao,
      usuarioId: l.usuario_id,
      usuarioNome: null,
      origem: l.origem,
      motivo: l.motivo,
      em: l.em,
      antes: l.antes,
      depois: l.depois,
    }),
  );
}

async function montar(todos: RegistroAuditoria[]) {
  const registros = todos
    .sort((a, b) => b.em.localeCompare(a.em))
    .slice(0, LIMITE);
  const ids = [
    ...new Set(registros.map((r) => r.usuarioId).filter(Boolean)),
  ] as string[];
  if (ids.length) {
    const { data } = await criarClienteAdminBruto()
      .schema("hub")
      .from("usuarios")
      .select("id,nome")
      .in("id", ids);
    const nomes = new Map(
      (data ?? []).map((u: { id: string; nome: string }) => [u.id, u.nome]),
    );
    for (const r of registros)
      r.usuarioNome = r.usuarioId ? (nomes.get(r.usuarioId) ?? null) : null;
  }
  const tabelas = [...new Set(registros.map((r) => r.tabela))].sort();
  return { registros, limite: LIMITE, tabelas };
}

/**
 * Histórico de um módulo para o gestor dele: lido com a sessão da pessoa (a RLS da tabela `auditoria` do módulo só
 * libera ao gestor). Os nomes das pessoas vêm da Central, só para os ids que a RLS já devolveu.
 */
export async function listarAuditoriaDoModulo(
  modulo: "emendas" | "frotas" | "imoveis",
  f: FiltrosAuditoria,
) {
  const criar =
    modulo === "emendas"
      ? (await import("@/lib/supabase/emendas-cliente")).criarClienteEmendas
      : modulo === "frotas"
        ? (await import("@/lib/supabase/frotas-cliente")).criarClienteFrotas
        : (await import("@/lib/supabase/imoveis-cliente")).criarClienteImoveis;
  const cliente = (await criar()) as unknown as ClienteLeitura;
  return montar(
    await lerFonte(
      cliente,
      { esquema: modulo, modulo },
      { ...f, modulo: undefined },
    ),
  );
}

/** Pessoas que aparecem num conjunto de registros (para o filtro do módulo, sem expor a lista da Central). */
export function pessoasDosRegistros(registros: RegistroAuditoria[]) {
  const m = new Map<string, string>();
  for (const r of registros)
    if (r.usuarioId && r.usuarioNome) m.set(r.usuarioId, r.usuarioNome);
  return [...m]
    .map(([id, nome]) => ({ id, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

/** Pessoas para o filtro (todas as contas da Central). */
export async function listarPessoasAuditoria(): Promise<
  { id: string; nome: string }[]
> {
  await exigirAdminHub();
  const { data } = await criarClienteAdminBruto()
    .schema("hub")
    .from("usuarios")
    .select("id,nome")
    .order("nome");
  return (data ?? []) as { id: string; nome: string }[];
}
