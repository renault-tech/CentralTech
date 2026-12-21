import "server-only";

import { ativaHoje, avisosPendentes, complementoLido, contarPorEmenda, hojeBrasilia, notaEmDia, notasDaTela, podeConcluirNota, podeVerCiencias, type AnotacaoVista } from "@/lib/emendas/anotacoes";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import type { AnotacaoRow } from "@/types/emendas";

/**
 * Leituras de Notas e avisos. Sempre com a sessão da pessoa: a RLS (`emendas.pode_ver_anotacao`) decide o que ela vê
 * (gestor/admin veem tudo, menos as "só eu" dos outros; secretaria só as das emendas que edita e as gerais).
 * Sem cache de propósito: uma nota nova ou uma ciência precisa aparecer na hora.
 */

const LIMITE = 300;

async function contexto() {
  const ctx = await obterContextoEmendas();
  return ctx.situacao === "ok" ? ctx : null;
}

/** Junta complementos, ciências e o número da emenda a cada nota e calcula o que a tela precisa saber. */
async function montar(linhas: AnotacaoRow[]): Promise<AnotacaoVista[]> {
  const ctx = await contexto();
  if (!ctx || linhas.length === 0) return [];
  const db = await criarClienteEmendas();
  const ids = linhas.map((l) => l.id);
  const emendaIds = [...new Set(linhas.flatMap((l) => [l.emenda_id, ...(l.emendas_extras ?? [])]).filter((x): x is string => !!x))];
  const [comp, cien, leit, ems] = await Promise.all([
    db.from("anotacao_complementos").select("id,anotacao_id,autor_id,autor_nome,texto,criado_em").in("anotacao_id", ids).order("criado_em"),
    db.from("anotacao_ciencias").select("anotacao_id,usuario_id,usuario_nome,em").in("anotacao_id", ids),
    db.from("anotacao_leituras").select("complemento_id").eq("usuario_id", ctx.usuario.id),
    emendaIds.length ? db.from("emendas").select("id,numero").in("id", emendaIds) : Promise.resolve({ data: [] as { id: string; numero: number }[], error: null }),
  ]);
  if (comp.error || cien.error || leit.error || ems.error) {
    console.error("[anotacoes:montar]", comp.error ?? cien.error ?? leit.error ?? ems.error);
    throw new Error("Não foi possível carregar as notas. Tente novamente.");
  }
  const marcados = new Set((leit.data ?? []).map((x) => x.complemento_id));
  const numeros = new Map((ems.data ?? []).map((e) => [e.id, e.numero]));
  const gestor = ehGestor(ctx.perfil);
  return linhas.map((l) => {
    const ciencias = (cien.data ?? []).filter((c) => c.anotacao_id === l.id).map((c) => ({ usuarioId: c.usuario_id, nome: c.usuario_nome, em: c.em }));
    const minha = ciencias.find((c) => c.usuarioId === ctx.usuario.id);
    const complementos = (comp.data ?? [])
      .filter((c) => c.anotacao_id === l.id)
      .map((c) => ({
        id: c.id, autorId: c.autor_id, autorNome: c.autor_nome, texto: c.texto, criadoEm: c.criado_em,
        lido: complementoLido({ autorId: c.autor_id, criadoEm: c.criado_em }, ctx.usuario.id, marcados.has(c.id), minha?.em),
        marcavel: true,
      }));
    return {
      id: l.id, autorId: l.autor_id, autorNome: l.autor_nome, emendaId: l.emenda_id, emendaNumero: l.emenda_id ? (numeros.get(l.emenda_id) ?? null) : null,
      extras: (l.emendas_extras ?? []).map((id) => ({ id, numero: numeros.get(id) ?? null })),
      texto: l.texto, cor: l.cor, visibilidade: l.visibilidade, fixada: l.fixada, avisoEntrada: l.aviso_entrada, validade: l.validade,
      criadaEm: l.criada_em, concluidaEm: l.concluida_em, concluidaPorNome: l.concluida_por_nome, complementos,
      ciencias: podeVerCiencias(l.autor_id, ctx.usuario.id, gestor) ? ciencias : ciencias.filter((c) => c.usuarioId === ctx.usuario.id),
      principalLida: !!minha && minha.em >= l.criada_em,
      // Mensagem própria é só checklist: não deixa a nota "em aberto" para o aviso, nem pede "Li" ao autor.
      euLi: l.autor_id === ctx.usuario.id || notaEmDia({ criadaEm: l.criada_em, complementos: complementos.map((c) => ({ lido: c.lido || c.autorId === ctx.usuario.id })) }, minha?.em),
      souAutor: l.autor_id === ctx.usuario.id,
      podeConcluir: podeConcluirNota(l.autor_id, ctx.usuario.id, ctx.usuario.admin_hub),
      veCiencias: podeVerCiencias(l.autor_id, ctx.usuario.id, gestor),
    } satisfies AnotacaoVista;
  });
}

export async function lerAnotacao(id: string): Promise<AnotacaoVista | null> {
  const db = await criarClienteEmendas();
  const { data } = await db.from("anotacoes").select("*").eq("id", id).maybeSingle();
  return data ? (await montar([data]))[0] : null;
}

/** Notas que aparecem sobre a tela: as fixadas pela própria pessoa e as da emenda aberta. */
export async function lerNotasDaTela(emendaId: string | null): Promise<{ usuarioId: string; notas: AnotacaoVista[] } | null> {
  const ctx = await contexto();
  if (!ctx) return null;
  const db = await criarClienteEmendas();
  const filtro = emendaId ? `and(fixada.eq.true,autor_id.eq.${ctx.usuario.id}),emenda_id.eq.${emendaId},emendas_extras.cs.{${emendaId}}` : `and(fixada.eq.true,autor_id.eq.${ctx.usuario.id})`;
  const { data, error } = await db.from("anotacoes").select("*").is("concluida_em", null).or(filtro).order("criada_em", { ascending: false }).limit(50);
  if (error) {
    console.error("[anotacoes:tela]", error);
    return { usuarioId: ctx.usuario.id, notas: [] };
  }
  const todas = await montar(data ?? []);
  return { usuarioId: ctx.usuario.id, notas: notasDaTela(todas, ctx.usuario.id, emendaId, hojeBrasilia()) };
}

/** Avisos na entrada que a pessoa ainda não leu (ou que ganharam complemento depois da leitura). */
export async function lerAvisosDeEntrada(): Promise<AnotacaoVista[]> {
  if (!(await contexto())) return [];
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("anotacoes").select("*").eq("aviso_entrada", true).is("concluida_em", null).order("criada_em").limit(20);
  if (error) return [];
  return avisosPendentes(await montar(data ?? []), hojeBrasilia());
}

/** Aba "Notas e avisos": em aberto (dentro da validade) ou concluídas. */
export async function lerNotasDaAba(aba: "abertas" | "concluidas"): Promise<AnotacaoVista[]> {
  if (!(await contexto())) return [];
  const db = await criarClienteEmendas();
  const base = db.from("anotacoes").select("*");
  const { data, error } = await (aba === "abertas" ? base.is("concluida_em", null) : base.not("concluida_em", "is", null)).order(aba === "abertas" ? "criada_em" : "concluida_em", { ascending: false }).limit(LIMITE);
  if (error) {
    console.error("[anotacoes:aba]", error);
    throw new Error("Não foi possível carregar as notas. Tente novamente.");
  }
  const todas = await montar(data ?? []);
  const hoje = hojeBrasilia();
  return aba === "abertas" ? todas.filter((n) => ativaHoje(n.validade, hoje)) : todas;
}

/** Quantas notas abertas cada emenda tem para esta pessoa (etiqueta da lista). */
export async function contarNotasPorEmenda(): Promise<Record<string, number>> {
  if (!(await contexto())) return {};
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("anotacoes").select("emenda_id,emendas_extras,concluida_em,validade").not("emenda_id", "is", null).is("concluida_em", null).limit(1000);
  if (error) return {};
  return contarPorEmenda((data ?? []).map((n) => ({ emendaId: n.emenda_id, extras: n.emendas_extras ?? [], concluidaEm: n.concluida_em, validade: n.validade })), hojeBrasilia());
}

/** Quantas notas abertas a pessoa vê (selo do menu). */
export async function contarNotasAbertas(): Promise<number> {
  const mapa = await contarNotasPorEmenda();
  const db = await criarClienteEmendas();
  const { count } = await db.from("anotacoes").select("id", { count: "exact", head: true }).is("concluida_em", null).is("emenda_id", null);
  return Object.values(mapa).reduce((t, n) => t + n, 0) + (count ?? 0);
}
