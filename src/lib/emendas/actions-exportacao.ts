"use server";

import { obterContextoEmendas } from "@/lib/emendas/dados";
import { limparPreferencia, type PreferenciaExportacao } from "@/lib/emendas/opcoes-exportacao";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

type Resultado = { sucesso: true } | { sucesso: false; erro: string };

/** Guarda, por pessoa, as colunas e os gráficos que ela escolheu para exportar (só chaves do catálogo). */
export async function salvarPreferenciaExportacao(bruto: PreferenciaExportacao): Promise<Resultado> {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return { sucesso: false, erro: "Sem acesso ao módulo." };
  const config = limparPreferencia(bruto);
  const emendas = await criarClienteEmendas();
  const { data: sessao } = await emendas.auth.getUser();
  if (!sessao.user) return { sucesso: false, erro: "Sessão expirada." };
  const { error } = await emendas.from("preferencias_exportacao").upsert({ usuario_id: sessao.user.id, config }, { onConflict: "usuario_id" });
  if (error) return { sucesso: false, erro: "Não foi possível guardar a escolha." };
  return { sucesso: true };
}
