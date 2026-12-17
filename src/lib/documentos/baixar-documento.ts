import "server-only";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { baixar } from "@/lib/documentos/google";

const ehPdf = (b: Uint8Array) => b.length > 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46; // "%PDF"

/**
 * Baixa um PDF ligado a uma emenda, de onde ele estiver:
 *  - cópia publicada pela plataforma (`no_app`): conta do Drive da instituição, com o token;
 *  - documento antigo: arquivo de outra conta, aberto por link ("qualquer pessoa");
 *  - documento enviado pela plataforma e ligado como interno (`no_app = false`): está no Drive da instituição e NÃO tem link
 *    público, então o link devolve a página de login do Google — por isso, se o link não entregar um PDF, tenta com o token.
 * Só devolve bytes que comecem por "%PDF". Nunca lança: o motivo vem em `erro`.
 */
export async function baixarPdfDoDrive(d: { drive_file_id: string; no_app?: boolean | null }, token?: { v: string | null }, limite = 25 * 1024 * 1024): Promise<{ bytes: Uint8Array } | { erro: string }> {
  const cache = token ?? { v: null as string | null };
  const viaToken = async (): Promise<Uint8Array | null> => {
    try {
      cache.v ??= (await tokenDeAcesso()).token;
      return new Uint8Array(await (await baixar(cache.v, d.drive_file_id)).arrayBuffer());
    } catch (e) {
      console.error("[baixarPdfDoDrive] token", e instanceof Error ? e.message : e);
      return null;
    }
  };
  const viaLink = async (): Promise<Uint8Array | null> => {
    try {
      const r = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(d.drive_file_id)}`, { cache: "no-store", redirect: "follow" });
      return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
    } catch {
      return null;
    }
  };
  const ordem = d.no_app ? [viaToken] : [viaLink, viaToken];
  for (const tenta of ordem) {
    const b = await tenta();
    if (!b || !ehPdf(b)) continue;
    if (b.length > limite) return { erro: "Arquivo grande demais para ler." };
    return { bytes: b };
  }
  return { erro: "O Drive não entregou o arquivo (sem permissão ou fora do ar)." };
}
