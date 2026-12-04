import "server-only";

import { gravarPasta, pastaDoModulo } from "@/lib/documentos/config";
import { garantirSubpasta } from "@/lib/documentos/google";
import { limparNome } from "@/lib/documentos/nomes";
import { MODULOS_ARMAZENAMENTO } from "@/lib/documentos/modulos";

/**
 * Pasta de uma categoria do Emendas. Se a categoria é nova (a estrutura foi preparada antes de ela existir), cria-a sozinha dentro da
 * pasta do módulo e a grava: ninguém precisa voltar a Configurações para "preparar" de novo.
 */
async function pastaBase(token: string, categoria: keyof typeof MODULOS_ARMAZENAMENTO.emendas.categorias | string): Promise<string | null> {
  const pronta = await pastaDoModulo("emendas", categoria);
  if (pronta) return pronta;
  const nome = (MODULOS_ARMAZENAMENTO.emendas.categorias as Record<string, string>)[categoria];
  const modulo = await pastaDoModulo("emendas");
  if (!nome || !modulo) return null;
  const id = await garantirSubpasta(token, modulo, nome);
  await gravarPasta({ modulo: "emendas", categoria, pasta_id: id, nome });
  return id;
}

/**
 * Pasta de destino de um documento do Emendas: `<Emendas>/<Originais|Internos|Habilitação|Publicada>/<ano>/<secretaria>`.
 * Um lugar só para o envio e para a importação do backup: as duas precisam cair exatamente na mesma pasta.
 */
export async function pastaDestinoEmendas(token: string, p: { pasta: "originais" | "internos" | "publicada" | "habilitacao"; ano: number; secretaria: string }): Promise<string | null> {
  const base = await pastaBase(token, p.pasta);
  if (!base) return null;
  const pastaAno = await garantirSubpasta(token, base, String(p.ano));
  return garantirSubpasta(token, pastaAno, limparNome(p.secretaria));
}
