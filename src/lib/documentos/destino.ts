import "server-only";

import { pastaDoModulo } from "@/lib/documentos/config";
import { garantirSubpasta } from "@/lib/documentos/google";
import { limparNome } from "@/lib/documentos/nomes";

/**
 * Pasta de destino de um documento do Emendas: `<Emendas>/<Originais|Internos|Publicada>/<ano>/<secretaria>`.
 * Um lugar só para o envio e para a importação do backup: as duas precisam cair exatamente na mesma pasta.
 */
export async function pastaDestinoEmendas(token: string, p: { pasta: "originais" | "internos" | "publicada"; ano: number; secretaria: string }): Promise<string | null> {
  const base = await pastaDoModulo("emendas", p.pasta);
  if (!base) return null;
  const pastaAno = await garantirSubpasta(token, base, String(p.ano));
  return garantirSubpasta(token, pastaAno, limparNome(p.secretaria));
}
