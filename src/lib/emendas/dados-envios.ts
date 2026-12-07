import "server-only";

import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { DocumentoEnviadoRow } from "@/types/emendas";
import { PASSOS_IMPEDIMENTO, lerChaveDoPasso } from "@/lib/emendas/impedimentos";

const passoDaChave = (chave: string) => {
  const k = lerChaveDoPasso(chave);
  const p = k ? PASSOS_IMPEDIMENTO.find((x) => x.n === k.n) : null;
  return p ? `Passo ${p.n} · ${p.titulo}` : null;
};

export type EnvioListado = DocumentoEnviadoRow & { emenda_numero: number | null; emenda_objeto: string | null; autor_nome: string | null; item_nome: string | null; decisor_nome?: string | null };

/** Envios que esperam decisão (gestor vê todos; os demais, só os próprios — a RLS decide). */
export async function listarEnviosPendentes(): Promise<EnvioListado[]> {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("documentos_enviados").select("*").eq("status", "aguardando").order("enviado_em", { ascending: true }).limit(200);
  if (error) {
    console.error("[emendas:envios]", error);
    throw new Error("Não foi possível carregar os documentos enviados.");
  }
  return enriquecer(data ?? []);
}

/** Envios já decididos (devolvidos e aprovados), do mais recente ao mais antigo: o histórico de devoluções. */
export async function listarEnviosDecididos(): Promise<EnvioListado[]> {
  const emendas = await criarClienteEmendas();
  const { data, error } = await emendas.from("documentos_enviados").select("*").in("status", ["devolvido", "aprovado"]).order("decidido_em", { ascending: false }).limit(80);
  if (error) {
    console.error("[emendas:envios-decididos]", error);
    return [];
  }
  return enriquecer(data ?? []);
}

async function enriquecer(envios: DocumentoEnviadoRow[]): Promise<EnvioListado[]> {
  const emendas = await criarClienteEmendas();
  if (envios.length === 0) return [];
  const ids = Array.from(new Set(envios.map((e) => e.emenda_id)));
  const autores = Array.from(new Set(envios.flatMap((e) => [e.enviado_por, e.decidido_por]).filter((v): v is string => !!v)));
  const hub = await criarClienteServidor();
  const chaves = Array.from(new Set(envios.map((e) => e.item_chave).filter((c): c is string => !!c)));
  const [{ data: ems }, { data: us }, { data: itens }] = await Promise.all([emendas.from("v_emendas").select("id,numero,objeto").in("id", ids.slice(0, 150)), hub.from("usuarios").select("id,nome").in("id", autores), chaves.length ? emendas.from("checklist_itens").select("chave,nome").in("chave", chaves) : Promise.resolve({ data: [] as { chave: string; nome: string }[] })]);
  const nomesItens = new Map((itens ?? []).map((i) => [i.chave, i.nome]));
  const porId = new Map((ems ?? []).map((e) => [e.id, e]));
  const nomes = new Map((us ?? []).map((u) => [u.id, u.nome]));
  return envios.map((e) => ({ ...e, emenda_numero: porId.get(e.emenda_id)?.numero ?? null, emenda_objeto: porId.get(e.emenda_id)?.objeto ?? null, autor_nome: nomes.get(e.enviado_por) ?? null, decisor_nome: e.decidido_por ? (nomes.get(e.decidido_por) ?? null) : null, item_nome: e.item_chave ? (nomesItens.get(e.item_chave) ?? (e.tipo === "impedimento" ? passoDaChave(e.item_chave) : null)) : null }));
}
