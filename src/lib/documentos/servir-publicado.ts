import "server-only";

import { NextResponse } from "next/server";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { baixar } from "@/lib/documentos/google";

/**
 * Entrega, em fluxo, uma cópia publicada que está na pasta da plataforma no Drive. O arquivo NÃO é compartilhado no
 * Google: quem abre passa sempre por uma rota do app (que confere a permissão ou a publicação do exercício) e a resposta
 * não fica guardada em cache. Um endereço copiado deixa de servir quando o documento deixa de ser público.
 */
export async function servirPublicado(driveFileId: string, titulo: string): Promise<NextResponse> {
  try {
    const { token } = await tokenDeAcesso();
    const r = await baixar(token, driveFileId);
    return new NextResponse(r.body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(titulo)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[documentos:publicado]", e);
    return new NextResponse("Não foi possível abrir o documento agora.", { status: 502 });
  }
}
