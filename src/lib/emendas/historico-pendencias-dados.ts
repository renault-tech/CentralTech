import "server-only";

import { criarClienteAdminBruto } from "@/lib/supabase/admin";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import { montarRetrato, type Retrato } from "@/lib/emendas/historico-pendencias";

type Linha = Retrato & { exercicio: number; gravado_em: string };
const COLUNAS = "exercicio,data,total,alta,media,baixa,emendas_afetadas,emendas_total,por_area,chaves,gravado_em";

/** Lê os retratos do exercício (sob a RLS: só gestor/admin enxergam). */
export async function lerHistoricoPendencias(ano: number): Promise<Linha[]> {
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("pendencias_historico").select(COLUNAS).eq("exercicio", ano).order("data");
  if (error) {
    console.error("[historico-pendencias] leitura:", error.message);
    return [];
  }
  return (data ?? []) as unknown as Linha[];
}

/**
 * Grava o retrato do dia (no máximo um por dia; refaz se o gravado tem mais de 3 h). Quem chama garante que a pessoa vê TODAS as
 * emendas do exercício (gestor/admin, visão sem filtro) — com visão parcial o retrato sairia errado.
 * Nunca lança: o gráfico é acessório e não pode derrubar o Painel.
 */
export async function gravarRetratoDoDia(ano: number, retrato: Retrato, existentes: Linha[]): Promise<boolean> {
  try {
    const hoje = existentes.find((l) => l.data === retrato.data);
    if (hoje && Date.now() - Date.parse(hoje.gravado_em) < 3 * 3600_000) return false;
    const { error } = await criarClienteAdminBruto()
      .schema("emendas")
      .from("pendencias_historico")
      .upsert({ exercicio: ano, ...retrato, gravado_em: new Date().toISOString() }, { onConflict: "exercicio,data" });
    if (error) console.error("[historico-pendencias] gravação:", error.message);
    return !error;
  } catch (e) {
    console.error("[historico-pendencias] gravação:", e instanceof Error ? e.message : e);
    return false;
  }
}

export { montarRetrato };
