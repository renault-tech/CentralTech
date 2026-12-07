import "server-only";

import { lerChaveDoPasso, motivoPassoBloqueado, type PassoImpedimento } from "@/lib/emendas/impedimentos";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

type Cliente = Awaited<ReturnType<typeof criarClienteEmendas>>;

const comHifens = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

/** Passos do impedimento que já têm documento (ligado ou enviado e aguardando análise), lidos do banco na hora. */
export async function passosAnexados(db: Cliente, emendaId: string, idSemHifen: string): Promise<Set<PassoImpedimento>> {
  const like = `imp_${idSemHifen}%`;
  const [lig, env] = await Promise.all([
    db.from("documentos_drive").select("item_chave").eq("emenda_id", emendaId).eq("tipo", "impedimento").like("item_chave", like),
    db.from("documentos_enviados").select("item_chave").eq("emenda_id", emendaId).eq("tipo", "impedimento").in("status", ["aguardando", "aprovado"]).like("item_chave", like),
  ]);
  const out = new Set<PassoImpedimento>();
  for (const r of [...(lig.data ?? []), ...(env.data ?? [])]) {
    const k = lerChaveDoPasso(r.item_chave as string | null);
    if (k) out.add(k.n);
  }
  return out;
}

/** Motivo para recusar o documento de um passo do impedimento (ordem do processo), ou null. Chaves de outros tipos passam. */
export async function motivoDocumentoDoPasso(db: Cliente, emendaId: string, itemChave: string | undefined): Promise<string | null> {
  const k = lerChaveDoPasso(itemChave);
  if (!k || k.n === 1) return null;
  const { data: imp } = await db.from("impedimentos").select("situacao,resolvido_em,oficio_numero").eq("id", comHifens(k.idSemHifen)).eq("emenda_id", emendaId).maybeSingle();
  if (!imp) return "Impedimento não encontrado nesta emenda.";
  return motivoPassoBloqueado({ situacao: imp.situacao, resolvido_em: imp.resolvido_em, oficio_numero: imp.oficio_numero }, k.n, await passosAnexados(db, emendaId, k.idSemHifen));
}
