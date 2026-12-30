import "server-only";

import { prazosARemarcar } from "@/lib/emendas/ciclo/prazos";
import type { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import type { Exercicio } from "@/types/emendas";

type Db = Awaited<ReturnType<typeof criarClienteEmendas>>;

/** O bloco `confirmado` das regras do ano, com as chaves novas somadas (chave → dia em que foi dada como certa). */
export function lerEConfirmar(regras: Record<string, unknown> | null | undefined, chaves: readonly string[]): { confirmado?: Record<string, string> } {
  const ja = regras?.confirmado && typeof regras.confirmado === "object" ? (regras.confirmado as Record<string, string>) : {};
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const todas = { ...ja, ...Object.fromEntries(chaves.map((c) => [c, hoje])) };
  return Object.keys(todas).length ? { confirmado: todas } : {};
}

/** Refaz os prazos que ninguém ajustou quando a data da LOA ou um prazo da LDO muda. Devolve quantos mudaram. */
export async function remarcarPrazos(db: Db, antes: Exercicio, depois: Exercicio): Promise<number> {
  const { data } = await db.from("prazos").select("id,chave,inicio,fim,concluido_em").eq("ano", depois.ano);
  const novos = prazosARemarcar(antes, depois, (data ?? []).map((p) => ({ ...p, chave: p.chave ?? "" })));
  const feitos = await Promise.all(novos.map((n) => db.from("prazos").update({ inicio: n.inicio, fim: n.fim }).eq("id", n.id)));
  return feitos.filter((f) => !f.error).length;
}

/** Marca como certos os valores que a pessoa acabou de mudar na tela de Configurações. Falha não desfaz o que foi salvo. */
export async function confirmarSeMudou(db: Db, ano: number, mudaram: string[]): Promise<void> {
  if (!mudaram.length) return;
  const { data } = await db.from("exercicios").select("regras").eq("ano", ano).maybeSingle();
  const { error } = await db.from("exercicios").update({ regras: { ...(data?.regras ?? {}), ...lerEConfirmar(data?.regras, mudaram) } }).eq("ano", ano);
  if (error) console.error("[confirmarSeMudou]", error.code, error.message);
}
