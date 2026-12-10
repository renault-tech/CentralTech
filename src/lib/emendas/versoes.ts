import "server-only";

import { calcularDaEmenda } from "@/lib/emendas/calculos";
import { abertas } from "@/lib/emendas/pendencias";
import { TIPOS_DRIVE_MULTIPLOS, instrumentoCorrigidoPor, type TipoDrive } from "@/lib/emendas/documentos-drive";
import type { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

type ClienteEmendas = Awaited<ReturnType<typeof criarClienteEmendas>>;

/**
 * Versões de documento: quando um documento novo entra na linha (mesmo tipo e mesmo item), o que estava vigente NÃO é apagado nem
 * trocado: fica marcado como substituído e vai para o histórico da linha. Só o vigente conta (prazos, portal, pendências).
 * Tipos que aceitam vários arquivos (nota fiscal) não substituem nada.
 */
export async function substituirVigentes(
  emendas: ClienteEmendas,
  d: { emendaId: string; tipo: TipoDrive; itemChave?: string | null; novoId: string; motivo?: string | null },
): Promise<void> {
  if ((TIPOS_DRIVE_MULTIPLOS as readonly string[]).includes(d.tipo)) return;
  const motivo = d.motivo ?? (await motivoDaRegularizacao(d.emendaId, d.tipo));
  let q = emendas
    .from("documentos_drive")
    .update({ substituido_em: new Date().toISOString(), substituido_por: d.novoId, motivo_substituicao: motivo })
    .eq("emenda_id", d.emendaId)
    .eq("tipo", d.tipo)
    .is("substituido_em", null)
    .neq("id", d.novoId);
  q = d.itemChave ? q.eq("item_chave", d.itemChave) : q.is("item_chave", null);
  const { error } = await q;
  if (error) console.error("[substituirVigentes]", error);
  // Termo aditivo corretivo: o instrumento errado (termo ou convênio) vai para o histórico e o aditivo faz a vez dele.
  const alvo = instrumentoCorrigidoPor({ tipo: d.tipo, item_chave: d.itemChave });
  if (alvo) {
    const { error: e2 } = await emendas
      .from("documentos_drive")
      .update({ substituido_em: new Date().toISOString(), substituido_por: d.novoId, motivo_substituicao: "Corrigido por termo aditivo" })
      .eq("emenda_id", d.emendaId)
      .eq("tipo", alvo)
      .is("substituido_em", null);
    if (e2) console.error("[substituirVigentes] aditivo corretivo", e2);
  }
}

/** Se havia uma irregularidade aberta que este tipo de documento corrige, a substituição fica registrada como regularização. */
async function motivoDaRegularizacao(emendaId: string, tipo: TipoDrive): Promise<string | null> {
  try {
    const calculo = await calcularDaEmenda(emendaId);
    const pend = abertas(calculo?.pendencias ?? []);
    if ((tipo === "termo" || tipo === "convenio" || tipo === "plano_trabalho") && pend.some((p) => p.regra === "conta_banco_nao_oficial")) return "Regularização: conta em banco não oficial";
    if (tipo === "extrato" && pend.some((p) => (p.motivos ?? []).some((m) => m.chave.startsWith("data_fora_de_ordem:extrato")))) return "Regularização: datas fora de ordem (extrato)";
  } catch {
    /* o motivo é só um registro: a substituição segue sem ele */
  }
  return null;
}
