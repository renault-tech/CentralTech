import { CONFIG_IMPEDIMENTOS_PADRAO, type ConfigImpedimentos } from "@/lib/emendas/impedimentos";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import type { ConfigImpedimentosRow } from "@/types/emendas";

export function configDeLinha(r: ConfigImpedimentosRow | null | undefined): ConfigImpedimentos {
  if (!r) return CONFIG_IMPEDIMENTOS_PADRAO;
  return {
    prazoTecnico: r.prazo_tecnico,
    prazoLegal: r.prazo_legal,
    prazoRecusa: r.prazo_recusa,
    prazoRespostaVereador: r.prazo_resposta_vereador,
    setorNome: r.setor_nome,
    cargoSignatario: r.cargo_signatario,
    fundamento: r.fundamento,
  };
}

/** Prazos e dados do ofício (Configurações › Impedimentos e ofício). Se a leitura falhar, vale o padrão. */
export async function lerConfigImpedimentos(): Promise<ConfigImpedimentos> {
  const db = await criarClienteEmendas();
  const { data } = await db.from("config_impedimentos").select("*").eq("id", 1).maybeSingle();
  return configDeLinha(data as ConfigImpedimentosRow | null);
}
