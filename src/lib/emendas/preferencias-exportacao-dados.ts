import "server-only";

import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import { limparPreferencia, PREFERENCIA_PADRAO, type PreferenciaExportacao } from "@/lib/emendas/opcoes-exportacao";

/** Escolhas de exportação da pessoa logada (RLS: só a própria linha). Falha = padrão. */
export async function lerPreferenciaExportacao(): Promise<PreferenciaExportacao> {
  try {
    const emendas = await criarClienteEmendas();
    const { data } = await emendas.from("preferencias_exportacao").select("config").maybeSingle();
    return data ? limparPreferencia(data.config) : PREFERENCIA_PADRAO;
  } catch {
    return PREFERENCIA_PADRAO;
  }
}
