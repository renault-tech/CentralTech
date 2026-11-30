import { EditorAvisos } from "@/components/emendas/config/editor-avisos";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

export const dynamic = "force-dynamic";

export default async function PaginaAvisos() {
  const db = await criarClienteEmendas();
  const { data } = await db.from("config_avisos").select("dias_antecedencia,avisar_inicio,avisar_prestacao").eq("id", 1).maybeSingle();
  return <EditorAvisos inicial={{ dias: data?.dias_antecedencia ?? 30, inicio: data?.avisar_inicio ?? true, prestacao: data?.avisar_prestacao ?? true }} />;
}
